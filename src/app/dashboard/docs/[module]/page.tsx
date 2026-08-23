import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  addCommand,
  catalogue,
  displayName,
  findModule,
  type DocModule,
  type ModuleVariant,
} from "@/lib/docs/catalogue";
import { ScrollablePage } from "@/components/playbook/scrollable-page";
import { CopyLine } from "@/components/playbook/copy-line";

/** One page per module. Pre-rendered — the catalogue is a committed file, not a fetch. */
export function generateStaticParams() {
  return catalogue.modules.map((m) => ({ module: m.name }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ module: string }>;
}): Promise<Metadata> {
  const { module: name } = await params;
  const module = findModule(name);
  return {
    title: module ? `${displayName(module)} — Documentation` : "Documentation",
  };
}

/** Strips the numeric prefix: "03-database" → "database". */
const short = (id: string) => id.replace(/^\d+-/, "");

/** "Auth — Supabase Auth, email + password…" → "Supabase Auth, email + password…" */
const approachOf = (v: ModuleVariant) => v.approach.replace(/^[^—]+—\s*/, "");

/**
 * The tier, as a mark.
 *
 * Colour rather than a word, so the tier of a row is legible before it is read. The numeral
 * is deliberately low-contrast: it is wayfinding, and at full strength it would outrank the
 * stack name it sits beside.
 */
function TierMark({ tier, size = "sm" }: { tier: number; size?: "sm" | "lg" }) {
  return (
    <span
      className={
        size === "lg"
          ? "ds-tier-mark text-[2.75rem] font-semibold"
          : "ds-tier-mark text-lg font-semibold"
      }
      aria-label={`Tier ${tier}`}
    >
      {tier}
    </span>
  );
}

/**
 * The comparison table.
 *
 * The reason this page exists. Four approaches rendered as four stacked cards cannot be
 * compared — by the time the reader reaches the last one they have forgotten the first, and
 * the differences that matter (how long, what it needs, whether it comes as standard) are
 * buried in prose. Here they are four rows and five columns.
 *
 * Detail still follows below. This is the scan; that is the read.
 */
