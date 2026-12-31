import assert from "node:assert/strict";
import path from "node:path";
import { test } from "vitest";
import { oxforge } from "@aranlucas/oxforge";
import { categoriesOff as categories, fixture, lintJson, root } from "./helpers/oxlint.mjs";

const heading = ["heading-has-content", "<h1 />", "<h1>Title</h1>"];
const cases = [
  heading,
  [
    "control-has-associated-label",
    '<button type="button" />',
    '<button type="button" aria-label="Save" />',
  ],
  [
    "jsx-no-target-blank",
    '<a href="https://example.com" target="_blank">Example</a>',
    '<a href="https://example.com" target="_blank" rel="noreferrer">Example</a>',
  ],
  ["no-unsafe", "UNSAFE_componentWillMount", "componentDidMount"],
];

async function lint(t, mode, framework, source) {
  const factory = oxforge({
    [framework === "react-perf" ? "reactPerf" : framework]: true,
    typeAware: false,
  });
  const configuration =
    mode === "factory"
      ? {
          plugins: factory.plugins,
          categories,
          rules: Object.fromEntries(
            Object.entries(factory.rules).filter(
              ([name]) =>
                name.startsWith("react/") ||
                name.startsWith("jsx-a11y/") ||
                name.startsWith("nextjs/") ||
                name.startsWith("react-perf/"),
            ),
          ),
        }
      : { extends: [path.join(root, `configs/${framework}.json`)], categories };
  const directory = await fixture(t, {
    ".oxlintrc.json": JSON.stringify(configuration),
    "components/example.tsx": source,
  });
  return lintJson(directory, ["components/example.tsx"]);
}

for (const mode of ["factory", "generated"]) {
  for (const framework of ["react", "nextjs", "react-perf"]) {
    // A heading exercises React policy inheritance in both derived presets.
    const fixtures = framework === "react" ? cases : [heading];
    for (const [name, invalid, valid] of fixtures) {
      test(`${mode} ${framework}: ${name} rejects violations and accepts safe counterparts`, async (t) => {
        const source = (value) =>
          name === "no-unsafe"
            ? `import React from "react"; export class Example extends React.Component { ${value}() {} render() { return null; } }`
            : `export function Example() { return ${value}; }`;
        const bad = await lint(t, mode, framework, source(invalid));
        assert.equal(bad.status, 1, bad.stdout + bad.stderr);
        assert.equal(
          bad.diagnostics.filter((item) => item.code?.endsWith(`(${name})`)).length,
          1,
          bad.stdout,
        );
        const good = await lint(t, mode, framework, source(valid));
        assert.equal(good.status, 0, good.stdout + good.stderr);
      });
    }
  }
}
