# Release Runbook

End-to-end checklist for cutting a release of **Fia** (`@fia/core`), updating **CI & docs**, and publishing the **VS Code extension (`vscode-fia`)** and **npm starter template (`create-fia`)**.

> [!IMPORTANT]
> **Publish order matters.**
> 1. **JSR** (`@fia/core`) via pushing tag `v<version>`
> 2. **GitHub Release** notes
> 3. **VS Code Marketplace & Open VSX** (`vscode-fia`) — *before* `create-fia`, because the template recommends the extension in `.vscode/extensions.json`
> 4. **npm** (`create-fia`)

> [!TIP]
> Once versions are bumped and committed, `bun run publish:all` automates steps 2–5 and 7–8 (it skips registries already live at `<version>` and supports `--dry-run`, `--skip-gates`, `--skip-jsr`, `--skip-vsce`, `--skip-ovsx`, `--skip-npm`). After pushing the tag it reminds you to approve the publish run on GitHub, and waits up to 3 hours for JSR. If it stops, run it again.

## Files whose versions must stay in sync

| Artifact | Version file | Notes |
|---|---|---|
| `@fia/core` (JSR) | `jsr.json` | **Source of truth** for JSR publishing and docs site |
| `create-fia` (npm) | `create-fia/package.json` | Verified against `jsr.json` by `bun run check:template` |
| `o-sofos.fia` (VS Code / Open VSX) | `vscode-fia/package.json` | Verified against `jsr.json` by `bun run check:vscode` |
| Root `package.json` | `package.json` | Private workspace manifest; **not** published and intentionally drifted — leave it alone |

---

## 1. Check what is live & pick the next version

Compare against what JSR actually serves (not just the latest git tag):

```bash
curl -s https://api.jsr.io/scopes/fia/packages/core | grep -oE '"(latestVersion|score)":[0-9a-zA-Z."]+'
git tag --list 'v*' --sort=-v:refname | head -5
git log --oneline <last-published-ref>..HEAD
```

- Pre-1.0 rule: **breaking changes** or **new public API** bump **minor** (`0.x.0`); fixes and internal perf improvements bump **patch** (`0.x.y`).
- If you added a new public entry point, confirm it is synced across `jsr.json`, `package.json`, and `ENTRY_POINTS` in `scripts/docs/api.ts`.

---

## 2. Run all CI gates locally

These match `.github/workflows/ci.yml`:

```bash
bun run test:types \
  && bun run test:coverage \
  && bun run size \
  && bun run check:pure \
  && bun run check:escapes \
  && bun run check:publish \
  && bun run check:fia \
  && bun run check:docs \
  && bun run check:template \
  && bun run check:evals \
  && bun run check:vscode \
  && FIA_FUZZ_SCALE=20 bun test src/core -t property --timeout 120000
```

`check:publish` is the JSR dry run. Read the files it lists against the allowlist (`src/core`, `src/testing` minus `setup.ts`/`*.test.ts`, `README.md`, `jsr.json`).

---

## 3. Bump versions, rebuild docs, commit & tag

1. Update `"version"` to `<version>` in:
   - `jsr.json`
   - `create-fia/package.json`
   - `vscode-fia/package.json`
2. Rebuild and verify the docs site (it displays `jsr.json`'s version):
   ```bash
   bun run build:docs && bun run check:docs
   ```
3. Commit and tag (repo convention: lowercase `release <version>`):
   ```bash
   git add jsr.json create-fia/package.json vscode-fia/package.json docs/
   git commit -m "release <version>"
   git tag v<version>
   ```

---

## 4. Push `main` and tag `v<version>` (publishes to JSR)

> [!CAUTION]
> Pushing `v<version>` triggers `.github/workflows/publish.yml` and publishes irreversibly to JSR. Double-check the version and gate results before running.

```bash
git push origin main && git push origin v<version>
```

---

## 5. Watch CI & verify JSR

Follow both workflows (`ci.yml` on `main`, `publish.yml` on `v<version>`):

```bash
gh run list --repo o-sofos/fia --workflow ci.yml --limit 2
gh run list --repo o-sofos/fia --workflow publish.yml --limit 1
gh run watch <run-id> --repo o-sofos/fia --exit-status
```

Verify JSR serves the new version with a 100% score:

```bash
curl -s https://api.jsr.io/scopes/fia/packages/core | grep -oE '"(latestVersion|score)":[0-9a-zA-Z."]+'
```

---

## 6. Create GitHub Release notes

Write user-facing notes covering everything since the last **published** JSR version (not just the last tag):
- **Upgrading from `<previous>`:** behavior changes first, then type changes that can break compiling code (or state plainly that there are none).
- **New / Fixes / Performance:** user-facing API calls, not raw commit subjects.
- Install line and links to relevant docs pages.

```bash
gh release create v<version> --repo o-sofos/fia --verify-tag --latest --title v<version> --notes-file notes.md
```

---

## 7. Publish the VS Code / LSP extension (`vscode-fia`)

`vscode-fia` bundles this release's `fia-analyzer` and must go out **before** `create-fia`.

```bash
bun run package:vscode                                                         # writes vscode-fia/fia-<version>.vsix (gitignored)
node_modules/.bin/vsce publish --packagePath vscode-fia/fia-<version>.vsix     # VS Code Marketplace (publisher: o-sofos)
bunx ovsx publish vscode-fia/fia-<version>.vsix                                # Open VSX (requires OVSX_PAT)
```

Verify both listings update (Marketplace scan takes a few minutes):

```bash
node_modules/.bin/vsce show o-sofos.fia
```

> [!NOTE]
> - **VS Code Marketplace auth:** run `vsce login o-sofos` in your own terminal. Note that Azure DevOps stops accepting all-org PATs on **2027-01-27** — after that date, use `az login` with `vsce publish --azure-credential`.
> - **Open VSX auth:** set `OVSX_PAT` for the `o-sofos` namespace.

---

## 8. Publish the npm starter template (`create-fia`)

Inspect the packed tarball, then publish to npm:

```bash
cd create-fia
npm pack --dry-run
npm publish
```

Verify:

```bash
npm view create-fia version
```

---

## 9. Optional: update local benchmark metadata

`benchmark_repo/` is gitignored, so this is local only:
- Update `"frameworkVersion"` in `benchmark_repo/frameworks/keyed/fia/package.json` if you want the benchmark runner label to match `<version>`.
- Rebuild with `cd benchmark_repo/frameworks/keyed/fia && bun run build-prod`.

---

## Troubleshooting

- **`jsr publish` fails with `actorNotAuthorized`:** link `o-sofos/fia` in `jsr.io/@fia/core/settings`, then run `gh run rerun <run-id> --failed` (no new tag needed).
- **JSR score below 100:** check `jsr.io/@fia/core/score`. `bun run check:docs` catches documentation items; runtime compatibility flags live in package settings.
- **`check:template` or `check:vscode` fails on version mismatch:** make sure `jsr.json`, `create-fia/package.json`, and `vscode-fia/package.json` all share the exact same `"version"`.
- **GitHub Pages docs out of date:** confirm `docs/` was rebuilt with `bun run build:docs` and committed before pushing `main`.
- **Release notes need edits:** run `gh release edit v<version> --repo o-sofos/fia --notes-file notes.md`.
