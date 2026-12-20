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

`renderToString` runs the component once, synchronously: bindings and control flow produce their current values, then everything it created is disposed. Event handlers aren't registered and `onMount` callbacks don't run, since nothing is mounted. Control-flow blocks leave comment markers (`<!--Show-->`) in the HTML.

Elements are created through the global `document` while a render runs, so create one `window` when the server starts and pass it to every render. Where a global `document` already exists (a browser, or tests with a DOM), leave `window` out of the `RenderToStringOptions`.

## Async data

A `resource` still loading renders its loading state. `renderToStringAsync` waits until every resource request started during the render has settled, including requests that start as earlier data arrives, so the HTML has the data:

```ts
import { Window } from "happy-dom";
import { $, Match, div, h1, p, resource } from "fia";
import { renderToStringAsync } from "fia/server";

const window = new Window();
type User = { name: string };

function Profile() {
  const user = resource(() => fetch("https://example.com/api/me").then((r) => r.json() as Promise<User>));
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

Mount the same component over the server's HTML. `mount` replaces the target's content with a fresh render, which takes over the page:

```ts
mount(() => div({ class: "app" }, () => h1("Hello from the server")), "#app");
```

> [!NOTE]
> Fia doesn't hydrate yet: the client renders again instead of adopting the server's nodes, and a resource fetches its data again. The server HTML still gives users and crawlers the content before the script runs. Hydration is on the [roadmap](https://github.com/o-sofos/fia/blob/main/ROADMAP.md).
