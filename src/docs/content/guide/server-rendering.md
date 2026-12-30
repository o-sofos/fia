# Server rendering

`fia/server` renders components to HTML on the server, for a fast first paint, for pages search engines read, and for static sites. Fia builds real DOM nodes, so the server needs a DOM implementation; Fia doesn't bundle one, so you choose it ([happy-dom](https://github.com/capricorn86/happy-dom), [linkedom](https://github.com/WebReflection/linkedom), jsdom).

```ts
import { Window } from "happy-dom";
import { div, h1 } from "fia";
import { renderToString } from "fia/server";

const window = new Window(); // one for the whole process

function App() {
  return div({ class: "app" }, () => {
    h1("Hello from the server");
  });
}

// A request handler, for Bun.serve, Deno.serve or any fetch-style server
export function handle(): Response {
  const html = renderToString(App, { window });
  return new Response(`<!doctype html><main id="app">${html}</main>`, {
    headers: { "content-type": "text/html" },
  });
}
```

`renderToString` runs the component once, synchronously: bindings and control flow produce their current values, then everything it created is disposed. Event handlers aren't registered and `onMount` callbacks don't run, since nothing is mounted. Control-flow blocks leave comment markers (`<!--Show-->`) in the HTML, and a `Catch` that shows its fallback marks it `<!--Catch:failed-->`, which [hydration](#on-the-client) reads.

Elements are created through the global `document` while a render runs, so create one `window` when the server starts and pass it to every render (infallible `string` return). Where a global `document` already exists (a browser, or tests with a DOM), you can omit `window` from `RenderToStringOptions`, in which case `renderToString` returns a `Result<string, FiaError<"E104">>`.

## Async data

A `resource` still loading renders its loading state. `renderToStringAsync` waits until every resource request started during the render has settled, including requests that start as earlier data arrives, so the HTML has the data:

```ts
import { Window } from "happy-dom";
import { $, Match, div, fetchJson, h1, p, resource } from "fia";
import { renderToStringAsync } from "fia/server";

const window = new Window();
interface User { readonly name: string }
const isUser = (value: unknown): value is User =>
  typeof value === "object" && value !== null && "name" in value && typeof value.name === "string";

function Profile() {
  // A server has no page to complete "/api/me" with: write the whole address
  const user = resource((signal) => fetchJson("https://example.com/api/me", isUser, { signal }));
  return div(() => {
    Match(user, "status", {
      loading: () => p("Loading…"),
      ready: (u) => h1($(() => u.value.data.name)),
      error: () => p("Couldn't load your profile"),
    });
  });
}

const html = await renderToStringAsync(Profile, { window, timeout: 5000 });
```

After `timeout` milliseconds (default 10 000, set in `RenderToStringAsyncOptions`) it stops waiting and renders whatever has loaded. The `ServerWindow` type accepts any object with a `document`.

## On the client

`hydrate` the same component over the server's HTML. Unlike `mount`, which replaces the target's content, it keeps the server's nodes: each element adopts the node already in the page, its event handlers and bindings attach to it, and text that's already right isn't written again.

```ts
const hydrated = hydrate(() => div({ class: "app" }, () => h1("Hello from the server")), "#app");
if (!hydrated.ok) console.error(hydrated.error.message);
```

Attributes the server rendered and the client doesn't set are removed, so the page ends up as a client render would leave it. The client must render what the server did. Where it renders something else (another tag, different text, the other branch of a `Show`), the rest of that element or block is rendered fresh, and [`fia/dev`](../errors.md#w108) warns W108 with the node where they part. Values only the browser has, like `localStorage` or the window size, belong in `onMount`, which runs after hydration.

Text typed into a field before the script loaded is kept: the field keeps the user's value instead of the one the component passes, and `hydrate` fires an `input` event on it (`change` for a checkbox, both for a `select` with a `value`) so the handlers see it. To show the value before the script loads, the server writes an input's `value` and `checked`, and an option's `selected`, into the HTML.

> [!NOTE]
> A `resource` fetches its data again in the browser, so a block that rendered the data on the server starts in its loading state, with a W108 warning.
