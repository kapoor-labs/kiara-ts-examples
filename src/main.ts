import "./style.css";
import { NormalizationProfile, type FieldOptions, type Store } from "@kapoorlabs/kiara-ts";
import { createScriptEditor } from "./editor.ts";
import { EXAMPLES, exampleScript, type QueryExample } from "./examples.ts";
import { evaluateScript, executeScriptRequest, type AnyRow, type ScriptRequest } from "./query.ts";
import { createApplicationExamples, type ApplicationExample } from "./application-examples.ts";
import { PARTS_DEFINITION } from "./parts-finder.ts";
import { FEATURE_DEMOS, RETAIL_DEFINITION } from "./business-demos.ts";
import { INSTALL_COMMAND, KIARA_PACKAGE, QUICKSTART_SNIPPET } from "./quickstart.ts";
import { encodeShareState, readShareState, type ShareState } from "./share.ts";
import { downloadTextFile, toCsv, toCsvRows } from "./download.ts";
import { exportSnippet } from "./snippet-export.ts";
import { errorHint, shortcutLabel } from "./hints.ts";
import { normalizeThemePreference, resolveTheme, THEME_STORAGE_KEY, type ThemePreference } from "./theme.ts";
import kiaraVersion from "virtual:kiara-version";
import {
  BUILT_IN_DATASETS, buildStore, parseDatasetCsv,
  type DatasetDefinition, type FieldKind, type NormalizationProfileValue,
  type PlaygroundDataset, type PlaygroundField,
} from "./datasets.ts";

