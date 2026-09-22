"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { EyeIcon, XIcon } from "lucide-react";

import { routes } from "@/lib/routes";
import { toast } from "@/components/ui/toast";

/** The bar that says whose dashboard this is. One line, one way out. */
export function ViewAsBanner({ name }: { name: string }) {
  const router = useRouter();
  const [leaving, setLeaving] = React.useState(false);

  const exit = async () => {
    setLeaving(true);
    // Unchecked before: a rejected fetch or a non-2xx response left `leaving` stuck true
    // ("Exiting…", disabled) and still navigated to the Users page — which notFound()s because
    // the cookie is still set, dead-ending the admin with no way back except a manual reload.
    try {
      const response = await fetch("/api/admin/view-as", { method: "DELETE" });
      if (!response.ok) throw new Error(`DELETE /api/admin/view-as -> ${response.status}`);
    } catch {
      setLeaving(false);
      toast.add({ type: "error", title: "Could not exit the view. Please try again." });
      return;
    }
    router.push(routes.adminUsers);
    router.refresh();
  };

  return (
    <div
      data-print-hide
      className="flex h-9 shrink-0 items-center justify-center gap-3 bg-amber-400 px-4 text-[13px] font-medium text-amber-950"
    >
      <EyeIcon className="size-3.5 shrink-0" />
      <span className="truncate">
        Viewing as <span className="font-semibold">{name}</span> — read only
      </span>
      <button
        type="button"
        onClick={exit}
        disabled={leaving}
        className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-amber-950/90 px-2.5 text-[12px] font-semibold text-amber-50 transition-colors hover:bg-amber-950 disabled:opacity-60"
      >
        <XIcon className="size-3" />
        {leaving ? "Exiting…" : "Exit view"}
      </button>
    </div>
  );
}
