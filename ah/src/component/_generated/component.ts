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
    domains: {
      check: FunctionReference<
        "mutation",
        "internal",
        { name: string; owner: string },
        boolean,
        Name
      >;
      get: FunctionReference<
        "query",
        "internal",
        { name: string; owner: string },
        null | {
          checkedAt: null | number;
          domain: string;
          expiresOn: null | string;
          name: string;
          owner: string;
          registrar: null | string;
          status:
            | "checking"
            | "ok"
            | "expired"
            | "on_hold"
            | "redemption"
            | "pending_delete"
            | "not_found"
            | "no_date"
            | "unreachable";
        },
        Name
      >;
      list: FunctionReference<
        "query",
        "internal",
        { limit: number; owner: string },
        Array<{
          checkedAt: null | number;
          domain: string;
          expiresOn: null | string;
          name: string;
          owner: string;
          registrar: null | string;
          status:
            | "checking"
            | "ok"
            | "expired"
            | "on_hold"
            | "redemption"
            | "pending_delete"
            | "not_found"
            | "no_date"
            | "unreachable";
        }>,
        Name
      >;
      unwatch: FunctionReference<
        "mutation",
        "internal",
        { name: string; owner: string },
        boolean,
        Name
      >;
      watch: FunctionReference<
        "mutation",
        "internal",
        { name: string; owner: string },
        {
          checkedAt: null | number;
          domain: string;
          expiresOn: null | string;
          name: string;
          owner: string;
          registrar: null | string;
          status:
            | "checking"
            | "ok"
            | "expired"
            | "on_hold"
            | "redemption"
            | "pending_delete"
            | "not_found"
            | "no_date"
            | "unreachable";
        },
        Name
      >;
    };
  };
