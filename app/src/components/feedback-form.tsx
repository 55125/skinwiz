"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { FEEDBACK_MAX_CHARS, FEEDBACK_TOPICS, type FeedbackTopic } from "@/lib/feedback";
import { cn } from "@/lib/utils";

export function FeedbackForm({ page, fallbackEmail }: { page: string | null; fallbackEmail: string }) {
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const [topic, setTopic] = useState<FeedbackTopic>("idea");
  const [length, setLength] = useState(0);
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = Date.now();
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("sending");
    setError(null);
    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          message: form.get("message"),
          email: form.get("email"),
          website: form.get("website"),
          page,
          elapsedMs: Date.now() - shownAt.current,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Something went wrong. Please try again.");
      }
      setStatus("done");
    } catch (err) {
      setStatus("idle");
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  if (status === "done") {
    return (
      <div role="status" className="rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
        <p className="font-medium">Thanks, we got it.</p>
        <p className="mt-1 text-sm">
          Every message is read. If you left an email, we may write back.{" "}
          {page ? (
            <Link href={page} className="underline underline-offset-2">
              Back to where you were
            </Link>
          ) : (
            <Link href="/" className="underline underline-offset-2">
              Back to the home page
            </Link>
          )}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">What is it about?</legend>
        <div className="flex flex-wrap gap-2">
          {FEEDBACK_TOPICS.map((t) => (
            <label
              key={t.id}
              className={cn(
                "cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                topic === t.id ? "border-brand bg-brand-soft font-medium text-brand-foreground" : "hover:bg-muted",
              )}
            >
              <input
                type="radio"
                name="topic"
                value={t.id}
                checked={topic === t.id}
                onChange={() => setTopic(t.id)}
                className="sr-only"
              />
              {t.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <Label htmlFor="feedback-message">Your feedback</Label>
        <Textarea
          id="feedback-message"
          name="message"
          required
          minLength={5}
          maxLength={FEEDBACK_MAX_CHARS}
          rows={6}
          onChange={(e) => setLength(e.target.value.length)}
          placeholder="What worked, what didn't, what you wish this site did..."
          aria-describedby="feedback-message-hint"
        />
        <p id="feedback-message-hint" className="flex justify-between gap-4 text-xs text-muted-foreground">
          <span>Please don&apos;t include health details or photos. We can&apos;t give medical advice here.</span>
          <span className="shrink-0 tabular-nums">
            {length.toLocaleString("en-US")}/{FEEDBACK_MAX_CHARS.toLocaleString("en-US")}
          </span>
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="feedback-email">
          Your email <span className="font-normal text-muted-foreground">(optional, only if you&apos;d like a reply)</span>
        </Label>
        <Input id="feedback-email" name="email" type="email" autoComplete="email" maxLength={254} />
      </div>

      {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="feedback-website">Leave this empty</label>
        <input id="feedback-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" disabled={status === "sending"}>
          {status === "sending" ? "Sending..." : "Send feedback"}
        </Button>
        <p className="text-xs text-muted-foreground">
          Rather use email? Write to{" "}
          <a href={`mailto:${fallbackEmail}?subject=Feedback`} className="underline underline-offset-2">
            {fallbackEmail}
          </a>
          .
        </p>
      </div>
    </form>
  );
}
