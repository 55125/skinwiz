"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, MessageSquare, Search, UserRound, X } from "lucide-react";
import { SearchBar } from "@/components/search-bar";
import { ThemeSwitch } from "@/components/theme-switch";
import { cn } from "@/lib/utils";
import {
  CARE_ITEMS,
  INGREDIENT_ITEMS,
  MAKEUP_ITEMS,
  MY_SKIN_ITEMS,
  PRODUCT_FOOTER_ITEMS,
  PRODUCT_PREFIXES,
  RX_ITEMS,
  isActive,
  type NavItem,
} from "@/lib/nav";

// The whole site is a few places: what you're treating (Concerns), what a
// product is (Products: cleansers, serums, shampoo... and brands), what's in
// it (Ingredients), what a dermatologist might prescribe (Prescriptions,
// only while FEATURE_RX_CATALOG is on), what others use (Routines), and your
// own stuff (My skin, which also holds the Auto/Light/Dark switch). Clinician pages sit apart as one small link.
// Feedback sits in the top bar (and at the top of the phone menu) so it's
// always one tap away; the link carries the current page along.

type Concern = { id: string; name: string };

function concernItems(concerns: Concern[]): NavItem[] {
  return [
    ...concerns.map((c) => ({ href: `/concern/${c.id}`, label: c.name })),
    { href: "/browse", label: "All products", hint: "Filter the full catalog", divider: true },
    { href: "/same", label: "Store-brand equivalents", hint: "Same active, same strength, lower price" },
  ];
}

function feedbackHref(pathname: string) {
  return pathname === "/feedback" ? "/feedback" : `/feedback?from=${encodeURIComponent(pathname)}`;
}

const CONCERN_PREFIXES = ["/concern", "/browse", "/product", "/same"];
const RX_PREFIXES = ["/rx"];

// Closes on an outside click or Escape. With a returnFocus button, Escape
// also puts focus back on it, so a keyboard user isn't left on a link that
// just disappeared.
function useDismiss(
  open: boolean,
  close: () => void,
  ref: React.RefObject<HTMLElement | null>,
  returnFocus?: React.RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      returnFocus?.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close, ref, returnFocus]);
}

function MenuLink({
  item,
  pathname,
  onClick,
  className,
}: {
  item: NavItem;
  pathname: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <Link
      href={item.href}
      onClick={onClick}
      aria-current={isActive(pathname, item.href, item.exact) ? "page" : undefined}
      className={cn("block rounded-xl px-3 py-2 transition-colors hover:bg-muted aria-[current=page]:bg-brand-soft", className)}
    >
      <span className="block text-sm font-medium">{item.label}</span>
      {item.hint && <span className="block text-xs text-muted-foreground">{item.hint}</span>}
    </Link>
  );
}

function GroupHeading({ children }: { children: React.ReactNode }) {
  return <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{children}</p>;
}

// Products, grouped: everyday care types on the left, Makeup and
// Prescriptions as their own labeled groups on the right, then the hub and
// brands across the bottom.
function ProductsPanel({ pathname, rx, close }: { pathname: string; rx: boolean; close: () => void }) {
  const link = (item: NavItem) => <MenuLink key={item.href} item={item} pathname={pathname} onClick={close} />;
  return (
    <>
      <div className="grid grid-cols-[3fr_2fr] gap-x-1">
        <div>
          <GroupHeading>Skin, hair &amp; body</GroupHeading>
          <div className="grid grid-cols-2 gap-x-1">{CARE_ITEMS.map(link)}</div>
        </div>
        <div className="border-l pl-1">
          <GroupHeading>Makeup</GroupHeading>
          {MAKEUP_ITEMS.map(link)}
          {rx && (
            <>
              <GroupHeading>Prescriptions</GroupHeading>
              {RX_ITEMS.map(link)}
            </>
          )}
        </div>
      </div>
      <div className="mt-1 grid grid-cols-2 gap-x-1 border-t pt-1">{PRODUCT_FOOTER_ITEMS.map(link)}</div>
    </>
  );
}

