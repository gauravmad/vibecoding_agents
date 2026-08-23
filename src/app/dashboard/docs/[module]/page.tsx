import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  addCommand,
  catalogue,
  displayName,
  findModule,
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

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="font-mono text-[10.5px] tracking-[0.14em] text-muted-foreground uppercase">
        {label}
      </p>
      <div className="mt-1.5 text-[13px]">{children}</div>
    </div>
  );
}

/**
 * One way of building this module.
 *
 * Every fact here comes from the kit manifest or the guide's own header, so the page cannot
 * describe something the installed guide does not say.
 */
function Variant({ variant }: { variant: ModuleVariant }) {
  const deps = Object.entries(variant.dependencies);

  return (
    <section className="rounded-xl border bg-card/40 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-heading text-base font-semibold tracking-tight">
              {variant.stackLabel}
            </h3>
            <span className="rounded-full border px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
              Tier {variant.tier}
            </span>
            {variant.core ? (
              <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[10px] text-primary">
                installed by default
              </span>
            ) : (
              <span className="rounded-full border border-dashed px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                optional
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {variant.approach}
          </p>
        </div>
        {variant.time && (
          <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
            {variant.time}
          </span>
        )}
      </div>

      <p className="mt-4 text-sm leading-relaxed text-foreground/90">
        {variant.summary}
      </p>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {variant.requires.length > 0 && (
          <Field label="Needs first">
            <span className="text-muted-foreground">
              {variant.requires.map((r) => r.replace(/^\d+-/, "")).join(" · ")}
            </span>
          </Field>
        )}

        {deps.length > 0 && (
          <Field label="Packages">
            <ul className="flex flex-wrap gap-1.5">
              {deps.map(([name, range]) => (
                <li
                  key={name}
                  className="rounded border bg-background/60 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground"
                >
                  {name}
                  <span className="opacity-50"> {range}</span>
                </li>
              ))}
            </ul>
          </Field>
        )}

        {variant.env.length > 0 && (
          <Field label="Environment">
            <ul className="flex flex-col gap-1.5">
              {variant.env.map((v) => (
                <li key={v.key}>
                  <code className="font-mono text-[11px]">{v.key}</code>
                  {v.public && (
                    <span className="ml-1.5 font-mono text-[10px] text-muted-foreground">
                      public
                    </span>
                  )}
                  {/* The warnings in the manifests are the ones that matter — a service-role
                      key behind a NEXT_PUBLIC_ prefix reads the whole database. Surfaced
                      here rather than left to the guide, because this is the page someone
                      reads while deciding, and that is when it is still cheap to avoid. */}
                  {v.warning && (
                    <p className="mt-0.5 text-[11.5px] text-destructive">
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
            <ul className="flex flex-col gap-0.5 font-mono text-[11px] text-muted-foreground">
              {variant.writes.map((w) => (
                <li key={w} className="truncate">
                  {w}
                </li>
              ))}
            </ul>
          </Field>
        )}
      </div>

      {variant.verifiedAgainst && (
        <p className="mt-5 border-t pt-3 text-[11.5px] text-muted-foreground">
          Verified against {variant.verifiedAgainst}
          {variant.lastVerified ? ` · ${variant.lastVerified}` : ""}
        </p>
      )}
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
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
        <div>
          <p className="font-mono text-[10.5px] tracking-[0.24em] text-muted-foreground uppercase">
            {module.category}
          </p>
          <h1 className="mt-2 font-heading text-2xl font-semibold tracking-tight capitalize">
            {displayName(module)}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {module.variants.length === 1
              ? "One way to build this."
              : `${module.variants.length} ways to build this, depending on your tier and stack.`}
          </p>
        </div>

        <div className="rounded-xl border bg-card/40 p-5">
          <p className="text-sm font-medium">Add it to your project</p>
          <p className="mt-1 mb-3 text-sm text-muted-foreground">
            Pulls the guide for <em>your</em> tier and stack into the
            project&apos;s{" "}
            <code className="font-mono text-[12px]">docs/guides/</code>, where
            the coding agent reads it. Run it inside the project folder.
          </p>
          <CopyLine command={addCommand(module)} />
        </div>

        <div className="flex flex-col gap-4">
          {module.variants.map((v) => (
            <Variant key={v.kit} variant={v} />
          ))}
        </div>
      </div>
    </ScrollablePage>
  );
}
