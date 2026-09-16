"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ScaleIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { readSseStream } from "@/lib/chat/sse";
import {
  applyReviewEvent,
  researchEventOutcome,
  reviewCta,
  IDLE_REVIEW,
  type ReviewPhase,
} from "@/lib/chat/review";
import { Markdown } from "@/components/chat/markdown";
import { ResearchCard } from "@/components/chat/session/research-card";

const BUTTON =
  "nexus-btn-glass inline-flex shrink-0 items-center gap-1.5 rounded-full border border-primary/40 px-3 py-1.5 text-[12.5px] font-medium text-primary transition-colors hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-60";

/** What the button says while it is working — the phase itself, never a spinner alone. */
const RUNNING_LABEL: Record<Exclude<ReviewPhase, "idle">, string> = {
  researching: "Researching…",
  writing: "Writing the review…",
  done: "Saved",
};

/**
 * The founder's own CTO, run against the plan on this page.
 *
 * Two requests, because the review cannot fit in one. App Engine cuts a request at 60s and the
 * searches alone can take most of that, so `plan/review` plans and runs up to six grounded
 * searches and answers with a run id, and `plan/review/write` takes that id and streams the
 * written review. Both are route handlers on this app, never the Express API: the backend access
 * token lives server-side and must stay there.
 *
 * What it shows is the work, in order — the same `ResearchCard` the conversation uses while the
 * searches run, then the review's markdown as it is written. Neither is decoration. A founder who
 * is told "reviewing…" for forty seconds has no idea whether anything is happening; a founder
 * watching the questions tick off can already tell whether the review is going to be worth
 * reading. The preview is dropped once the document itself re-renders carrying the review — the
 * document is where it lives, and showing it twice would imply two different things.
 *
 * The state is local and small on purpose. `useChatSession`'s reducer belongs to a conversation
 * with a transcript, a composer and a send lifecycle, none of which exist on this page; the two
 * surfaces share the wire format and nothing else. The transitions themselves are pure and live
 * in `@/lib/chat/review`, where they are tested without a browser.
 */
