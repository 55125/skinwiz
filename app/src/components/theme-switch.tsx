"use client";

import { useId, useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { currentTheme, setTheme, subscribeTheme, type ThemeChoice } from "@/lib/theme";
import { cn } from "@/lib/utils";

const OPTIONS: { value: ThemeChoice; label: string; Icon: typeof Sun }[] = [
  { value: "system", label: "Auto", Icon: Monitor },
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
];

// Auto / Light / Dark, as real radio buttons so arrow keys move between them.
// Lives at the bottom of the My skin menu (desktop and phone).
export function ThemeSwitch({ className }: { className?: string }) {
  const name = useId();
  const theme = useSyncExternalStore(subscribeTheme, currentTheme, () => "system" as ThemeChoice);
  return (
    <fieldset className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-2", className)}>
      <legend className="sr-only">Appearance</legend>
      <span aria-hidden className="text-sm font-medium">
        Appearance
      </span>
      <div className="flex grow rounded-full border bg-muted p-0.5">
        {OPTIONS.map(({ value, label, Icon }) => (
          <label
            key={value}
            title={value === "system" ? "Match this device's setting" : `${label} mode`}
            className={cn(
              "flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-full px-2.5 py-1 text-xs transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-ring",
              theme === value
                ? "bg-background font-medium text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <input
              type="radio"
              name={name}
              value={value}
              checked={theme === value}
              onChange={() => setTheme(value)}
              className="sr-only"
            />
            <Icon className="h-3.5 w-3.5" aria-hidden />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
