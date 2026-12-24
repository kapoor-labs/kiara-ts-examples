/** Translates a playground ScriptRequest into a standalone TypeScript snippet
 * that calls the published kiara-ts API directly, so visitors can move from
 * experimenting in the browser to adopting the library in their own project.
 * The generator's output is verified by tests/snippet-export.test.ts: sample
 * snippets compile under tsc --strict and run against the installed package. */

import { NormalizationProfile, Operator } from "@kapoorlabs/kiara-ts";
import { KIARA_PACKAGE } from "./quickstart.ts";
import type { AnyRow, Operation, RawCondition, ScriptRequest } from "./query.ts";
import type { NormalizationProfileValue, PlaygroundField } from "./datasets.ts";

export interface SnippetContext {
  readonly datasetLabel: string;
  readonly fields: readonly PlaygroundField[];
  readonly rows: readonly AnyRow[];
  readonly normalizationProfile?: NormalizationProfileValue;
}

const FIELD_BUILDERS: Record<PlaygroundField["kind"], string> = {
  text: "textField",
  number: "numberField",
  long: "longField",
  boolean: "booleanField",
  enum: "enumField",
};

const FIELD_TYPES: Record<PlaygroundField["kind"], string> = {
  text: "string",
  number: "number",
  long: "number",
  boolean: "boolean",
  enum: "string",
};

const DICTIONARY_OPERATIONS: readonly Operation[] = ["predict", "oneEditAway"];
const KEYWORD_SEARCH_OPERATIONS: readonly Operation[] = ["keywordBestMatch", "keywordMinimumMatch"];

export function exportSnippet(request: ScriptRequest, context: SnippetContext): string | null {
  const operation = request.operation ?? "search";
  if (operation === "diagnostics") return null;

  const conditions = request.conditions ?? [];
  const usedFields = collectUsedFields(request, context.fields);
  const profileKey = context.normalizationProfile === undefined
    ? undefined
    : profileKeyFor(context.normalizationProfile);

  const imports = new Set<string>(["Store", "defineSchema"]);
  for (const field of usedFields) imports.add(FIELD_BUILDERS[field.kind]);
  if (conditions.length > 0) {
    imports.add("createCondition");
    imports.add("Operator");
  }
  if (KEYWORD_SEARCH_OPERATIONS.includes(operation)) imports.add("KeywordSearch");
  if (DICTIONARY_OPERATIONS.includes(operation)) imports.add("DictionaryTrie");
  if (profileKey !== undefined) imports.add("NormalizationProfile");

  const typeName = typeNameFor(context.datasetLabel);
  const storeOptions = profileKey === undefined
    ? ""
    : `, { normalizationProfile: NormalizationProfile.${profileKey} }`;

  const lines: string[] = [
    `// Query exported from the KiaraDB playground (${context.datasetLabel} dataset).`,
    `// Install the library first: npm install ${KIARA_PACKAGE}`,
    "",
    `import { ${[...imports].join(", ")} } from "${KIARA_PACKAGE}";`,
    "",
    `type ${typeName} = {`,
    ...usedFields.map((field) => `  ${fieldTypeLine(field)}`),
    "};",
    "",
    `const schema = defineSchema<${typeName}>([`,
    ...usedFields.map((field) => `  ${schemaFieldLiteral(field)},`),
    "]);",
    "",
    `const store = new Store(schema${storeOptions});`,
    "store.loadRows([",
    ...sampleRows(usedFields, context.rows).map((row) => `  { ${usedFields.map((field) => `${field.name}: ${valueLiteral(row[field.name])}`).join(", ")} },`),
    "]);",
    "store.prepare();",
    "",
  ];

  lines.push(...queryLines(request, operation, conditions, usedFields));
  return `${lines.join("\n")}\n`;
}

// Conditions must be inlined (not assigned to a variable): createCondition relies on
// contextual typing from the store call, and a standalone variable collapses T to
// its constraint, which fails strict compilation.
function conditionsLiteral(conditions: readonly RawCondition[], baseIndent: string): string {
  if (conditions.length === 0) return "[]";
  const items = conditions.map((condition) => `${baseIndent}  ${conditionLiteral(condition)},`);
  return `[\n${items.join("\n")}\n${baseIndent}]`;
}