export function ReviewRunner({
  sessionId,
  hasReview,
  stale,
  className,
}: {
  sessionId: string;
  /** Whether a review is stored against this session at all. */
  hasReview: boolean;
  /** Whether that review was written against an older version of the plan. */
  stale: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [state, setState] = React.useState(IDLE_REVIEW);
  const [refreshing, startTransition] = React.useTransition();

  /**
   * The double-click guard, and it has to be a ref.
   *
   * `disabled` follows a render, and a run costs up to six billed searches — a second click that
   * lands in the same tick as the first would start a second run and bill it. A ref is written
   * synchronously inside the handler, so the second click sees it however fast it arrives.
   */
  const running = React.useRef(false);
  const abortRef = React.useRef<AbortController | null>(null);
  const previewRef = React.useRef<HTMLDivElement | null>(null);

  // Leaving the page must not leave a model stream running and billing.
  React.useEffect(() => () => abortRef.current?.abort(), []);

  // The preview grows downward out of its own box. Pinning it to the bottom keeps the sentence
  // being written on screen, which is the only part worth watching.
  React.useEffect(() => {
    const box = previewRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [state.preview]);

  /*
   * Clearing the finished run, once — and only once — the refreshed document is on screen.
   *
   * `router.refresh()` is a round trip. Dropping the preview the moment the stream ends would
   * blank the review out and bring it back a second later as part of the document, which reads
   * as a glitch rather than as a save. Waiting for the transition to settle hands one over to
   * the other.
   */
  React.useEffect(() => {
    if (state.phase === "done" && !refreshing) setState(IDLE_REVIEW);
  }, [state.phase, refreshing]);

  const cta = reviewCta(hasReview, stale);
  const busy = state.phase !== "idle";

  async function start() {
    if (running.current) return;
    running.current = true;

    const controller = new AbortController();
    abortRef.current = controller;
    setState({ ...IDLE_REVIEW, phase: "researching" });

    try {
      // First half: the searches. No body — the backend re-reads the current plan off the
      // session, so there is nothing for the browser to send or to get wrong.
      const research = await fetch(`/api/chat/${sessionId}/plan/review`, {
        method: "POST",
        signal: controller.signal,
      });
      if (!research.ok || !research.body) {
        const message = await failure(research);
        setState((prev) => ({ ...prev, phase: "idle", error: message }));
        return;
      }

      let runId: string | undefined;
      let failed = false;
      for await (const event of readSseStream(research.body)) {
        if (event.type === "research-done") runId = event.runId;
        // See `researchEventOutcome` in `@/lib/chat/review` for why a trailing `error` after
        // `research-done` is dropped rather than applied: the run already succeeded.
        const outcome = researchEventOutcome(event, runId !== undefined);
        if (outcome.failed) failed = true;
        if (outcome.apply) setState((prev) => applyReviewEvent(prev, event));
      }

      // No run id means no notes to write from. The stream's own `error` event has already been
      // shown by the reducer; anything else ended silently and needs a reason of its own.
      if (!runId) {
        if (!failed) {
          setState((prev) => ({
            ...prev,
            phase: "idle",
            error: "The review could not gather its research. Please try again.",
          }));
        }
        return;
      }

      // Second half: the prose, written from that run's notes.
      setState((prev) => ({ ...prev, phase: "writing" }));
      const write = await fetch(`/api/chat/${sessionId}/plan/review/write`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ runId }),
        signal: controller.signal,
      });
      if (!write.ok || !write.body) {
        const message = await failure(write);
        setState((prev) => ({ ...prev, phase: "idle", error: message }));
        return;
      }

      let settled = false;
      for await (const event of readSseStream(write.body)) {
        if (event.type === "session" || event.type === "error") settled = true;
        setState((prev) => applyReviewEvent(prev, event));
        // The review is stored by the time this arrives, so the document can be re-read with it
        // in place. In a transition, so the preview above stays put until the new page is ready.
        if (event.type === "session") startTransition(() => router.refresh());
      }

      // A stream that ends without either is a connection that dropped mid-sentence. Without
      // this the button sits disabled at "Writing the review…" for good, with a half-written
      // preview under it and no way to try again.
      if (!settled) {
        setState((prev) =>
          prev.phase === "writing"
            ? { ...prev, phase: "idle", error: "The review stopped before it was saved. Please try again." }
            : prev,
        );
      }
    } catch (error) {
      // An abort is the founder leaving the page, not a failure to report to them.
      if ((error as Error).name !== "AbortError") {
        setState((prev) => ({
          ...prev,
          phase: "idle",
          error: "Could not reach the server. Please try again.",
        }));
      }
    } finally {
      running.current = false;
      abortRef.current = null;
    }
  }

  // Nothing to offer and nothing in flight: the review on the page is current, and re-running it
  // would spend six searches to say the same thing again.
  if (!cta && !busy && !state.error) return null;

  return (
    <>
      {cta && (
        <button
          type="button"
          onClick={() => void start()}
          disabled={busy}
          title={cta.title}
          aria-busy={busy || undefined}
          className={cn(BUTTON, className)}
        >
          <ScaleIcon className="size-3.5" />
          {state.phase === "idle" ? cta.label : RUNNING_LABEL[state.phase]}
        </button>
      )}

      {/*
        `w-full` rather than a sibling of the toolbar: the toolbar is a wrapping flex row, so a
        full-width child takes a line of its own directly beneath the controls and above the
        document — which is where the work belongs, without the toolbar having to know about it.

        `min-w-0` with it, and not as a precaution: `ResearchCard` truncates each query to one
        line, which makes its min-content width the full untruncated query. A flex child's
        automatic minimum size is its min-content, so without this the block cannot be narrower
        than the longest search query the model wrote — it pushed the toolbar off the right of the
        screen and ran the card out over the page. Zero here lets `w-full` mean the column.
      */}
      {(state.research || state.preview || state.error) && (
        <div className="flex w-full min-w-0 flex-col gap-2">
          {state.research && <ResearchCard research={state.research} />}

          {state.preview && (
            <div className="vc-card rounded-2xl border border-border/70 bg-card/70 p-4">
              <p className="mb-2 font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                {state.phase === "writing" ? "Writing the review" : "Review"}
              </p>
              <div
                ref={previewRef}
                className="max-h-64 overflow-y-auto text-[13.5px] leading-[1.7] break-words text-foreground/90"
              >
                <Markdown>{state.preview}</Markdown>
              </div>
            </div>
          )}

          {state.error && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[12.5px] text-destructive"
            >
              {state.error}
            </p>
          )}
        </div>
      )}
    </>
  );
}

/**
 * The reason a non-streaming response came back.
 *
 * Both route handlers answer a failure with the backend's own JSON envelope, whose wording is
 * already written for a founder to read — so it is used verbatim, and only replaced when there
 * is nothing there to use.
 */
async function failure(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
  return body?.error?.message ?? "Could not run the review. Please try again.";
}
