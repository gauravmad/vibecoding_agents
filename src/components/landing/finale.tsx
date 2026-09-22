"use client";

import * as React from "react";
import { CheckIcon, CopyIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { AuthCta } from "@/components/auth/auth-cta";
import { ChatMark } from "@/components/chat/chat-mark";

/*
 * The last screen. The story ended with an agent building inside the rules, so the close
 * speaks to that agent's owner: it is ready, give it a CTO.
 *
 * Two ways forward, side by side. The account button for the plan, and the one command anyone
 * can run tonight without an account — `doctor` needs no token, and mesa-ai-cto is on npm — so
 * a reader who is not ready to sign up still leaves with something that works.
 *
 * Its own light rather than the hero's shader: DarkVeil renders every frame whether or not it
 * is on screen, and a second WebGL canvas would cost the whole page for one section.
 */

const COMMAND = "npx mesa-ai-cto doctor";

export function Finale({ signedIn, buttonClassName }: { signedIn: boolean; buttonClassName: string }) {
  return (
    <section className="vc-noise relative isolate grid min-h-[92svh] place-items-center overflow-hidden border-t border-border">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute top-[18%] left-1/2 size-[44rem] -translate-x-[70%] rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--brand)_34%,transparent),transparent_62%)] blur-3xl" />
        <div className="absolute top-[30%] left-1/2 size-[38rem] -translate-x-[20%] rounded-full bg-[radial-gradient(circle,oklch(0.6_0.2_295/28%),transparent_62%)] blur-3xl" />
        <div className="vc-grid-bg absolute inset-0 mask-[radial-gradient(ellipse_55%_50%_at_50%_50%,#000_10%,transparent_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-background to-transparent" />
      </div>

      <div className="lp-product relative mx-auto flex w-full max-w-4xl flex-col items-center px-5 py-28 text-center">
        <ChatMark thinking className="size-16 [&_svg]:size-8" />

        <h2 className="mt-10 font-heading text-[clamp(2.5rem,6.4vw,4.6rem)] leading-[1.02] font-semibold tracking-[-0.035em] text-balance">
          Your agent is ready.
          <br />
          <span className="vc-grad-text">Give it a CTO.</span>
        </h2>

        <p className="mt-6 max-w-lg text-[15.5px] leading-relaxed text-muted-foreground md:text-[17px]">
          Describe your idea tonight. Read the plan, install the project, and let your agent build
          on a foundation that says no.
        </p>

        <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row">
          <AuthCta signedIn={signedIn} className={buttonClassName}>
            {signedIn ? "Go to dashboard" : "Get started"}
          </AuthCta>
          <CopyCommand />
        </div>
        <p className="mt-4 text-[12.5px] text-muted-foreground">
          Not ready to sign up? <span className="font-mono text-[12px] text-foreground/80">doctor</span> checks
          your machine in seconds, no account needed.
        </p>
      </div>
    </section>
  );
}

function CopyCommand() {
  const [copied, setCopied] = React.useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(COMMAND);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard can be refused (an insecure origin, a denied permission); the command is on
      // screen to be selected by hand, so there is nothing further to do.
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Copied" : `Copy ${COMMAND}`}
      className="group inline-flex h-12 cursor-pointer items-center gap-3 rounded-full border border-[oklch(1_0_0/14%)] bg-[oklch(0.13_0.01_262/80%)] pr-2 pl-5 font-mono text-[13.5px] backdrop-blur transition-colors hover:border-brand/50"
    >
      <span>
        <span className="text-brand">$</span> {COMMAND}
      </span>
      <span
        className={cn(
          "grid size-8 place-items-center rounded-full transition-colors",
          copied ? "bg-emerald-500/20 text-emerald-300" : "bg-secondary text-muted-foreground group-hover:text-foreground"
        )}
      >
        {copied ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
      </span>
    </button>
  );
}