function collectUsedFields(
  request: ScriptRequest,
  contextFields: readonly PlaygroundField[],
): PlaygroundField[] {
  const operation = request.operation ?? "search";
  const names = new Set<string>();
  for (const condition of request.conditions ?? []) names.add(condition.field);
  if (operation === "projection" || operation === "legacyProjection") {
    for (const name of request.fields ?? []) names.add(name);
  }
  if (KEYWORD_SEARCH_OPERATIONS.includes(operation) || DICTIONARY_OPERATIONS.includes(operation)) {
    for (const name of request.keywordFields ?? []) names.add(name);
  }
  if (DICTIONARY_OPERATIONS.includes(operation) && request.keywordFields === undefined) {
    for (const field of contextFields) {
      if (field.kind === "text" || field.kind === "enum") names.add(field.name);
    }
  }
  const used = contextFields.filter((field) => names.has(field.name));
  // enumField requires explicit enum values; a schema slot we cannot emit is skipped.
  const emitable = used.filter((field) => field.kind !== "enum" || Boolean(field.enumValues?.length));
  if (emitable.length > 0) return emitable;
  // defineSchema rejects empty schemas, so fall back to a small preview of the dataset.
  return contextFields
    .filter((field) => field.kind !== "enum" || Boolean(field.enumValues?.length))
    .slice(0, 3);
}

function conditionLiteral(condition: RawCondition): string {
  if (condition.operator !== undefined && !Object.values(Operator).includes(condition.operator)) {
    throw new Error(`Cannot export unknown operator "${String(condition.operator)}".`);
  }
  if (condition.operator === Operator.BETWEEN) {
    return `createCondition({ field: ${JSON.stringify(condition.field)}, operator: Operator.BETWEEN, `
      + `lowerValue: ${valueLiteral(condition.lowerValue)}, upperValue: ${valueLiteral(condition.upperValue)} })`;
  }
  const values = (condition.values ?? []).map((value) => valueLiteral(value)).join(", ");
  const operatorPart = condition.operator === undefined ? "" : ` operator: Operator.${condition.operator},`;
  return `createCondition({ field: ${JSON.stringify(condition.field)},${operatorPart} values: [${values}] })`;
}

