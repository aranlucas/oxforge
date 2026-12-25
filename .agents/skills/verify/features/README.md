# Feature map

| File | What it covers |
| --- | --- |
| [init.md](init.md) | The `oxforge init` command: flags, conflicts, resuming, refusals |
| [presets.md](presets.md) | What Oxlint and Oxfmt say with the installed presets, from JSON and from TypeScript |

## Baseline

The shell from [SKILL.md](../SKILL.md) is open in `$RUN/app`, Launch printed `ready`, and Doctor printed three `ok` lines. The app has no lint or format config yet.

## Proof rules

- Read the exit code that each step prints. A finding without exit 1, or exit 1 without a finding, is a failure.
- When a command must refuse, check that the files on disk did not change.
- Work only in `$RUN/app`. Never lint the repo itself as proof: it uses its own source, not the package.
