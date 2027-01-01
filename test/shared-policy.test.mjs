import assert from "node:assert/strict";
import path from "node:path";
import { test } from "vitest";
import { oxforge } from "@aranlucas/oxforge";
import { fixture, lintJson, root } from "./helpers/oxlint.mjs";

const readonlyRule = "prefer-readonly-parameter-types";

function config(mode, framework, typeAware = true) {
  if (mode === "factory") {
    return oxforge({ typeAware, ...(framework ? { [framework]: true } : {}) });
  }
  return {
    extends: [
      path.join(root, "configs", typeAware ? "recommended.json" : "base.json"),
      ...(framework ? [path.join(root, "configs", `${framework}.json`)] : []),
    ],
    options: { typeAware },
  };
}

async function check(t, configuration, files) {
  const directory = await fixture(t, {
    "tsconfig.json": JSON.stringify({
      compilerOptions: { strict: true, target: "ES2024", module: "NodeNext", jsx: "preserve" },
      include: ["*.ts", "*.tsx"],
    }),
    ".oxlintrc.json": JSON.stringify(configuration),
    ...files,
  });
  return lintJson(directory, ["sample.tsx"]).diagnostics;
}

function count(diagnostics, rule) {
  return diagnostics.filter((diagnostic) => diagnostic.code?.endsWith(`(${rule})`)).length;
}

for (const mode of ["factory", "generated"]) {
  test(`${mode}: strict equality includes null boundaries`, async (t) => {
    const diagnostics = await check(t, config(mode), {
      "sample.tsx": `export function absent(value: string | null | undefined) { return value == null; }
export function explicit(value: string | null | undefined) { return value === null || value === undefined; }`,
    });
    assert.equal(count(diagnostics, "eqeqeq"), 1, JSON.stringify(diagnostics));
  });

  test(`${mode}: native unused-name defaults are preserved accurately`, async (t) => {
    const diagnostics = await check(t, config(mode), {
      "sample.tsx": `const discarded = 1;
const _unused = 1;
export function read(_parameter: number, _: number) { return 1; }`,
    });
    assert.equal(count(diagnostics, "no-unused-vars"), 2, JSON.stringify(diagnostics));
  });

  test(`${mode}: bare CSS imports are allowed but env imports are checked`, async (t) => {
    const diagnostics = await check(t, config(mode), {
      "sample.tsx": 'import "./styles.css";\nimport "./env";\nexport const answer = 42;',
      "styles.css": "",
      "env.ts": "export const environment = 1;",
    });
    assert.equal(count(diagnostics, "no-unassigned-import"), 1, JSON.stringify(diagnostics));
  });

  test(`${mode}: readonly contracts cover mutable arrays, objects and URL helpers`, async (t) => {
    const diagnostics = await check(t, config(mode), {
      "sample.tsx": `type Mutable = { value: string };
type Immutable = Readonly<Mutable>;
export function mutable(value: Mutable) { return value.value; }
export function array(values: string[]) { return values.length; }
export function url(value: URL) { return value.href; }
export function immutable(value: Immutable) { return value.value; }
export function readonlyArray(values: readonly string[]) { return values.length; }
export function href(value: string) { return value; }
export const inferred = [{ value: "ok" }].map(value => value.value);
export function promise(value: Promise<string>) { return value; }`,
    });
    assert.equal(count(diagnostics, readonlyRule), 0, JSON.stringify(diagnostics));
  });

  test(`${mode}: Next.js ensureStatic allowance does not allow unrelated mixed exports`, async (t) => {
    const files = {
      "sample.tsx": `export const ensureStatic = "navigation";

export const helper = 42;

export default function Layout() { return <main />; }`,
    };
    const next = await check(t, config(mode, "nextjs", false), files);
    assert.equal(count(next, "only-export-components"), 1, JSON.stringify(next));
    const react = await check(t, config(mode, "react", false), files);
    assert.equal(count(react, "only-export-components"), 2, JSON.stringify(react));
  });

  test(`${mode}: Next.js keeps framework metadata and route configuration exports`, async (t) => {
    const files = {
      "sample.tsx": `export const metadata = { title: "Example" };
export const viewport = { width: "device-width" };
export const dynamic = "force-static";
export const revalidate = 60;
export const ensureStatic = "navigation";
export function generateMetadata() { return {}; }
export function generateStaticParams() { return []; }
export default function Page() { return <div />; }`,
    };
    const next = await check(t, config(mode, "nextjs", false), files);
    assert.equal(count(next, "only-export-components"), 0, JSON.stringify(next));
    const react = await check(t, config(mode, "react", false), files);
    assert.equal(count(react, "only-export-components"), 7, JSON.stringify(react));
  });

  for (const [name, source] of [
    [
      "route segment options",
      `export const dynamicParams = false;
export const fetchCache = "force-cache";
export const runtime = "edge";
export const preferredRegion = "home";
export const maxDuration = 30;
export const instant = true;
export const prefetch = "partial";
export function generateViewport() { return {}; }
export default function Page() { return <main />; }`,
    ],
    [
      "metadata image files",
      `export const alt = "About";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export function generateImageMetadata() { return []; }
export default function Image() { return <div />; }`,
    ],
    [
      "Pages Router data functions",
      `export function getStaticPaths() { return { paths: [], fallback: false }; }
export function getStaticProps() { return { props: {} }; }
export function getServerSideProps() { return { props: {} }; }
export default function Page() { return <main />; }`,
    ],
  ]) {
    test(`${mode}: Next.js allows ${name} beside a component`, async (t) => {
      const diagnostics = await check(t, config(mode, "nextjs", false), { "sample.tsx": source });
      assert.equal(count(diagnostics, "only-export-components"), 0, JSON.stringify(diagnostics));
    });
  }
}