const app = requireElement<HTMLDivElement>("#app");
const kiaraVersionLabel = "v" + kiaraVersion;
app.innerHTML = `
  <div class="layout">
    <aside class="sidebar">
      <h1>Kiara TS Examples</h1>
      <p class="muted">Explore thousands of real CSV records with guided Kiara queries.</p>
      <div id="theme-toggle" class="theme-toggle" role="group" aria-label="Color theme">
        <button type="button" data-theme-choice="light" aria-pressed="false">Light</button>
        <button type="button" data-theme-choice="dark" aria-pressed="false">Dark</button>
        <button type="button" data-theme-choice="system" aria-pressed="false">System</button>
      </div>
      <nav id="dataset-menu" class="dataset-menu" aria-label="Dataset menu"></nav>
      <h2 class="sidebar-heading">Application examples</h2>
      <nav id="application-menu" class="dataset-menu" aria-label="Application examples">
        <button class="menu-item" type="button" data-example="typeahead">Airport type-ahead</button>
        <button class="menu-item" type="button" data-example="runtime-config">Runtime configuration</button>
        <button class="menu-item" type="button" data-example="parts-finder">Filterless Parts Finder</button>
        ${FEATURE_DEMOS.map((demo) => `<button class="menu-item" type="button" data-example="${demo.id}">${demo.title}</button>`).join("")}
      </nav>
      <button id="upload-dataset" class="secondary-button" type="button">Import dataset JSON</button>
      <input id="upload-file" type="file" accept="application/json,.json" hidden />
      <div class="byod-note">Upload JSON with <code>fields</code> and <code>rows</code>. See README for format.</div>
      <p class="sidebar-version muted">Powered by <a href="https://www.npmjs.com/package/@kapoorlabs/kiara-ts" target="_blank" rel="noopener noreferrer">@kapoorlabs/kiara-ts</a> ${kiaraVersionLabel}</p>
    </aside>
    <main class="content">
      <section id="hero" class="hero">
        <div class="hero-copy">
          <h2>Structured search, entirely in your browser</h2>
          <p>KiaraDB indexes data client-side and answered exact queries <strong>42–2,227× faster</strong> than Fuse.js in our benchmarks — no server, no backend, verified results. Pick a dataset, run a script, then take it into your app.</p>
        </div>
        <div class="hero-actions">
          <button id="hero-run" class="primary-button" type="button">Run your first query</button>
          <a href="#quickstart-card" id="hero-quickstart-link">Install in your app ↓</a>
        </div>
        <button id="hero-dismiss" class="hero-dismiss" type="button" aria-label="Dismiss introduction">×</button>
      </section>
      <div id="query-playground" class="playground-panels">
      <section class="card">
        <h2 id="dataset-title">Loading Movies...</h2>
        <p id="dataset-description"></p>
        <p id="dataset-stats" class="muted"></p>
        <p id="dataset-source"></p>
        <details>
          <summary>Field schema and sample data (first 3 rows only)</summary>
          <pre id="schema-output"></pre>
          <pre id="sample-output"></pre>
        </details>
      </section>
      <section class="card">
        <div class="card-title-row">
          <h2>Search script</h2>
          <div class="card-actions">
            <button id="copy-script" class="secondary-button" type="button">Copy script</button>
            <button id="copy-link" class="secondary-button" type="button">Copy link</button>
            <button id="copy-typescript" class="secondary-button" type="button">Copy as TypeScript</button>
            <button id="preview-typescript" class="secondary-button" type="button" aria-expanded="false" aria-controls="snippet-preview">Preview snippet</button>
            <button id="download-typescript" class="secondary-button" type="button">Download .ts</button>
            <button id="reset-script" class="secondary-button" type="button">Reset script</button>
          </div>
        </div>
        <label for="example-select">Guided query examples</label>
        <select id="example-select"></select>
        <p id="example-description"></p>
        <p id="example-expected" class="muted"></p>
        <p class="editor-help muted">Return a request object or conditions array. <code>Operator</code> is available.
          Press Ctrl+Space for suggestions and Ctrl+Enter (Cmd+Enter on Mac) to run. Selecting an example replaces the script.</p>
        <div id="script-editor"></div>
        <pre id="snippet-preview" class="snippet-preview" hidden></pre>
        <div class="actions">
          <button id="run-script" class="primary-button" type="button">Run script</button>
          <span id="run-shortcut" class="run-hint"></span>
          <span id="status-text" class="status" role="status" aria-live="polite"></span>
        </div>
      </section>
      <section class="card">
        <div class="card-title-row">
          <h2>Result</h2>
          <div class="card-actions">
            <button id="copy-result" class="secondary-button" type="button">Copy result</button>
            <button id="download-json" class="secondary-button" type="button">Download JSON</button>
            <button id="download-csv" class="secondary-button" type="button">Download CSV</button>
          </div>
        </div>
        <pre id="result-output"></pre>
      </section>
      <section class="card" id="quickstart-card">
        <h2>Use KiaraDB in your own project</h2>
        <p class="muted">This playground runs the same API published on npm. Install it and paste the snippet below — a complete prepared store and query in a few lines.</p>
        <div class="code-row">
          <pre><code id="quickstart-install"></code></pre>
          <button class="copy-button" type="button" data-copy-target="quickstart-install">Copy</button>
        </div>
        <div class="code-row">
          <pre><code id="quickstart-code"></code></pre>
          <button class="copy-button" type="button" data-copy-target="quickstart-code">Copy</button>
        </div>
        <p class="muted">Full API guide: <a href="https://github.com/kapoorlabs/kiara-ts/blob/main/docs/usage.md" target="_blank" rel="noopener noreferrer">library usage</a>.</p>
      </section>
      </div>
      <div id="application-examples" class="application-panels" hidden></div>
    </main>
  </div>
`;

const datasetMenu = requireElement<HTMLElement>("#dataset-menu");
const uploadDatasetButton = requireElement<HTMLButtonElement>("#upload-dataset");
const uploadFileInput = requireElement<HTMLInputElement>("#upload-file");
const datasetTitle = requireElement<HTMLElement>("#dataset-title");
const datasetDescription = requireElement<HTMLElement>("#dataset-description");
const datasetStats = requireElement<HTMLElement>("#dataset-stats");
const datasetSource = requireElement<HTMLElement>("#dataset-source");
const schemaOutput = requireElement<HTMLElement>("#schema-output");
const sampleOutput = requireElement<HTMLElement>("#sample-output");
const exampleSelect = requireElement<HTMLSelectElement>("#example-select");
const exampleDescription = requireElement<HTMLElement>("#example-description");
const exampleExpected = requireElement<HTMLElement>("#example-expected");
const scriptEditor = createScriptEditor(requireElement<HTMLElement>("#script-editor"));
const runScriptButton = requireElement<HTMLButtonElement>("#run-script");
const resetScriptButton = requireElement<HTMLButtonElement>("#reset-script");
const statusText = requireElement<HTMLElement>("#status-text");
const resultOutput = requireElement<HTMLElement>("#result-output");
const queryPlayground = requireElement<HTMLElement>("#query-playground");
const applicationMenu = requireElement<HTMLElement>("#application-menu");
const hero = requireElement<HTMLElement>("#hero");
const heroRunButton = requireElement<HTMLButtonElement>("#hero-run");
const heroDismissButton = requireElement<HTMLButtonElement>("#hero-dismiss");
const heroQuickstartLink = requireElement<HTMLAnchorElement>("#hero-quickstart-link");
const copyScriptButton = requireElement<HTMLButtonElement>("#copy-script");
const copyLinkButton = requireElement<HTMLButtonElement>("#copy-link");
const copyTypeScriptButton = requireElement<HTMLButtonElement>("#copy-typescript");
const previewTypeScriptButton = requireElement<HTMLButtonElement>("#preview-typescript");
const downloadTypeScriptButton = requireElement<HTMLButtonElement>("#download-typescript");
const snippetPreview = requireElement<HTMLElement>("#snippet-preview");
const runShortcutHint = requireElement<HTMLElement>("#run-shortcut");
const copyResultButton = requireElement<HTMLButtonElement>("#copy-result");
const downloadJsonButton = requireElement<HTMLButtonElement>("#download-json");
const downloadCsvButton = requireElement<HTMLButtonElement>("#download-csv");
const themeToggleButton = requireElement<HTMLElement>("#theme-toggle");
const quickstartInstall = requireElement<HTMLElement>("#quickstart-install");
const quickstartCode = requireElement<HTMLElement>("#quickstart-code");

