import { enableDiagnostics } from "./core/dev/dev";
import Playground from "./playground/index";

export function ExamplesLauncher() {
  enableDiagnostics();
  return Playground()
}
