import mongoose, { type InferSchemaType, type Model, type Schema } from "mongoose";

/** Register a model once (hot reload / multiple imports must not throw OverwriteModelError). */
export function defineModel<S extends Schema>(name: string, schema: S): Model<InferSchemaType<S>> {
  type T = InferSchemaType<S>;
  return (mongoose.models[name] as unknown as Model<T> | undefined) ?? mongoose.model<T>(name, schema as unknown as Schema<T>);
}

/** Never serialise Mongoose internals to API clients: `_id` -> `id`, drop `__v`. */
export function cleanJson(schema: Schema): void {
  schema.set("toJSON", {
    virtuals: true,
    versionKey: false,
    transform: (_doc, ret: Record<string, unknown>) => {
      ret.id = String(ret._id);
      delete ret._id;
      return ret;
    },
  });
}

export const escapeRegex = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
