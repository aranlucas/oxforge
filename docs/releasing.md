# Releasing

[The release workflow](../.github/workflows/release.yml) runs [release-please](https://github.com/googleapis/release-please) on pushes to `main`. It keeps a release PR open. Merging that PR updates `package.json` and `CHANGELOG.md`, creates the `vX.Y.Z` tag and the GitHub release, and then the `publish` job in the same file runs `pnpm check` and publishes to npm. [release-please-config.json](../release-please-config.json) and [.release-please-manifest.json](../.release-please-manifest.json) configure it.

## Commit and package boundaries

Use a Conventional Commits PR title when squash merging: `fix:` selects a patch, `feat:` a minor, and `!` or a `BREAKING CHANGE:` footer a major. Documentation, tests, and chores alone do not select a release. Policy changes that tighten defaults should be `feat:` (or `feat!:` once past 1.0), so they do not reach consumers on a patch range. The `PR title` workflow checks the format.

Keep `CHANGELOG.md` excluded from formatter checks so generated notes do not fail the publish-time gate.

`pnpm check` includes installed-package tests. To diagnose package-boundary failures, run `pnpm test:package`; it packs and installs a temporary consumer without publishing. Keep `prepack` build-only: package tests there would recursively pack the package. `prepublishOnly` runs the full check before manual publication as well.

## Preview and publishing setup

To preview the next release PR without creating it (requires GitHub authentication):

```sh
npx release-please release-pr --dry-run --repo-url=aranlucas/oxforge --target-branch=main --token="$(gh auth token)"
```

The workflow uses npm OIDC trusted publishing with provenance. Configure the npm package's trusted publisher for GitHub user `aranlucas`, repository `oxforge`, workflow `release.yml`, and no environment. Do not rename the workflow file. After verifying trusted publishing, set publishing access to require two-factor authentication and disallow tokens. The publish job installs with lifecycle scripts disabled and verifies the package before publishing.

Tags and releases created with `GITHUB_TOKEN` do not trigger other workflows, so publishing must stay in `release.yml` after the `release-please` job. Repository setting "Allow GitHub Actions to create and approve pull requests" must stay on.

release-please finds the previous release from the manifest version (`0.3.4`) and `bootstrap-sha` (the `chore(release): 0.3.4` commit). Keep existing `vX.Y.Z` tags.
