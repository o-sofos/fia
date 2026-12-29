# What is caught, measured

How many mistakes do TypeScript and [`fia-analyzer`](guide/type-safety.md#fia-check) catch before your app runs, and how many get past them? For each release we plant mistakes in working apps and count.

## Results {#results}

<!-- numbers: written by `bun run measure` -->

Fia 0.18.2, TypeScript 7.0.2, measured on 2026-12-29.

**605 mistakes planted. 204 didn't compile, `fia-analyzer` reported 139 more, and 218 broke the app with no warning.** So 61% of the mistakes that break an app were caught before it ran. Of the ones that compile, `fia-analyzer` caught 38%.

How many of each kind TypeScript rejected, `fia-analyzer` reported, and both missed:

| Mistake | TypeScript | `fia-analyzer` | Missed | No effect |
|---|---|---|---|---|
| A line is left out | 10 | 25 | 52 | 4 |
| A prop or option is left out | 25 | 16 | 32 | 9 |
| The last argument is left out | 17 | 7 | 11 | 1 |
| A string has a typo | 54 | 6 | 43 | 6 |
| A `div` stands where another element belongs | 16 | 19 | 3 | 12 |
| A value is read once instead of bound: `x` for `$(() => x)` | 0 | 15 | 0 | 1 |
| A signal's value is passed instead of the signal: `x.value` for `x` | 2 | 2 | 1 | 0 |
| A signal is read without tracking: `peek()` for `value` | 0 | 0 | 6 | 3 |
| State that changes isn't declared mutable | 16 | 0 | 0 | 0 |
| A changed copy isn't assigned: `x.filter(…)` for `x = x.filter(…)` | 0 | 0 | 4 | 1 |
| A function is called where it should be passed: `f()` for `() => f()` | 17 | 0 | 1 | 0 |
| An element or effect is created in a timer | 0 | 48 | 1 | 0 |
| `=` stands where `===` belongs | 21 | 1 | 6 | 0 |
| A comparison, condition, number or boolean is wrong | 26 | 0 | 58 | 7 |
| All | 204 | 139 | 218 | 44 |

Of the 218 missed, Fia noticed 9 itself once the app ran, with `fia/dev` or the accessibility audit. The other 209 showed only in the app's own tests.

For 4 of the mistakes reported, nothing went wrong when the app ran. The codes reported there: W114.

`fia-analyzer` on apps that work:

| App | Files | Lines | Problems reported | Calls it couldn't follow | Time |
|---|---|---|---|---|---|
| The docs site, with its demos | 32 | 2,939 | 0 | 1 | 3.5 s |
| The examples and the playground | 8 | 665 | 0 | 0 | 1.9 s |
| The starter template | 2 | 101 | 0 | 0 | 1.2 s |

Times are for one check from nothing, on AMD Ryzen 7 6800H with Radeon Graphics.

Reported wrongly in the six small apps, before any mistake was planted: W219 by Fia as the app ran (the `todo` app).

<!-- /numbers -->

Every mistake planted, with its line and what happened, is in the [results files](https://github.com/o-sofos/fia/tree/main/evals/numbers), one per release.

## How it is measured {#how}

We start from six small apps that work: a todo list, a signup form, an async search, a settings panel, an inbox and a tab widget. A script makes one mistake at a time, at every place in the code where that kind of mistake fits. Nothing is picked by hand, and the kinds were chosen before we saw any result.

Each changed app then goes through the same steps:

1. **TypeScript** checks it, in strict mode. An error that is only about an unused name doesn't count.
2. **`fia-analyzer`** checks it, with its default settings.
3. **The app runs.** Its tests try every feature, and its page opens with [`fia/dev`](guide/debugging.md) and the [accessibility audit](guide/accessibility.md) watching. If a test fails or either of them warns, the mistake broke the app.

A mistake that breaks the app without a word from step 1 or 2 is **missed**. One that changes nothing the tests can see has **no effect**, and counts neither way.

## What the numbers don't say {#limits}

- **Many misses can't be caught this way.** "Archvie" on a button, `<` where the task needs `<=`, or a missing **Reset** button are only wrong if you know what the app is for. Your [tests](guide/testing.md) are what catches those.
- **The share depends on the mix.** Every place counts once, so a kind of mistake with many places weighs more. People and agents make some of these mistakes far more often than others. Compare one row across releases rather than the totals.
- **The apps are small, and ours.** A large app has more code the analyzer can't follow. It says which calls those are [each time it runs](guide/type-safety.md#fia-check-coverage).
- **The apps that work are ours too**, and we fix or explain whatever the analyzer reports in them. Finding nothing there shows that real code can pass, not that a wrong report is impossible. If you get one, please [open an issue](https://github.com/o-sofos/fia/issues).

## Run it yourself {#run}

In a clone of the [repository](https://github.com/o-sofos/fia):

```bash
bun install
bun run measure                 # the code you have checked out
bun run measure --ref v0.18.2   # a release
```

It takes about a minute. The kinds of mistakes are in [`evals/mistakes.ts`](https://github.com/o-sofos/fia/blob/main/evals/mistakes.ts).
