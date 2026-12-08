import { Department } from "@acadia/server-core";
import { Router } from "express";
import { ok } from "../http/helpers";

/** Minimal department read route for User Management UI; full structure CRUD will be added later. */
export function structureRoutes(): Router {
  const r = Router();
  r.get("/departments", async (_req, res) => {
    const items = await Department.find().sort({ name: 1 }).lean();
    ok(res, items.map((d) => ({ id: String(d._id), name: d.name, code: d.code })));
  });
  return r;
}
