import { mount } from "@fia/core";
import { App } from "./App";

// Dev-only warnings for mistakes the types can't catch; a separate chunk
// that production never loads.
if (location.hostname === "localhost") {
  void import("@fia/core/dev").then(({ enableDiagnostics }) => enableDiagnostics());
}

mount(App, "#app");
