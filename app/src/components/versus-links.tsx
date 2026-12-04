import Link from "next/link";
import { Scale } from "lucide-react";
import { versusPairsFor, versusTitle, type VersusPair } from "@/lib/versus";

// "Compared with" links to the hand-picked /vs pages that include this
// product or one of these ingredients. Renders nothing when there are none.
export function VersusLinks({ productId, ingredientIds = [], limit = 4 }: { productId?: string; ingredientIds?: string[]; limit?: number }) {
  const pairs: VersusPair[] = [
    ...(productId ? versusPairsFor("product", productId) : []),
    ...ingredientIds.flatMap((id) => versusPairsFor("ingredient", id)),
  ];
  const unique = [...new Map(pairs.map((p) => [p.slug, p])).values()].slice(0, limit);
  if (unique.length === 0) return null;
  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <Scale className="h-4 w-4 text-brand" />
        Deciding between options?
      </h2>
      <ul className="flex flex-wrap gap-2 text-sm">
        {unique.map((p) => (
          <li key={p.slug}>
            <Link href={`/vs/${p.slug}`} className="inline-block rounded-full border px-3 py-1 hover:bg-muted">
              {versusTitle(p)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