let uploadedDataset: PlaygroundDataset | undefined;
let activeDataset: PlaygroundDataset | undefined;
let activeStore: Store<AnyRow> | undefined;
let selectedId = BUILT_IN_DATASETS[0].id;
let loading = false;
let loadController: AbortController | undefined;
let selectedApplication: ApplicationExample | undefined;
let shareSyncArmed = false;
let shareHashTimer: number | undefined;
let scriptChangeDisposable: { dispose(): void } | undefined;
let resetConfirmTimer: number | undefined;
let lastExportableRequest: ScriptRequest | undefined;
let firstSuccessTipShown = false;
let themePreference = normalizeThemePreference(window.localStorage.getItem(THEME_STORAGE_KEY));

const systemThemeMedia = window.matchMedia("(prefers-color-scheme: light)");
const themeColorMetas = Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'));
const themeColorDefaults = themeColorMetas.map((meta) => ({ media: meta.getAttribute("media") ?? "", content: meta.content }));

const isApplePlatform = /Mac|iPhone|iPad|iPod/.test(navigator.platform)
  || /Mac/.test(navigator.userAgent);
const runShortcut = shortcutLabel(isApplePlatform);
runShortcutHint.textContent = runShortcut;
runScriptButton.title = `Run script (${runShortcut})`;

function applyTheme(): void {
  const theme = resolveTheme(themePreference, systemThemeMedia.matches);
  document.documentElement.dataset.theme = theme;
  scriptEditor.setTheme(theme === "light");
  themeColorMetas.forEach((meta, index) => {
    const fallback = themeColorDefaults[index];
    if (themePreference === "system") {
      if (fallback.media) meta.setAttribute("media", fallback.media); else meta.removeAttribute("media");
      meta.content = fallback.content;
    } else {
      meta.removeAttribute("media");
      meta.content = theme === "light" ? themeColorDefaults[0].content : themeColorDefaults[1].content;
    }
  });
  for (const button of themeToggleButton.querySelectorAll<HTMLButtonElement>("button[data-theme-choice]")) {
    button.setAttribute("aria-pressed", String(button.dataset.themeChoice === themePreference));
  }
}

function setThemePreference(preference: ThemePreference): void {
  themePreference = preference;
  window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  applyTheme();
}

const onSystemThemeChange = () => {
  if (themePreference === "system") applyTheme();
};
systemThemeMedia.addEventListener("change", onSystemThemeChange);
applyTheme();

themeToggleButton.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-theme-choice]");
  if (!button) return;
  setThemePreference(normalizeThemePreference(button.dataset.themeChoice));
});
interface PreparedDataset {
  readonly dataset: PlaygroundDataset;
  readonly store: Store<AnyRow>;
  readonly milliseconds: number;
}
const cache = new Map<string, PreparedDataset>();
const applications = createApplicationExamples(requireElement("#application-examples"), async (signal) => {
  const definition = BUILT_IN_DATASETS.find((dataset) => dataset.id === "airports");
  if (!definition) throw new Error("The airport CSV dataset is not configured.");
  return (await getPreparedDataset(definition, signal)).store;
}, async (signal) => (await getPreparedDataset(PARTS_DEFINITION, signal)).store,
async (signal) => (await getPreparedDataset(RETAIL_DEFINITION, signal)).store,
selectDataset);

