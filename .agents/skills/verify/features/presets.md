# Lint and format with the presets

An app extends the installed presets from `.oxlintrc.json`, or calls `oxforge()` in `oxlint.config.ts`. `oxfmt.config.ts` re-exports the shared format.

## Sub-features

- Type-aware rules, named types, React, Next.js and Vitest rules report real mistakes
- Clean code passes, and the formatter agrees with the linter
- `--no-type-aware` works without the type checker
- The README's TypeScript config behaves like the JSON one
- Every shipped preset loads

## How to get to it (user POV)

Run `pnpm exec oxlint` and `pnpm exec oxfmt --check` in an app that is set up.

## Driving it with oxlint and oxfmt

Preconditions: the shell and baseline from [README.md](README.md), and step 4 of [init.md](init.md) done.

1. Lint bad code. Expect `exit 1` with `no-inline-types`, `no-unknown-returns`, `require-readable-spacing`, `no-floating-promises` (this one proves type-aware linting), `no-img-element`, `alt-text` and `no-focused-tests`.

   ```sh
   lint() { { iso pnpm exec oxlint "$@"; echo "exit $?"; } 2>&1 | tee -a "$EVIDENCE/presets.txt" | cut -c1-160; }
   (cd "${CHECKED:?run Doctor first}/app" || exit
   cat > bad.ts <<'TS'
   export function read(value: { readonly id: string }): unknown { return value.id }
   Promise.resolve(1);
   TS
   mkdir -p sample; echo 'export const Photo = () => <img src="/a.png" />;' > photo.tsx
   printf 'import { test } from "vitest";\n\ntest.only("x", () => {});\n' > sample/a.test.ts
   lint
   )
   ```

2. Replace it with good code. Expect `exit 0` with no findings, then `All matched files use the correct format.` and `exit 0`.

   ```sh
   (cd "${CHECKED:?run Doctor first}/app" || exit
   rm -r bad.ts photo.tsx sample
   printf 'export function shout(text: string): string { return text.toUpperCase() }\n' > good.ts
   iso pnpm exec oxfmt; lint; cat good.ts
   { iso pnpm exec oxfmt --check; echo "exit $?"; } 2>&1 | tee -a "$EVIDENCE/presets.txt"
   )
   ```

3. Set up without type-aware rules. Expect `exit 0`: the floating promise is missed on purpose.

   ```sh
   (cd "${CHECKED:?run Doctor first}/app" || exit
   mkdir plain && ln -s ../node_modules plain/node_modules && echo 'Promise.resolve(1);' > plain/floating.ts
   (cd plain && init --no-type-aware && lint floating.ts); rm -r plain
   )
   ```

4. Use the TypeScript config from the README, word for word. Expect only `floating.ts` in the findings, with `no-floating-promises` and `exit 1`. A finding in `.claude` or `build` means the shared ignores were lost.

   ```sh
   (cd "${CHECKED:?run Doctor first}/app" || exit
   mkdir "$RUN/keep" .claude build && mv .oxlintrc.json good.ts "$RUN/keep/" && echo node_modules > .gitignore
   awk '/^### Programmatic/{s=1} s&&/^```$/{exit} s==2{print} s&&/^```ts/{s=2}' "$AT/README.md" | tee oxlint.config.ts
   echo 'Promise.resolve(1);' | tee floating.ts .claude/ignored.ts > build/ignored.ts
   lint; rm -r .claude build floating.ts oxlint.config.ts .gitignore; mv "$RUN/keep/.oxlintrc.json" "$RUN/keep/good.ts" .
   )
   ```

5. Load every shipped preset at once, with the two optional plugins. Expect `12 presets`, `no-silent-promise-catch` and `max-depth` (both opt-in), and `exit 1`.

   ```sh
   (cd "${CHECKED:?run Doctor first}/app" || exit
   iso pnpm add -D oxlint-tailwindcss @shadcn/lint > /dev/null && cp .oxlintrc.json default.json
   node -e 'const fs=require("fs"),d="./node_modules/@aranlucas/oxforge/configs/",n=fs.readdirSync(d);fs.writeFileSync(".oxlintrc.json",JSON.stringify({extends:n.map(f=>d+f),options:{typeAware:true}}));console.log(n.length+" presets")'
   cat > opt-in.ts <<'TS'
   export function deep(on: boolean): void {
     if (on) { if (on) { if (on) { if (on) { void fetch("/").catch(() => undefined); } } } }
   }
   TS
   lint opt-in.ts; mv default.json .oxlintrc.json; rm opt-in.ts
   )
   ```

## Gotchas

- `extends` drops ignore patterns, in JSON and in TypeScript. They must be in the app's own config, not in an extended one.
- Without a `.gitignore`, Oxlint also reads `node_modules` when no ignore pattern covers it. The output can be very large.
- Keep spare configs outside the app: Oxlint reads a nested `.oxlintrc.json`, and refuses one that sets `typeAware`.
