---
name: verify
description: Verify Oxforge the way a consumer gets it. Packs the tarball, installs it in a throwaway app, runs `oxforge init`, then runs oxlint and oxfmt on good and bad code. Use after changing the CLI, presets, rules, format config or package exports. Skip for docs-only or test-only changes.
---

# Verify Oxforge

`pnpm check` is the repo's own gate. This skill shows what a person sees after installing the package. It never publishes.

## Launch

Needs Node 26, pnpm 12, `jq` and the npm registry. No secrets, no ports. Run everything in one shell, from the repo root. The build happens in a copy under `$RUN`, so the checkout stays unchanged and two runs can go side by side.

`iso` gives a command a temporary home folder, so your own pnpm store and settings are neither read nor changed. `files` lists what is in the checkout, without ignored files.

```sh
REPO=$PWD; RUN=$(mktemp -d) && : > "$RUN/.verify-run" && EVIDENCE=${VERIFY_EVIDENCE:-$(mktemp -d)} && mkdir -p "$EVIDENCE" "$RUN/home" "$RUN/src" "$RUN/app" && echo "evidence: $EVIDENCE"
iso() { env -u PNPM_HOME -u XDG_CONFIG_HOME -u XDG_CACHE_HOME -u XDG_DATA_HOME -u XDG_STATE_HOME HOME="${RUN:?}/home" "$@" < /dev/null; }
files() { (cd "$REPO" && comm -23 <(git ls-files -co --exclude-standard | sort -u) <(git ls-files -d | sort -u)); }
sums() { files | (cd "$REPO" && tr '\n' '\0' | xargs -0 shasum 2>/dev/null); }
SUMS=$(sums); files | tar -C "$REPO" -cf - -T - | tar -xf - -C "$RUN/src"
(cd "$RUN/src" && iso pnpm install --frozen-lockfile && iso pnpm pack --pack-destination "$RUN") > "$EVIDENCE/pack.txt" 2>&1; echo "pack exit $?"
cd "$RUN/app" && echo '{"name":"app","private":true,"type":"module"}' > package.json &&
  echo '{"compilerOptions":{"strict":true,"module":"nodenext","target":"es2023","jsx":"react-jsx","noEmit":true}}' > tsconfig.json &&
  iso pnpm add -D "$RUN"/aranlucas-oxforge-*.tgz oxlint oxfmt oxlint-tsgolint typescript && iso pnpm exec oxforge --help && echo ready
```

Ready when it prints `pack exit 0`, the usage line and `ready`. If not, stop and read `$EVIDENCE/pack.txt`.

## Doctor

Read-only. Expect the commit you mean to test, the tool versions, then `build matches the checkout`, `installed files match` and `presets are up to date`. Only then does it set `CHECKED`, which every step needs: without it a step stops before it writes or deletes anything.

```sh
AT="$RUN/app/node_modules/@aranlucas/oxforge" KEYS='{version,type,bin,exports,dependencies,peerDependencies}'
checks() {
  git -C "$REPO" log -1 --format='%h %s'; git -C "$REPO" status --short
  node --version; iso pnpm --version; iso pnpm exec oxlint --version; iso pnpm exec oxfmt --version
  [ -n "$SUMS" ] && [ "$SUMS" = "$(sums)" ] && echo 'ok: build matches the checkout'
  (for d in bin configs dist rules src README.md NOTICE.md CHANGELOG.md LICENSE; do diff -r -x plugin.ts "$RUN/src/$d" "$AT/$d" || exit 1; done) &&
    diff <(jq "$KEYS" "$RUN/src/package.json") <(jq "$KEYS" "$AT/package.json") && echo 'ok: installed files match'
  diff -r "$REPO/configs" "$RUN/src/configs" && echo 'ok: presets are up to date'
}
doctor() { CHECKED=; checks 2>&1 | tee "$EVIDENCE/doctor.txt"; [ "$(grep -c '^ok: ' "$EVIDENCE/doctor.txt")" = 3 ] && CHECKED=$RUN || { echo 'STOP: Doctor failed'; return 1; }; }
doctor
```

## Drive

Run both, in this order. [features/README.md](features/README.md) holds the baseline and proof rules.

- [features/init.md](features/init.md): set up an app with `oxforge init`, and try to make it overwrite a config.
- [features/presets.md](features/presets.md): lint and format good and bad code with the installed presets.

If you changed a rule or preset, add code that should trip it and the closest code that should not.

## Evidence

`$EVIDENCE` holds `pack.txt` (build and tarball contents), `init.txt` and `presets.txt` (output and exit codes).

## Clean up

```sh
cd "$REPO" && [ "$SUMS" = "$(sums)" ] && echo 'checkout unchanged'
[ -f "${RUN:?}/.verify-run" ] && rm -rf "$RUN"; ls "$EVIDENCE"; echo "evidence kept: $EVIDENCE"
```

## Report

For each step give the exit code and the lines that matter. Name the preset or rule you changed and show its output before and after. Say that nothing was published, that the Tailwind and shadcn presets were only loaded, and which steps you skipped.
