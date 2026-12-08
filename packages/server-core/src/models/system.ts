import { USER_ROLES } from "@acadia/types";
import { Schema } from "mongoose";
import { cleanJson, defineModel } from "./util";

/** Append-only record of consequential actions. Never updated or deleted by the app. */
const auditLogSchema = new Schema(
  {
    actorId: { type: String, required: true },
    actorRole: { type: String, enum: [...USER_ROLES, "system"], required: true },
    action: { type: String, required: true, maxlength: 80 },
    targetType: { type: String, maxlength: 60 },
    targetId: { type: String, maxlength: 80 },
    summary: { type: String, maxlength: 400 },
    /** Small before/after snapshot for the changed fields only. Never secrets or message bodies. */
    changes: { type: Schema.Types.Mixed },
    ip: { type: String, maxlength: 64 },
    requestId: { type: String, maxlength: 64 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });
auditLogSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
cleanJson(auditLogSchema);
export const AuditLog = defineModel("AuditLog", auditLogSchema);
