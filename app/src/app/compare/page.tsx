import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { ComparePicker } from "@/components/compare-picker";
import { ProductComparison, loadComparable } from "@/components/product-comparison";

export const metadata: Metadata = {
  title: "Compare products",
  description: "Put two products side by side: ingredients they share, what's unique to each, and which ingredient-based filters each one passes.",
  robots: { index: false },
};

type Search = { a?: string; b?: string };

export default async function ComparePage({ searchParams }: { searchParams: Promise<Search> }) {
  const { a: aId, b: bId } = await searchParams;
  const A = loadComparable(aId);
  const B = loadComparable(bId);
  const pick = (x: ReturnType<typeof loadComparable>) =>
    x ? { id: x.product.id, brandName: x.product.brandName, manufacturer: x.product.manufacturer } : null;

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10">
      <PageHeader
        eyebrow="Tool"
        title="Compare products"
        description="Two products side by side: what they share, what's unique to each, and which ingredient-based filters each passes."
      />
      <ComparePicker key={`${aId}|${bId}`} initialA={pick(A)} initialB={pick(B)} />

      {A && B && <ProductComparison A={A} B={B} />}
      {(aId || bId) && (!A || !B) && (
        <p className="text-sm text-muted-foreground">Pick two products above to compare them.</p>
      )}
      <p className="text-sm text-muted-foreground">
        Looking for a quick answer?{" "}
        <Link href="/vs" className="font-medium text-brand hover:underline">
          See our side-by-side comparisons
        </Link>
        , like benzoyl peroxide vs salicylic acid or Nizoral vs Head &amp; Shoulders.
      </p>
    </div>
  );
}
