import type { NextRequest } from "next/server";

import { projectInstallToken } from "@/lib/chat/api";
import { fromError } from "@/lib/api-route";

/** Mint a reinstall token for a project, on demand — never on page load. */
export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    return Response.json(await projectInstallToken(id));
  } catch (error) {
    return fromError(error, "Could not create an install token.");
  }
}
