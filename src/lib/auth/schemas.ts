import { z } from "zod";

/**
 * Form validation, mirroring `ai_cto_backend/src/modules/auth/auth.schema.ts`.
 *
 * These exist for instant feedback while typing — they are a convenience, never a control. The
 * backend re-validates everything and is the only thing that decides. Keep the two in step:
 * where they disagree, the user sees a field go green and the submit fail, which is worse than
 * no client validation at all.
 */

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address"));

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(200, "Password must be at most 200 characters");

export const nameSchema = z
  .string()
  .trim()
  .min(2, "Enter your full name")
  .max(120, "That name is too long");

/**
 * The backend stores E.164 only (`+` then 8–15 digits). Rather than reject everything else,
 * `normalisePhone` below repairs the formats people actually type, and this validates the
 * result — so `+91 98765 43210` and `+91-98765-43210` both pass.
 */
export const phoneSchema = z
  .string()
  .transform(normalisePhone)
  .pipe(
    z
      .string()
      .regex(
        /^\+[1-9]\d{7,14}$/,
        "Enter your number in international format, e.g. +91 98765 43210",
      ),
  );

/** Strips spaces, dashes, brackets and dots; keeps a single leading `+`. */
export function normalisePhone(raw: string): string {
  const cleaned = raw.trim().replace(/[\s()\-.]/g, "");
  return cleaned.startsWith("+") ? `+${cleaned.slice(1).replace(/\D/g, "")}` : cleaned;
}

/**
 * Optional, and an untouched input sends `""` — which means "not provided", not "invalid".
 * Emitting `null` rather than `""` keeps the column honest: absent is absent.
 *
 * It must also accept its OWN output. The form resolver parses once (turning `""` into `null`)
 * and the server action parses the result again, because input arriving at a server action is
 * untrusted no matter what the client claims it already validated. A schema that rejected
 * `null` here would make every signup with no LinkedIn URL unsubmittable — valid on the client,
 * fatal on the server.
 */
export const linkedinSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((value) => (value ?? "").trim())
  .pipe(
    z
      .string()
      .max(300, "That URL is too long")
      .refine(
        (value) => value === "" || z.url().safeParse(value).success,
        "Enter a valid LinkedIn URL",
      )
      .refine(
        (value) => value === "" || /linkedin\.com\//i.test(value),
        "That does not look like a LinkedIn profile URL",
      ),
  )
  .transform((value) => (value === "" ? null : value));

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password"),
});

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  phone: phoneSchema,
  linkedinUrl: linkedinSchema,
});

/** What a Google user is asked for after signing in: everything Google could not tell us. */
export const completeProfileSchema = z.object({
  name: nameSchema,
  phone: phoneSchema,
  linkedinUrl: linkedinSchema,
});

/**
 * The settings page. Same three editable fields as the completion step — email and role are
 * not here because neither is user-editable: the email is the account key Google verified,
 * and the role is an authorisation decision, not a preference.
 */
export const updateProfileSchema = z.object({
  name: nameSchema,
  phone: phoneSchema,
  linkedinUrl: linkedinSchema,
});

/**
 * What the avatar picker accepts, mirroring the backend allowlist. SVG is deliberately absent
 * on both sides — it can carry script, and the bucket serves what it is given.
 */
export const AVATAR_ACCEPT = ["image/jpeg", "image/png", "image/webp"] as const;
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

/**
 * `z.input` not `z.infer`: react-hook-form holds what the user typed (a raw string), while
 * `z.infer` describes the parsed output. Typing the form with the output makes `""` an error
 * on a field that is genuinely optional.
 */
export type LoginValues = z.input<typeof loginSchema>;
export type RegisterValues = z.input<typeof registerSchema>;
export type CompleteProfileValues = z.input<typeof completeProfileSchema>;
export type UpdateProfileValues = z.input<typeof updateProfileSchema>;

/**
 * The parsed side of the same schemas — phone normalised, LinkedIn narrowed to `string | null`.
 * react-hook-form takes both: the input type for what the fields hold, this for what a valid
 * submit hands to the action.
 */
export type LoginPayload = z.output<typeof loginSchema>;
export type RegisterPayload = z.output<typeof registerSchema>;
export type CompleteProfilePayload = z.output<typeof completeProfileSchema>;
export type UpdateProfilePayload = z.output<typeof updateProfileSchema>;
