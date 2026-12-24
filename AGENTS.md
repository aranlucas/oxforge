# Project rules

- Before delivering, run `pnpm check`. `test:package` needs the npm registry or a warm pnpm store. It does not cover the release workflow or the real npm publish.
- PR titles use Conventional Commits; PRs are squash-merged and release-please reads only the title. Policy changes that tighten defaults are `feat:` (`feat!:` once past 1.0), so they do not reach consumers on a patch range.
- Do not rename `release.yml` or move publishing out of it: npm trusted publishing is tied to that file, and tags created with `GITHUB_TOKEN` do not trigger other workflows.
- Keep `prepack` build-only, because package tests there would recursively pack the package. Keep `CHANGELOG.md` excluded from formatter checks so generated notes do not fail the publish-time gate.
- Before adding a script file or a package script that runs one, use an existing tool's flag or config, a maintained plugin, a one-line native command, or a test in the existing runner. A custom script is the last resort: its first comment names the native option it couldn't use and why, it has a test, and the PR quotes that comment.
- Prefer a well-maintained library, starting with existing dependencies, over hand-written general-purpose code. A PR says why it adds a dependency, or names the library it passed over and why.
- A new test needs a specific behavior, a credible mistake it catches, and an independently justified expected result. Test contracts, not internal structure, and don't repeat implementation logic in assertions or mocks. Never delete or weaken a failing test to make the suite pass.
