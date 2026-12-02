import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { listBrands } from "@/lib/catalog-index";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Brands A to Z",
  description: "Every skincare, hair care and makeup brand we list, with full ingredient lists for each product.",
  alternates: { canonical: "/brands" },
};

function letterOf(name: string) {
  const c = name.normalize("NFD").charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : "#";
}

export default function BrandsPage() {
  const brands = listBrands();
  const byLetter = new Map<string, typeof brands>();
  for (const b of brands) {
    const l = letterOf(b.name);
    byLetter.set(l, [...(byLetter.get(l) ?? []), b]);
  }
  const letters = [...byLetter.keys()].sort((a, b) => (a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b)));
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <PageHeader eyebrow="Products" title="Brands A to Z" description={`${brands.length.toLocaleString()} brands with at least three products each.`} />
      <nav aria-label="Jump to letter" className="flex flex-wrap gap-1 text-sm">
        {letters.map((l) => (
          <a key={l} href={`#l-${l}`} className="flex h-8 w-8 items-center justify-center rounded-full border hover:bg-muted">
            {l}
          </a>
        ))}
      </nav>
      {letters.map((l) => (
        <section key={l} id={`l-${l}`} className="scroll-mt-24 space-y-2">
          <h2 className="text-lg font-semibold">{l}</h2>
          <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-4">
            {byLetter.get(l)!.map((b) => (
              <li key={b.slug}>
                <Link href={`/brand/${b.slug}`} className="flex justify-between gap-2 rounded-lg px-2 py-1 text-sm hover:bg-muted">
                  <span className="truncate">{b.name}</span>
                  <span className="tabular-nums text-muted-foreground">{b.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
