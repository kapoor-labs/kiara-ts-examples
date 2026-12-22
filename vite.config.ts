import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

const kiaraPkg = JSON.parse(
  readFileSync(fileURLToPath(new URL("./node_modules/@kapoorlabs/kiara-ts/package.json", import.meta.url)), "utf8"),
) as { version: string };

const virtualKiaraVersionId = "\0virtual:kiara-version";

const kiaraVersionPlugin: Plugin = {
  name: "kiara-version",
  resolveId(id) {
    if (id === "virtual:kiara-version") return virtualKiaraVersionId;
    return null;
  },
  load(id) {
    if (id === virtualKiaraVersionId) return `export default ${JSON.stringify(kiaraPkg.version)};`;
    return null;
  },
};

export default defineConfig({
  plugins: [kiaraVersionPlugin],
});