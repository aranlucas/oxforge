import assert from "node:assert/strict";
import path from "node:path";
import { test } from "vitest";
import { oxforge } from "@aranlucas/oxforge";
import { categoriesOff as categories, fixture, lintJson, root } from "./helpers/oxlint.mjs";

const mixedReturn = `
export function maybe(value: boolean) {
  if (value) {
    return 1;
  }

  return;
}
`;
const optionalCleanup = `
type Effect = () => void | (() => void);
declare function useEffect(effect: Effect, dependencies: unknown[]): void;
declare const enabled: boolean;
useEffect(() => {
  if (!enabled) {
    return;
  }

  return () => {};
}, [enabled]);
`;

async function lint(t, config, source, filename) {
  const directory = await fixture(t, {
    ".oxlintrc.json": JSON.stringify(config),
    "tsconfig.json": JSON.stringify({
      compilerOptions: { strict: true, allowJs: true, checkJs: true },
    }),
    [filename]: source,
  });
  return lintJson(directory, [filename]).diagnostics;
}

for (const typeAware of [false, true]) {
  test(`factory explicitly disables return checking with typeAware=${typeAware}`, () => {
    for (const react of [false, true]) {
      const config = oxforge({ typeAware, react });
      assert.equal(config.rules["typescript/consistent-return"], "off");
    }
  });
}

for (const mode of ["factory", "base", "recommended", "react", "type-aware"]) {
  test(`${mode}: return checks stay disabled through inherited categories`, async (t) => {
    const config =
      mode === "factory"
        ? oxforge({ react: true })
        : {
            extends: [
              path.join(root, "configs/base.json"),
              path.join(root, `configs/${mode === "react" ? "recommended" : mode}.json`),
              ...(mode === "react"
                ? [
                    path.join(root, "configs/react.json"),
                    path.join(root, "configs/type-aware.json"),
                  ]
                : []),
            ],
            categories: { suspicious: "error", pedantic: "error" },
            options: { typeAware: true },
          };
    for (const [filename, source] of [
      ["src/sample.ts", mixedReturn],
      ["src/sample.tsx", optionalCleanup],
      ["src/sample.js", `/** @param {boolean} value */\n${mixedReturn.replace(": boolean", "")}`],
    ]) {
      const diagnostics = await lint(t, config, source, filename);
      assert.equal(
        diagnostics.some((diagnostic) => diagnostic.code?.includes("consistent-return")),
        false,
        JSON.stringify(diagnostics),
      );
    }
  });
}

test("the fixture still detects an explicitly enabled typescript/consistent-return", async (t) => {
  const diagnostics = await lint(
    t,
    {
      plugins: ["typescript"],
      categories,
      options: { typeAware: true },
      rules: { "typescript/consistent-return": "error" },
    },
    mixedReturn,
    "src/sample.ts",
  );
  assert.equal(
    diagnostics.some((diagnostic) => diagnostic.code?.includes("consistent-return")),
    true,
  );
});
