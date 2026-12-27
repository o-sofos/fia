# Fia against other frameworks

This folder holds the comparison on Fia's landing page: the app that was measured, the script that ran it, and every sample it took.

The tests are those of [js-framework-benchmark](https://github.com/krausest/js-framework-benchmark), the one most frameworks are compared with. Each framework renders the same table, and Chrome's own trace gives the time from the click until the result is painted.

| File | What it is |
|---|---|
| `fia/` | Fia's app, written like the harness's Solid app |
| `run.ts` | Runs the harness and writes `results.json` |
| `results.json` | Every sample, with the harness's records as it wrote them |
| `results.ts` | Computes medians and scores from `results.json`. The landing page uses it |

## How it was measured

- The harness is unmodified: same warm-ups, same CPU slowdowns, same Chrome flags. Chrome ran headless.
- Every app is a production build of the framework's current release. The harness's apps that were behind were updated first. Solid 1 is there as well, since Solid 2 is only weeks old. `results.json` has the versions, the Chrome version, the machine and the harness commit.
- The harness's own check confirms that all of the apps are keyed.
- The samples come from three passes over all frameworks with five runs per test each. "Select a row" gets ten more in each pass, as the harness does by default. No sample was dropped.
- The figure for a test is the median of the total time: script, layout and paint.
- The score is the harness's own. Each median is divided by the fastest framework's, and the nine factors go into a weighted geometric mean. A score of 1.00 means fastest in every test.

## What it doesn't show

- It's one machine and one browser. Another computer gives other times, and close results can swap places.
- It measures creating and changing a large table. It says nothing about memory, start-up time or download size.
- Fia's authors wrote and ran it. It isn't part of the official results.

## Run it yourself

1. Clone js-framework-benchmark and follow its README: install and build `server`, `webdriver-ts` and the frameworks listed in `results.ts`.
2. Start its server with `npm start`.
3. Close other programs, then run this from Fia's repository. It takes about an hour.

   ```sh
   bun run bench:frameworks --harness <path to js-framework-benchmark> --chrome <path to Chrome>
   ```

4. Print the medians, the scores, and the score of each pass:

   ```sh
   bun bench/frameworks/results.ts
   ```
