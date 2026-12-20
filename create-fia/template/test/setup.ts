// bun:test preload (bunfig.toml): a DOM for every test, reset before each
// one, and a failure for any test that leaves Fia's runtime dirty.
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterEach, beforeEach } from "bun:test";

GlobalRegistrator.register();

const { assertRuntimeIdle, resetDom } = await import("@fia/core/testing");

beforeEach(() => resetDom());
afterEach(() => assertRuntimeIdle());
