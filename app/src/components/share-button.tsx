"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sendEvent } from "@/components/analytics-beacon";
import { tagShareUrl, type ShareCard } from "@/lib/share-tag";

// One "Share" button: the phone's share sheet where there is one, else copy
// the link. The link is tagged (lib/share-tag.ts) so the visits it brings
// count under Share on the growth scorecard, and each share is counted as a
// "share:<card>" tool event (no link or content is sent with it).
export function ShareButton({
  path,
  card,
  title,
  text,
  label = "Share",
  variant = "outline",
}: {
  path: string;
  card: ShareCard;
  title: string;
  text?: string;
  label?: string;
  variant?: "outline" | "default";
}) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = tagShareUrl(new URL(path, window.location.origin).toString(), card);
    sendEvent({ kind: "tool", tool: `share:${card}` });
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", url);
    }
  }
  return (
    <Button type="button" size="sm" variant={variant} className="rounded-full print:hidden" onClick={share}>
      {copied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
      {copied ? "Link copied" : label}
    </Button>
  );
}
