/**
 * Errors with a stable machine code and an HTTP status. Only `AppError.message`
 * is ever returned to clients, so never put secrets, paths or stack details in it.
 */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const badRequest = (message: string, details?: unknown) => new AppError(400, "BAD_REQUEST", message, details);
export const unauthorized = (message = "Authentication required") => new AppError(401, "UNAUTHENTICATED", message);
export const forbidden = (message = "You do not have permission to do that") => new AppError(403, "FORBIDDEN", message);
/** Used instead of 403 when revealing that a record exists would itself leak information. */
export const notFound = (what = "Resource") => new AppError(404, "NOT_FOUND", `${what} not found`);
export const conflict = (message: string) => new AppError(409, "CONFLICT", message);
export const tooLarge = (message: string) => new AppError(413, "PAYLOAD_TOO_LARGE", message);
export const unprocessable = (message: string, details?: unknown) => new AppError(422, "UNPROCESSABLE", message, details);
export const rateLimited = (retryAfterSeconds: number) =>
  new AppError(429, "RATE_LIMITED", `Too many requests. Try again in ${retryAfterSeconds}s.`, { retryAfterSeconds });
/** A dependency (AI server, vector DB, ML service...) failed. `details` is for logs only: never sent to clients. */
export const upstream = (service: string, message = "A required service is temporarily unavailable.", details?: unknown) =>
  new AppError(503, "UPSTREAM_UNAVAILABLE", message, { service, ...(details && typeof details === "object" ? details : {}) });

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
