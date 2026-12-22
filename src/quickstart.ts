/** Copy-paste starting point for using KiaraDB in an external project.
 * Verified against the installed package: compiles under tsc --strict and runs. */

export const KIARA_PACKAGE = "@kapoorlabs/kiara-ts";

export const INSTALL_COMMAND = `npm install ${KIARA_PACKAGE}`;

export const QUICKSTART_SNIPPET = `import {
  Store, defineSchema, textField, numberField, createCondition, Operator,
} from "${KIARA_PACKAGE}";

type Product = { title: string; year: number };

const schema = defineSchema<Product>([
  textField("title", { caseInsensitive: true }),
  numberField("year"),
]);

const store = new Store(schema);
store.loadRows([
  { title: "Interstellar", year: 2014 },
  { title: "Inception", year: 2010 },
]);
store.prepare();

const hits = store.search(
  [createCondition({ field: "year", operator: Operator.BETWEEN, lowerValue: 2010, upperValue: 2015 })],
  10,
);

console.log(hits); // rows matching 2010 <= year <= 2015`;