import { readFileSync, renameSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { unzipSync, strFromU8 } from "fflate";
import Papa from "papaparse";
import assert from "node:assert/strict";

type Row = Record<string, string>;
function parse(data: string, each: (row: Row) => void) {
  Papa.parse<Row>(data, {
    header: true,
    skipEmptyLines: true,
    step({ data, errors }) {
      if (errors.length) throw Error(errors[0].message);
      each(data);
    },
  });
}
const tmp = "foods.db." + process.pid;
const db = new DatabaseSync(tmp);
db.exec("BEGIN; CREATE TABLE catalog(id integer primary key,name,body)");
const insert = db.prepare("INSERT INTO catalog VALUES(?,?,?)");
for (const [file, label, count] of [
  ["sr", "SR Legacy 2018", 7793],
  ["foundation", "Foundation April 2025", 411],
] as const) {
  const zip = unzipSync(readFileSync("catalog/" + file + ".zip"), {
    filter: (x) =>
      /\/(food|food_category|nutrient|food_nutrient|food_portion|sr_legacy_food)\.csv$/.test(
        x.name,
      ),
  });
  function rows(key: string, cb: (r: Row) => void) {
    parse(
      strFromU8(
        zip[Object.keys(zip).find((n) => n.endsWith("/" + key + ".csv"))!],
      ),
      cb,
    );
  }
  const cats = {},
    foods = {},
    nutrients = {};
  rows("food_category", (x) => (cats[x.id] = x.description));
  rows("food", (x) => {
    if (["sr_legacy_food", "foundation_food"].includes(x.data_type))
      foods[x.fdc_id] = {
        name: x.description,
        description: x.description,
        category: cats[x.food_category_id] ?? "Other",
        source: "USDA " + label,
        fdc: x.fdc_id,
        nutrients: {},
        units: {},
        tags: "",
      };
  });
  const core = {
    1008: "Calories (kcal)",
    1003: "Protein (g)",
    1004: "Fat (g)",
    1005: "Carbohydrate (g)",
    1079: "Fiber (g)",
  };
  rows(
    "nutrient",
    (x) =>
      (nutrients[x.id] =
        core[x.id] ??
        x.name + " (" + x.unit_name.toLowerCase().replace("ug", "µg") + ")"),
  );
  rows("food_nutrient", (x) => {
    const d = foods[x.fdc_id]?.nutrients;
    if (!d || !x.amount) return;
    const k = x.nutrient_id;
    d[nutrients[k]] = Number(x.amount);
    if (["2047", "2048"].includes(k)) d[core[1008]] ??= Number(x.amount);
  });
  rows("food_portion", (x) => {
    const f = foods[x.fdc_id],
      key = file === "sr" ? x.modifier : x.portion_description;
    if (f && key && +x.amount > 0)
      f.units[key] = Number((+x.gram_weight / +x.amount).toFixed(5));
  });
  if (file === "sr") {
    const ids = {},
      keys = {};
    rows("sr_legacy_food", (x) => (ids[+x.NDB_number] = x.fdc_id));
    parse(
      readFileSync("catalog/NUTR_DEF.csv", "utf8"),
      (x) => (keys[x.Nutr_no] = x["Nutrient name"] + " (mg)"),
    );
    parse(readFileSync("catalog/FLAV_DAT.csv", "utf8"), (x) => {
      const f = foods[ids[+x.NDB_No]];
      if (f && x.Flav_Val) {
        f.nutrients[keys[x.Nutr_no]] = +x.Flav_Val;
        f.source = "USDA SR Legacy 2018 + Flavonoids 3.3";
      }
    });
  }
  assert.equal(Object.keys(foods).length, count);
  for (const k in foods)
    insert.run(+k, foods[k].name, JSON.stringify(foods[k]));
}
db.exec("COMMIT");
db.close();
renameSync(tmp, "foods.db");
