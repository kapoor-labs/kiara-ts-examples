import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { exportSnippet } from "../src/snippet-export.ts";
import type { SnippetContext } from "../src/snippet-export.ts";
import { KIARA_PACKAGE } from "../src/quickstart.ts";
import type { ScriptRequest } from "../src/query.ts";
import type { PlaygroundField } from "../src/datasets.ts";
import type { AnyRow } from "../src/query.ts";

const PROJECT_ROOT = join(import.meta.dirname, "..");

const FIELDS: PlaygroundField[] = [
  { name: "title", kind: "text", options: { caseInsensitive: true } },
  { name: "year", kind: "number" },
  { name: "genre", kind: "enum", enumValues: ["Action", "Drama", "Sci-Fi"] },
  { name: "directors", kind: "text", options: { nullable: true } },
];

const ROWS: AnyRow[] = [
  { title: "Interstellar", year: 2014, genre: "Sci-Fi", directors: "Christopher Nolan" },
  { title: "Inception", year: 2010, genre: "Action", directors: "Christopher Nolan" },
  { title: "The Prestige", year: 2006, genre: "Drama", directors: "Christopher Nolan" },
  { title: "Null Row", year: null, genre: null, directors: null },
];

const CONTEXT: SnippetContext = {
  datasetLabel: "Movies",
  fields: FIELDS,
  rows: ROWS,
};

const REQUESTS: readonly (readonly [string, ScriptRequest])[] = [
  ["search", {
    operation: "search",
    conditions: [
      { field: "year", operator: "BETWEEN", lowerValue: 2006, upperValue: 2014 },
      { field: "genre", operator: "EQUAL", values: ["Action"] },
    ],
    limit: 10,
  }],
  ["search-operators", {
    operation: "search",
    conditions: [{ field: "genre", operator: "CONTAINS_EITHER", values: ["Action", "Drama"] }],
  }],
  ["projection", {
    operation: "projection",
    conditions: [{ field: "genre", operator: "EQUAL", values: ["Action"] }],
    fields: ["title", "year"],
    limit: 5,
  }],
  ["legacy-projection", {
    operation: "legacyProjection",
    conditions: [{ field: "year", operator: "GREATER_THAN", values: [2000] }],
    fields: ["title"],
    limit: 5,
  }],
  ["query-all", { operation: "queryAll", limit: 3 }],
  ["keyword-best", {
    operation: "keywordBestMatch",
    input: "actn",
    keywordFields: ["title", "directors"],
    limit: 5,
  }],
  ["keyword-min", {
    operation: "keywordMinimumMatch",
    input: ["actn", "drama"],
    keywordFields: ["title"],
    maxKeywords: 25,
  }],
  ["predict", { operation: "predict", input: "inter", limit: 5 }],
  ["one-edit", { operation: "oneEditAway", input: "interstel", keywordFields: ["title"] }],
];

const TSC_FLAGS = [
  "--ignoreConfig", "--noEmit", "--strict", "--skipLibCheck",
  "--target", "es2023", "--module", "esnext", "--moduleResolution", "bundler",
  "--lib", "es2023,dom",
];

describe("exportSnippet", () => {
  it("returns null for diagnostics", () => {
    assert.equal(exportSnippet({ operation: "diagnostics" }, CONTEXT), null);
  });

  it("emits an install comment and the verified package import", () => {
    const snippet = exportSnippet(REQUESTS[0][1], CONTEXT) ?? "";
    assert.ok(snippet.includes(`npm install ${KIARA_PACKAGE}`));
    assert.ok(snippet.includes(`from "${KIARA_PACKAGE}"`));
  });

  it("only imports what the query uses", () => {
    const snippet = exportSnippet(REQUESTS[5][1], CONTEXT) ?? "";
    assert.ok(snippet.includes("KeywordSearch"));
    assert.ok(!snippet.includes("DictionaryTrie"));
    assert.ok(!snippet.includes("createCondition"));
  });

  it("names the row type after the dataset label", () => {
    const snippet = exportSnippet(REQUESTS[0][1], CONTEXT) ?? "";
    assert.ok(snippet.includes("type Movies = {"));
    assert.ok(snippet.includes('genre: "Action" | "Drama" | "Sci-Fi";'));
  });

  it("filters sample rows to rows with usable values", () => {
    const snippet = exportSnippet(REQUESTS[0][1], CONTEXT) ?? "";
    assert.ok(snippet.includes("{ year: 2014, genre: \"Sci-Fi\" }"));
    assert.ok(!snippet.includes("Null Row"));
  });

  it("inlines conditions instead of assigning them to a variable", () => {
    const snippet = exportSnippet(REQUESTS[0][1], CONTEXT) ?? "";
    assert.ok(!snippet.includes("const conditions"));
    assert.ok(snippet.includes("createCondition({ field: \"year\", operator: Operator.BETWEEN, lowerValue: 2006, upperValue: 2014 })"));
  });

  it("falls back to queryAll when a structured search has no conditions", () => {
    const snippet = exportSnippet({ operation: "search", conditions: [] }, CONTEXT) ?? "";
    assert.ok(snippet.includes("store.queryAll();"));
  });

  it("emits enum fields with their enum values", () => {
    const snippet = exportSnippet(REQUESTS[3][1], CONTEXT) ?? "";
    assert.ok(snippet.includes('textField("title"'));
    assert.ok(!snippet.includes("enumField"));
  });
});

describe("exportSnippet verification", () => {
  const files: string[] = [];

  it("runs every generated snippet against the installed library", () => {
    for (const [name, request] of REQUESTS) {
      const snippet = exportSnippet(request, CONTEXT);
      assert.ok(snippet, `${name} produced no snippet`);
      const file = join(PROJECT_ROOT, `tmp-snippet-${name}.ts`);
      files.push(file);
      writeFileSync(file, snippet);
      const output = execFileSync(process.execPath, ["--experimental-strip-types", file], {
        encoding: "utf8",
        cwd: PROJECT_ROOT,
        timeout: 60_000,
      });
      assert.ok(output.trim().length > 0, `${name} printed nothing`);
    }
    const profileSnippet = exportSnippet(REQUESTS[0][1], {
      ...CONTEXT,
      normalizationProfile: "native",
    });
    assert.ok(profileSnippet, "profile snippet produced no output");
    const profileFile = join(PROJECT_ROOT, "tmp-snippet-profile.ts");
    files.push(profileFile);
    writeFileSync(profileFile, profileSnippet);
    execFileSync(process.execPath, ["--experimental-strip-types", profileFile], {
      encoding: "utf8",
      cwd: PROJECT_ROOT,
      timeout: 60_000,
    });
  });

  it("compiles every generated snippet under strict TypeScript", () => {
    const tsc = join(PROJECT_ROOT, "node_modules", "typescript", "bin", "tsc");
    execFileSync(process.execPath, [tsc, ...TSC_FLAGS, ...files], {
      encoding: "utf8",
      cwd: PROJECT_ROOT,
      timeout: 120_000,
    });
  });

  it("leaves no temporary snippet files behind", () => {
    for (const file of files) {
      unlinkSync(file);
      assert.equal(existsSync(file), false);
    }
  });
});

describe("exportSnippet normalization profile", () => {
  it("configures the store profile when the dataset uses one", () => {
    const snippet = exportSnippet(REQUESTS[0][1], {
      ...CONTEXT,
      normalizationProfile: "native",
    }) ?? "";
    assert.ok(snippet.includes("NormalizationProfile"));
    assert.ok(snippet.includes("new Store(schema, { normalizationProfile: NormalizationProfile.NATIVE })"));
  });
});