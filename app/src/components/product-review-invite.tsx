"use client";

import { CopyTextButton } from "@/components/copy-text-button";
import { QrCode } from "@/components/qr-code";
import { useClinicUrl } from "@/components/clinic-code";

// The waiting-room invite's link and QR, tagged with the partner clinic's
// code when this browser has one (lib/clinic-tag.ts).
export function ProductReviewLink({ url }: { url: string }) {
  const tagged = useClinicUrl(url, "qr-review");
  return <p className="break-all text-sm font-medium">{tagged}</p>;
}

export function ProductReviewCopy({ url }: { url: string }) {
  const tagged = useClinicUrl(url, "qr-review");
  return <CopyTextButton text={tagged} label="Copy link for a reminder message" copiedLabel="Link copied" />;
}

export function ProductReviewQr({ url }: { url: string }) {
  const tagged = useClinicUrl(url, "qr-review");
  return <QrCode value={tagged} className="h-40 w-40 rounded-lg border bg-white p-1" title="QR code to list your products" />;
}
