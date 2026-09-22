"use client";

import * as React from "react";
import Link from "next/link";
import { FileTextIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import type { ChatSessionDetail } from "@/lib/chat/api";
import { routes } from "@/lib/routes";
import { PlanCard, PlanOffer, PlanReadyBanner } from "@/components/chat/plan-card";
import { InstallFab } from "@/components/chat/install-fab";
import { ChatComposer } from "@/components/chat/chat-composer";
import { ChatEmptyState } from "@/components/chat/chat-empty-state";
import { SessionMenu } from "@/components/chat/session-menu";
import { useChatSession } from "@/lib/chat/use-chat-session";
import { useSessionActions } from "@/lib/chat/use-session-actions";
import { Transcript } from "@/components/chat/session/transcript";
import { Composer } from "@/components/chat/session/composer";
import { ModeChips } from "@/components/chat/session/mode-chips";
import { ResearchCard } from "@/components/chat/session/research-card";
import { useViewAs } from "@/components/playbook/view-as-provider";

/**
 * The live conversation.
 *
 * The server renders the transcript so a reload is instant and complete; this component owns
 * everything from the moment the founder types. It talks to `/api/chat/[sessionId]/messages`,
 * never to the Express API directly — the access token lives server-side and must stay there.
 */

export function ChatSessionView({ session }: { session: ChatSessionDetail }) {
  const { viewing } = useViewAs();
  const {
    turns,
    plan,
    planJustLanded,
    planUpdate,
    offered,
    planBusy,
    planError,
    planMissing,
    input,
    setInput,
    busy,
    awaitingReply,
    empty,
    error,
    send,
    stop,
    writePlan,
    dismissOffer,
    modes,
    setMode,
    research,
  } = useChatSession(session);

  // Once this session is gone (archived or deleted from its own menu), there is nothing left
  // to render here — send the founder back to the session index instead.
  const sessionActions = useSessionActions({ redirectTo: routes.plan });

  /*
   * Two composers, deliberately. The empty state's hero variant is a centred, oversized
   * invitation with its own layout, and is out of scope here; the docked one under a live
   * transcript is what moves to PromptInput.
   */
  const composer = empty ? (
    // `bare`: the empty state supplies the card, so that its header strip and this composer
    // sit inside one border. The chips go in the card's own toolbar row rather than floating
    // under it — still ahead of the first message, so the founder chooses before they send.
    <div className="flex flex-col">
      <ChatComposer
        value={input}
        onChange={setInput}
        onSend={() => void send(input)}
        onStop={stop}
        busy={busy}
        variant="bare"
        autoFocus
      />
      <div className="flex justify-start px-2.5 pb-2.5">
        <ModeChips modes={modes} onChange={setMode} disabled={busy || viewing} />
      </div>
    </div>
  ) : (
    <Composer
      value={input}
      onValueChange={setInput}
      onSubmit={(next) => void send(next)}
      onStop={stop}
      busy={busy}
      modes={modes}
      onModeChange={setMode}
    />
  );

  const planBlock = plan && (
    <div className="flex flex-col gap-3 pt-2">
      {planJustLanded && <PlanReadyBanner />}
      <PlanCard plan={plan} sessionId={session.id} />

      {/*
        A plan used to be permanent — extracted once and never re-derived, so a founder who
        kept negotiating afterwards was arguing with a document that could not change. Now
        that writing one is an explicit act, rewriting is the same act performed again, and
        the guard against a passing remark rewriting the plan is that nothing rewrites it
        without this click.
      */}
      <div className="flex flex-wrap items-center gap-2 px-1">
        <span className="text-[12px] text-muted-foreground">
          Changed the scope since this was written?
        </span>
        <button
          type="button"
          onClick={() => void writePlan()}
          disabled={planBusy || busy}
          className="text-[12px] font-medium text-primary transition-opacity hover:opacity-80 disabled:opacity-50"
        >
          {planBusy ? "Rewriting…" : "Rewrite it from the conversation"}
        </button>
      </div>
      {planError && (
        <p role="alert" className="px-1 text-[12px] text-destructive">
          {planError}
        </p>
      )}

      {/*
        The conversation changed the plan, and a new revision was written for it. Said once, at
        the bottom of the card, and replaced rather than accumulated — the founder needs to know
        the document moved, not to collect a list of every time it did.
      */}
      {planUpdate && (
        <div className="px-1">
          <Link
            href={routes.planDocument(session.id)}
            className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-[color-mix(in_oklab,var(--nexus-accent)_10%,transparent)] px-2.5 py-1 text-[12px] text-primary transition-colors hover:bg-[color-mix(in_oklab,var(--nexus-accent)_16%,transparent)]"
          >
            <FileTextIcon className="size-3.5" />
            Plan updated · {planUpdate.reason} · v{planUpdate.version}
          </Link>
        </div>
      )}
    </div>
  );

  /*
   * The offer sits where the plan would, and only while there is no plan and nothing is
   * streaming — putting it under a half-written reply would ask the founder to commit to a
   * scope they have not finished reading.
   */
  const offerBlock = !plan && offered && !busy && (
    <div className="pt-2">
      <PlanOffer
        busy={planBusy}
        error={planError}
        missing={planMissing}
        onGenerate={() => void writePlan()}
        onDismiss={dismissOffer}
      />
    </div>
  );

  return (
    // `isolate` so the atmosphere's negative z-index stays inside this column instead of
    // sinking behind the shell and disappearing under the sidebar's own background.
    <div className="relative isolate flex h-full min-h-0 flex-col">
      {/* Decorative only — the conversation reads identically without it. */}
      <div aria-hidden className="chat-glow -z-10" />

      {/*
        The topbar above this view is rendered once by the layout, before any page has a
        session to show — so the session's own title and its actions menu live here instead,
        beside the transcript they belong to.
      */}
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border/60 px-4">
        <h1 className="min-w-0 flex-1 truncate font-heading text-sm font-semibold">
          {session.title}
        </h1>
        <SessionMenu session={session} actions={sessionActions} />
      </div>

      {empty ? (
        <ChatEmptyState composer={composer} onPick={(prompt) => void send(prompt)} disabled={busy} />
      ) : (
        <Transcript turns={turns} busy={busy} awaitingReply={awaitingReply}>
          {planBlock}
          {offerBlock}
        </Transcript>
      )}

      {/*
        Floats above the transcript once a plan exists, so the command stays reachable however
        far back the founder has scrolled. Positioned against this column rather than the
        viewport, so it never overlaps the sidebar.
      */}
      {plan && <InstallFab plan={plan} sessionId={session.id} className="bottom-24 md:bottom-28" />}

      {!empty && (
        <div className="shrink-0 border-t border-border/70 bg-background/70 px-4 py-3 backdrop-blur md:px-6">
          <div className="mx-auto w-full max-w-5xl">
            {/*
              The run itself, before there is any assistant turn to hang it off of: research is
              two requests, and the founder's plan-and-progress arrives ahead of the turn that
              will eventually carry the synthesised answer. Once that turn lands, its own
              `turn.research` card (in `transcript.tsx`) takes over and this one stops rendering
              — `research.done` flips true in the same event that lets the second request start.
            */}
            {research && !research.done && <ResearchCard research={research} />}

            {error && (
              <p
                role="alert"
                className="mb-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[12.5px] text-destructive"
              >
                {error}
              </p>
            )}

            {composer}
          </div>
        </div>
      )}

      {empty && error && (
        <div className="shrink-0 px-4 pb-4 md:px-6">
          <p
            role="alert"
            className="mx-auto max-w-2xl rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-center text-[12.5px] text-destructive"
          >
            {error}
          </p>
        </div>
      )}
    </div>
  );
}