function Comparison({ module }: { module: DocModule }) {
  if (module.variants.length < 2) return null;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="ds-label">At a glance</h2>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[34rem] border-collapse text-sm">
          <thead>
            <tr className="border-b">
              <th className="ds-label px-4 py-2.5 text-left font-normal">
                Tier
              </th>
              <th className="ds-label px-4 py-2.5 text-left font-normal">
                Stack
              </th>
              <th className="ds-label px-4 py-2.5 text-left font-normal">
                Approach
              </th>
              <th className="ds-label px-4 py-2.5 text-left font-normal whitespace-nowrap">
                Build time
              </th>
              <th className="ds-label px-4 py-2.5 text-left font-normal">
                Included
              </th>
            </tr>
          </thead>
          <tbody>
            {module.variants.map((v) => (
              <tr
                key={v.kit}
                data-tier={v.tier}
                className="border-b last:border-0"
              >
                <td className="px-4 py-3 align-top">
                  <TierMark tier={v.tier} />
                </td>
                <td className="px-4 py-3 align-top font-medium whitespace-nowrap">
                  {v.stackLabel}
                </td>
                <td className="max-w-[22rem] px-4 py-3 align-top text-[13px] text-muted-foreground">
                  {approachOf(v)}
                </td>
                <td className="px-4 py-3 align-top font-mono text-[12px] whitespace-nowrap tabular-nums">
                  {v.time ?? "—"}
                </td>
                <td className="px-4 py-3 align-top">
                  {v.core ? (
                    <span className="font-mono text-[11px] text-[var(--tier)]">
                      standard
                    </span>
                  ) : (
                    <span className="font-mono text-[11px] text-muted-foreground">
                      optional
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="ds-label">{label}</p>
      {children}
    </div>
  );
}

/** One way of building this module, in full. */
function Variant({ variant }: { variant: ModuleVariant }) {
  const deps = Object.entries(variant.dependencies);

  return (
    <section data-tier={variant.tier} className="ds-card rounded-r-xl bg-card">
      <div className="flex gap-5 p-5">
        <TierMark tier={variant.tier} size="lg" />

        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div className="min-w-0">
              <h3 className="font-heading text-lg font-semibold tracking-tight">
                {variant.stackLabel}
              </h3>
              <p className="mt-1 text-sm text-[var(--tier)]">
                {approachOf(variant)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {variant.core ? (
                <span className="rounded-full border border-[color-mix(in_oklab,var(--tier)_45%,transparent)] bg-[color-mix(in_oklab,var(--tier)_12%,transparent)] px-2 py-0.5 font-mono text-[10px] text-[var(--tier)]">
                  standard
                </span>
              ) : (
                <span className="rounded-full border border-dashed px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                  optional
                </span>
              )}
              {variant.time && (
                <span className="font-mono text-[11px] whitespace-nowrap text-muted-foreground tabular-nums">
                  {variant.time}
                </span>
              )}
            </div>
          </header>

          {/* The one piece of prose on the card, at full contrast — everything around it is
              reference material, and this is the part that explains why. */}
          <p className="max-w-prose text-[14.5px] leading-relaxed text-foreground/90">
            {variant.summary}
          </p>

          <div className="ds-rule" />

          <div className="grid gap-6 sm:grid-cols-2">
            {variant.requires.length > 0 && (
              <Field label="Build these first">
                <p className="font-mono text-[12px]">
                  {variant.requires.map(short).join("  ·  ")}
                </p>
              </Field>
            )}

            {deps.length > 0 && (
              <Field label="Packages">
                <ul className="flex flex-wrap gap-1.5">
                  {deps.map(([name, range]) => (
                    <li key={name} className="ds-chip">
                      {name}
                      <span className="opacity-50">{range}</span>
                    </li>
                  ))}
                </ul>
              </Field>
            )}

            {variant.env.length > 0 && (
              <Field label="Environment">
                <ul className="flex flex-col gap-2">
                  {variant.env.map((v) => (
                    <li key={v.key}>
                      <div className="flex flex-wrap items-baseline gap-1.5">
                        <code className="font-mono text-[12px]">{v.key}</code>
                        {v.public && (
                          <span className="font-mono text-[10px] text-muted-foreground">
                            public
                          </span>
                        )}
                        {!v.required && (
                          <span className="font-mono text-[10px] text-muted-foreground">
                            optional
                          </span>
                        )}
                      </div>
                      {/* The manifest warnings are the ones that matter — a service-role key
                          behind a NEXT_PUBLIC_ prefix reads the whole database. Surfaced on
                          the page someone reads while DECIDING, which is when avoiding it is
                          still free. */}
                      {v.warning && (
                        <p className="mt-1 border-l-2 border-destructive/40 pl-2 text-[12px] leading-snug text-destructive">
                          {v.warning}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </Field>
            )}

            {variant.writes.length > 0 && (
              <Field label="Writes">
                <ul className="flex flex-col gap-1">
                  {variant.writes.map((w) => (
                    <li
                      key={w}
                      className="truncate font-mono text-[12px] text-muted-foreground"
                      title={w}
                    >
                      {w}
                    </li>
                  ))}
                </ul>
              </Field>
            )}
          </div>

          {variant.verifiedAgainst && (
            <>
              <div className="ds-rule" />
              <p className="font-mono text-[11px] leading-relaxed text-muted-foreground">
                Verified against {variant.verifiedAgainst}
                {variant.lastVerified ? ` · ${variant.lastVerified}` : ""}
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export default async function ModuleDocPage({
  params,
}: {
  params: Promise<{ module: string }>;
}) {
  const { module: name } = await params;
  const module = findModule(name);
  if (!module) notFound();

  return (
    <ScrollablePage>
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-10">
        <header className="flex flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="ds-label">{module.category}</p>
              <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight capitalize">
                {displayName(module)}
              </h1>
            </div>
            <p className="font-mono text-[11px] text-muted-foreground">
              {module.variants.length === 1
                ? "1 approach"
                : `${module.variants.length} approaches`}
            </p>
          </div>

          {/* The command, treated as the primary action rather than as a footnote. It is the
              only thing on this page a reader can DO. */}
          <div className="rounded-xl border border-primary/25 bg-[color-mix(in_oklab,var(--nexus-accent)_7%,var(--card))] p-4">
            <p className="ds-label">Add to your project</p>
            <div className="mt-2.5">
              <CopyLine command={addCommand(module)} />
            </div>
            <p className="mt-2.5 text-[12.5px] leading-relaxed text-muted-foreground">
              Run inside your project folder. Pulls the guide for <em>your</em>{" "}
              tier and stack into{" "}
              <code className="font-mono">docs/guides/</code>, where the coding
              agent reads it.
            </p>
          </div>
        </header>

        <Comparison module={module} />

        <section className="flex flex-col gap-4">
          <h2 className="ds-label">
            {module.variants.length === 1 ? "Detail" : "Each approach in full"}
          </h2>
          {module.variants.map((v) => (
            <Variant key={v.kit} variant={v} />
          ))}
        </section>
      </div>
    </ScrollablePage>
  );
}