function NavMenu({
  label,
  items,
  active,
  pathname,
  columns,
  icon,
  footer,
  align = "left",
  panel,
}: {
  label: string;
  items?: NavItem[];
  active: boolean;
  pathname: string;
  columns?: number;
  icon?: React.ReactNode;
  footer?: React.ReactNode;
  align?: "left" | "right";
  // A custom dropdown body (the grouped Products menu) instead of a flat list.
  panel?: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useDismiss(open, () => setOpen(false), ref, buttonRef);
  return (
    <div ref={ref} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex items-center gap-1.5 rounded-full px-2.5 py-1.5 transition-colors xl:px-3",
          active || open
            ? "bg-brand-soft font-medium text-brand-foreground"
            : "text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        {icon}
        {label}
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div
          className={cn(
            "absolute top-full z-30 mt-2 rounded-2xl border bg-popover p-1.5 shadow-xl shadow-foreground/5",
            align === "right" ? "right-0" : "left-0",
            panel ? "w-[42rem]" : columns === 2 ? "grid w-[30rem] grid-cols-2 gap-x-1" : "w-72",
          )}
        >
          {panel
            ? panel(() => setOpen(false))
            : items?.map((item) => (
                <MenuLink
                  key={item.href}
                  item={item}
                  pathname={pathname}
                  onClick={() => setOpen(false)}
                  className={cn(
                    // Rows with a hint (All products...) span the full width under the grid.
                    columns === 2 && item.hint && "col-span-2",
                    item.divider && "mt-1 rounded-t-none border-t pt-2.5",
                  )}
                />
              ))}
          {footer && <div className="mt-1 border-t px-3 pb-1.5 pt-2.5">{footer}</div>}
        </div>
      )}
    </div>
  );
}

// Phones get a search icon in the header instead of the md+ search pill, so a
// search is one tap away without opening the menu.
function PhoneSearch({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    ref.current?.querySelector<HTMLInputElement>("input[name=q]")?.focus();
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    // While suggestions show, Escape closes them (the search bar handles
    // that); otherwise it closes the bar and puts focus back on the icon.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || ref.current?.querySelector("[role=listbox]")) return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className="-mr-2 ml-auto md:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-label={open ? "Close search" : "Search"}
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 w-9 items-center justify-center rounded-full border transition-colors hover:bg-muted"
      >
        {open ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-30 border-b bg-background px-4 py-3 shadow-xl shadow-foreground/5">
          <SearchBar compact />
        </div>
      )}
    </div>
  );
}

function MobileMenu({ pathname, concerns, showSearch, rx }: { pathname: string; concerns: Concern[]; showSearch: boolean; rx: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useDismiss(open, () => setOpen(false), ref, buttonRef);
  // Close on navigation (a search submit or suggestion doesn't pass through our links).
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }
  const link = (item: NavItem) => (
    <Link
      key={item.href}
      href={item.href}
      onClick={() => setOpen(false)}
      aria-current={isActive(pathname, item.href, item.exact) ? "page" : undefined}
      className="rounded-xl px-3 py-2 text-[15px] transition-colors hover:bg-muted aria-[current=page]:bg-brand-soft aria-[current=page]:font-medium aria-[current=page]:text-brand-foreground"
    >
      {item.label}
    </Link>
  );
  const heading = (text: string) => (
    <p className="mt-4 px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{text}</p>
  );
  return (
    <div ref={ref} className="lg:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 w-9 items-center justify-center rounded-full border transition-colors hover:bg-muted"
      >
        {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-30 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b bg-background px-4 pb-6 pt-3 shadow-xl shadow-foreground/5">
          {showSearch && (
            <div className="pb-1 md:hidden">
              <SearchBar compact />
            </div>
          )}
          <nav className="flex flex-col">
            <Link
              href={feedbackHref(pathname)}
              onClick={() => setOpen(false)}
              aria-current={pathname === "/feedback" ? "page" : undefined}
              className="mt-2 flex items-center gap-2 rounded-xl border px-3 py-2 text-[15px] font-medium transition-colors hover:bg-muted aria-[current=page]:bg-brand-soft"
            >
              <MessageSquare className="h-4 w-4 text-brand" />
              Send feedback
            </Link>
            {heading("My skin")}
            <div className="grid grid-cols-2">{MY_SKIN_ITEMS.map(link)}</div>
            <ThemeSwitch className="px-3 py-2" />
            {heading("Concerns")}
            <div className="grid grid-cols-2">{concernItems(concerns).map(link)}</div>
            {heading("Products")}
            <div className="grid grid-cols-2">{[...CARE_ITEMS, ...PRODUCT_FOOTER_ITEMS].map(link)}</div>
            {heading("Makeup")}
            <div className="grid grid-cols-2">{MAKEUP_ITEMS.map(link)}</div>
            {rx && (
              <>
                {heading("Prescriptions")}
                <div className="grid grid-cols-1">{RX_ITEMS.map(link)}</div>
              </>
            )}
            {heading("Ingredients")}
            <div className="grid grid-cols-2">{INGREDIENT_ITEMS.map(link)}</div>
            <div className="mt-4 border-t pt-3" />
            {link({ href: "/routines", label: "Community routines" })}
            {link({ href: "/clinic-tools", label: "For clinicians" })}
            {link({ href: "/about", label: "About" })}
          </nav>
        </div>
      )}
    </div>
  );
}

