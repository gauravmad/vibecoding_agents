"use client";

import { cn } from "@/lib/utils";

/**
 * A session that exists but has no messages yet.
 *
 * Deliberately NOT a second hero. The workspace home already does the wordmark, the shader
 * field and the launch animation, and a session is one click away from it — repeating all of
 * that here made opening a session look like the app restarting rather than like arriving
 * somewhere.
 *
 * So this is a quiet prompt above the composer and nothing else. It is also a rare screen:
 * sessions started from the home carry their opening question with them, so an empty one only
 * happens when someone clicks "New session" without typing anything.
 */

/** Openers phrased as a founder would actually say them, not as feature prompts. */
export const OPENERS = [
  {
    label: "No customers yet",
    prompt:
      "I have an idea for a business but no customers yet, and I am not sure whether I should be building software at all.",
  },
  {
    label: "Running it manually",
    prompt:
      "I already run my business manually and it is starting to break. I think I need to build something now.",
  },
  {
    label: "About to hire a developer",
    prompt:
      "I was about to hire a developer to build my product. I want to check whether that is the right move first.",
  },
];

export function ChatEmptyState({
  composer,
  onPick,
  disabled = false,
}: {
  composer: React.ReactNode;
  onPick: (prompt: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center px-4 py-8">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        <div className="text-center">
          <h2 className="font-heading text-[17px] font-semibold tracking-tight">
            Tell me about the business
          </h2>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">
            Not what you want to build. Everything you know, in one go if you like.
          </p>
        </div>

        {composer}

        <div className="flex flex-wrap justify-center gap-2">
          {OPENERS.map((opener) => (
            <button
              key={opener.label}
              type="button"
              disabled={disabled}
              onClick={() => onPick(opener.prompt)}
              className={cn(
                "nexus-btn-glass rounded-full border px-3 py-1.5 text-[12.5px] text-foreground/80",
                "transition-colors hover:text-foreground",
                "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50",
              )}
            >
              {opener.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
