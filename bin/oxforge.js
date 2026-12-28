#!/usr/bin/env node
import { lstat, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { ignorePatterns } from "../src/ignore-patterns.js";

const [command, ...args] = process.argv.slice(2);

const flags = new Set(args);

const allowed = new Set(["--react", "--next", "--vitest", "--no-type-aware"]);

async function exists(file) {
  try {
    await lstat(file);

    return true;
  } catch (error) {
    if (error.code === "ENOENT") {
      return false;
    }

    throw error;
  }
}

async function matchesGeneratedLint(name, lint) {
  const file = await lstat(name);
  return (
    file.isFile() &&
    file.size === Buffer.byteLength(lint) &&
    (await readFile(name, "utf8")) === lint
  );
}

async function init() {
  for (const flag of flags) {
    if (!allowed.has(flag)) {
      throw new Error(`Unknown option: ${flag}`);
    }
  }

  const lintNames = [".oxlintrc.json", ".oxlintrc.jsonc", "oxlint.config.ts", "oxlint.config.mts"];
  const formatNames = [".oxfmtrc.json", ".oxfmtrc.jsonc", "oxfmt.config.ts", "oxfmt.config.mts"];
  const configNames = [...lintNames, ...formatNames];
  const present = await Promise.all(configNames.map((name) => exists(path.resolve(name))));
  const conflicts = configNames.filter((_, index) => present[index]);

  const presets = [flags.has("--no-type-aware") ? "base" : "recommended"];

  if (flags.has("--next")) {
    presets.push("nextjs");
  } else if (flags.has("--react")) {
    presets.push("react");
  }

  if (flags.has("--vitest")) {
    presets.push("vitest");
  }

  const config = {
    $schema: "./node_modules/oxlint/configuration_schema.json",
    extends: presets.map((name) => `./node_modules/@aranlucas/oxforge/configs/${name}.json`),
    options: { typeAware: !flags.has("--no-type-aware") },
    ignorePatterns,
  };

  const lint = `${JSON.stringify(config, null, 2)}\n`;

  const format = 'export { default } from "@aranlucas/oxforge/format-config";\n';

  // A failed formatter write can leave the exact lint config from a previous attempt.
  const resume =
    conflicts.length === 1 &&
    conflicts[0] === ".oxlintrc.json" &&
    (await matchesGeneratedLint(conflicts[0], lint));

  if (conflicts.length && !resume) {
    throw new Error(
      `Existing config: ${conflicts.join(", ")}. Follow the README migration steps before initializing.`,
    );
  }

  if (!resume) {
    await writeFile(".oxlintrc.json", lint, { flag: "wx" });
  }
  await writeFile("oxfmt.config.ts", format, { flag: "wx" });
  const created = resume ? "oxfmt.config.ts" : ".oxlintrc.json and oxfmt.config.ts";
  process.stdout.write(`Created ${created}. Run pnpm exec oxlint and pnpm exec oxfmt --check.\n`);
}

const helpFlags = ["--help", "-h"];
const initHelp = command === "init" && helpFlags.some((flag) => flags.has(flag));

try {
  if (!command || command === "help" || helpFlags.includes(command) || initHelp) {
    process.stdout.write(
      "Oxforge — strict types, readable code, no slop.\n\nUsage: oxforge init [--react | --next] [--vitest] [--no-type-aware]\n\nInstall: pnpm add -D @aranlucas/oxforge oxlint oxfmt oxlint-tsgolint\n",
    );
  } else if (command === "init") {
    await init();
  } else {
    throw new Error(`Unknown command: ${command}. Run oxforge --help.`);
  }
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
