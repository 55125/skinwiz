import { Badge } from "@/components/ui/badge";
import { REGULATORY_KIND_LABEL, type RegulatoryKind } from "@/lib/product-types";

// Drug vs cosmetic, on every product card and page. Neutral colors on
// purpose: neither is "better", they're held to different rules. The title
// says what the difference means.
const CLASS: Record<RegulatoryKind, string> = {
  rx: "border-indigo-300 text-indigo-700 dark:border-indigo-800 dark:text-indigo-300",
  "otc-drug": "border-teal-300 text-teal-800 dark:border-teal-800 dark:text-teal-300",
  cosmetic: "border-stone-300 text-stone-700 dark:border-stone-700 dark:text-stone-300",
};

export function KindBadge({ kind }: { kind: RegulatoryKind }) {
  const { label, title } = REGULATORY_KIND_LABEL[kind];
  return (
    <Badge variant="outline" className={CLASS[kind]} title={title}>
      {label}
    </Badge>
  );
}
