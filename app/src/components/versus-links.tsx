import Link from "next/link";
import { Scale } from "lucide-react";
import { versusPairsFor, versusTitle } from "@/lib/versus";
import { comboPairsFor, comboTitle } from "@/lib/combos";
import { comboPairResolves, versusPairResolves } from "@/lib/versus-facts";

// "Compared with" links to the hand-picked /vs and /can-i-use pages that
// include this product or one of these ingredients. Renders nothing when
// there are none.
export function VersusLinks({ productId, ingredientIds = [], limit = 4 }: { productId?: string; ingredientIds?: string[]; limit?: number }) {
  const links = [
    ...(productId ? [...versusPairsFor("product", productId), ...versusPairsFor("store", productId)] : []),
    ...ingredientIds.flatMap((id) => [...versusPairsFor("ingredient", id), ...versusPairsFor("rx", `ing:${id}`)]),
  ]
    .filter(versusPairResolves)
    .map((p) => ({ href: `/vs/${p.slug}`, label: versusTitle(p) }));
  const combos = ingredientIds
    .flatMap((id) => comboPairsFor(id))
    .filter(comboPairResolves)
    .map((p) => ({ href: `/can-i-use/${p.slug}`, label: comboTitle(p) }));
  // Leave room for a couple of pairing questions after the comparisons.
  const all = [...links.slice(0, Math.max(limit - 2, 2)), ...combos, ...links];
  const unique = [...new Map(all.map((l) => [l.href, l])).values()].slice(0, limit);
  if (unique.length === 0) return null;
  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <Scale className="h-4 w-4 text-brand" />
        Deciding between options?
      </h2>
      <ul className="flex flex-wrap gap-2 text-sm">
        {unique.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="inline-block rounded-full border px-3 py-1 hover:bg-muted">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
