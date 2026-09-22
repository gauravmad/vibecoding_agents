"use client";

import { PromptInput } from "@/components/agents/prompt-input";
import { cn } from "@/lib/utils";
import { ModeChips } from "@/components/chat/session/mode-chips";
import { useViewAs } from "@/components/playbook/view-as-provider";
import type { Modes } from "@/lib/chat/api";

/**
 * The docked composer.
 *
 * `PromptInput` already owns everything the hand-rolled composer did: autosize between
 * `minRows` and `maxRows`, Enter to send with Shift+Enter for a newline, and the send button
 * swapping to Stop while a reply streams. So this is a skin, not a reimplementation.
 *
 * `nexus-animated-border` is the product's animated conic hairline — the same treatment the
 * landing page uses — applied to PromptInput's own form element from the outside. Passing it
 * as a class is what keeps the vendored component unforked.
 *
 * The send button is deliberately NOT given `nexus-btn-3d`. That class is plain CSS rather
 * than a Tailwind utility, so it cannot be composed through an arbitrary variant, and the only
 * selectors that would reach the button are fragile: its `type` flips from `submit` to
 * `button` when it becomes Stop, so a `[type=submit]` rule would drop the treatment halfway
 * through a reply — which reads as a rendering bug at exactly the moment the founder is
 * watching. The button already carries the workspace accent, because `.theme-nexus` rebinds
 * `--primary` and that is what the library's Button paints with.
 */
export function Composer({
  value,
  onValueChange,
  onSubmit,
  onStop,
  busy,
  autoFocus,
  modes,
  onModeChange,
}: {
  value: string;
  onValueChange: (value: string) => void;
  onSubmit: (value: string) => void;
  onStop: () => void;
  busy: boolean;
  autoFocus?: boolean;
  modes: Modes;
  onModeChange: (key: keyof Modes, on: boolean) => void;
}) {
  const { viewing, name } = useViewAs();

  return (
    <PromptInput
      value={value}
      onValueChange={onValueChange}
      onSubmit={(next) => onSubmit(next)}
      loading={busy}
      onStop={onStop}
      autoFocus={autoFocus}
      // `disabled` is PromptInput's own prop (it spreads onto the underlying <textarea> and
      // gates both the Enter-to-send handler and the send button) — not a CSS-only look. An
      // admin viewing someone else's dashboard cannot type or submit here; the backend would
      // refuse the write anyway, but the UI should not offer a button that is going to fail.
      disabled={viewing}
      // One row docked, not the library's default two: the composer sits under the transcript
      // and every idle row it holds is a row of conversation pushed off screen.
      minRows={1}
      maxRows={8}
      placeholder={viewing ? `Read-only while viewing ${name}` : "Tell me what you're building…"}
      aria-label="Message the advisor"
      leadingAction={<ModeChips modes={modes} onChange={onModeChange} disabled={busy || viewing} />}
      className={cn(
        "nexus-animated-border vc-card border-border/70 bg-card/80 backdrop-blur",
      )}
    />
  );
}
