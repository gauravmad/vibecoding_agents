import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CircleCheckIcon,
  SparklesIcon,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getModule, MODULES } from "@/lib/guide/modules";
import { ModuleIcon } from "@/components/playbook/module-icon";

export function generateStaticParams() {
  return MODULES.map((mod) => ({ slug: mod.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const mod = getModule(slug);
  return { title: mod ? `Module ${mod.num} — ${mod.name}` : "Module" };
}

export default async function ModulePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const mod = getModule(slug);
  if (!mod) notFound();

  const index = MODULES.findIndex((m) => m.slug === mod.slug);
  const prev = index > 0 ? MODULES[index - 1] : null;
  const next = index < MODULES.length - 1 ? MODULES[index + 1] : null;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <Link
        href="/dashboard/modules"
        className="inline-flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeftIcon className="size-3.5" />
        All modules
      </Link>

      {/* header */}
      <div className="flex items-start gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border bg-card">
          <ModuleIcon name={mod.icon} className="size-5.5 text-brand-strong dark:text-brand" />
        </span>
        <div>
          <p className="font-mono text-[10.5px] tracking-[0.24em] text-muted-foreground">
            MODULE {mod.num} · {mod.desc.toUpperCase()}
          </p>
          <h1 className="mt-1 font-heading text-2xl font-semibold tracking-tight md:text-3xl">
            {mod.name}
          </h1>
          <p className="mt-1 font-heading text-[15px] font-medium text-brand-strong dark:text-brand">
            {mod.tagline}
          </p>
        </div>
      </div>

      <p className="text-[14.5px] leading-relaxed text-foreground/85">
        {mod.overview}
      </p>

      <Card size="sm">
        <CardContent className="flex items-start gap-3">
          <span className="mt-0.5 font-mono text-[9.5px] tracking-[0.2em] whitespace-nowrap text-muted-foreground">
            WHEN YOU NEED IT
          </span>
          <p className="text-[13.5px] leading-snug">{mod.whenYouNeedIt}</p>
        </CardContent>
      </Card>

      {/* choices per tier */}
      <Card>
        <CardHeader>
          <p className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground">
            THE CHOICE, PER TIER
          </p>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {mod.choices.map((choice) => (
              <li key={choice.tier} className="flex items-baseline gap-4 py-2.5">
                <Badge
                  variant="outline"
                  className="w-13 shrink-0 justify-center font-mono text-[10px]"
                >
                  {choice.tier}
                </Badge>
                <span className="text-[13.5px] leading-snug">{choice.choice}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* the brief */}
      <Card className="border-brand-strong/25 bg-brand/6">
        <CardHeader>
          <p className="flex items-center gap-2 font-mono text-[10px] tracking-[0.22em] text-brand-strong dark:text-brand">
            <SparklesIcon className="size-3.5" />
            SAY THIS TO YOUR AGENT
          </p>
        </CardHeader>
        <CardContent>
          <p className="rounded-lg border bg-background/60 p-4 font-mono text-[12.5px] leading-relaxed">
            "{mod.brief}"
          </p>
        </CardContent>
      </Card>

      {/* done when */}
      <Card>
        <CardHeader>
          <p className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground">
            DONE WHEN
          </p>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2.5">
            {mod.done.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-[13.5px] leading-snug">
                <CircleCheckIcon className="mt-0.5 size-4 shrink-0 text-brand-strong dark:text-brand" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* prev / next */}
      <div className="flex items-center justify-between gap-3 border-t pt-5 pb-2">
        {prev ? (
          <Link
            href={`/dashboard/modules/${prev.slug}`}
            className="group inline-flex items-center gap-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeftIcon className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
            <span>
              <span className="font-mono text-[10px] tracking-wider">{prev.num}</span>{" "}
              {prev.name}
            </span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link
            href={`/dashboard/modules/${next.slug}`}
            className="group inline-flex items-center gap-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <span>
              <span className="font-mono text-[10px] tracking-wider">{next.num}</span>{" "}
              {next.name}
            </span>
            <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>
    </div>
  );
}
