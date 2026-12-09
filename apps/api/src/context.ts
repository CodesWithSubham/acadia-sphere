import type { ActorScope } from "@acadia/permissions";
import type { ApiEnv, Logger, Services } from "@acadia/server-core";
import type { Actor } from "@acadia/types";
import type { Auth } from "./auth";

/** Everything a request handler may use. Built once at startup. */
export interface AppContext {
  env: ApiEnv;
  log: Logger;
  svc: Services;
  auth: Auth;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      id: string;
      ctx: AppContext;
      actor?: Actor;
      scopeCache?: ActorScope;
    }
  }
}
