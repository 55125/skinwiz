import { NextResponse } from "next/server";
import { isSameOrigin, rateLimit, readJsonBody } from "@/lib/api-guard";
import { sendEmail } from "@/lib/email";
import { feedbackEmail, parseFeedback } from "@/lib/feedback";
import { siteUrl } from "@/lib/site-url";

// Site-wide brake so a flood from many addresses can't fill the inbox or burn
// the Resend quota. Far above real feedback volume. In memory, like the
// per-visitor limit (single container).
const ALL_PER_HOUR = 40;
let windowStart = 0;
let windowCount = 0;

function overSiteWideLimit(now: number): boolean {
  if (now - windowStart >= 60 * 60_000) {
    windowStart = now;
    windowCount = 0;
  }
  windowCount++;
  return windowCount > ALL_PER_HOUR;
}

// Emails a feedback message to FEEDBACK_TO_EMAIL. Nothing is stored in our
// database. The address stays in Railway's variables, never in the page.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request refused." }, { status: 403 });
  const limited = rateLimit(request, "feedback", 5, 60 * 60_000);
  if (limited) return limited;
  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const f = parseFeedback(parsed.body);
  if (!f.ok) return NextResponse.json({ error: f.error }, { status: 400 });
  if (f.spam) return NextResponse.json({ ok: true });

  const to = process.env.FEEDBACK_TO_EMAIL?.trim();
  if (!to) {
    console.error("[feedback] FEEDBACK_TO_EMAIL is not set; feedback not sent.");
    return NextResponse.json({ error: "Feedback isn't switched on yet. Please use the email link below instead." }, { status: 503 });
  }
  if (overSiteWideLimit(Date.now())) {
    console.warn("[feedback] site-wide hourly limit reached; message held back");
    return NextResponse.json({ error: "We're getting a lot of messages right now. Please try again in an hour." }, { status: 429 });
  }

  const res = await sendEmail({
    to,
    ...feedbackEmail(f.value, siteUrl(), new Date()),
    category: "transactional",
    ...(f.value.replyTo ? { replyTo: f.value.replyTo } : {}),
  });
  if (!res.ok) {
    console.error(`[feedback] send failed: ${res.error}`);
    return NextResponse.json({ error: "Sorry, that didn't go through. Please try again, or use the email link below." }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
