# Migrate from Vue

For people who know Vue and want to move a component, or a whole app, to Fia. The Vue code here is Vue 3 with `<script setup>`. If yours uses the Options API, see [Options API](#options-api) first.

You already know most of the model. A signal is a `ref`, a computed is a `computed`, and a component's setup runs once in both. What changes is the template: Fia has none. You call functions such as `div()` and `button()` in TypeScript, and pass a signal wherever the page should follow one.

## One component, both ways

A task list with a form, a list and a count.

```vue title="Vue"
<script setup lang="ts">
import { computed, ref } from "vue";

interface Task { id: number; title: string; done: boolean }

defineProps<{ heading: string }>();

const draft = ref("");
const tasks = ref<Task[]>([]);
const left = computed(() => tasks.value.filter((t) => !t.done).length);

function add() {
  tasks.value.push({ id: Date.now(), title: draft.value, done: false });
  draft.value = "";
}
</script>

<template>
  <section>
    <h2>{{ heading }}</h2>
    <p>{{ left }} left</p>
    <form @submit.prevent="add">
      <input v-model="draft" aria-label="New task" />
      <button type="submit">Add</button>
    </form>
    <ul>
      <li v-for="task in tasks" :key="task.id">
        <label><input v-model="task.done" type="checkbox" /> {{ task.title }}</label>
      </li>
    </ul>
  </section>
</template>
```

```ts title="Fia"
import { $, Each, Mut, button, form, h2, input, label, li, p, section, span, ul } from "fia";
import type { WritableSignal } from "fia";

interface Task { id: number; title: string; done: WritableSignal<boolean> }

export function Tasks(props: { heading: string }) {
  const draft = $(Mut(""));
  const state = $({ tasks: [] as Task[] }, "tasks");
  const left = $(() => state.tasks.filter((t) => !t.done.value).length);

  const add = (e: SubmitEvent) => {
    e.preventDefault();
    state.tasks = [...state.tasks, { id: Date.now(), title: draft.value, done: $(Mut(false)) }];
    draft.value = "";
  };

  return section(() => {
    h2(props.heading);
    p($(() => `${left.value} left`));
    form({ onsubmit: add }, () => {
      input({ type: "text", ariaLabel: "New task", value: draft, oninput: (e) => (draft.value = e.currentTarget.value) });
      button({ type: "submit", textContent: "Add" });
    });
    ul(() => {
      Each(() => state.tasks, (task) => {
        li(() => {
          label(() => {
            input({ type: "checkbox", checked: task.done, onchange: (e) => (task.done.value = e.currentTarget.checked) });
            span(task.title);
          });
        });
      });
    });
  });
}
```

`done` is a signal of its own because it changes while its row is on the page. [State](#state) explains why.

## What becomes what

| Vue | Fia |
|---|---|
| `ref(0)` | `$(Mut(0))` |
| `reactive({ … })` | A store: `$({ … }, "key")` |
| `shallowRef(value)` | `$(Shallow(value))` |
| `readonly(state)` | The default: leave `Mut` out |
| `computed(() => …)` | `$(() => …)` |
| `watchEffect(fn)` | `$e(fn)` |
| `watch(source, fn)` | See [Watchers](#watchers) |
| `onMounted` | `onMount`, from an element's children callback |
| `onUnmounted`, `onWatcherCleanup` | `onCleanup` |
| `nextTick()` | Nothing: the page is up to date after each write |
| `effectScope()` | `root` |
| `{{ text }}` | `p(text)`, `span(text)` |
| `:title="x"` | `{ title: x }`, with `x` a signal |
| `:class="{ on: active }"` | `{ class: { on: active } }` |
| `@click="save"` | `{ onclick: save }` |
| `@click.stop`, `@submit.prevent` | `e.stopPropagation()`, `e.preventDefault()` in the handler |
| `v-if`, `v-else` | `Show`, or a plain `if` when the condition never changes |
| `v-else-if` chains | `Match` |
| `v-show` | `{ hidden: $(() => !open.value) }` |
| `v-for` | `Each`, or a plain `for` when the list never changes |
| `v-model` | `value` and `oninput` |
| `v-html` | Set `el.innerHTML` in the children callback |
| `useTemplateRef("el")` | The element function returns the element |
| `defineProps` | The function's parameter |
| `defineEmits` | Callbacks in props |
| `defineModel` | A `WritableSignal` in props |
| `<slot />`, scoped slots | Callbacks, with arguments for scoped slots |
| `provide`, `inject` | `createContext`, `provide`, `useContext` |
| `<Teleport to="body">` | `Portal(document.body, () => { … })` |
| `onErrorCaptured` | `Catch` |
| `<Suspense>`, async `setup` | `resource` and `Match` |
| Pinia | A module that exports a store |
| `createApp(App).mount("#app")` | `mount(App, "#app")` |
| Vue Test Utils | [`fia/testing`](../guide/testing.md) |

## State

A `ref` with a primitive is a signal, and `.value` works the same way. There are three differences.

**Nothing unwraps `.value` for you.** Vue templates do. In Fia, pass the signal itself, or read `.value` inside `$(() => …)`:

```ts
const count = $(Mut(0));

p(count);                            // {{ count }}
p($(() => `Count: ${count.value}`)); // Count: {{ count }}
p(`Count: ${count.value}`);          // ❌ W104: read once, always "Count: 0"
```

The last line is the mistake to watch for, because a template never makes it. [`fia-analyzer`](../guide/type-safety.md#fia-check) reports it at compile time.

**State is read-only until you opt in.** `$(0)` can't be written, and a store's keys can't either unless you name them. That is a compile error, so you find out at once:

```ts
const filters = $({ query: "", page: 1, pageSize: 20 }, "query", "page");

filters.page++;          // ✅ named
// @ts-expect-error
filters.pageSize = 50;   // ❌ not named
```

**Stores aren't deep.** `reactive()` lets you write at any depth. In a Fia store, a nested object's own keys are read-only, and you replace the object instead:

```ts
const state = $({ user: { name: "Ada", city: "London" } }, "user");

// Vue: state.user.city = "Paris"
state.user = { ...state.user, city: "Paris" };
```

When one field of an item in a list changes often, such as `task.done`, make that field a signal. Replacing the item also works, but it renders the row again: `Each` recognizes objects by identity, so a new object is a new row, and keyboard focus inside the old one is lost.

`$(Mut([…]))` is an array you can `push` to and `splice`, if you prefer that to replacing it ([Two ways to update](../guide/stores.md#two-ways-to-update)).

## Updates are synchronous

Vue collects changes and updates the page a moment later, so you wait with `nextTick()`. Fia updates before the next line runs:

```ts
const open = $(Mut(false));
const panel = section({ ariaLabel: "Details", hidden: $(() => !open.value) });

button("Open", () => {
  open.value = true;
  console.log(panel.offsetHeight); // already visible, no nextTick()
});
```

The other side of this: two writes are two updates. Put writes that belong together in [`batch`](../guide/reactivity.md#batching).

## Watchers

`watchEffect` is `$e`. It runs at once, and again when something it read changes. Clean up with `onCleanup`:

```ts
const symbol = $(Mut("ACME")); // @hide
declare function refresh(symbol: string): void; // @hide
$e(() => {
  const current = symbol.value;
  const id = setInterval(() => refresh(current), 5000);
  onCleanup(() => clearInterval(id));
});
```

`watch` differs in two ways: it names its source, and it doesn't run at the start. First ask whether you need it. A value computed from others is `$(() => …)`, and a request is a [`resource`](../guide/reactivity.md#async-data). If you do need the old and the new value, keep the old one:

```ts
const page = $(Mut(1)); // @hide
let previous = page.peek();

$e(() => {
  const next = page.value; // the source: the only thing this follows
  if (next === previous) return; // the first run
  const old = previous;
  previous = next;
  untrack(() => console.log(`page ${old} → ${next}`));
});
```

## Templates

`v-if` becomes [`Show`](../guide/control-flow.md#show). Its branch gets the value with `null` removed from the type:

```ts
type User = { name: string };
const session = $({ user: null as User | null }, "user");

Show(() => session.user, {
  then: (user) => p($(() => `Signed in as ${user.value.name}`)),
  else: () => p("Signed out"),
});
```

`v-else-if` chains become [`Match`](../guide/control-flow.md#match), which doesn't compile until every case is handled. `v-for` becomes [`Each`](../guide/control-flow.md#each), usually without a key.

A plain `if` or `for` works too, and is better when nothing changes. It's decided once, when the component runs.

To start a component over when an id changes, as `:key="id"` does, use `Each` over a list of one: `Each(() => [id.value], (id) => Profile({ id }))`.

## Components

A component is a function in a `.ts` file. Props are its parameter, events are callbacks, slots are callbacks too:

```vue title="Vue"
<script setup lang="ts" generic="T extends { id: number; name: string }">
defineProps<{ items: T[]; heading: string }>();
const emit = defineEmits<{ pick: [item: T] }>();
</script>

<template>
  <section>
    <h2>{{ heading }}</h2>
    <ul>
      <li v-for="item in items" :key="item.id">
        <button type="button" @click="emit('pick', item)">{{ item.name }}</button>
        <slot :item="item" />
      </li>
    </ul>
  </section>
</template>
```

```ts title="Fia"
function PickList<T extends { id: number; name: string }>(
  props: { items: Signal<readonly T[]>; heading: string; onPick: (item: T) => void },
  details: (item: T) => void,
) {
  return section(() => {
    h2(props.heading);
    ul(() => {
      Each(props.items, (item) => {
        li(() => {
          button(item.name, { type: "button" }, () => props.onPick(item));
          details(item);
        });
      });
    });
  });
}
```

- **A prop that changes is a `Signal<T>`.** In Vue every prop is reactive. In Fia the type says which ones are: `items` can change here, `heading` can't. The caller passes the signal, not its value.
- **Attributes don't fall through.** A `class` or `onclick` reaches the root element only if the component takes it and passes it on.
- **There's nothing to register.** Import the function and call it. An element appears where you call it, so pass a function, not an element, when a component should decide where something goes.

## Forms

`v-model` is two props, `value` and a handler that writes back. For a component, take a `WritableSignal`, as `defineModel` gives you:

```ts
function TextField(props: { name: string; value: WritableSignal<string> }) {
  return label(() => {
    span(props.name);
    input({ type: "text", value: props.value, oninput: (e) => (props.value.value = e.currentTarget.value) });
  });
}

const city = $(Mut(""));
TextField({ name: "City", value: city });
```

- `v-model.lazy` is `onchange` instead of `oninput`. `.trim` and `.number` are code in the handler.
- For a checkbox use `checked` and `onchange`.
- For a `select`, set `selected` on the option, not `value` on the `select`, because the options don't exist yet when the props are set:

  ```ts
  const size = $(Mut("m"));

  select({ ariaLabel: "Size", onchange: (e) => (size.value = e.currentTarget.value) }, () => {
    for (const s of ["s", "m", "l"]) option(s, { value: s, selected: $(() => size.value === s) });
  });
  ```

## Refs and lifecycle

An element function returns the element. `onMount` comes from the children callback, and runs when the element is in the page:

```ts
section((el, onMount) => {
  const search = input({ type: "search", ariaLabel: "Search" });
  onMount(() => {
    search.focus();
    console.log(el.offsetHeight);
  });
});
```

There is no `onUpdated` or `onBeforeMount`: code before `return` runs before the element is in the page, and an update has no lifecycle.

## Shared state

A composable stays what it is: a function that creates signals and returns them. A Pinia store becomes a module:

```ts title="cart.ts"
interface Item { name: string; price: number }

export const cart = $({ items: [] as Item[] }, "items");                                // state
export const total = $(() => cart.items.reduce((sum, item) => sum + item.price, 0)); // getter
export const addItem = (item: Item) => {                                                // action
  cart.items = [...cart.items, item];
};
```

There is no `storeToRefs`, because you don't take a store apart: `const { items } = cart` copies the value once. Read `cart.items` where you need it. On a server, a module is shared by every request, so state that belongs to one user goes in [context](../guide/components.md#context) there.

## Styles

Fia has no single-file components, so there is no `<style scoped>`. Move the styles to a `.css` file and import it, or use CSS modules if your bundler has them. Tailwind and other utility classes work as they are.

## Options API

Translate in two steps, in your head or in the code: Options API to Composition API, then to Fia.

| Options API | Fia |
|---|---|
| `data()` | A store: `$({ … }, "key")` |
| `computed` | `$(() => …)` |
| `methods` | Functions |
| `watch` | `$e`, or nothing: see [Watchers](#watchers) |
| `created` | The function's body |
| `mounted` | `onMount` |
| `beforeUnmount`, `unmounted` | `onCleanup` |
| `mixins` | Functions that return signals |
| `this.count` | `state.count`: there is no `this` |

## Move an app piece by piece

Vue and Fia can be on the same page, so you don't need one big rewrite. Fia needs no build plugin: [install it](../installation.md#install-the-package) next to Vue and write components in `.ts` files.

`fia-analyzer` needs TypeScript 7. If your `vue-tsc` still needs TypeScript 6, install 7 next to it under another name, `npm install -D typescript-7@npm:typescript@7`, and import the compiler's API from `typescript-7` in the [analyzer script](../guide/type-safety.md#fia-check-command).

**1. Start with a leaf**, a component with no Vue components inside. This wrapper mounts it, and turns a prop into a signal:

```vue title="Vue"
<script setup lang="ts">
import { onMounted, onUnmounted, useTemplateRef, watch } from "vue";
import { $, Mut, mount } from "fia";
import { PriceChart } from "./price-chart"; // written in Fia

const props = defineProps<{ symbol: string }>();
const host = useTemplateRef("host");
const current = $(Mut(props.symbol));
let unmount = () => {};

watch(() => props.symbol, (symbol) => (current.value = symbol));
onMounted(() => {
  if (host.value) unmount = mount(() => PriceChart({ symbol: current }), host.value);
});
onUnmounted(() => unmount());
</script>

<template><div ref="host" /></template>
```

**2. Move shared state.** Put it in Fia signals, and let the Vue components that are left read them through a composable:

```ts nocheck title="Vue"
import { computed, onScopeDispose, shallowRef } from "vue";
import { $e, type Signal } from "fia";

export function useSignalValue<T>(signal: Signal<T>) {
  const latest = shallowRef({ now: signal.peek() });
  onScopeDispose($e(() => {
    latest.value = { now: signal.value };
  }));
  return computed(() => latest.value.now);
}
```

**3. Move the parents.** A Fia component can hold a Vue one that isn't moved yet:

```ts nocheck title="Fia"
import { createApp } from "vue";
import { div, onCleanup } from "fia";
import OldTable from "./OldTable.vue"; // still Vue

export function OldTableHost() {
  return div((host) => {
    const app = createApp(OldTable);
    app.mount(host);
    onCleanup(() => app.unmount());
  });
}
```

**4. Mount the app with Fia** when only the root is left, and remove Vue.

> [!WARNING]
> While both are on the page, Vue's handlers run before Fia's. A Vue `@click.stop` keeps the event from every Fia handler inside it, because Fia listens on the document. The other way around has no effect: Vue has already handled the event.

`provide` and `inject` don't cross between the two. Pass what a component needs as props, or share a module.

## What Fia doesn't have

Check these before you start:

- **A router or a full-stack framework.** A small app can [`Match` on the route](../guide/control-flow.md#strings). There is no replacement for Nuxt or Vue Router. [Server rendering](../guide/server-rendering.md) and [hydration](../guide/server-rendering.md#on-the-client) are there, but streaming isn't.
- **`<Transition>`, `<TransitionGroup>` and `<KeepAlive>`.** `Show` removes its content at once. To animate, or to keep a component's state while it's hidden, leave it in the page and switch `hidden` or a class.
- **Vue's component libraries.** They only run in Vue. You can keep one in a host, as in step 3.
- **Custom directives.** Call a function with the element instead.

## Before you're done

1. Search for `.value` passed straight to an element, and for destructured stores. [`fia-analyzer`](../guide/type-safety.md#fia-check) reports the first.
2. Look at every `$e`. If it writes a signal, it should probably be a `$(() => …)`.
3. Use the page with a keyboard. Fia's types and analyzer check [accessibility](../guide/accessibility.md) more strictly than Vue does, so expect them to report problems the old app had.
4. If a coding agent does the work, give it [the instructions for agents](../agents.md) first.