export function SiteNav({ concerns, rx = false }: { concerns: Concern[]; rx?: boolean }) {
  const pathname = usePathname();
  // Home and Search already have a big search box of their own.
  const showSearch = pathname !== "/" && pathname !== "/search";
  const pill = (href: string, label: string, active: boolean, extra?: string) => (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "shrink-0 rounded-full px-2.5 py-1.5 transition-colors xl:px-3",
        active ? "bg-brand-soft font-medium text-brand-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
        extra,
      )}
    >
      {label}
    </Link>
  );
  return (
    <>
      {showSearch && (
        <div className="hidden min-w-0 max-w-xs flex-1 md:block">
          <SearchBar compact />
        </div>
      )}
      <nav className="hidden shrink-0 items-center gap-0.5 text-sm lg:flex xl:gap-1">
        <NavMenu
          label="Concerns"
          items={concernItems(concerns)}
          columns={2}
          pathname={pathname}
          active={CONCERN_PREFIXES.some((p) => isActive(pathname, p))}
        />
        <NavMenu
          label="Products"
          panel={(close) => <ProductsPanel pathname={pathname} rx={rx} close={close} />}
          pathname={pathname}
          active={PRODUCT_PREFIXES.some((p) => isActive(pathname, p))}
        />
        <NavMenu
          label="Ingredients"
          items={INGREDIENT_ITEMS}
          pathname={pathname}
          active={[...INGREDIENT_ITEMS.map((i) => i.href), "/ingredient", "/guide"].some((h) => isActive(pathname, h))}
        />
        {rx && (
          <NavMenu label="Prescriptions" items={RX_ITEMS} pathname={pathname} active={RX_PREFIXES.some((p) => isActive(pathname, p))} />
        )}
        {pill("/routines", "Routines", isActive(pathname, "/routines"))}
        {pill(
          "/clinic-tools",
          "For clinicians",
          ["/for-clinicians", "/clinic-tools", "/clinicians"].some((h) => isActive(pathname, h)),
        )}
        <Link
          href={feedbackHref(pathname)}
          aria-current={pathname === "/feedback" ? "page" : undefined}
          title="Send feedback"
          className={cn(
            // Icon-only (tooltip + screen-reader label) below 1440px, where a
            // worded pill would squeeze the search box away; the word shows
            // once the header (max-w-7xl) has room for it.
            "flex shrink-0 items-center gap-1.5 rounded-full border p-2 transition-colors min-[1440px]:px-3 min-[1440px]:py-1.5",
            pathname === "/feedback"
              ? "border-brand bg-brand-soft font-medium text-brand-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only min-[1440px]:not-sr-only">Feedback</span>
        </Link>
        <div className="ml-1">
          <NavMenu
            label="My skin"
            icon={<UserRound className="h-4 w-4" />}
            items={MY_SKIN_ITEMS}
            pathname={pathname}
            align="right"
            footer={<ThemeSwitch />}
            active={[...MY_SKIN_ITEMS.map((i) => i.href), "/account"].some((h) => isActive(pathname, h))}
          />
        </div>
      </nav>
      {showSearch && <PhoneSearch pathname={pathname} />}
      <MobileMenu pathname={pathname} concerns={concerns} showSearch={showSearch} rx={rx} />
    </>
  );
}
