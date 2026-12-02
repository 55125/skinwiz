// Shared navigation map: the header, mobile menu, footer and My skin tabs all
// read from here so the site follows one structure everywhere.

import { PRODUCT_TYPES } from "@/lib/product-types";

export type NavItem = { href: string; label: string; hint?: string; divider?: boolean; exact?: boolean };

export const INGREDIENT_ITEMS: NavItem[] = [
  { href: "/ingredients", label: "Ingredient library", hint: "Every ingredient, with the products that use it" },
  { href: "/check", label: "Check an ingredient list", hint: "Paste any label and see what it contains" },
  { href: "/allergens", label: "Allergen guide", hint: "Contact allergens under all their label names" },
  { href: "/compare", label: "Compare products", hint: "Two products side by side" },
  { href: "/reactions", label: "Reaction Detective", hint: "Which ingredient caused my reaction?" },
];

// What a product is (cleanser, serum, shampoo...), for every product
// including the cosmetics no concern page lists. lib/product-types.ts.
export const PRODUCT_ITEMS: NavItem[] = [
  ...PRODUCT_TYPES.map((t) => ({ href: `/products/${t.id}`, label: t.label })),
  { href: "/products", label: "All product types", hint: "Drug or cosmetic: what the labels mean", divider: true, exact: true },
  { href: "/brands", label: "Brands A to Z", hint: "Every brand with its products" },
];

export const PRODUCT_PREFIXES = ["/products", "/brands", "/brand"];

// Shown only while FEATURE_RX_CATALOG is on (the header passes the flag in).
export const RX_ITEMS: NavItem[] = [
  { href: "/rx", label: "What a dermatologist might prescribe", hint: "Start here: tools first, the full list one click behind", exact: true },
  { href: "/reactions", label: "Reaction Detective", hint: "Which ingredient caused my reaction?" },
  { href: "/rx/catalog", label: "Every prescription medicine", hint: "Strengths, vehicles and FDA labels" },
];

// The personal pages, shown as tabs on each of them. /shelf redirects to
// /regimen, which holds both the routine and what you own, want, finished.
export const MY_SKIN_ITEMS: NavItem[] = [
  { href: "/profile", label: "Skin profile", hint: "Skin type, concerns, likes" },
  { href: "/regimen", label: "My products", hint: "Morning and night steps, what you own and want" },
  { href: "/avoid", label: "Avoid list", hint: "Ingredients to screen out" },
];

export function isActive(pathname: string, href: string, exact = false) {
  return pathname === href || (!exact && pathname.startsWith(`${href}/`));
}
