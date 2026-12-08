export * from "./academic";
export * from "./system";
export { cleanJson, defineModel, escapeRegex } from "./util";

import mongoose from "mongoose";

/** Create every declared index. Call at startup in development and from `pnpm db:indexes` in production. */
export async function ensureIndexes(): Promise<void> {
  await Promise.all(Object.values(mongoose.models).map((m) => m.createIndexes()));
}
