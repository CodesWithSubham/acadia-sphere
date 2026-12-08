import { AppError } from "@acadia/server-core";
import type { ErrorRequestHandler, RequestHandler } from "express";
import mongoose from "mongoose";

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({ ok: false, error: { code: "NOT_FOUND", message: "Route not found" }, requestId: req.id });
};

/** One place that decides what a client may learn about a failure. Internals are logged, never returned. */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let status = 500;
  let code = "INTERNAL_ERROR";
  let message = "Something went wrong on our side. Please try again.";
  let details: unknown;

  if (err instanceof AppError) {
    status = err.status;
    code = err.code;
    message = err.message;
    if (status === 400 || status === 422 || status === 429) details = err.details;
    if (status === 429) res.setHeader("Retry-After", String((err.details as { retryAfterSeconds?: number } | undefined)?.retryAfterSeconds ?? 60));
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400;
    code = "BAD_REQUEST";
    message = "Invalid identifier.";
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    code = "BAD_REQUEST";
    message = "Some fields are invalid.";
    details = Object.entries(err.errors).slice(0, 8).map(([field, e]) => ({ field, message: e.message }));
  } else if ((err as { code?: number }).code === 11000) {
    status = 409;
    code = "CONFLICT";
    message = "That record already exists.";
  } else if ((err as { type?: string }).type === "entity.parse.failed") {
    status = 400;
    code = "BAD_JSON";
    message = "The request body is not valid JSON.";
  } else if ((err as { type?: string }).type === "entity.too.large") {
    status = 413;
    code = "PAYLOAD_TOO_LARGE";
    message = "The request is too large.";
  } else if ((err as { name?: string }).name === "MulterError") {
    const mcode = (err as { code?: string }).code;
    status = mcode === "LIMIT_FILE_SIZE" ? 413 : 400;
    code = mcode === "LIMIT_FILE_SIZE" ? "PAYLOAD_TOO_LARGE" : "BAD_UPLOAD";
    message = mcode === "LIMIT_FILE_SIZE" ? "The file is larger than the allowed size." : "The upload could not be processed.";
  }

  const log = req.ctx?.log;
  if (status >= 500) log?.error({ requestId: req.id, code, err: err instanceof Error ? { name: err.name, message: err.message, stack: err.stack, details: (err as AppError).details } : String(err) }, "request failed");
  else log?.debug({ requestId: req.id, code, status }, "request rejected");

  if (res.headersSent) return res.end();
  res.status(status).json({ ok: false, error: { code, message, ...(details ? { details } : {}) }, requestId: req.id });
};
