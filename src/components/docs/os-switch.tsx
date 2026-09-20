"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { AppleLogo, WindowsLogo } from "@/components/docs/agent-logos";
import {
  OPERATING_SYSTEMS,
  OS_LABEL,
  OS_STORAGE_KEY,
  type OperatingSystem,
} from "@/lib/docs/os";

/**
 * The macOS / Windows switch.
 *
 * It sets an attribute on <html> and nothing else. The commands on the page are all
 * rendered, both forms, and hidden by CSS keyed off that attribute — see the `.os-macos` /
 * `.os-windows` rules in globals.css for why this is not a React ternary.
 *
 * So the state this component holds is not what the page renders from. It exists only to
 * keep `aria-checked` honest, and it is deliberately initialised to the same value the
 * server renders, so hydration matches.
 */

function setOs(os: OperatingSystem) {
  document.documentElement.dataset.os = os;
  try {
    window.localStorage.setItem(OS_STORAGE_KEY, os);
  } catch {
    // Private browsing, or storage denied. The attribute is already set, so the switch
    // works for this visit and simply forgets by the next one — which is a smaller
    // failure than refusing to switch at all.
  }
}

const ICONS: Record<OperatingSystem, typeof AppleLogo> = {
  macos: AppleLogo,
  windows: WindowsLogo,
};

export function OsSwitch({ className }: { className?: string }) {
  /*
   * "macos" matches the CSS fallback for an unset attribute, so the first client render
   * agrees with the server's HTML. The effect below corrects it on the frame after
   * hydration — before any human can read it, and long before one can click.
   */
  const [os, setOsState] = React.useState<OperatingSystem>("macos");

  React.useEffect(() => {
    /*
     * The blocking script has already run on a full page load. On a client-side navigation
     * into this page it has not, so this also has to be able to set the attribute itself
     * rather than only read it.
     */
    const script = (
      window as Window & { __mesaResolveOs?: () => OperatingSystem }
    ).__mesaResolveOs;

    const resolved = script?.() ?? "macos";
    document.documentElement.dataset.os = resolved;
    setOsState(resolved);
  }, []);

  function choose(next: OperatingSystem) {
    setOs(next);
    setOsState(next);
  }

  return (
    <div
      role="radiogroup"
      aria-label="Operating system"
      className={cn(
        "relative isolate inline-grid h-9 grid-cols-2 items-center rounded-full border border-border bg-background/70 p-1",
        className,
      )}
    >
      {/* Positioned by CSS, not by React — see globals.css. Half the track, so a
          translateX(100%) lands it exactly over the second option. */}
      <span
        aria-hidden
        className={cn(
          "os-switch-indicator pointer-events-none absolute top-1 bottom-1 left-1 -z-10 w-[calc(50%-0.25rem)] rounded-full",
          "bg-linear-to-b from-[color-mix(in_oklab,var(--primary)_88%,white)] to-[color-mix(in_oklab,var(--primary)_88%,black)]",
          "shadow-[0_1px_2px_0_oklch(0_0_0/0.35),inset_0_1px_0_0_oklch(1_0_0/0.18)]",
          "transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
          "motion-reduce:transition-none",
        )}
      />

      {OPERATING_SYSTEMS.map((value) => {
        const Icon = ICONS[value];
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={os === value}
            data-os-option={value}
            onClick={() => choose(value)}
            className={cn(
              "relative z-10 inline-flex h-7 items-center justify-center gap-1.5 rounded-full px-3.5",
              "text-[12.5px] font-medium whitespace-nowrap",
              /* NO text colour utility here — deliberately. The selected/unselected/hover
                 colours are owned by the `[data-os-option]` rules in globals.css, and a
                 utility would sit in a later layer and override all of them. */
              "transition-colors",
              "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            )}
          >
            <Icon className="size-3 shrink-0" />
            {OS_LABEL[value]}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Resolves the reader's OS and applies it before the first paint.
 *
 * Rendered by the server component, so the browser parses and runs it while the page is
 * still being built — the attribute is on <html> before any command is painted. Without
 * this, a Windows reader sees `brew install node@22` for however long hydration takes and
 * then watches it change, on the one page where showing the wrong command is the whole
 * failure mode.
 *
 * It also parks the resolver on `window` so the switch's effect can reuse it after a
 * client-side navigation, when this script does not run again.
 *
 * Minified by hand rather than by a build step: it is inlined into the document on every
 * request, and it has to stay small enough that blocking on it is free.
 *
 * The `dangerouslySetInnerHTML` carries no input. Every character is a literal in this
 * file bar the storage key, which is a module constant passed through JSON.stringify — no
 * request data, no props, nothing a visitor can reach. It is the only way to emit a script
 * that runs before paint; a <Script> with a strategy still runs after the first frame.
 */
export function OsScript() {
  const source = `(function(){function r(){try{var s=localStorage.getItem(${JSON.stringify(
    OS_STORAGE_KEY,
  )});if(s==="macos"||s==="windows")return s}catch(e){}var n=navigator,p=(n.userAgentData&&n.userAgentData.platform)||n.platform||n.userAgent||"";return /win/i.test(p)?"windows":"macos"}window.__mesaResolveOs=r;document.documentElement.dataset.os=r()})()`;

  return <script dangerouslySetInnerHTML={{ __html: source }} />;
}
