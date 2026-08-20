/**
 * Smooths a coarsely-chunked reply into a steady reveal.
 *
 * Measured against the configured model: it thinks for ~4 seconds and then emits the entire
 * reply in two or three deltas, the first two roughly a millisecond apart. Rendered as they
 * arrive, a 485-character answer appears in two jumps — which reads as the app freezing and
 * then pasting a wall of text, not as a conversation.
 *
 * The fix is presentational, not fake: every character shown has genuinely been received. This
 * only controls the RATE at which received text is revealed. It never invents content, and it
 * never holds text back once the reply is complete — `finish()` reveals the remainder on the
 * next frame, so the smoothing cannot add latency to the end of a turn.
 */

/** Reveal speed. A fraction of what is outstanding, so long replies catch up rather than crawl. */
const CATCH_UP_FRACTION = 0.18

/** A floor, so the tail of a reply never trickles one character at a time. */
const MIN_CHARS_PER_FRAME = 2

export type SmoothStream = {
  /** Add newly received text. Starts the reveal loop if it is not already running. */
  push(text: string): void
  /** The reply is complete: reveal everything remaining, then stop. */
  finish(fullText?: string): void
  /** Abandon the reveal (component unmounting, request aborted). */
  cancel(): void
}

/**
 * `onReveal` is called with the text that should be on screen right now — the full revealed
 * prefix, not a delta, so the caller can assign it directly without accumulating.
 */
export function createSmoothStream(
  onReveal: (visibleText: string) => void,
  schedule: (cb: () => void) => number = requestAnimationFrame,
  unschedule: (handle: number) => void = cancelAnimationFrame,
): SmoothStream {
  let full = ""
  let revealed = 0
  let frame: number | null = null
  let finishing = false

  const tick = () => {
    frame = null

    const remaining = full.length - revealed
    if (remaining <= 0) {
      if (!finishing) return
      onReveal(full)
      return
    }

    if (finishing) {
      // Never make the user wait for an animation once the answer is fully in hand.
      revealed = full.length
      onReveal(full)
      return
    }

    const step = Math.max(MIN_CHARS_PER_FRAME, Math.ceil(remaining * CATCH_UP_FRACTION))
    revealed = Math.min(full.length, revealed + step)
    onReveal(full.slice(0, revealed))

    if (revealed < full.length) frame = schedule(tick)
  }

  const ensureRunning = () => {
    if (frame === null) frame = schedule(tick)
  }

  return {
    push(text) {
      full += text
      ensureRunning()
    },
    /**
     * Settle NOW, synchronously, and stop.
     *
     * Deliberately not "schedule one more frame". The caller renames the turn to its persisted
     * id immediately after calling this, so any callback that fires afterwards looks for an id
     * that no longer exists — and, finding nothing to update, appends the whole reply a SECOND
     * time. That is exactly the bug this replaced: the same answer rendered twice, the copy
     * still wearing a streaming caret.
     *
     * Nothing is lost by being synchronous. The reply is complete, so there is no reason to
     * animate the remainder, and the previous implementation revealed the tail in one jump
     * anyway once `finishing` was set.
     */
    finish(fullText) {
      // The completion event carries the authoritative text — prefer it over the concatenated
      // deltas, which can differ if a chunk was dropped.
      if (typeof fullText === "string") full = fullText
      finishing = true
      if (frame !== null) {
        unschedule(frame)
        frame = null
      }
      revealed = full.length
      onReveal(full)
    },
    cancel() {
      if (frame !== null) unschedule(frame)
      frame = null
      finishing = false
    },
  }
}