import.meta.hot?.dispose(() => {
  loadController?.abort();
  applications.dispose();
  window.clearTimeout(shareHashTimer);
  window.clearTimeout(resetConfirmTimer);
  systemThemeMedia.removeEventListener("change", onSystemThemeChange);
  scriptChangeDisposable?.dispose();
  scriptEditor.dispose();
});

for (const example of ["typeahead", "runtime-config", "parts-finder", ...FEATURE_DEMOS.map((demo) => demo.id)] as const) {
  requireElement<HTMLButtonElement>(`[data-example="${example}"]`).addEventListener("click", () => {
    loadController?.abort();
    selectedApplication = example;
    setLoading(false);
    queryPlayground.hidden = true;
    applications.show(example);
    renderDatasetMenu();
    renderApplicationMenu();
  });
}

runScriptButton.addEventListener("click", () => {
  if (loading || !activeStore) return;
  shareSyncArmed = true;
  syncShareHash();
  try {
    const started = performance.now();
    const request = evaluateScript(scriptEditor.getValue());
    const response = executeScriptRequest(activeStore, request);
    lastExportableRequest = request;
    const elapsed = performance.now() - started;
    resultOutput.textContent = JSON.stringify(response, null, 2);
    const emptyResult = Array.isArray(response) && response.length === 0;
    const successTip = firstSuccessTipShown
      ? ""
      : ` Tip: "Copy as TypeScript" turns this query into a starter file for your own project.`;
    firstSuccessTipShown = true;
    if (!snippetPreview.hidden) refreshSnippetPreview();
    setStatus(`Script executed successfully in ${elapsed.toFixed(1)} ms against ${activeStore.getLoadedRowCount().toLocaleString()} indexed records.${emptyResult ? " No rows matched — try removing a condition or widening its values." : ""}${successTip}`, false);
  } catch (error) {
    resultOutput.textContent = formatError(error);
    const hint = errorHint(error);
    setStatus(`Script failed. Review the error details.${hint ? ` ${hint}` : ""}`, true);
  }
});

scriptEditor.onRun(() => runScriptButton.click());
exampleSelect.addEventListener("change", loadSelectedExample);
resetScriptButton.addEventListener("click", () => {
  if (resetScriptButton.dataset.confirming === "true") {
    window.clearTimeout(resetConfirmTimer);
    resetScriptButton.dataset.confirming = "false";
    resetScriptButton.textContent = "Reset script";
    loadSelectedExample();
    return;
  }
  if (scriptEditor.getValue() === selectedExampleScript()) {
    loadSelectedExample();
    return;
  }
  resetScriptButton.dataset.confirming = "true";
  resetScriptButton.textContent = "Confirm reset";
  resetConfirmTimer = window.setTimeout(() => {
    resetScriptButton.dataset.confirming = "false";
    resetScriptButton.textContent = "Reset script";
  }, 4000);
});
uploadDatasetButton.addEventListener("click", () => uploadFileInput.click());
uploadFileInput.addEventListener("change", async () => {
  const [file] = uploadFileInput.files ?? [];
  if (!file) return;
  try {
    const dataset = toUploadedDataset(JSON.parse(await file.text()));
    await selectDataset(dataset);
  } catch (error) {
    setStatus("Upload failed. Verify JSON structure and field definitions.", true);
    resultOutput.textContent = formatError(error);
  } finally {
    uploadFileInput.value = "";
  }
});

renderDatasetMenu();
scriptChangeDisposable = scriptEditor.onChange(() => {
  window.clearTimeout(shareHashTimer);
  shareHashTimer = window.setTimeout(syncShareHash, 500);
});
const sharedQuery = readShareState(window.location.hash);
if (sharedQuery) {
  hero.hidden = true;
  shareSyncArmed = true;
  void restoreSharedQuery(sharedQuery);
} else if (window.location.hash) {
  void selectDataset(BUILT_IN_DATASETS[0]).then(() =>
    setStatus("This shared link was invalid — the default dataset loaded instead.", true));
} else {
  void selectDataset(BUILT_IN_DATASETS[0]);
}

