/** A Markdown file imported `with { type: "text" }`: Bun puts its text in the bundle. */
declare module "*.md" {
  const text: string;
  export default text;
}
