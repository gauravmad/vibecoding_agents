import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const ITEMS = [
  {
    q: "I genuinely can't write code. Can I ship this?",
    a: "Yes — that's the whole premise. You don't need to write TypeScript; you need to know what to ask for, in what order, and how to tell whether what came back is real or a demo held together with tape. The guide hands you the tier, the module cards, and the exact words to say to your AI agent.",
  },
  {
    q: "Is Tier 1 really enough to launch a product?",
    a: "Yes. Next.js + shadcn/ui + Supabase (database, auth, storage) + Vercel is a complete, launchable product — thousands of real businesses run on exactly this. The trap isn't that Tier 1 is too small; it's staying on Tier 1 after money and real user data show up. The graduation checklists tell you exactly when to move.",
  },
  {
    q: "What does it cost to run?",
    a: "Tier 0 is $0. Tier 1 runs at $0–25/mo, Tier 2 at $50–300/mo, and a full Tier 3 platform at $300–2,000/mo. The biggest cost is never infrastructure — it's the weeks spent building a tier you didn't need.",
  },
  {
    q: "What happens when I outgrow my tier?",
    a: "Moving up is a refactor, not a rewrite. Tier 1 → Tier 2 means moving your route-handler logic into an Express service and pointing the frontend at a new URL. If you followed the API-layer card from day one, that's days — not months.",
  },
  {
    q: "Which AI agent does this work with?",
    a: "Any serious coding agent — Claude Code, Cursor, Codex. The playbook ships as plain .md briefs (AGENTS.md, module cards, prompt library), so your agent reads the same instructions no matter which one you run.",
  },
];

export function Faq() {
  return (
    <Accordion className="w-full">
      {ITEMS.map((item) => (
        <AccordionItem key={item.q}>
          <AccordionTrigger className="py-5 font-heading text-[15px] font-medium hover:no-underline md:text-base">
            {item.q}
          </AccordionTrigger>
          <AccordionContent className="pb-6">
            <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground md:text-[15px]">
              {item.a}
            </p>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
