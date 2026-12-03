"use client";

import { useClinicUrl } from "@/components/clinic-code";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Check, ClipboardCopy, Copy, Mail, Printer, RotateCcw, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QrCode } from "@/components/qr-code";
import { PrintSheet, useOrigin } from "@/components/patch-test-issuer";
import { useHandoutExtras, type ClinicHeader } from "@/components/patch-test-handout";
import { SeriesCountDialog } from "@/components/series-count-dialog";
import { PATCH_TEST_SERIES, getNotOnLabel, positivesById, seriesItemKey } from "@/db/patch-test-series";
import { resolveAllergenId } from "@/db/contact-allergens";
import { buildImportPath } from "@/lib/avoid-import";
import {
  GRADE_LABEL,
  POSITIVE,
  READING_DAYS,
  TRAY_SERIES,
  backSpec,
  defaultTrayLayout,
  type AcdsLayout,
  type BackPanel,
  type BackSpec,
  type Numbering,
  avoidIdsFrom,
  loadDefaultSeries,
  saveDefaultSeries,
  chambersFor,
  getSeries,
  nextGrade,
  readingWriteUp,
  type Chamber,
  type Grade,
  type ReadingDay,
} from "@/lib/patch-test-reading";
import { loadPatchTestSettings, savePatchTestSettings } from "@/lib/patch-test-settings";
import { cn } from "@/lib/utils";

const GRADE_STYLE: Record<Grade, string> = {
  neg: "border-border bg-card text-foreground",
  "?+": "border-yellow-400 bg-yellow-100 text-yellow-950 dark:bg-yellow-900/50 dark:text-yellow-100",
  "+": "border-orange-400 bg-orange-200 text-orange-950 dark:bg-orange-900/60 dark:text-orange-50",
  "++": "border-red-500 bg-red-400 text-white dark:bg-red-700",
  "+++": "border-red-800 bg-red-700 text-white dark:bg-red-900",
  IR: "border-sky-400 bg-sky-100 text-sky-950 dark:bg-sky-900/50 dark:text-sky-100",
};

// The clinic's panel placement per tray series, remembered in this
// browser's settings cookie (lib/patch-test-settings).
type TrayLayouts = Record<string, AcdsLayout>;

// The reading in progress (series, day, date, grades; never the patient's
// name), kept for this tab only so an accidental reload or swipe-back
// doesn't wipe a half-graded panel. Cleared by "New reading".
const READING_KEY = "actively.reader.reading";
type SavedReading = { seriesId: string; day: ReadingDay; readDate: string; grades: Record<string, Grade> };

