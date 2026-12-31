import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("../..", import.meta.url));

export const categoriesOff = {
  correctness: "off",
  suspicious: "off",
  perf: "off",
  pedantic: "off",
  style: "off",
  restriction: "off",
  nursery: "off",
};

export function run(binary, args, cwd) {
  const result = spawnSync(process.execPath, [binary, ...args], { cwd, encoding: "utf8" });
  assert.ifError(result.error);
  return result;
}

export async function fixture(t, files = {}) {
  const directory = await mkdtemp(path.join(tmpdir(), "oxforge-test-"));
  t.onTestFinished(() => rm(directory, { recursive: true, force: true }));
  for (const [filename, contents] of Object.entries({
    "package.json": '{"type":"module"}\n',
    ...files,
  })) {
    const target = path.join(directory, filename);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, contents);
  }
  return directory;
}

/** Lints `targets` in `cwd` with its .oxlintrc.json and parses the JSON report. */
export function lintJson(cwd, targets) {
  const result = run(
    path.join(root, "node_modules/oxlint/bin/oxlint"),
    [...targets, "--format", "json"],
    cwd,
  );
  assert.ok(result.status === 0 || result.status === 1, result.stdout + result.stderr);
  assert.match(result.stdout, /^\s*\{/, result.stdout + result.stderr);
  return { ...result, diagnostics: JSON.parse(result.stdout).diagnostics };
}
