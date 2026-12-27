import type { GenericActionCtx, GenericDataModel, GenericMutationCtx, GenericQueryCtx } from "convex/server";
import type { Infer } from "convex/values";
import type { ComponentApi } from "../component/_generated/component.js";
import { domain, notice } from "../component/schema.js";

/** The arguments of your ON_DUE mutation. */
export const onDueArgs = { notice };
/** The validator of what `watch`, `get` and `list` give, for the `returns` of your own functions. */
export const domainValidator = domain;

export type Domain = Infer<typeof domain>;
export type Notice = Infer<typeof notice>;

type QueryCtx = Pick<GenericQueryCtx<GenericDataModel>, "runQuery">;
type MutationCtx = Pick<GenericMutationCtx<GenericDataModel>, "runMutation"> | Pick<GenericActionCtx<GenericDataModel>, "runMutation">;
/** Whose name it is: a user, a team, a shop. Any text of yours. Names without one are the app's own. */
type Owned = { owner?: string };

export class DomainExpiry {
  constructor(private readonly component: ComponentApi) {}

  /** Starts watching a name, which may be a link or a name under a domain. Watching it twice changes nothing. */
  watch(ctx: MutationCtx, name: string, { owner = "" }: Owned = {}): Promise<Domain> {
    return ctx.runMutation(this.component.domains.watch, { name, owner });
  }

  /** Stops watching a name. Gives false when it was not watched. */
  unwatch(ctx: MutationCtx, name: string, { owner = "" }: Owned = {}): Promise<boolean> {
    return ctx.runMutation(this.component.domains.unwatch, { name, owner });
  }

  /** Asks the registry again now. Gives false when it was asked in the last minute, or the name is not watched. */
  check(ctx: MutationCtx, name: string, { owner = "" }: Owned = {}): Promise<boolean> {
    return ctx.runMutation(this.component.domains.check, { name, owner });
  }

  get(ctx: QueryCtx, name: string, { owner = "" }: Owned = {}): Promise<Domain | null> {
    return ctx.runQuery(this.component.domains.get, { name, owner });
  }

  /** The names of an owner, the nearest date first and those without a date last. Up to 100, or `limit` up to 1000. */
  list(ctx: QueryCtx, { owner = "", limit = 100 }: Owned & { limit?: number } = {}): Promise<Domain[]> {
    return ctx.runQuery(this.component.domains.list, { owner, limit });
  }
}

/**
 * Whole days until a date that `get` or `list` gave, below zero when it has passed. For the browser or an action:
 * in a query the answer would stay as it was on the day the query last ran.
 */
export function daysUntil(expiresOn: string, now = Date.now()): number {
  return Math.round(Date.parse(expiresOn) / 86_400_000) - Math.floor(now / 86_400_000);
}
