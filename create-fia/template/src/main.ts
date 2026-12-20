import { mount } from "@fia/core";
import { App } from "./App";

// Dev-only warnings for mistakes the types can't catch, including a live
// accessibility audit (WCAG 2.2 AA); a separate chunk production never loads.
if (location.hostname === "localhost") {
  void import("@fia/core/dev").then(({ enableDiagnostics }) => enableDiagnostics());
}

mount(App, "#app");
