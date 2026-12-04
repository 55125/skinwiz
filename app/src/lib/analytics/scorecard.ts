// The weekly growth scorecard: for each week and channel, how many daily
// visitors arrived, how many activated (lib/analytics/activation.ts) and how
// many clicked through to a retailer. Pure so it's unit tested
// (scorecard.test.ts); report.ts scorecardReport feeds it from the database.
import { channelOf, weekStart, type ChannelGroup } from "./core";

/** A daily visitor's first page view of the day, with what they did that day. */
export type Landing = {
  day: string;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  referrer: string | null;
  activated: boolean;
  retailerClick: boolean;
};

export type ScoreRow = { group: ChannelGroup; label: string; visitors: number; activated: number; retailerClicks: number; rate: number | null };
export type ScoreWeek = { week: string; visitors: number; activated: number; rate: number | null; groups: ScoreRow[]; channels: ScoreRow[] };

const rate = (a: number, v: number) => (v > 0 ? Math.round((a / v) * 1000) / 10 : null);

function tally(rows: Map<string, ScoreRow>, key: string, group: ChannelGroup, label: string, l: Landing) {
  const r = rows.get(key) ?? { group, label, visitors: 0, activated: 0, retailerClicks: 0, rate: null };
  r.visitors += 1;
  if (l.activated) r.activated += 1;
  if (l.retailerClick) r.retailerClicks += 1;
  rows.set(key, r);
}

const finish = (rows: Map<string, ScoreRow>) =>
  [...rows.values()].map((r) => ({ ...r, rate: rate(r.activated, r.visitors) })).sort((a, b) => b.visitors - a.visitors || a.label.localeCompare(b.label));

/** Weeks (Monday start, UTC) newest first, each with totals, channel groups and individual channels. */
export function buildScorecard(landings: Landing[], weeks: string[]): ScoreWeek[] {
  const byWeek = new Map(weeks.map((w) => [w, { groups: new Map<string, ScoreRow>(), channels: new Map<string, ScoreRow>(), visitors: 0, activated: 0 }]));
  for (const l of landings) {
    const w = byWeek.get(weekStart(l.day));
    if (!w) continue;
    const ch = channelOf(l);
    w.visitors += 1;
    if (l.activated) w.activated += 1;
    tally(w.groups, ch.group, ch.group, ch.group, l);
    tally(w.channels, `${ch.group}|${ch.label}`, ch.group, ch.label, l);
  }
  return [...weeks]
    .sort()
    .reverse()
    .map((week) => {
      const w = byWeek.get(week)!;
      return { week, visitors: w.visitors, activated: w.activated, rate: rate(w.activated, w.visitors), groups: finish(w.groups), channels: finish(w.channels) };
    });
}
