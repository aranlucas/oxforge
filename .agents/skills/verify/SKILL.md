---
name: verify
description: Verify Oxforge the way a consumer gets it. Packs the tarball, installs it in a throwaway app, runs `oxforge init`, then runs oxlint and oxfmt on good and bad code. Use after changing the CLI, presets, rules, format config or package exports. Skip for docs-only or test-only changes.
---

# Verify Oxforge

`pnpm check` is the repo's own gate. This skill shows what a person sees after installing the package.

## Launch

Needs Node 26, pnpm, and the npm registry or a warm pnpm store. No secrets, no ports. Run everything in one shell, from the repo root.

```sh
pnpm install --frozen-lockfile
OUT=$(mktemp -d)
pnpm pack --pack-destination "$OUT"   # runs the build first
mkdir "$OUT/app" && cd "$OUT/app"
echo '{"name":"app","private":true,"type":"module"}' > package.json
echo '{"compilerOptions":{"strict":true,"module":"nodenext","target":"es2023","noEmit":true}}' > tsconfig.json
pnpm add -D "$OUT"/aranlucas-oxforge-*.tgz oxlint oxfmt oxlint-tsgolint typescript
```

Ready when `pnpm exec oxforge --help` prints the usage line and exits 0.

## Drive

1. Set up the app. Exit 0, `Created .oxlintrc.json and oxfmt.config.ts`.

```sh
pnpm exec oxforge init --react --vitest
```

2. Lint bad code. Exit 1 with four errors: `no-unknown-returns`, `no-inline-types`, `require-readable-spacing`, and `no-floating-promises`. The last one proves type-aware linting works.

```sh
cat > bad.ts <<'TS'
export function read(value: { readonly id: string }): unknown { return value.id }
Promise.resolve(1);
TS
pnpm exec oxlint
```

3. Fix it. Lint prints nothing, format prints `All matched files use the correct format.`, both exit 0.

```sh
rm bad.ts
cat > good.ts <<'TS'
export function shout(text: string): string {
  return text.toUpperCase();
}
TS
pnpm exec oxfmt && pnpm exec oxlint && pnpm exec oxfmt --check
```

If you changed a rule or preset, add code to `bad.ts` that should trip it, and code to `good.ts` that should not.

Then try to break it:

```sh
cksum .oxlintrc.json oxfmt.config.ts; pnpm exec oxforge init --react --vitest; cksum .oxlintrc.json oxfmt.config.ts   # 4
rm oxfmt.config.ts; pnpm exec oxforge init --react --vitest                     # 5
rm oxfmt.config.ts; echo '{"rules":{}}' > .oxlintrc.json
pnpm exec oxforge init; cat .oxlintrc.json; ls                                  # 6
rm .oxlintrc.json; pnpm exec oxforge init --bogus                               # 7
pnpm exec oxforge init --no-type-aware
printf 'Promise.resolve(1);\n' > floating.ts; pnpm exec oxlint                  # 8
```

4. A second init exits 1 with `Existing config: .oxlintrc.json, oxfmt.config.ts`. The checksums do not change.
5. After an interrupted setup, the same init creates only the missing file and exits 0.
6. With someone else's config, init exits 1, the file still reads `{"rules":{}}`, and no `oxfmt.config.ts` appears.
7. An unknown flag exits 1 with `Unknown option: --bogus` and writes nothing.
8. Without type-aware rules, init exits 0 and lint misses the floating promise.

## Clean up

```sh
cd - && rm -rf "$OUT"
```

## Report

For each step give the command, exit code and the lines that matter. Name the preset or rule you changed and show its before and after output. Say which steps you skipped.
