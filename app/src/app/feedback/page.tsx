import Link from "next/link";
import type { Metadata } from "next";
import { FeedbackForm } from "@/components/feedback-form";
import { SITE_NAME } from "@/lib/brand";
import { safeFeedbackPage } from "@/lib/feedback";
import { LEGAL_EMAIL } from "@/lib/legal";

export const metadata: Metadata = {
  alternates: { canonical: "/feedback" },
  title: "Send feedback",
  description: `Tell ${SITE_NAME} what works, what doesn't, and what you'd like next.`,
  robots: { index: false },
};

export default async function FeedbackPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  const page = safeFeedbackPage(from);
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-10">
      <div>
        <h1 className="text-3xl font-semibold sm:text-4xl">Send feedback</h1>
        <p className="mt-2 text-muted-foreground">
          Ideas, bugs, wrong product details, anything. It goes straight to the {SITE_NAME} team and every message is
          read. No sign-in needed.
        </p>
      </div>
      <div className="rounded-2xl border bg-card p-5 sm:p-6">
        <FeedbackForm page={page} fallbackEmail={LEGAL_EMAIL} />
      </div>
      <p className="text-xs text-muted-foreground">
        We use what you send only to read and answer it, and keep it no longer than we need to. If you see a medical
        emergency, call 911. See our <Link href="/privacy#collect" className="underline underline-offset-2">Privacy Policy</Link>.
      </p>
    </div>
  );
}
