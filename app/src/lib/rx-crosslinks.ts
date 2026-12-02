// OTC <-> prescription cross-links, shown only while FEATURE_RX_CATALOG is
// on. Framing is always "what a dermatologist might prescribe", never a
// recommendation: these are links to the /rx reference pages, not advice.
//
// By active: an OTC product whose active has a stronger prescription form
// (adapalene 0.1% OTC, 0.3% Rx) or a prescription relative in the same job.
// By concern: the prescription group(s) a dermatologist might reach for when
// the OTC options on that concern page haven't worked.

export type RxLink = { label: string; href: string };

const BY_ACTIVE: Record<string, RxLink> = {
  adapalene: { label: "adapalene 0.3% and other prescription retinoids", href: "/rx/catalog?g=retinoid" },
  "retinol-cosmetic": { label: "tretinoin and other prescription retinoids", href: "/rx/catalog?g=retinoid" },
  retinal: { label: "tretinoin and other prescription retinoids", href: "/rx/catalog?g=retinoid" },
  "benzoyl-peroxide": { label: "prescription benzoyl peroxide combinations", href: "/rx/catalog?q=benzoyl" },
  "azelaic-acid": { label: "prescription azelaic acid 15% to 20%", href: "/rx/catalog?q=azelaic" },
  hydrocortisone: { label: "stronger prescription steroids, by potency class", href: "/rx/catalog?g=corticosteroid" },
  ketoconazole: { label: "ketoconazole 2% and other prescription antifungals", href: "/rx/catalog?q=ketoconazole" },
  clotrimazole: { label: "prescription antifungals", href: "/rx/catalog?g=antifungal" },
  "miconazole-nitrate": { label: "prescription antifungals", href: "/rx/catalog?g=antifungal" },
  terbinafine: { label: "prescription antifungals", href: "/rx/catalog?g=antifungal" },
  "selenium-sulfide": { label: "ketoconazole 2% and other prescription antifungals", href: "/rx/catalog?g=antifungal" },
  hydroquinone: { label: "prescription hydroquinone and tretinoin", href: "/rx/catalog?q=hydroquinone" },
};

const BY_CONCERN: Record<string, RxLink> = {
  acne: { label: "prescription retinoids and acne topicals", href: "/rx/catalog?g=retinoid" },
  "dry-skin-eczema": { label: "prescription steroids and non-steroidal creams for eczema", href: "/rx/catalog?g=nonsteroidal" },
  "itch-relief": { label: "prescription steroids, by potency class", href: "/rx/catalog?g=corticosteroid" },
  antifungal: { label: "prescription antifungals", href: "/rx/catalog?g=antifungal" },
  "dandruff-seb-derm": { label: "prescription antifungals and steroids for the scalp", href: "/rx/catalog?g=antifungal" },
  "brightening-texture": { label: "prescription tretinoin and hydroquinone", href: "/rx/catalog?g=retinoid" },
};

/** One link for an OTC product page: the first of its actives with an Rx relative. */
export function rxLinkForActives(activeIds: string[]): RxLink | null {
  for (const id of activeIds) if (BY_ACTIVE[id]) return BY_ACTIVE[id];
  return null;
}

export function rxLinkForConcern(concernId: string): RxLink | null {
  return BY_CONCERN[concernId] ?? null;
}

// The other way: from a prescription group back to the OTC concern page.
const OTC_FOR_GROUP: Record<string, { label: string; href: string }> = {
  retinoid: { label: "OTC acne products, including adapalene 0.1%", href: "/concern/acne" },
  acne: { label: "OTC acne products", href: "/concern/acne" },
  rosacea: { label: "gentle OTC products for redness", href: "/products/moisturizers?kind=cosmetic" },
  corticosteroid: { label: "OTC itch relief, including hydrocortisone 1%", href: "/concern/itch-relief" },
  nonsteroidal: { label: "OTC dry skin and eczema products", href: "/concern/dry-skin-eczema" },
  antifungal: { label: "OTC antifungals", href: "/concern/antifungal" },
};

export function otcLinkForRxGroup(group: string | null | undefined): { label: string; href: string } | null {
  return (group && OTC_FOR_GROUP[group]) || null;
}
