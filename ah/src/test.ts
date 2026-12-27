/// <reference types="vite/client" />
import type { TestConvex } from "convex-test";
import type { GenericSchema, SchemaDefinition } from "convex/server";
import schema from "./component/schema.js";

const modules = import.meta.glob("./component/**/*.ts");

/** Adds the component to a `convexTest` instance, under the name it has in your convex.config.ts. */
export function register<Schema extends SchemaDefinition<GenericSchema, boolean>>(t: TestConvex<Schema>, name = "domainExpiry") {
  t.registerComponent(name, schema, modules);
}

export default { register, schema, modules };
