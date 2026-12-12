import assert from "node:assert/strict";
import {
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  rename,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "vitest";
import { packageCommand } from "./helpers/package-command.mjs";

const binary = fileURLToPath(new URL("../bin/oxforge.js", import.meta.url));

async function interruptedInit({ onTestFinished }) {
  const cwd = await realpath(await mkdtemp(path.join(tmpdir(), "oxforge-init-retry-")));
  onTestFinished(() => rm(cwd, { recursive: true, force: true }));
  const lint = path.join(cwd, ".oxlintrc.json");
  const format = path.join(cwd, "oxfmt.config.ts");
  const deadline = performance.now() + 30_000;
  const init = (args, expectedStatus, permissions = []) =>
    packageCommand(process.execPath, [...permissions, binary, "init", ...args], {
      cwd,
      deadline,
      expectedStatus,
    });

  const failure = await init(["--vitest"], 1, [
    "--permission",
    "--allow-fs-read=*",
    `--allow-fs-write=${lint}`,
  ]);
  assert.match(failure.stderr, /--allow-fs-write/);
  assert.equal(failure.stdout, "");
  assert.deepEqual(await readdir(cwd), [".oxlintrc.json"]);
  return { cwd, lint, format, init };
}

test("retry creates only the missing formatter after a denied write", async (context) => {
  const { lint, format, init } = await interruptedInit(context);
  const original = await readFile(lint);
  const retry = await init(["--vitest"], 0, [
    "--permission",
    "--allow-fs-read=*",
    `--allow-fs-write=${format}`,
  ]);
  assert.match(retry.stdout, /Created oxfmt.config.ts/);
  assert.deepEqual(await readFile(lint), original);
  assert.match(await readFile(format, "utf8"), /@aranlucas\/oxforge\/format-config/);
});

test("retry refuses different options and preserves edits made after an interruption", async (context) => {
  const { cwd, lint, init } = await interruptedInit(context);
  const changedFlags = await init(["--react"], 1);
  assert.match(changedFlags.stderr, /Existing config/);
  const original = await readFile(lint, "utf8");
  const edited = original.replace("dist", "site");
  assert.notEqual(edited, original);
  await writeFile(lint, edited);
  const retry = await init(["--vitest"], 1);
  assert.match(retry.stderr, /Existing config/);
  assert.equal(await readFile(lint, "utf8"), edited);
  assert.deepEqual(await readdir(cwd), [".oxlintrc.json"]);
});

test("retry does not take ownership of a link to a matching lint config", async (context) => {
  const { cwd, lint, init } = await interruptedInit(context);
  await rename(lint, path.join(cwd, "shared.json"));
  await symlink("shared.json", lint);
  const retry = await init(["--vitest"], 1);
  assert.match(retry.stderr, /Existing config/);
  assert.deepEqual((await readdir(cwd)).sort(), [".oxlintrc.json", "shared.json"]);
});
