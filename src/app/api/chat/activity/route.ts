import type { NextRequest } from "next/server";

import { errorResponse } from "@/lib/api-route";
import { ApiError } from "@/lib/auth/api";
import { getActivity, type ActivityWindow } from "@/lib/chat/api";

/**
 * The activity band, for the window toggle.
 *
 * A route handler rather than a server action: changing 30d to 7d re-renders three charts and
 * nothing else on the page, and a server action would invalidate and re-fetch the whole
 * dashboard to do it.
 *
 * The window is narrowed here as well as in the backend's schema. Not belt-and-braces: without
 * it, `days` reaches the API as an arbitrary string and the founder sees a 422 rendered as
 * "could not load", when the honest answer is that the toggle only has three positions.
 */
const WINDOWS: ActivityWindow[] = [7, 30, 90];

export async function GET(request: NextRequest): Promise<Response> {
  const raw = Number(new URL(request.url).searchParams.get("days"));
  const days = WINDOWS.find((w) => w === raw) ?? 30;

  try {
    return Response.json(await getActivity(days));
  } catch (error) {
    if (error instanceof ApiError) {
      return errorResponse(error.code, error.message, error.status || 502);
    }
    return errorResponse("UPSTREAM_ERROR", "Could not load activity.", 502);
  }
}
