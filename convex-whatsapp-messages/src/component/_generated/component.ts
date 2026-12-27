/* eslint-disable */
/**
 * Generated `ComponentApi` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type { FunctionReference } from "convex/server";

/**
 * A utility for referencing a Convex component's exposed API.
 *
 * Useful when expecting a parameter like `components.myComponent`.
 * Usage:
 * ```ts
 * async function myFunction(ctx: QueryCtx, component: ComponentApi) {
 *   return ctx.runQuery(component.someFile.someQuery, { ...args });
 * }
 * ```
 */
export type ComponentApi<Name extends string | undefined = string | undefined> =
  {
    messages: {
      clear: FunctionReference<
        "mutation",
        "internal",
        { olderThanDays: number },
        number,
        Name
      >;
      get: FunctionReference<
        "query",
        "internal",
        { id: string },
        null | {
          createdAt: number;
          error: null | { code: string; text: string };
          id: string;
          reference: null | string;
          status:
            "queued" | "accepted" | "sent" | "delivered" | "read" | "failed";
          template: null | string;
          to: string;
          updatedAt: number;
        },
        Name
      >;
      list: FunctionReference<
        "query",
        "internal",
        { limit: number; to?: string },
        Array<{
          createdAt: number;
          error: null | { code: string; text: string };
          id: string;
          reference: null | string;
          status:
            "queued" | "accepted" | "sent" | "delivered" | "read" | "failed";
          template: null | string;
          to: string;
          updatedAt: number;
        }>,
        Name
      >;
      send: FunctionReference<
        "mutation",
        "internal",
        {
          buttons?: Array<string>;
          from?: string;
          header?: string;
          language?: string;
          reference?: string;
          template?: string;
          text?: string;
          to: string;
          variables?: Array<string>;
        },
        string,
        Name
      >;
    };
  };