function loadReading(): SavedReading | null {
  try {
    const raw = sessionStorage.getItem(READING_KEY);
    const v = raw ? (JSON.parse(raw) as Partial<SavedReading>) : null;
    if (!v || typeof v.seriesId !== "string" || !PATCH_TEST_SERIES.some((x) => x.id === v.seriesId)) return null;
    if (!READING_DAYS.some((d) => d.id === v.day) || typeof v.readDate !== "string" || !v.grades || typeof v.grades !== "object") return null;
    return v as SavedReading;
  } catch {
    return null;
  }
}

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Tap-to-grade patch-test reading for medical assistants. Everything stays
// in this browser tab: grades and the chart write-up. The
// only thing that can leave is the avoid-list link (allergen code + date),
// and only when the MA prints it, shows its QR or opens their own email app.
export function PatchTestReader({ clinic = null }: { clinic?: ClinicHeader | null }) {
  const origin = useOrigin();
  const [seriesId, setSeriesId] = useState(PATCH_TEST_SERIES[0].id);
  const [day, setDay] = useState<ReadingDay>("d2");
  const [readDate, setReadDate] = useState(todayIso);
  const [grades, setGrades] = useState<Record<string, Grade>>({});
  const [view, setView] = useState<"grid" | "results">("grid");
  const [layout, setLayout] = useState<"back" | "list">("back");
  // The clinic's panel placement per tray series: device setting, no patient data.
  const [trayLayouts, setTrayLayouts] = useState<TrayLayouts>({});
  const [includeDoubtful, setIncludeDoubtful] = useState(false);
  const [copied, setCopied] = useState<"note" | "link" | null>(null);
  // First visit on this device: ask the panel's size to pick the series.
  const [ask, setAsk] = useState(false);
  // Positives the clinician judged not relevant: kept in the chart note as
  // read, left off the patient's list and handout (chamber keys).
  const [leftOff, setLeftOff] = useState<Set<string>>(() => new Set());
  // How the handout went to the patient, for the chart note.
  const [given, setGiven] = useState<string[]>([]);
  const markGiven = (how: string) => setGiven((all) => (all.includes(how) ? all : [...all, how]));

  // Restore after mount (the server render can't see sessionStorage), then
  // save on every change.
  const restored = useRef(false);
  useEffect(() => {
    // Once: a second run (React's dev double-invoke) would read back the
    // save effect's first write instead of the tab's reading.
    if (restored.current) return;
    const saved = loadReading();
    restored.current = true;
    /* eslint-disable react-hooks/set-state-in-effect -- one-time restore from tab and device storage */
    // An ungraded reading in this tab doesn't count as a chosen panel: without
    // a saved one, ask (after a panel change everyone picks again).
    if (!saved || (Object.keys(saved.grades).length === 0 && !loadDefaultSeries())) {
      // The clinic's usual series, or ask how many allergens the panel has.
      const settings = loadPatchTestSettings();
      setTrayLayouts(settings.trayLayouts);
      if (settings.view) setLayout(settings.view);
      const def = loadDefaultSeries();
      if (def) setSeriesId(def);
      else setAsk(true);
      return;
    }
    const settings = loadPatchTestSettings();
    setTrayLayouts(settings.trayLayouts);
    if (settings.view) setLayout(settings.view);
    setSeriesId(saved.seriesId);
    setDay(saved.day);
    setReadDate(saved.readDate);
    setGrades(saved.grades);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  useEffect(() => {
    if (!restored.current) return;
    try {
      sessionStorage.setItem(READING_KEY, JSON.stringify({ seriesId, day, readDate, grades } satisfies SavedReading));
    } catch {}
  }, [seriesId, day, readDate, grades]);

  const series = getSeries(seriesId);
  const acds = trayLayouts[series.id] ?? defaultTrayLayout(series);
  const spec = backSpec(series, acds);
  function saveAcds(next: AcdsLayout) {
    const all = { ...trayLayouts, [series.id]: next };
    setTrayLayouts(all);
    savePatchTestSettings({ trayLayouts: all });
  }
  const chambers = useMemo(() => chambersFor(series), [series]);
  const groups = useMemo(() => [...new Set(chambers.map((c) => c.group))], [chambers]);
  const graded = Object.values(grades).filter((g) => g !== "neg").length;

  const isListed = (key: string) => {
    const g = grades[key] ?? "neg";
    return POSITIVE.has(g) || (includeDoubtful && g === "?+");
  };
  const listedChambers = chambers.filter((c) => c.item && isListed(c.key));
  // The grades as they go to the patient: positives left off count as negative.
  const patientGrades = Object.fromEntries(Object.entries(grades).filter(([k]) => !leftOff.has(k)));
  const writeUp = readingWriteUp({
    series,
    chambers,
    grades,
    day,
    readDate: readDate || undefined,
    handout: { leftOff: listedChambers.filter((c) => leftOff.has(c.key)).map((c) => c.item!.name), given },
  });
  const avoidAll = avoidIdsFrom(chambers, patientGrades, includeDoubtful);
  const avoidIds = avoidAll.filter((id) => resolveAllergenId(id));
  const offLabel = avoidAll.filter((id) => getNotOnLabel(id));
  // Tagged with the partner clinic's code when this browser has one (lib/clinic-tag.ts).
  const url = useClinicUrl(`${origin}${buildImportPath(avoidAll, { date: readDate || undefined, fromClinic: true })}`, "qr-patch-reader");
  const hasPositives = listedChambers.length > 0;
  const { extras, loading } = useHandoutExtras(avoidAll);
  // The tested names behind each id, for the printed sheet.
  const positives = positivesById(
    chambers
      .filter((c) => c.item && isListed(c.key) && !leftOff.has(c.key))
      .map((c) => seriesItemKey(series.id, c.item!)),
  );

  const [lastTapped, setLastTapped] = useState<string | null>(null);
  const tap = (key: string) => {
    setGrades((all) => ({ ...all, [key]: nextGrade(all[key] ?? "neg") }));
    setLastTapped(key);
  };
  const last = lastTapped ? chambers.find((c) => c.key === lastTapped) : undefined;

  function reset() {
    if (graded > 0 && !confirm("Clear all grades and start a new reading?")) return;
    setGrades({});
    setLastTapped(null);
    setLeftOff(new Set());
    setGiven([]);
    setView("grid");
  }

  if (view === "results") {
    const mail = `mailto:?subject=${encodeURIComponent("Your patch-test results")}&body=${encodeURIComponent(
      [
        "Hello,",
        "",
        "Here are the ingredients to avoid from your patch test. Open the link to see every name they go by on product labels, add them to a free avoid list, and find products that are safe for you:",
        url,
        "",
        "No account is needed. You can save the list to your email so it follows you to any device.",
      ].join("\n"),
    )}`;
    return (
      <div className="space-y-8">
        <Button type="button" variant="outline" onClick={() => setView("grid")}>
          <ArrowLeft className="h-4 w-4" /> Back to the grid
        </Button>

        <section className="space-y-2" aria-labelledby="note-h">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="note-h" className="text-lg font-semibold">
              Chart note
            </h2>
            <Button
              type="button"
              onClick={async () => {
                await navigator.clipboard?.writeText(writeUp).catch(() => {});
                setCopied("note");
              }}
            >
              {copied === "note" ? <Check className="h-4 w-4" /> : <ClipboardCopy className="h-4 w-4" />} {copied === "note" ? "Copied" : "Copy to chart"}
            </Button>
          </div>
          <pre className="whitespace-pre-wrap rounded-2xl border bg-card p-4 font-mono text-[13px] leading-relaxed">{writeUp}</pre>
          <p className="text-xs text-muted-foreground">For the clinician to review and sign. No patient details are included; paste it into the patient&apos;s own chart.</p>
        </section>

        <section className="space-y-3 rounded-2xl border bg-card p-4" aria-labelledby="patient-h">
          <h2 id="patient-h" className="text-lg font-semibold">
            Give the patient their avoid list
          </h2>
          {!hasPositives ? (
            <p className="text-sm text-muted-foreground">No positive reactions graded, so there&apos;s nothing to avoid yet.</p>
          ) : (
            <>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={includeDoubtful} onChange={(e) => setIncludeDoubtful(e.target.checked)} />
                Include doubtful (?+) reactions
              </label>
              <fieldset className="space-y-1.5">
                <legend className="text-sm font-medium">On the patient&apos;s list</legend>
                <p className="text-xs text-muted-foreground">Untick a reaction you judge not relevant. It stays in the chart note as read and is left off the handout.</p>
                <ul className="grid gap-1 sm:grid-cols-2">
                  {listedChambers.map((c) => (
                    <li key={c.key}>
                      <label className="flex items-start gap-2 text-sm">
                        <input
                          type="checkbox"
                          className="mt-0.5"
                          checked={!leftOff.has(c.key)}
                          onChange={(e) =>
                            setLeftOff((prev) => {
                              const next = new Set(prev);
                              if (e.target.checked) next.delete(c.key);
                              else next.add(c.key);
                              return next;
                            })
                          }
                        />
                        <span>
                          {c.item!.name} <span className="text-muted-foreground">({grades[c.key]})</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
              {avoidAll.length === 0 ? (
                <p className="text-sm text-muted-foreground">Every reaction is unticked, so there&apos;s no list to give.</p>
              ) : (
              <div className="grid gap-4 sm:grid-cols-[176px_minmax(0,1fr)] sm:items-start">
                {origin && <QrCode value={url} className="mx-auto h-44 w-44" title="QR code for the patient's avoid list" />}
                <div className="space-y-3 text-sm">
                  <p>
                    {avoidIds.length} to avoid{offLabel.length ? `, ${offLabel.length} not found on cosmetic labels` : ""}. The patient scans the code
                    (or opens the link), sees every label name to watch for, and is invited to save the list and browse products that are safe
                    for it.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      data-track="patch-reader:print"
                      disabled={loading}
                      onClick={() => {
                        markGiven("printed");
                        window.print();
                      }}
                      className="rounded-full"
                    >
                      <Printer className="h-4 w-4" /> {loading ? "Preparing…" : "Print handout"}
                    </Button>
                    <a href={mail} data-track="patch-reader:email" onClick={() => markGiven("link emailed")} className="inline-flex h-9 items-center gap-1.5 rounded-full border bg-background px-4 text-sm font-medium hover:bg-muted">
                      <Mail className="h-4 w-4" /> Email
                    </a>
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-full"
                      data-track="patch-reader:copy-link"
                      onClick={async () => {
                        await navigator.clipboard?.writeText(url).catch(() => {});
                        setCopied("link");
                        markGiven("link copied");
                      }}
                    >
                      {copied === "link" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied === "link" ? "Copied" : "Copy link"}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Email opens your own email app; you add the patient&apos;s address there, so it never reaches us. The link holds only the
                    allergen code and reading date. The patient can also email it to themselves from the page the QR code opens.
                  </p>
                </div>
              </div>
              )}
            </>
          )}
        </section>

        <Button type="button" variant="outline" onClick={reset}>
          <RotateCcw className="h-4 w-4" /> New reading
        </Button>

        {avoidAll.length > 0 &&
          origin &&
          createPortal(
            <PrintSheet
              url={url}
              ids={avoidIds}
              offLabel={offLabel}
              positives={positives}
              date={readDate || undefined}
              clinic={clinic}
              extras={extras}
            />,
            document.body,
          )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {ask && (
        <SeriesCountDialog
          onPick={(id) => {
            setSeriesId(id);
            saveDefaultSeries(id);
            setAsk(false);
          }}
          onClose={() => setAsk(false)}
        />
      )}
      <div className="flex flex-wrap items-end gap-3">
        <label className="space-y-1 text-sm">
          <span className="block font-medium">Series</span>
          <select
            className="h-9 rounded-md border bg-background px-2"
            value={seriesId}
            onChange={(e) => {
              if (graded > 0 && !confirm("Switching series clears the grades. Continue?")) return;
              setGrades({});
              setLastTapped(null);
              setSeriesId(e.target.value);
              saveDefaultSeries(e.target.value);
            }}
          >
            {PATCH_TEST_SERIES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.short}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="block font-medium">Reading</span>
          <select className="h-9 rounded-md border bg-background px-2" value={day} onChange={(e) => setDay(e.target.value as ReadingDay)}>
            {READING_DAYS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="block font-medium">Read on</span>
          <Input type="date" value={readDate} onChange={(e) => setReadDate(e.target.value)} className="h-9" />
        </label>
        <Button type="button" onClick={() => setView("results")} className="ml-auto rounded-full">
          Done: write it up ({graded} graded)
        </Button>
      </div>

      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>Tap a chamber to step through the grades:</span>
        {(["neg", "?+", "+", "++", "+++", "IR"] as Grade[]).map((g) => (
          <span key={g} className={cn("rounded border px-1.5 py-0.5 font-semibold", GRADE_STYLE[g])}>
            {g === "neg" ? "−" : g}
          </span>
        ))}
        <span className="inline-flex items-center gap-1 sm:hidden">
          <Smartphone className="h-3.5 w-3.5 rotate-90" /> Turn your phone sideways for bigger boxes.
        </span>
      </p>
      {series.id === "core" && (
        <p className="text-xs text-muted-foreground">
          This list is grouped by allergen type, not tray order. To read by position, pick your tray: the T.R.U.E. Test, MDCS Custom,
          ACDS core 2020, NAC-80 or the European baseline.
        </p>
      )}
      {spec && (
        <div className="flex flex-wrap items-center gap-2 text-xs" role="radiogroup" aria-label="Layout">
          <span className="text-muted-foreground">Layout:</span>
          {(
            [
              ["back", "As on the back"],
              ["list", "List"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={layout === id}
              onClick={() => {
                setLayout(id);
                savePatchTestSettings({ view: id });
              }}
              className={cn("rounded-full border px-3 py-1 font-medium", layout === id ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}
            >
              {label}
            </button>
          ))}
          {TRAY_SERIES.has(series.id) && layout === "back" && (
            <>
              <label className="ml-2 flex items-center gap-1">
                <span className="text-muted-foreground">Panels left of the spine</span>
                <select
                  className="h-7 rounded-md border bg-background px-1"
                  value={acds.leftCount}
                  onChange={(e) => saveAcds({ ...acds, leftCount: Number(e.target.value) })}
                >
                  {Array.from({ length: series.groups.length - 1 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1">
                <span className="text-muted-foreground">Numbered</span>
                <select
                  className="h-7 rounded-md border bg-background px-1"
                  value={acds.numbering}
                  onChange={(e) => saveAcds({ ...acds, numbering: e.target.value as Numbering })}
                >
                  <option value="columns">down each column</option>
                  <option value="rows">across each row</option>
                </select>
              </label>
            </>
          )}
        </div>
      )}

      {spec && layout === "back" && (
        <p className="min-h-5 text-sm" aria-live="polite">
          {last ? (
            <>
              <span className="font-semibold tabular-nums">#{last.number}</span> {last.item ? last.item.name : "Negative control"}:{" "}
              <span className="font-semibold">{GRADE_LABEL[grades[last.key] ?? "neg"]}</span>
            </>
          ) : (
            <span className="text-muted-foreground">Tap a chamber; its allergen shows here.</span>
          )}
        </p>
      )}

      {spec && layout === "back" ? (
        <BackLayout spec={spec} chambers={chambers} grades={grades} onTap={tap} />
      ) : (
        groups.map((group) => (
        <section key={group} className="space-y-2" aria-label={group}>
          <h2 className="text-sm font-semibold">{group}</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(104px,1fr))]">
            {chambers
              .filter((c) => c.group === group)
              .map((c) => (
                <ChamberBox key={c.key} chamber={c} grade={grades[c.key] ?? "neg"} onTap={() => tap(c.key)} />
              ))}
          </div>
        </section>
        ))
      )}

      <div className="flex flex-wrap gap-2 border-t pt-4">
        <Button type="button" onClick={() => setView("results")} className="rounded-full">
          Done: write it up
        </Button>
        <Button type="button" variant="outline" onClick={reset}>
          <RotateCcw className="h-4 w-4" /> Clear
        </Button>
      </div>
    </div>
  );
}

// Panels as they sit on the back, seen from behind the patient (see
// backSpec in lib/patch-test-reading.ts). Chambers are square, like the
// real ones; a series with many panels scrolls sideways on a narrow screen.
function BackLayout({
  spec,
  chambers,
  grades,
  onTap,
}: {
  spec: BackSpec;
  chambers: Chamber[];
  grades: Record<string, Grade>;
  onTap: (key: string) => void;
}) {
  const panel = (p: BackPanel) => (
    <div key={p.group} className="flex min-w-0 flex-1 flex-col gap-1">
      <p className="text-center text-xs font-semibold">Panel {p.label}</p>
      <div
        className="grid gap-1 sm:gap-1.5"
        style={{
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gridTemplateRows: `repeat(${spec.rows}, auto)`,
          gridAutoFlow: spec.numbering === "columns" ? "column" : "row",
        }}
      >
        {chambers
          .filter((c) => c.group === p.group)
          .sort((a, b) => a.number - b.number)
          .map((c) => (
            <ChamberBox key={c.key} chamber={c} grade={grades[c.key] ?? "neg"} onTap={() => onTap(c.key)} compact />
          ))}
      </div>
    </div>
  );
  const panels = spec.left.length + spec.right.length;
  return (
    <div className={cn("space-y-2", panels <= 3 && "mx-auto max-w-2xl")}>
      <div className="overflow-x-auto pb-1">
        {/* At least ~46px chambers: room for number and grade, and a fair tap target. */}
        <div className="space-y-2" style={{ minWidth: panels * 110 }}>
          <div className="flex text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            <span className="text-center" style={{ flex: spec.left.length }}>
              Patient&apos;s left
            </span>
            <span className="w-6 sm:w-12" />
            <span className="text-center" style={{ flex: spec.right.length }}>
              Patient&apos;s right
            </span>
          </div>
          <div className="flex items-stretch gap-1.5 sm:gap-3">
            {spec.left.map(panel)}
            <div className="flex w-6 shrink-0 flex-col items-center sm:w-12" aria-hidden>
              <span className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">Spine</span>
              <span className="mt-1 w-px flex-1 border-l-2 border-dashed border-muted-foreground/40" />
            </div>
            {spec.right.map(panel)}
          </div>
        </div>
      </div>
      <p className="text-center text-xs text-muted-foreground">{spec.note}</p>
    </div>
  );
}

function ChamberBox({ chamber, grade, onTap, compact = false }: { chamber: Chamber; grade: Grade; onTap: () => void; compact?: boolean }) {
  const name = chamber.item ? chamber.item.name : "Negative control";
  if (compact) {
    return (
      <button
        type="button"
        onClick={onTap}
        aria-label={`${chamber.number}. ${name}: ${GRADE_LABEL[grade]}. Tap to change.`}
        title={name}
        className={cn(
          "@container flex aspect-square w-full select-none flex-col overflow-hidden justify-between rounded-lg border-2 p-1 text-left transition-colors active:scale-[0.97] sm:p-1.5",
          GRADE_STYLE[grade],
          !chamber.item && grade === "neg" && "border-dashed",
        )}
      >
        {/* Grade under the number in small boxes, beside it when there's room. */}
        <span className="flex flex-col gap-0.5 @[56px]:flex-row @[56px]:items-start @[56px]:justify-between">
          <span className="text-sm font-bold tabular-nums leading-none sm:text-base">{chamber.number}</span>
          <span className="text-xs font-bold leading-none sm:text-sm">{grade === "neg" ? "−" : grade}</span>
        </span>
        {/* Only when the box itself is wide enough to read it. */}
        <span className="hidden text-[10px] font-medium leading-tight @[76px]:line-clamp-2">{name}</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={`${chamber.number}. ${name}: ${GRADE_LABEL[grade]}. Tap to change.`}
      className={cn(
        "flex aspect-square min-h-[88px] select-none flex-col justify-between rounded-xl border-2 p-2 text-left transition-colors active:scale-[0.97]",
        GRADE_STYLE[grade],
        !chamber.item && grade === "neg" && "border-dashed",
      )}
    >
      <span className="flex items-start justify-between gap-1">
        <span className="text-lg font-bold tabular-nums leading-none">{chamber.number}</span>
        <span className="text-base font-bold leading-none">{grade === "neg" ? "−" : grade}</span>
      </span>
      <span className="line-clamp-3 text-[11px] font-medium leading-tight">{name}</span>
    </button>
  );
}