function schemaFieldLiteral(field: PlaygroundField): string {
  const args = [JSON.stringify(field.name)];
  if (field.kind === "enum") {
    args.push(`[${(field.enumValues ?? []).map((value) => JSON.stringify(value)).join(", ")}]`);
  }
  const optionEntries = Object.entries(field.options ?? {})
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${key}: ${valueLiteral(value)}`);
  if (optionEntries.length > 0) args.push(`{ ${optionEntries.join(", ")} }`);
  return `${FIELD_BUILDERS[field.kind]}(${args.join(", ")})`;
}

function fieldTypeLine(field: PlaygroundField): string {
  if (field.kind === "enum" && field.enumValues?.length) {
    return `${field.name}: ${field.enumValues.map((value) => JSON.stringify(value)).join(" | ")};`;
  }
  return `${field.name}: ${FIELD_TYPES[field.kind]};`;
}

function sampleRows(fields: readonly PlaygroundField[], rows: readonly AnyRow[]): readonly AnyRow[] {
  const qualifying = rows.filter((row) => fields.every((field) => hasUsableValue(row, field)));
  if (qualifying.length > 0) return qualifying.slice(0, 3);
  const synthetic: Record<string, unknown> = {};
  for (const field of fields) {
    if (field.kind === "text") synthetic[field.name] = "example";
    else if (field.kind === "number" || field.kind === "long") synthetic[field.name] = 0;
    else if (field.kind === "boolean") synthetic[field.name] = false;
    else synthetic[field.name] = field.enumValues?.[0] ?? "example";
  }
  return [synthetic];
}

function hasUsableValue(row: AnyRow, field: PlaygroundField): boolean {
  const value = row[field.name];
  if (field.kind === "text") return typeof value === "string";
  if (field.kind === "number" || field.kind === "long") {
    return typeof value === "number" && Number.isFinite(value);
  }
  if (field.kind === "boolean") return typeof value === "boolean";
  return typeof value === "string" && (field.enumValues?.includes(value) ?? false);
}

function queryLines(
  request: ScriptRequest,
  operation: Operation,
  conditions: readonly RawCondition[],
  usedFields: readonly PlaygroundField[],
): string[] {
  const limitPart = request.limit === undefined ? "" : `, ${request.limit}`;
  const condText = conditionsLiteral(conditions, "");
  if (conditions.length === 0 && operation !== "queryAll" && !KEYWORD_SEARCH_OPERATIONS.includes(operation)
    && !DICTIONARY_OPERATIONS.includes(operation)) {
    // Structured searches reject empty condition lists; queryAll is the playground's
    // no-filter equivalent.
    return [
      "// No conditions were set, so this lists every row.",
      `const rows = store.queryAll(${request.limit ?? ""});`,
      "",
      "console.log(rows);",
    ];
  }
  switch (operation) {
    case "queryAll":
      return [
        `const rows = store.queryAll(${request.limit ?? ""});`,
        "",
        "console.log(rows);",
      ];
    case "search":
      return [
        `const hits = store.search(${condText}${limitPart});`,
        "",
        "console.log(hits);",
      ];
    case "projection":
      return [
        `const hits = store.searchProjection(${condText}, ${JSON.stringify(request.fields ?? [])}${limitPart});`,
        "",
        "console.log(hits);",
      ];
    case "legacyProjection": {
      const args = [condText];
      if (request.fields !== undefined) {
        args.push(JSON.stringify(request.fields));
        if (request.limit !== undefined) args.push(String(request.limit));
      } else if (request.limit !== undefined) {
        args.push("undefined", String(request.limit));
      }
      return [
        `const hits = store.searchLegacyProjection(${args.join(", ")});`,
        "",
        "console.log(hits);",
      ];
    }
    case "keywordBestMatch":
    case "keywordMinimumMatch": {
      const call = operation === "keywordBestMatch" ? "bestMatch" : "minimumMatch";
      const optionParts: string[] = [];
      const schemaNames = new Set(usedFields.map((field) => field.name));
      const schemaKeywordFields = (request.keywordFields ?? []).filter((name) => schemaNames.has(name));
      if (conditions.length > 0) {
        optionParts.push(`conditions: ${conditionsLiteral(conditions, "  ")}`);
      }
      if (schemaKeywordFields.length > 0) {
        optionParts.push(`fields: ${JSON.stringify(schemaKeywordFields)}`);
      }
      if (request.limit !== undefined) optionParts.push(`limit: ${request.limit}`);
      const optionsArg = optionParts.length === 0 ? "" : `, {\n  ${optionParts.join(",\n  ")}\n}`;
      const input = typeof request.input === "string" ? request.input : request.input ?? "";
      return [
        `const keywordSearch = new KeywordSearch(store${request.maxKeywords === undefined ? "" : `, ${request.maxKeywords}`});`,
        `const hits = keywordSearch.${call}(${JSON.stringify(input)}${optionsArg});`,
        "",
        "console.log(hits);",
      ];
    }
    case "predict":
    case "oneEditAway": {
      const dictionaryFields = (request.keywordFields ?? usedFields
        .filter((field) => field.kind === "text" || field.kind === "enum")
        .map((field) => field.name))
        .filter((name) => usedFields.some((field) => field.name === name));
      const lines: string[] = ["const dictionary = new DictionaryTrie();"];
      if (dictionaryFields.length > 0) {
        const rowsSource = conditions.length > 0
          ? `store.search(${conditionsLiteral(conditions, "")})`
          : "store.queryAll()";
        lines.push(
          `const matches = ${rowsSource};`,
          "for (const row of matches) {",
          ...dictionaryFields.map((name) => `  if (typeof row.${name} === "string") dictionary.addText(row.${name});`),
          "}",
        );
      }
      const call = operation === "predict"
        ? `dictionary.predict(${JSON.stringify(typeof request.input === "string" ? request.input : "")}${request.limit === undefined ? "" : `, ${request.limit}`})`
        : `dictionary.getOneEditCandidate(${JSON.stringify(typeof request.input === "string" ? request.input : "")})`;
      lines.push("", `console.log(${call});`);
      return lines;
    }
    default:
      throw new Error(`Cannot export operation "${String(operation)}".`);
  }
}

function profileKeyFor(profile: NormalizationProfileValue): string {
  const entry = Object.entries(NormalizationProfile).find(([, value]) => value === profile);
  if (entry === undefined) {
    throw new Error(`Cannot export normalization profile "${String(profile)}".`);
  }
  return entry[0];
}

function typeNameFor(label: string): string {
  const name = label
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
  return /^[A-Za-z]/.test(name) ? name : "Row";
}

function valueLiteral(value: unknown): string {
  if (typeof value === "bigint") return `${value.toString()}n`;
  return JSON.stringify(value) ?? "undefined";
}