const HERO_DISMISSED_KEY = "kiara-hero-dismissed";
quickstartInstall.textContent = INSTALL_COMMAND;
quickstartCode.textContent = QUICKSTART_SNIPPET;
if (readHeroDismissed()) hero.hidden = true;
heroRunButton.addEventListener("click", () => {
  if (selectedApplication) {
    void selectDataset(BUILT_IN_DATASETS[0]).then(() => runScriptButton.click());
  } else {
    runScriptButton.click();
  }
});
heroDismissButton.addEventListener("click", () => {
  hero.hidden = true;
  rememberHeroDismissed();
});
heroQuickstartScroll();
copyScriptButton.addEventListener("click", () =>
  void copyToClipboard(scriptEditor.getValue(), copyScriptButton, "Copy script"));
copyLinkButton.addEventListener("click", () =>
  void copyToClipboard(buildShareUrl(), copyLinkButton, "Copy link"));
function buildExportableSnippet(): { ok: true; snippet: string } | { ok: false; message: string } {
  if (!lastExportableRequest) {
    return { ok: false, message: "Run the script first — the snippet mirrors your latest successful query." };
  }
  if (!activeDataset) {
    return { ok: false, message: "Load a dataset before working with a TypeScript snippet." };
  }
  const snippet = exportSnippet(lastExportableRequest, {
    datasetLabel: activeDataset.label,
    fields: activeDataset.fields,
    rows: activeDataset.rows,
    normalizationProfile: activeDataset.normalizationProfile,
  });
  if (snippet === null) {
    return { ok: false, message: "This query is specific to the playground and cannot be exported." };
  }
  return { ok: true, snippet };
}

function refreshSnippetPreview(): void {
  const outcome = buildExportableSnippet();
  snippetPreview.textContent = outcome.ok
    ? outcome.snippet
    : `// ${outcome.message}`;
}

copyTypeScriptButton.addEventListener("click", () => {
  const outcome = buildExportableSnippet();
  if (!outcome.ok) {
    setStatus(outcome.message, true);
    return;
  }
  void copyToClipboard(outcome.snippet, copyTypeScriptButton, "Copy as TypeScript").then(() => {
    setStatus(`Copied a standalone TypeScript snippet — install ${KIARA_PACKAGE} to run it.`, false);
  });
});
downloadTypeScriptButton.addEventListener("click", () => {
  const outcome = buildExportableSnippet();
  if (!outcome.ok) {
    setStatus(outcome.message, true);
    return;
  }
  const filename = `kiara-query-${activeDataset?.id ?? "snippet"}.ts`;
  if (downloadTextFile(filename, outcome.snippet, "text/x-typescript")) {
    setStatus(`Snippet downloaded as ${filename}.`, false);
  } else {
    setStatus("Download failed — use Copy as TypeScript instead.", true);
  }
});
previewTypeScriptButton.addEventListener("click", () => {
  const opening = snippetPreview.hidden;
  snippetPreview.hidden = !opening;
  previewTypeScriptButton.setAttribute("aria-expanded", String(opening));
  if (opening) refreshSnippetPreview();
});
downloadJsonButton.addEventListener("click", exportResultJson);
downloadCsvButton.addEventListener("click", exportResultCsv);
copyResultButton.addEventListener("click", () =>
  void copyToClipboard(resultOutput.textContent ?? "", copyResultButton, "Copy result"));
document.querySelectorAll<HTMLButtonElement>(".copy-button[data-copy-target]").forEach((button) => {
  button.addEventListener("click", () => {
    const source = requireElement<HTMLElement>(`#${button.dataset.copyTarget}`);
    void copyToClipboard(source.textContent ?? "", button, "Copy");
  });
});

function heroQuickstartScroll(): void {
  heroQuickstartLink.addEventListener("click", (event) => {
    event.preventDefault();
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelector("#quickstart-card")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  });
}

function buildSharePath(): string {
  const script = scriptEditor.getValue();
  const example = activeDataset
    ? EXAMPLES[activeDataset.id]?.find((item) => item.id === exampleSelect.value && exampleScript(item) === script)
    : undefined;
  const state: ShareState = {
    datasetId: activeDataset?.id ?? selectedId,
    script,
    ...(example ? { exampleId: example.id } : {}),
  };
  return `${window.location.pathname}${window.location.search}#${encodeShareState(state)}`;
}

function buildShareUrl(): string {
  return `${window.location.origin}${buildSharePath()}`;
}

function syncShareHash(): void {
  if (!shareSyncArmed || (!activeDataset && !activeStore)) return;
  const desired = buildSharePath();
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (current !== desired) window.history.replaceState(null, "", desired);
}

