// Site feedback form: validation and the email it becomes. Submissions are
// emailed to FEEDBACK_TO_EMAIL (set in Railway, never in the repo) and are not
// stored in our database. The route is app/api/feedback/route.ts.
import { SITE_NAME } from "@/lib/brand";
import { escapeHtml } from "@/lib/email-templates";
import { normalizeEmail } from "@/lib/tokens";

export const FEEDBACK_TOPICS = [
  { id: "idea", label: "Idea or request" },
  { id: "problem", label: "Something isn't working" },
  { id: "correction", label: "Wrong product or ingredient info" },
  { id: "other", label: "Something else" },
] as const;
export type FeedbackTopic = (typeof FEEDBACK_TOPICS)[number]["id"];

export const FEEDBACK_MIN_CHARS = 5;
export const FEEDBACK_MAX_CHARS = 4000;
// A person takes longer than this to read the form and type; scripts don't.
export const FEEDBACK_MIN_FILL_MS = 2500;

export type FeedbackInput = {
  topic: FeedbackTopic;
  message: string;
  replyTo: string | null;
  page: string | null;
};

export type ParsedFeedback =
  | { ok: true; spam: false; value: FeedbackInput }
  // Honeypot filled or sent too fast: answer "thanks" and send nothing, so a
  // bot learns nothing from the response.
  | { ok: true; spam: true }
  | { ok: false; error: string };

// Only a same-site path, never a full URL or protocol-relative "//host".
export function safeFeedbackPage(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const path = raw.trim().split(/[?#]/)[0];
  if (!path.startsWith("/") || path.startsWith("//") || path.length > 200) return null;
  if (!/^[A-Za-z0-9/_\-.%~]+$/.test(path)) return null;
  return path;
}

export function parseFeedback(body: unknown): ParsedFeedback {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (typeof b.website === "string" && b.website.trim() !== "") return { ok: true, spam: true };
  if (typeof b.elapsedMs === "number" && b.elapsedMs < FEEDBACK_MIN_FILL_MS) return { ok: true, spam: true };

  const message = typeof b.message === "string" ? b.message.replace(/\r\n/g, "\n").trim() : "";
  if (message.length < FEEDBACK_MIN_CHARS) return { ok: false, error: "Please write a few words of feedback." };
  if (message.length > FEEDBACK_MAX_CHARS) {
    return { ok: false, error: `Please keep it under ${FEEDBACK_MAX_CHARS.toLocaleString("en-US")} characters.` };
  }

  let replyTo: string | null = null;
  if (typeof b.email === "string" && b.email.trim() !== "") {
    replyTo = normalizeEmail(b.email);
    if (!replyTo) return { ok: false, error: "That email address doesn't look right. Leave it blank if you don't want a reply." };
  }

  const topic = FEEDBACK_TOPICS.some((t) => t.id === b.topic) ? (b.topic as FeedbackTopic) : "other";
  return { ok: true, spam: false, value: { topic, message, replyTo, page: safeFeedbackPage(b.page) } };
}

export function feedbackEmail(f: FeedbackInput, siteUrl: string, at: Date) {
  const topicLabel = FEEDBACK_TOPICS.find((t) => t.id === f.topic)?.label ?? "Feedback";
  const firstLine = f.message.split("\n")[0].replace(/\s+/g, " ");
  const preview = firstLine.length > 60 ? `${firstLine.slice(0, 57)}...` : firstLine;
  const subject = `${SITE_NAME} feedback: ${topicLabel} - ${preview}`;
  const pageUrl = f.page ? `${siteUrl.replace(/\/$/, "")}${f.page}` : null;
  const when = at.toISOString().replace("T", " ").slice(0, 16) + " UTC";
  const meta = [
    `Topic: ${topicLabel}`,
    `From page: ${pageUrl ?? "not given"}`,
    `Reply to: ${f.replyTo ?? "no email given (anonymous)"}`,
    `Sent: ${when}`,
  ];
  const text = [`New feedback from the ${SITE_NAME} site.`, "", ...meta, "", f.message, ""].join("\n");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(subject)}</title></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1c1c1a;">
<p style="margin:0 0 12px;">New feedback from the ${escapeHtml(SITE_NAME)} site.</p>
<ul style="margin:0 0 16px;padding-left:18px;color:#55554f;">${meta.map((m) => `<li>${escapeHtml(m)}</li>`).join("")}</ul>
<div style="white-space:pre-wrap;border-left:3px solid #1f5f4a;padding:4px 0 4px 12px;">${escapeHtml(f.message)}</div>
</body></html>`;
  return { subject, text, html };
}
