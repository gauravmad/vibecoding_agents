import { ApiError } from "@/lib/auth/api";

/**
 * The shared shape of every route handler's error body: `{ error: { code, message } }`.
 *
 * Next forbids extra exports from route modules in some configurations — a route file may
 * only export HTTP method handlers — so these live here instead of in the route files that
 * use them.
 */
export function errorResponse(code: string, message: string, status: number): Response {
  return Response.json({ error: { code, message } }, { status });
}

export function fromError(error: unknown, fallback: string): Response {
  if (error instanceof ApiError) return errorResponse(error.code, error.message, error.status || 502);
  return errorResponse("UPSTREAM_ERROR", fallback, 502);
}