function currentResultText(): string {
  return resultOutput.textContent ?? "";
}

function isValidJson(text: string): boolean {
  try {
    JSON.parse(text) as unknown;
    return true;
  } catch {
    return false;
  }
}

function exportResultJson(): void {
  const text = currentResultText();
  if (!text.trim() || !isValidJson(text)) {
    setStatus("Run a successful script first — the result panel has nothing to export.", true);
    return;
  }
  if (downloadTextFile("kiara-result.json", text, "application/json")) {
    setStatus("Result downloaded as kiara-result.json.", false);
  } else {
    setStatus("Download failed — copy the result instead.", true);
  }
}

function exportResultCsv(): void {
  const text = currentResultText();
  if (!text.trim() || !isValidJson(text)) {
    setStatus("Run a successful script first — the result panel has nothing to export.", true);
    return;
  }
  const parsed = JSON.parse(text) as unknown;
  if (!Array.isArray(parsed)) {
    setStatus("CSV export supports array results; use JSON download or Copy result instead.", true);
    return;
  }
  const csv = toCsv(toCsvRows(parsed));
  if (downloadTextFile("kiara-result.csv", csv, "text/csv")) {
    setStatus(`Result downloaded as kiara-result.csv (${parsed.length.toLocaleString()} rows).`, false);
  } else {
    setStatus("Download failed — copy the result instead.", true);
  }
}

async function restoreSharedQuery(state: ShareState): Promise<void> {
  const definition = BUILT_IN_DATASETS.find((dataset) => dataset.id === state.datasetId) ?? BUILT_IN_DATASETS[0];
  await selectDataset(definition);
  if (!activeStore) return;
  if (definition.id !== state.datasetId) {
    setStatus(`Shared dataset "${state.datasetId}" is unavailable — loaded ${definition.label} instead.`, true);
  }
  scriptEditor.setValue(state.script);
  if (state.exampleId) {
    const example = EXAMPLES[definition.id]?.find(
      (item) => item.id === state.exampleId && exampleScript(item) === state.script,
    );
    if (example) {
      exampleSelect.value = example.id;
      updateExampleInfo(example);
    }
  }
  runScriptButton.click();
}

async function copyToClipboard(text: string, button: HTMLButtonElement, label: string): Promise<void> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.append(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }
    button.textContent = "Copied ✓";
  } catch {
    button.textContent = "Copy failed";
  } finally {
    window.setTimeout(() => { button.textContent = label; }, 1500);
  }
}

