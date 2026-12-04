import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { scorecardReport } from "@/lib/analytics/report";

export const dynamic = "force-dynamic";

// The weekly growth scorecard, for the Monday review that decides which
// channel tests to keep, fix or stop.
//   curl -H "Authorization: Bearer $CRON_SECRET" https://activelyskin.com/api/cron/scorecard?weeks=8
// ?weeks= is 1 to 26 (default 8). Counts only: per week and channel, daily
// visitors, activated visitors (lib/analytics/activation.ts) and visitors who
// clicked to a retailer, plus email sign-ups and activation actions.
export async function GET(request: Request) {
  if (!isCronAuthorized(request.headers)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const n = Number(new URL(request.url).searchParams.get("weeks") ?? "8");
  const weeks = Number.isInteger(n) && n >= 1 && n <= 26 ? n : 8;
  return NextResponse.json({ weeks: scorecardReport(new Date(), weeks) }, { headers: { "Cache-Control": "no-store" } });
}
