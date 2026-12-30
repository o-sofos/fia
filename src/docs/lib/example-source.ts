/** The part of a landing page demo (src/docs/demos) that its example shows: what the component's div() holds. */

export interface ExampleSource {
  readonly code: string;
  /** The class of the div() around it */
  readonly cls: string;
}

export function exampleSource(file: string): ExampleSource {
  const lines = file.split("\n");
  const start = lines.findIndex((line) => line.includes("return div("));
  const end = lines.findIndex((line) => line === "  });");
  return {
    code: lines
      .slice(start + 1, end)
      .map((line) => line.slice(4))
      .join("\n"),
    cls: /class: "([^"]*)"/.exec(lines[start] ?? "")?.[1] ?? "",
  };
}