function readHeroDismissed(): boolean {
  try {
    return localStorage.getItem(HERO_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

function rememberHeroDismissed(): void {
  try {
    localStorage.setItem(HERO_DISMISSED_KEY, "1");
  } catch {
    // Private browsing modes reject storage access; the hero simply reappears next visit.
  }
}

function renderDatasetMenu(): void {
  datasetMenu.replaceChildren();
  const datasets = uploadedDataset ? [...BUILT_IN_DATASETS, uploadedDataset] : BUILT_IN_DATASETS;
  for (const dataset of datasets) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = !selectedApplication && dataset.id === selectedId ? "menu-item active" : "menu-item";
    button.textContent = `${dataset.label}${dataset.recordCount ? ` (${dataset.recordCount.toLocaleString()})` : ""}`;
    button.addEventListener("click", () => void selectDataset(dataset));
    datasetMenu.append(button);
  }
}

function renderApplicationMenu(): void {
  applicationMenu.querySelectorAll<HTMLButtonElement>("[data-example]").forEach((button) => {
    const active = button.dataset.example === selectedApplication;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

async function getPreparedDataset(
  definition: DatasetDefinition | PlaygroundDataset, signal: AbortSignal,
): Promise<PreparedDataset> {
  const prepared = definition.id === "uploaded-dataset" ? undefined : cache.get(definition.id);
  if (prepared) return prepared;
  const started = performance.now();
  let dataset: PlaygroundDataset;
  if ("rows" in definition) {
    dataset = definition;
  } else {
    if (!definition.csvFile) throw new Error(`No CSV file configured for ${definition.label}.`);
    const response = await fetch(`${import.meta.env.BASE_URL}data/${definition.csvFile}`, { signal });
    if (!response.ok) throw new Error(`Could not load ${definition.csvFile}: HTTP ${response.status}.`);
    const csv = await response.text();
    signal.throwIfAborted();
    dataset = parseDatasetCsv(definition, csv);
  }
  signal.throwIfAborted();
  const store = buildStore(dataset);
  const result = { dataset, store, milliseconds: performance.now() - started };
  cache.set(definition.id, result);
  return result;
}

async function selectDataset(definition: DatasetDefinition | PlaygroundDataset): Promise<void> {
  selectedApplication = undefined;
  applications.hide();
  queryPlayground.hidden = false;
  renderApplicationMenu();
  loadController?.abort();
  const controller = new AbortController();
  loadController = controller;
  selectedId = definition.id;
  setLoading(true);
  renderDatasetMenu();
  setStatus(`Loading and indexing ${definition.label}...`, false);
  try {
    const prepared = await getPreparedDataset(definition, controller.signal);
    if (controller.signal.aborted) return;
    if (definition.id === "uploaded-dataset") uploadedDataset = prepared.dataset;
    applyDataset(prepared.dataset, prepared.store, prepared.milliseconds);
  } catch (error) {
    if (controller.signal.aborted) return;
    selectedId = activeDataset?.id ?? definition.id;
    if (!activeDataset) datasetTitle.textContent = `${definition.label} could not be loaded`;
    resultOutput.textContent = formatError(error);
    setStatus(`Failed to load ${definition.label}. Select the dataset again to retry.`, true);
    renderDatasetMenu();
  } finally {
    if (loadController === controller) setLoading(false);
  }
}

function setLoading(value: boolean): void {
  loading = value;
  runScriptButton.disabled = value || !activeStore;
  resetScriptButton.disabled = value || !activeDataset;
  exampleSelect.disabled = value || !activeDataset;
  uploadDatasetButton.disabled = value;
  app.setAttribute("aria-busy", String(value));
}

function applyDataset(dataset: PlaygroundDataset, store: Store<AnyRow>, milliseconds: number): void {
  activeDataset = dataset;
  activeStore = store;
  datasetTitle.textContent = dataset.label;
  datasetDescription.textContent = dataset.description;
  datasetStats.textContent = `${dataset.rows.length.toLocaleString()} records indexed (all CSV rows) · ${dataset.fields.length} fields · normalization: ${dataset.normalizationProfile} · initial load + preparation: ${milliseconds.toFixed(0)} ms`;
  if (!dataset.csvFile) datasetStats.textContent = `${dataset.rows.length.toLocaleString()} uploaded records indexed · ${dataset.fields.length} fields`;
  datasetSource.replaceChildren();
  if (dataset.csvFile && dataset.sourceUrl) {
    const csvLink = document.createElement("a");
    csvLink.href = `${import.meta.env.BASE_URL}data/${dataset.csvFile}`;
    csvLink.textContent = `Download ${dataset.csvFile}`;
    csvLink.download = dataset.csvFile;
    const sourceLink = document.createElement("a");
    sourceLink.href = dataset.sourceUrl;
    sourceLink.textContent = "Java demo source";
    sourceLink.target = "_blank";
    sourceLink.rel = "noopener noreferrer";
    datasetSource.append(csvLink, " · ", sourceLink);
  }
  schemaOutput.textContent = JSON.stringify(dataset.fields, null, 2);
  sampleOutput.textContent = JSON.stringify(dataset.rows.slice(0, 3), null, 2);
  scriptEditor.setFields(dataset.fields);
  exampleSelect.replaceChildren();
  const defaultOption = document.createElement("option");
  defaultOption.value = "";
  defaultOption.textContent = "Dataset starter script";
  exampleSelect.append(defaultOption);
  for (const example of EXAMPLES[dataset.id] ?? []) {
    const option = document.createElement("option");
    option.value = example.id;
    option.textContent = example.title;
    exampleSelect.append(option);
  }
  loadSelectedExample();
  renderDatasetMenu();
}

function selectedExampleScript(): string {
  const example = activeDataset
    ? EXAMPLES[activeDataset.id]?.find((item) => item.id === exampleSelect.value)
    : undefined;
  return example ? exampleScript(example) : activeDataset?.defaultScript ?? "";
}

function loadSelectedExample(): void {
  if (!activeDataset) return;
  const example = EXAMPLES[activeDataset.id]?.find((item) => item.id === exampleSelect.value);
  scriptEditor.setValue(selectedExampleScript());
  updateExampleInfo(example);
  resultOutput.textContent = "";
  setStatus(example?.error ? "This example intentionally produces an error." : "Script ready to run.", false);
}

function updateExampleInfo(example: QueryExample | undefined): void {
  exampleDescription.textContent = example?.description ?? "The store contains the entire CSV. The result limit controls returned rows, not loaded records.";
  exampleExpected.textContent = example ? `Expected: ${example.expected}` : "";
}

function toUploadedDataset(raw: unknown): PlaygroundDataset {
  if (!isObject(raw)) throw new Error("Uploaded JSON must be an object.");
  if (!Array.isArray(raw.fields) || raw.fields.length === 0) throw new Error("Uploaded JSON requires a non-empty fields array.");
  if (!Array.isArray(raw.rows)) throw new Error("Uploaded JSON requires rows array.");
  const fields = raw.fields.map(normalizeUploadedField);
  const rows = raw.rows.map((row, index) => {
    if (!isObject(row)) throw new Error(`rows[${index}] must be an object.`);
    return row;
  });
  return {
    id: "uploaded-dataset",
    label: typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : "Uploaded dataset",
    description: typeof raw.description === "string" && raw.description.trim() ? raw.description.trim() : "User-provided dataset loaded from local JSON.",
    normalizationProfile: normalizeProfile(raw.normalizationProfile),
    fields, rows,
    defaultScript: typeof raw.defaultScript === "string" && raw.defaultScript.trim()
      ? raw.defaultScript : 'return { operation: "queryAll", limit: 20 };',
  };
}

function normalizeUploadedField(raw: unknown): PlaygroundField {
  if (!isObject(raw)) throw new Error("Each field must be an object.");
  const name = expectString(raw.name, "field.name");
  const kind = expectFieldKind(raw.kind);
  const options = normalizeFieldOptions(raw.options);
  if (kind !== "enum") return { name, kind, options };
  const enumValues = assertStringArray(raw.enumValues, `enumValues for field "${name}"`);
  if (!enumValues.length) throw new Error(`Enum field "${name}" requires at least one enum value.`);
  return { name, kind, enumValues, options };
}

function normalizeFieldOptions(raw: unknown): FieldOptions {
  if (raw === undefined) return {};
  if (!isObject(raw)) throw new Error("field.options must be an object.");
  const options: Record<string, unknown> = {};
  for (const key of ["nullable", "caseInsensitive", "ignoreIndex", "oneEditAway", "predictable", "stemmedIndex"] as const) {
    const value = raw[key];
    if (value !== undefined) {
      if (typeof value !== "boolean") throw new Error(`field.options.${key} must be boolean.`);
      options[key] = value;
    }
  }
  for (const key of ["secondaryType", "format"] as const) {
    if (raw[key] !== undefined) {
      if (typeof raw[key] !== "string") throw new Error(`field.options.${key} must be a string.`);
      options[key] = raw[key];
    }
  }
  if (raw.numericStartPos !== undefined) {
    if (typeof raw.numericStartPos !== "number") throw new Error("field.options.numericStartPos must be a number.");
    options.numericStartPos = raw.numericStartPos;
  }
  return options as FieldOptions;
}

function normalizeProfile(raw: unknown): NormalizationProfileValue {
  if (raw === undefined) return NormalizationProfile.NATIVE;
  if (typeof raw !== "string") throw new Error("normalizationProfile must be a string.");
  const normalized = raw.trim().toLowerCase();
  if (normalized === NormalizationProfile.JAVA || normalized === "java") return NormalizationProfile.JAVA;
  if (normalized === NormalizationProfile.NATIVE || normalized === "native") return NormalizationProfile.NATIVE;
  throw new Error(`Unsupported normalizationProfile "${raw}". Use "java" or "native".`);
}

function expectString(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label} must be a non-empty string.`);
  return value;
}

function expectFieldKind(value: unknown): FieldKind {
  if (value === "text" || value === "number" || value === "long" || value === "boolean" || value === "enum") return value;
  throw new Error(`Unsupported field kind "${String(value)}".`);
}

function assertStringArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string")) throw new Error(`${label} must be an array of strings.`);
  return [...value];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatError(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : `Unknown error: ${String(error)}`;
}

function setStatus(message: string, isError: boolean): void {
  statusText.textContent = message;
  statusText.className = isError ? "status error" : "status";
}

function requireElement<TElement extends Element>(selector: string): TElement {
  const element = document.querySelector<TElement>(selector);
  if (!element) throw new Error(`Missing required element: ${selector}`);
  return element;
}
