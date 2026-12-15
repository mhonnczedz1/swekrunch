// Request and response shapes for the account API (shared by the server and the page).
import { z } from 'zod';
import { PASSWORD, normalizePassword, normalizeUsername, passwordProblem, usernameProblem } from './rules.ts';

export const ACCOUNT_ERROR_CODES = [
  'invalid',
  'origin',
  'json-only',
  'too-large',
  'signed-out',
  'wrong-credentials',
  'taken',
  'rate-limited',
  'server',
  'unavailable',
] as const;
export type AccountErrorCode = (typeof ACCOUNT_ERROR_CODES)[number];

export type AccountError = {
  code: AccountErrorCode;
  message: string;
  field?: string;
  retryAfter?: number;
};

// Issue messages never include the submitted value.
const username = z
  .string()
  .transform(normalizeUsername)
  .superRefine((name, ctx) => {
    const problem = usernameProblem(name);
    if (problem === 'length') ctx.addIssue({ code: 'custom', message: 'Usernames are 3 to 24 characters.' });
    else if (problem === 'characters') {
      ctx.addIssue({ code: 'custom', message: 'Use lowercase letters, numbers, dashes, and underscores.' });
    }
  });

/** A password being chosen: NFC, 10 to 128 code points. */
const newPassword = z
  .string()
  .transform(normalizePassword)
  .superRefine((pw, ctx) => {
    if (passwordProblem(pw)) ctx.addIssue({ code: 'custom', message: 'Passwords are 10 to 128 characters.' });
  });

/** A password being checked: NFC, capped at 128 code points, no minimum (a short wrong one is a 401). */
const existingPassword = z
  .string()
  .transform(normalizePassword)
  .superRefine((pw, ctx) => {
    if ([...pw].length > PASSWORD.max) ctx.addIssue({ code: 'custom', message: 'Passwords are at most 128 characters.' });
  });

const formattedCode = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/);

export const signupBody = z.strictObject({ username, password: newPassword });
export const signinBody = z.strictObject({ username, password: existingPassword });
export const signoutBody = z.strictObject({ everywhere: z.literal(true).optional() });
// The code is not format-checked here: a malformed one must still reach the handler and count against the rate limit.
export const recoverBody = z.strictObject({ username, recoveryCode: z.string().max(100), newPassword });
export const passwordBody = z.strictObject({ currentPassword: existingPassword, newPassword });
export const deleteBody = z.strictObject({ password: existingPassword });
export const showCodeBody = z.strictObject({ password: existingPassword });
export const newCodeBody = z.strictObject({ password: existingPassword });

export type SignupBody = z.infer<typeof signupBody>;
export type SigninBody = z.infer<typeof signinBody>;
export type RecoverBody = z.infer<typeof recoverBody>;

export const signupResponse = z.object({ userId: z.string().min(1), username: z.string(), recoveryCode: formattedCode });
export const recoverResponse = signupResponse;
export const signinResponse = z.object({ userId: z.string().min(1), username: z.string() });
export const okResponse = z.object({ ok: z.literal(true) });
export const meResponse = z.object({ userId: z.string().min(1), username: z.string(), lastSyncAt: z.number().nullable() });
export const recoveryCodeResponse = z.object({ recoveryCode: formattedCode });
export const errorResponse = z.object({
  error: z.object({
    code: z.enum(ACCOUNT_ERROR_CODES),
    message: z.string(),
    field: z.string().optional(),
    retryAfter: z.number().optional(),
  }),
});
