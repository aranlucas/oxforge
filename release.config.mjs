import "@semantic-release/changelog";
import "@semantic-release/git";

// Keep plugin package usage visible to dependency scanners while semantic-release resolves plugins by name.
const releaseConfig = {
  branches: ["main", "next"],
  plugins: [
    "@semantic-release/commit-analyzer",
    "@semantic-release/release-notes-generator",
    "@semantic-release/changelog",
    "@semantic-release/npm",
    ["@semantic-release/git", { message: "chore(release): ${nextRelease.version}" }],
    "@semantic-release/github",
  ],
};

export default releaseConfig;
