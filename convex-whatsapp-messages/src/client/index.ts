import type { GenericActionCtx, GenericDataModel, GenericMutationCtx, GenericQueryCtx } from "convex/server";
import type { Infer } from "convex/values";
import type { ComponentApi } from "../component/_generated/component.js";
import { message } from "../component/schema.js";

/** The arguments of your ON_STATUS mutation. */
export const onStatusArgs = { message };
/** The validator of what `get` and `list` give, for the `returns` of your own functions. */
export const messageValidator = message;

export type Message = Infer<typeof message>;

type QueryCtx = Pick<GenericQueryCtx<GenericDataModel>, "runQuery">;
type MutationCtx = Pick<GenericMutationCtx<GenericDataModel>, "runMutation"> | Pick<GenericActionCtx<GenericDataModel>, "runMutation">;

type Address = {
  /** The customer's number with its country code, like "+20 100 123 4567". */
  to: string;
  /** Your own name for this message, like `order-${id}-shipped`. A reference is sent once, however often you ask. */
  reference?: string;
  /** The WhatsApp number to send from, when the account has more than one. */
  from?: string;
};

export type Template = Address & {
  /** The name of an approved template. */
  template: string;
  /** Its language, such as "en" or "ar". */
  language?: string;
  variables?: string[];
  /** The link of its picture, video or document, or the text of its header variable. */
  header?: string;
  /** The values of its variable buttons. */
  buttons?: string[];
};

/** A plain text. WhatsApp only takes one in the 24 hours after the customer's last message. */
export type Text = Address & { text: string };

export class WhatsApp {
  constructor(private readonly component: ComponentApi) {}

  /**
   * Puts a message in the queue and gives its id. In a mutation it goes when the mutation commits:
   * one that throws sends nothing.
   */
  send(ctx: MutationCtx, message: Template | Text): Promise<string> {
    return ctx.runMutation(this.component.messages.send, message);
  }

  /** Where a message is: queued, accepted, sent, delivered, read or failed, and why it failed. */
  get(ctx: QueryCtx, id: string): Promise<Message | null> {
    return ctx.runQuery(this.component.messages.get, { id });
  }

  /** The newest messages, of everybody or of one number. Up to 50, or `limit` up to 500. */
  list(ctx: QueryCtx, { to, limit = 50 }: { to?: string; limit?: number } = {}): Promise<Message[]> {
    return ctx.runQuery(this.component.messages.list, { to, limit });
  }

  /** Deletes messages older than some days, up to 500 in one call. Gives how many it deleted. */
  clear(ctx: MutationCtx, olderThanDays: number): Promise<number> {
    return ctx.runMutation(this.component.messages.clear, { olderThanDays });
  }
}
