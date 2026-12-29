// Copied next to a trial's hidden checks (see measure.ts): opens the app's whole
// page, as its main.ts builds it, and records what Fia sees wrong with it.
import { test } from "bun:test";
import { appendFileSync } from "node:fs";
import { audit } from "@fia/core/a11y";

test("the page opens", async () => {
  const page = "../main";
  await import(page);
  // The users app answers after 200 ms, and fia/dev looks at buttons 100 ms after a change
  await new Promise((resolve) => setTimeout(resolve, 400));
  for (const { code } of audit(document)) appendFileSync(process.env["FIA_RAISED"]!, `${code}\n`);
});
