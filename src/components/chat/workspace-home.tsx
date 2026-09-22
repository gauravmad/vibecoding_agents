"use client";

import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import {
  LayersIcon,
  RocketIcon,
  ScissorsIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import DarkVeil from "@/components/animated/dark-veil";
import { useRouter } from "next/navigation";

import { startSession, sessionHref } from "@/lib/chat/start-session";
import type { ChatStats } from "@/lib/chat/api";
import { ChatComposer } from "@/components/chat/chat-composer";
import { Sparkle } from "@/components/chat/workspace-brand";
import { WorkspaceLoaderMark } from "@/components/chat/workspace-loader";
import { useViewAs } from "@/components/playbook/view-as-provider";

/**
 * The workspace home — a direct port of Nexus AI's new-chat view.
 *
 * A wordmark with the sparkle badged on the last word, a greeting, the composer at the focal
 * point under the page's one arc of light, a grid of starters, and a launch transition where the hero
 * clears and the mark takes over as the loading state.
 *
 * The screen is lit from two edges and nowhere else: the shader veil drifting upward out of the
 * top, the accent arc rising from the bottom. It used to carry a hue-shifted veil, a drifting
 * three-blob aurora AND a full-width rise, which between them put blue, violet and pink on one
 * surface and left nothing for the composer to stand out against.
 *
 * The starters are rewritten for THIS product. Nexus asks questions of a database; this scopes
 * a product a founder is about to build, and a starter phrased at the wrong grain is worse than
 * none — it teaches the user the wrong thing to say on their very first turn. So each one opens
 * on a build decision the AI CTO actually settles: what the first version contains, which tier
 * it is, what gets cut, and what replaces the manual process running today.
 */

const STARTERS: { icon: LucideIcon; label: string; question: string }[] = [
  {
    icon: RocketIcon,
    label: "First version",
    question:
      "I want to build the first version of my product. Tell me what to build first and what to leave out.",
  },
  {
    icon: LayersIcon,
    label: "How big",
    question:
      "I do not know how big to build this — a simple site, a proper app, or a full platform. Help me pick the right size.",
  },
  {
    icon: ScissorsIcon,
    label: "Cut the scope",
    question:
      "My feature list has grown enormous. Help me cut it down to a first version I can actually ship.",
  },
  {
    icon: WrenchIcon,
    label: "Manual to product",
    question:
      "I run my business on WhatsApp and spreadsheets today. I want to turn that into a real product.",
  },
];

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function WorkspaceHome({
  firstName,
  stats,
}: {
  firstName: string | null;
  stats: ChatStats | null;
}) {
  const router = useRouter();
  const { viewing } = useViewAs();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [input, setInput] = useState("");

  const rootRef = useRef<HTMLDivElement>(null);
  // Built inside the GSAP context below, played by start(). Null under prefers-reduced-motion,
  // which is the signal to navigate without a transition at all.
  const launchRef = useRef<gsap.core.Timeline | null>(null);
  const loopRef = useRef<gsap.core.Timeline | null>(null);

  /**
   * GSAP entrance.
   *
   * One timeline rather than per-element motion props: the pieces arrive in a deliberate order
   * with overlapping offsets, and expressing that as a sequence is exactly what a timeline is
   * for. `gsap.context` scopes every selector to this subtree and reverts on unmount — which
   * matters, because the route can be left mid-flight the moment a starter is clicked.
   */
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        gsap.set("[data-anim]", { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" });
        return;
      }

      gsap
        .timeline({ defaults: { ease: "power3.out" } })
        // `from` reads the element's computed opacity as the END value, so this fades up to
        // whatever .page-veil sets rather than to 1.
        .from("[data-anim='veil']", { opacity: 0, duration: 1.4 })
        .from(
          "[data-anim='wordmark']",
          { opacity: 0, y: 24, scale: 0.96, filter: "blur(12px)", duration: 1 },
          0.15,
        )
        /*
         * The sparkle lands after the wordmark has resolved, with a slight overshoot, then
         * breathes forever — scale only, no rotation, because a four-point star spinning reads
         * as a loading spinner. The loop lives on the INNER element so the outer one stays free:
         * two tweens fighting over `scale` on one element is how a sparkle ends up stuck
         * mid-pulse.
         */
        .from(
          "[data-anim='sparkle']",
          { opacity: 0, scale: 0.2, duration: 0.9, ease: "back.out(2)" },
          0.6,
        )
        .to(
          "[data-anim='sparkle-pulse']",
          { scale: 1.34, duration: 1.5, ease: "sine.inOut", repeat: -1, yoyo: true },
          ">",
        )
        .from("[data-anim='greeting']", { opacity: 0, y: 14, duration: 0.6 }, 0.55)
        .from("[data-anim='composer']", { opacity: 0, y: 16, duration: 0.6 }, 0.7)
        .from("[data-anim='starter']", { opacity: 0, y: 14, duration: 0.5, stagger: 0.06 }, 0.85)
        .from("[data-anim='footnote']", { opacity: 0, duration: 0.5 }, 1.1);

      /*
       * The launch transition, built paused. Starting a session does not spin a spinner: the
       * hero clears out of the way and the mark takes the centre, so the wait reads as
       * "entering the session" rather than "the page is stuck".
       */
      launchRef.current = gsap
        .timeline({ paused: true, defaults: { ease: "power2.inOut" } })
        .to("[data-anim='wordmark'],[data-anim='greeting'],[data-anim='composer']", {
          opacity: 0,
          y: -18,
          duration: 0.42,
        })
        .to("[data-anim='starter']", { opacity: 0, y: -10, duration: 0.3, stagger: 0.03 }, 0.05)
        .to("[data-anim='footnote']", { opacity: 0, duration: 0.25 }, 0.05)
        .set("[data-launch='root']", { opacity: 1 })
        .to("[data-launch='mark']", { opacity: 1, scale: 1, duration: 0.4 }, ">-0.1");

      loopRef.current = gsap
        .timeline({ paused: true, repeat: -1 })
        .to("[data-launch='mark']", { scale: 1.12, duration: 0.9, ease: "sine.inOut", yoyo: true, repeat: 1 })
        .fromTo(
          "[data-launch='ring-a']",
          { opacity: 0.7, scale: 0.6 },
          { opacity: 0, scale: 1.35, duration: 1.8, ease: "power2.out" },
          0,
        )
        .fromTo(
          "[data-launch='ring-b']",
          { opacity: 0.5, scale: 0.6 },
          { opacity: 0, scale: 1.35, duration: 1.8, ease: "power2.out" },
          0.6,
        );
    }, rootRef);

    return () => ctx.revert();
  }, []);

  /** Plays the launch timeline, resolving once it has handed off to the loop. */
  function playLaunch(): Promise<void> {
    const launch = launchRef.current;
    if (!launch) return Promise.resolve();
    return new Promise<void>((resolve) => {
      launch.eventCallback("onComplete", () => {
        loopRef.current?.play();
        resolve();
      });
      launch.play();
    });
  }

  async function start(question: string) {
    const text = question.trim();
    // Belt-and-braces, matching the disabled attributes below: the backend rejects a
    // startSession() call made with the read-only view-as token anyway, but the UI should
    // never fire the request in the first place while viewing.
    if (text.length === 0 || starting || viewing) return;

    setError(null);
    setStarting(true);

    /*
     * Both, not either: awaiting the request alone cuts the transition off mid-flight when the
     * API answers in 40ms, and awaiting the animation alone would navigate before there is a
     * session to navigate to.
     */
    const [result] = await Promise.all([startSession(), playLaunch()]);

    if (!result.ok) {
      // Wind the transition back rather than stranding the founder on a loading state that
      // will never resolve.
      loopRef.current?.pause(0);
      launchRef.current?.reverse();
      setStarting(false);
      setError(result.message);
      return;
    }

    router.push(sessionHref(result.id, text));
  }

  return (
    <div ref={rootRef} className="relative flex min-h-0 flex-1 overflow-hidden">
      {/*
        Two light sources, top and bottom, and nothing in between.

        The veil is the shader field, drifting upward and masked to nothing before it reaches
        the content. It renders OPAQUE — the shader writes alpha 1 — so it is a background, and
        `.page-veil` is what confines it to the top band and fades it out.

        `tint` rather than `hueShift`: the field is re-coloured from a fixed navy -> blue ->
        purple ramp, which is why no amount of morphing can put a stray hue on the page. The
        old `hueShift={262}` is exactly what was dragging warm patches of the field into pink.
      */}
      <div aria-hidden data-anim="veil" className="page-veil">
        <DarkVeil
          speed={0.28}
          driftSpeed={0.6}
          warpAmount={0.9}
          /* Decorative, masked and heavily faded, so it is shaded at ~a third of the pixels.
             At full resolution this is the most expensive thing on the route by a wide margin. */
          resolutionScale={0.6}
          tint={["#050a1e", "#2563eb", "#8b5cf6"]}
        />
      </div>

      {/* The bottom light: a disc centred below the bottom edge, so what reaches the screen is
          the top half of it. Both this and the veil sit on the frame rather than in the
          scrolling column — light does not slide away with the content. */}
      <span aria-hidden className="page-aura" />
      {/*
        `m-auto` on the column centres it when there is room and yields to the scroll when there
        is not — `items-center` on a scroll container pins the overflow out of reach above the
        scrollport.
      */}
      <div className="relative flex min-h-0 w-full flex-1 overflow-y-auto overscroll-contain px-4 py-8 sm:py-10">
        <div
          className={cn(
            "m-auto flex w-full max-w-2xl flex-col items-center gap-5 sm:gap-6",
            // Nothing here is clickable once the launch has begun; the elements are still on
            // screen for a few hundred milliseconds while they fade, and a second click would
            // start a second session.
            starting && "pointer-events-none",
          )}
        >
          <h1
            data-anim="wordmark"
            className="-mb-2 bg-linear-to-b from-foreground to-foreground/55 bg-clip-text text-center font-heading text-[3.25rem] leading-none font-semibold tracking-tighter text-transparent select-none sm:text-[6rem]"
            style={{ WebkitTextFillColor: "transparent" }}
          >
            AI{" "}
            {/*
              The sparkle is anchored to an inline-block around "CTO" rather than to the <h1>, so
              it follows the glyphs when the wordmark reflows between the two size steps.
              Everything about it is sized in `em` for the same reason.

              The gradient is repeated here, not inherited: `background-clip: text` on the <h1>
              paints into the h1's own background layer, and a `position: relative` child paints
              above it — so "CTO" would come out as transparent text-fill with nothing behind it.
            */}
            <span className="relative inline-block bg-linear-to-b from-foreground to-foreground/55 bg-clip-text">
              CTO
              <span
                aria-hidden
                data-anim="sparkle"
                className="absolute top-[-0.1em] right-[-0.34em] block size-[0.42em] origin-center will-change-transform"
              >
                {/* Two nested spans, each owning one scale: the outer takes the entrance, the
                    inner runs the endless zoom. The glow rides on the inner one so it swells
                    with the pulse — a static halo around a scaling star reads as a bug. */}
                <span
                  data-anim="sparkle-pulse"
                  className="block size-full origin-center"
                  style={{
                    filter:
                      "drop-shadow(0 0 0.5rem color-mix(in oklab, var(--nexus-accent-bright) 80%, transparent)) drop-shadow(0 0 1.5rem color-mix(in oklab, var(--nexus-accent) 45%, transparent))",
                  }}
                >
                  <Sparkle className="size-full" />
                </span>
              </span>
            </span>
          </h1>

          <p
            data-anim="greeting"
            className="text-center font-heading text-base font-medium tracking-tight text-foreground/90 sm:text-xl"
          >
            {greeting()}
            {firstName ? `, ${firstName}` : ""} — what are you{" "}
            <span className="bg-linear-to-r from-(--nexus-grad-from) via-(--nexus-grad-via) to-(--nexus-grad-to) bg-clip-text text-transparent">
              actually building?
            </span>
          </p>

          <div data-anim="composer" className="w-full">
            <ChatComposer
              value={input}
              onChange={setInput}
              onSend={() => void start(input)}
              busy={starting}
              variant="hero"
              placeholder="What do you want to build? Start with what the business does…"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="w-full rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-center text-[12.5px] text-destructive"
            >
              {error}
            </p>
          )}

          <div className="w-full">
            <p
              data-anim="footnote"
              className="mb-2 text-center text-[0.625rem] font-medium tracking-[0.16em] text-muted-foreground uppercase"
            >
              Start with what you are building
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {STARTERS.map(({ icon: Icon, label, question }) => (
                <button
                  key={label}
                  type="button"
                  data-anim="starter"
                  disabled={starting || viewing}
                  onClick={() => void start(question)}
                  /* Hover is a CSS transition, not a motion prop: GSAP owns `transform` on these
                     elements during the entrance, and two libraries writing the same property is
                     how a card ends up stuck mid-animation. */
                  className="nexus-btn-glass group flex flex-col gap-1 rounded-lg border p-2.5 text-left transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
                >
                  <span className="flex items-center gap-1.5 text-[0.5625rem] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                    <Icon className="size-3 text-primary/80 transition-colors group-hover:text-primary" />
                    {label}
                  </span>
                  <span className="line-clamp-2 text-[0.8125rem] leading-snug text-foreground/85">
                    {question}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* The numbers live here rather than as a row of tiles — one line, in the place Nexus
              puts its read-only disclaimer, so the hero stays the subject of the page. */}
          <p data-anim="footnote" className="text-[0.6875rem] text-muted-foreground">
            {stats
              ? `${stats.sessions} session${stats.sessions === 1 ? "" : "s"} · ${stats.plansReady} plan${stats.plansReady === 1 ? "" : "s"} ready · ${stats.messages} message${stats.messages === 1 ? "" : "s"}${stats.currentTier ? ` · Tier ${stats.currentTier}` : ""}`
              : "One question at a time · answer honestly"}
          </p>
        </div>
      </div>

      {/*
        The loading state. Invisible and inert until the launch timeline plays it.
      */}
      <div
        data-launch="root"
        className="pointer-events-none absolute inset-0 grid place-items-center opacity-0"
      >
        <div className="flex flex-col items-center gap-6">
          <WorkspaceLoaderMark />
          {/* Mounted from the start and filled on launch: a role="status" that appears
              already-populated announces nothing — screen readers report changes to a region,
              not its arrival. */}
          <p
            role="status"
            className="text-[0.6875rem] font-medium tracking-[0.18em] text-muted-foreground uppercase"
          >
            {starting ? "Opening session" : ""}
          </p>
        </div>
      </div>
    </div>
  );
}
