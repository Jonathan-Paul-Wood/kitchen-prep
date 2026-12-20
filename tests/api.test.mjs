import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";

const root = mkdtempSync(join(tmpdir(), "kitchen-test-"));
const legacy = process.env.LEGACY_FIXTURE;
const url = "http://127.0.0.1:3198/";
let child,
  cookie = "";
before(async () => {
  child = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "3198",
    ],
    { env: { ...process.env, DATA_ROOT: legacy || root }, stdio: "inherit" },
  );
  for (let i = 0; i < 80; i++) {
    if (child.exitCode !== null) throw Error("Server failed to start");
    if (
      await fetch(url + "health")
        .then((r) => r.ok)
        .catch(() => false)
    )
      return;
    await pause(250);
  }
  throw Error("Health check failed");
});
after(() => {
  child?.kill();
  rmSync(root, { force: true, recursive: true });
});
async function api(path, body, status = 200) {
  const r = await fetch(url + "v1/" + path, {
    method: body ? "POST" : "GET",
    headers: { cookie, "x-kitchen": "1", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (r.headers.has("set-cookie"))
    cookie = r.headers.get("set-cookie").split(";")[0];
  const result = await r.json();
  assert.equal(
    r.status,
    status,
    path + " " + JSON.stringify(result).slice(0, 160),
  );
  return result;
}
if (legacy)
  test("original session, complete household state and Argon2 password", async () => {
    const read = (n) => JSON.parse(readFileSync(join(legacy, n + ".json")));
    cookie = "kitchen=" + read("session");
    assert.deepEqual(await api("state"), read("legacy"));
    assert.equal(
      await api("login", { username: "migration", password: "temporarytest" }),
      1,
    );
  });
else {
  test("setup and catalog", async () => {
    await api("state", undefined, 401);
    assert.equal(await api("setup"), true);
    assert.equal(
      await api("login", {
        setup: true,
        name: "Chef",
        username: "owner",
        password: "private-password",
      }),
      1,
    );
    assert.equal(await api("setup"), false);
    const { ingredients, recipes } = await api("state");
    assert.equal(ingredients.length, 17);
    assert.equal(recipes.length, 7);
    assert.equal(ingredients[12].nutrients["Calories (kcal)"], 57);
    assert.ok("Quercetin (mg)" in ingredients[12].nutrients);
    assert.ok((await api("catalog?q=spinach")).length > 2);
  });
  test("checkout, consumption, leftovers, binning and nutrient history", async () => {
    const member = await api("people", {
      name: "Alex",
      username: "alex",
      password: "secretmember",
    });
    const food = await api("ingredients", {
      name: "Flour",
      nutrients: { "Protein (g)": 10 },
      units: { cup: 100 },
    });
    const recipe = await api("recipes", {
      name: "Flatbread",
      lines: [{ id: food.id, qty: 4, unit: "cup" }],
      yield: 4,
    });
    const m = await api("meals", {
      name: "Lunch",
      date: "2026-12-17",
      lines: [{ id: recipe.id, qty: 2 }],
    });
    const list = await api("shopping", {
      name: "Groceries",
      lines: [
        { id: food.id, qty: 300, bought: true },
        { id: 1, qty: 1 },
      ],
    });
    await api("actions/complete", list);
    await api("actions/complete", list, 422);
    assert.equal((await api("state")).pantry.length, 1);
    const prep = await api("actions/prepare", { meal: m.id, weight: 240 });
    assert.equal(prep.snapshot[0].grams, 200);
    const bin = { food: food.id, qty: 50, reason: "Given away" };
    await api("actions/binFood", bin);
    await api("actions/binFood", { ...bin, qty: 100 }, 422);
    const entries = [
      { person: 1, fraction: 0.5 },
      { person: member.id, fraction: 0.25 },
    ].map((r) => ({ ...r, date: "2026-12-17T13:15" }));
    await api("actions/consume", { meal: m.id, entries });
    await api("actions/consume", { meal: m.id, entries }, 422);
    const other = await api("actions/leftover", {
      meal: m.id,
      name: "Second lunch",
      date: "2026-12-18",
      fraction: 0.25,
    });
    assert.equal(other.weight, 60);
    assert.equal(other.snapshot[0].nutrients["Protein (g)"], 5);
    await api("actions/binMeal", {
      meal: other.id,
      fraction: 1,
      reason: "Spoiled",
    });
    await api("ingredients", { ...food, nutrients: {} });
    const state = await api("state");
    assert.equal(state.nutrition.length, 2);
    assert.equal(state.bins.length, 2);
    assert.equal(state.pantry[0].qty, 50);
    assert.equal(state.meals[0].snapshot[0].nutrients["Protein (g)"], 20);
    assert.ok(!JSON.stringify(await api("audit")).includes("secretmember"));
  });
  test("recipe and CSV import, file access and transaction rollback", async () => {
    const html =
      '<script type="application/ld+json">' +
      JSON.stringify({
        "@graph": [
          {
            "@type": "Recipe",
            name: "Bread",
            recipeYield: "4 slices",
            recipeIngredient: ["100 g flour"],
            recipeInstructions: [{ text: "Knead." }],
          },
        ],
      }) +
      "</script>";
    const r = await api("imports/preview", { html });
    assert.equal(r.yield, 4);
    assert.equal(r.instructions, "Knead.");
    await api("imports/preview", { url: "http://127.0.0.1/" }, 422);
    await api(
      "actions/csv",
      { rows: [{ name: "First" }, { name: "Second", nutrients: { x: -10 } }] },
      422,
    );
    assert.equal((await api("state")).ingredients.length, 18);
    const data = new FormData();
    data.append("file", new Blob(["%PDF-test"]), "test.pdf");
    const upload = await fetch(url + "v1/files", {
      method: "POST",
      headers: { cookie, "x-kitchen": "1" },
      body: data,
    });
    assert.equal(upload.status, 200);
    const file = new URL(await upload.json(), url);
    assert.equal((await fetch(file)).status, 401);
    assert.equal(
      await (await fetch(file, { headers: { cookie } })).text(),
      "%PDF-test",
    );
  });
  test("atomic shortage and snacks", async () => {
    await api("actions/stock", { food: 5, qty: 400 });
    const m = await api("meals", {
      name: "Bowl",
      date: "2026-12-17",
      lines: [{ id: 1, qty: 2 }],
    });
    await api("actions/prepare", { meal: m.id }, 422);
    assert.equal(
      (await api("state")).pantry.find((x) => x.food === 5).qty,
      400,
    );
    await api("actions/prepare", { meal: m.id, allowShort: true });
    assert.equal(
      (await api("state")).pantry.find((x) => x.food === 5).qty,
      100,
    );
    await api("actions/stock", { food: 17, qty: 250 });
    const snack = await api("actions/snack", {
      food: 17,
      qty: 100,
      date: "2026-12-17T14:00",
      person: 1,
    });
    assert.equal(snack.snapshot[0].nutrients["Calories (kcal)"], 89);
    assert.equal(
      (await api("state")).pantry.find((x) => x.food === 17).qty,
      150,
    );
  });
  test("non-admin permissions", async () => {
    await api("logout", {});
    await api("login", { username: "alex", password: "secretmember" });
    await api("audit", undefined, 422);
    await api("people", { name: "A", username: "a", admin: true }, 422);
  });
}
