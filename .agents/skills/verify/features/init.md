# Set up an app

`oxforge init` writes `.oxlintrc.json` and `oxfmt.config.ts` for a new app. It never replaces a config that is already there.

## Sub-features

- Flags choose presets: `--react`, `--next`, `--vitest`, `--no-type-aware`
- A second run refuses and changes nothing
- An interrupted setup can be finished with the same flags
- Unknown flags and folders that cannot be written fail without leaving files

## How to get to it (user POV)

Install the package, then run `pnpm exec oxforge init` in the app folder.

## Driving it with the installed CLI

Preconditions: the shell and baseline from [README.md](README.md).

1. Try to break an empty app first. Expect `Unknown option: --bogus`, then `EACCES`, each with `exit 1`, and `nothing written` twice.

   ```sh
   init() { { iso pnpm exec oxforge init "$@"; echo "exit $?"; } 2>&1 | tee -a "$EVIDENCE/init.txt"; }
   none() { [ -z "$(find . -maxdepth 1 \( -name '.oxlintrc*' -o -name 'oxfmt.config*' \))" ] && echo 'nothing written'; }
   (cd "${CHECKED:?run Doctor first}/app" || exit
   init --bogus; none
   mkdir locked && chmod 555 locked && (cd locked && init; none); chmod 755 locked && rmdir locked
   )
   ```

2. Set up the app. Expect `Created .oxlintrc.json and oxfmt.config.ts`, `exit 0`, and three presets: `recommended`, `nextjs`, `vitest`.

   ```sh
   (cd "${CHECKED:?run Doctor first}/app" || exit
   init --next --vitest; grep -o 'configs/[a-z-]*.json' .oxlintrc.json
   )
   ```

3. Run it again. Expect `Existing config: .oxlintrc.json, oxfmt.config.ts`, `exit 1`, and `unchanged`.

   ```sh
   (cd "${CHECKED:?run Doctor first}/app" || exit
   was=$(cksum .oxlintrc.json oxfmt.config.ts); init --next --vitest; [ "$was" = "$(cksum .oxlintrc.json oxfmt.config.ts)" ] && echo unchanged
   )
   ```

4. Remove one file, as an interrupted setup would. Other flags must refuse with `exit 1`; the same flags create only `oxfmt.config.ts` with `exit 0`.

   ```sh
   (cd "${CHECKED:?run Doctor first}/app" || exit
   rm oxfmt.config.ts; init --react; init --next --vitest
   )
   ```

5. Use someone else's config. Expect `Existing config: .oxlintrc.json`, `exit 1`, the file still `{"rules":{}}`, and no `oxfmt.config.ts` in the list.

   ```sh
   (cd "${CHECKED:?run Doctor first}/app" || exit
   mkdir theirs && (cd theirs && echo '{"rules":{}}' > .oxlintrc.json && init; cat .oxlintrc.json; ls -A); rm -r theirs
   )
   ```

## Gotchas

- `init` writes to the current folder and does not look for a `package.json`.
- Step 4 works only while `.oxlintrc.json` is exactly what `init` wrote. One edit, and it counts as someone else's.
