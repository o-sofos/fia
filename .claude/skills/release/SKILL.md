---
name: release
description: Cut a Fia release to JSR — bump the version in jsr.json, run every gate, tag v<version>, (after explicit confirmation) push the tag that triggers the publish workflow, watch it, check JSR and write the GitHub release notes. Use when the user asks to release, publish or bump the version.
---

# Releasing @fia/core

Publishing happens in `.github/workflows/publish.yml` when a `v*` tag is pushed. **The version that gets published is `jsr.json`'s `version`.** `package.json`'s `version` isn't published and has drifted, so leave it alone.

## Steps

1. **Pick the version.** Compare against the version JSR actually serves, not the newest tag or `jsr.json` (a bump can be committed and never published; 0.3.16 was). Find the commit it was published from, then read everything since:
   ```bash
   curl -s https://api.jsr.io/scopes/fia/packages/core | grep -o '"latestVersion":"[^"]*"'
   git tag --list 'v*' --sort=-v:refname | head -3   # no tags for 0.3.x: find those releases by the jsr.json bump
   git log --oneline <last-published-ref>..HEAD
   ```
   Propose patch, minor or major from the changes (the API is pre-1.0, so a breaking change means a minor bump) and confirm the number with the user.

2. **Run every gate.** These are the same checks CI runs. All must pass:
   ```bash
   bun run test:types && bun run test:coverage && bun run size && bun run check:pure && bun run check:escapes && bun run check:docs && bun run check:template && bun run check:evals \
     && FIA_FUZZ_SCALE=20 bun test src/core -t property
   ```
   Also check what will be published: `bun x jsr publish --dry-run --allow-dirty` should list only `src/core`, `src/testing` (the `@fia/core/testing` harness, without `setup.ts` or tests), the README and `jsr.json`. `publish.include` in `jsr.json` is an allowlist.

3. **Bump and commit.** Edit the `version` in `jsr.json` and the same version in `create-fia/package.json` (check:template fails when they differ), run `bun run build:docs` (the site shows the version) and `bun run check:docs`, then commit them with the message `release <version>`, following the repo style (lowercase, no prefix).

4. **Tag locally:** `git tag v<version>`.

5. **Stop and confirm before pushing.** Pushing the tag publishes to JSR, and that can't be undone: JSR versions are immutable. Show the user the commit, the tag and the gate results, and ask before running:
   ```bash
   git push origin main && git push origin v<version>
   ```

6. **Watch the publish and check JSR.** Don't stop at the push: follow the run to the end, then confirm the version is live.
   ```bash
   gh run list --repo o-sofos/fia --workflow publish.yml --limit 1   # the run for v<version>
   gh run watch <run-id> --repo o-sofos/fia --exit-status
   curl -s https://api.jsr.io/scopes/fia/packages/core               # latestVersion = <version>, score = 100
   ```
   If `jsr publish` fails with `actorNotAuthorized`, the package isn't linked to the repo: the maintainer links `o-sofos/fia` at jsr.io/@fia/core/settings, then `gh run rerun <run-id> --failed` (no new tag needed). A score below 100 means a check on jsr.io/@fia/core/score regressed; `check:docs` guards the documentation ones, the runtime boxes are in the package settings.

7. **Write the GitHub release.** Every release gets notes, written for people who use Fia, without being asked. Cover every change since the last *published* version (step 1), not since the last tag:
   - **Upgrading from <previous>:** behaviour changes first (what used to happen, what happens now, what to change), then type changes that can turn compiling code into errors. Say plainly if there are none.
   - **New**, **Fixes**, **Performance**: what a user can now do or no longer hits, with the call form, not the commit subjects.
   - An install line, and links to the guide page of each new feature.

   Check every API claim against the source before publishing (signatures, names, what a callback receives), then:
   ```bash
   gh release create v<version> --repo o-sofos/fia --verify-tag --latest --title v<version> --notes-file notes.md
   ```
   A release can be edited later (`gh release edit`), so this needs no confirmation; the tag push in step 5 does.

8. **The starter template (`create-fia`).** After the JSR publish succeeds, `create-fia` can go to npm so `bun create fia` scaffolds an app on the new version. It's a separate, irreversible publish under the maintainer's npm account: ask first, then run `cd create-fia && npm publish` (check the contents beforehand with `npm pack --dry-run`).
