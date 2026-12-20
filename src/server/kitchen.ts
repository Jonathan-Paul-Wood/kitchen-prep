import {
  get,
  rows,
  check,
  num,
  save,
  now,
  database,
  type Table,
  type Row,
} from "./db";
import { admin, account } from "./auth";

function validateDate(s: string) {
  check(
    typeof s === "string" &&
      /^\d{4}-\d\d-\d\d(?:T|$)/.test(s) &&
      Number.isFinite(Date.parse(s)),
    "Check date and time",
  );
  return s;
}
const units = (f: Row) => ({
  oz: 28.349523125,
  lb: 453.59237,
  kg: 1000,
  ...f.units,
  g: 1,
});
function values(map: Row = {}, allowZero = false) {
  return Object.fromEntries(
    Object.entries(map)
      .filter(([, v]) => v !== "")
      .map(([k, v]) => [k, num(v, allowZero)]),
  );
}
export function edit(a: number, t: Table, d: Row) {
  if (t === "people") return account(a, d);
  check(["ingredients", "recipes", "meals", "shopping"].includes(t));
  check(d.name?.trim(), "Give this a name");
  const old = d.id ? get(t, d.id) : {};
  check(!old.archived && !old.done && !old.prepared, "This record is locked");
  const base: Row = {};
  for (const k of ["id", "rev", "name", "tags", "category", "description"])
    if (k in d) base[k] = d[k];
  if (t === "ingredients") {
    for (const k of ["fdc", "source", "aliases"]) if (k in d) base[k] = d[k];
    base.units = values(d.units);
    base.nutrients = values(d.nutrients, true);
    if (old.id)
      for (const r of rows("recipes"))
        for (const l of r.lines)
          if (l.id === old.id)
            check(
              Object.hasOwn(units(base), l.unit),
              "Measure still used by " + r.name,
            );
  } else {
    check(Array.isArray(d.lines) && d.lines.length, "Add at least one item");
    base.lines = [];
    for (const l of d.lines) {
      const id = l.id,
        obj = get(t === "meals" ? "recipes" : "ingredients", id);
      const item: Row = { id, qty: num(l.qty) };
      if (t === "recipes") {
        const unit = l.unit || "g";
        check(Object.hasOwn(units(obj), unit), "Unknown weight conversion");
        Object.assign(item, { unit, note: l.note || "" });
      }
      if (t === "shopping") {
        check(
          !base.lines.some((x) => x.id === id),
          "Combine duplicate ingredients",
        );
        const price =
          l.price == null || l.price === "" ? "" : num(l.price, true);
        Object.assign(item, {
          price,
          basis: num(l.basis ?? 100),
          bought: !!l.bought,
          confirmed: !!l.confirmed,
          sources: l.sources ?? [],
        });
        check(Array.isArray(item.sources));
        if (item.confirmed && price !== "") {
          const prev = old.lines?.find(
            (x) =>
              x.id === id &&
              x.confirmed &&
              x.price === price &&
              x.basis === item.basis,
          );
          item.priced = prev?.priced || now();
        }
      }
      base.lines.push(item);
    }
    if (t === "recipes") {
      base.yield = num(d.yield);
      for (const k of ["instructions", "minutes", "url", "cover", "raw"])
        base[k] = d[k] ?? "";
    }
    if (t === "meals") base.date = validateDate(d.date);
  }
  return save(a, t, base);
}
function expand(lines: Row[]) {
  const amounts = new Map<number, number>();
  for (const ref of lines) {
    const r = get("recipes", ref.id);
    for (const l of r.lines) {
      const grams =
        (num(l.qty) * num(units(get("ingredients", l.id))[l.unit]) * ref.qty) /
        r.yield;
      amounts.set(l.id, (amounts.get(l.id) || 0) + grams);
    }
  }
  return amounts;
}
function scale(values: Record<string, number>, factor: number) {
  return Object.fromEntries(
    Object.entries(values).map(([k, v]) => [k, v * factor]),
  );
}
function snapshot(amounts: Map<number, number>) {
  return Array.from(amounts, ([id, grams]) => {
    const f = get("ingredients", id);
    return {
      id,
      grams,
      name: f.name,
      nutrients: scale(f.nutrients, grams / 100),
    };
  });
}
function stock(a: number, food: number, delta: number, action: string) {
  const s: Row = rows("pantry").find((p) => p.food === food) || {
    food,
    qty: 0,
  };
  s.name = get("ingredients", food).name;
  s.qty = Number((s.qty + delta).toFixed(8));
  check(s.qty >= 0, "Insufficient pantry stock for " + s.name);
  save(a, "pantry", s, action);
}
function remaining(m: Row) {
  const used = rows("nutrition")
    .filter((x) => x.meal === m.id && !x.archived)
    .reduce((total, x) => total + x.fraction, 0);
  return Number((1 - (m.out || 0) - used).toFixed(10));
}
export function action(a: number, op: string, d: Row): Row | void {
  if (op === "archive") {
    const t = d.type;
    check(
      [
        "people",
        "recipes",
        "ingredients",
        "nutrition",
        "meals",
        "shopping",
      ].includes(t),
    );
    const x = get(t, d.id);
    if (t === "people") {
      admin(a);
      check(a !== x.id);
      database().prepare("delete from sessions where user=?").run(x.id);
    }
    check(!x.prepared && !x.done, "Completed records are locked");
    return save(a, t, { ...x, archived: true }, op);
  }
  if (op === "csv") {
    check(
      Array.isArray(d.rows) && d.rows.length > 0 && d.rows.length <= 1000,
      "Import 1 to 1,000 rows",
    );
    for (const row of d.rows) edit(a, "ingredients", { ...row, id: null });
    return;
  }
  if (op === "snack") {
    const grams = num(d.qty),
      food = d.food;
    stock(a, food, -grams, "quick meal");
    const m = save(
      a,
      "meals",
      {
        name: get("ingredients", food).name,
        category: "Snack",
        date: validateDate(d.date).slice(0, 10),
        prepared: now(),
        out: 0,
        weight: grams,
        lines: [],
        snapshot: snapshot(new Map([[food, grams]])),
      },
      "quick meal",
    );
    action(a, "consume", {
      meal: m.id,
      entries: [{ date: d.date, person: d.person, fraction: 1 }],
    });
    return m;
  }
  if (op === "stock") return stock(a, d.food, num(d.qty), op);
  if (op === "complete") {
    const s = get("shopping", d.id);
    check(!s.done && s.rev === d.rev, "List completed or changed");
    const bought = s.lines.filter((l) => l.bought);
    check(bought.length, "Check off the items you bought first");
    for (const l of bought) stock(a, l.id, l.qty, "purchased");
    return save(a, "shopping", { ...s, done: now() }, op);
  }
  if (op === "binFood") {
    stock(a, d.food, -num(d.qty), "bin");
    return save(a, "bins", {
      name: get("ingredients", d.food).name,
      food: d.food,
      qty: num(d.qty),
      reason: d.reason,
    });
  }
  const m = get("meals", d.meal);
  check(!m.archived);
  if (op === "prepare") {
    check(!m.prepared, "Already prepared");
    const amounts = expand(m.lines);
    const have = new Map(rows("pantry").map((p) => [p.food, p.qty]));
    for (const [i, g] of amounts) {
      if (d.allowShort && !have.get(i)) continue;
      stock(a, i, d.allowShort ? -Math.min(g, have.get(i)) : -g, op);
    }
    return save(
      a,
      "meals",
      {
        ...m,
        prepared: now(),
        snapshot: snapshot(amounts),
        weight: d.weight ? num(d.weight) : null,
        out: 0,
      },
      op,
    );
  }
  check(m.prepared, "Prepare this meal first");
  if (op === "consume") {
    check(Array.isArray(d.entries) && d.entries.length);
    for (const r of d.entries) {
      const p = get("people", r.person);
      check(!p.archived);
      const n: Row = {
        name: m.name,
        person: p.id,
        meal: m.id,
        fraction: num(r.fraction),
        date: validateDate(r.date),
      };
      if (r.id) {
        const prev = get("nutrition", r.id);
        check(prev.meal === m.id && !prev.archived);
        Object.assign(n, { id: r.id, rev: r.rev });
      }
      save(a, "nutrition", n, op);
    }
    check(remaining(m) >= 0, "Portions exceed the remaining meal");
    return;
  }
  check(["leftover", "binMeal"].includes(op));
  const f = num(d.fraction);
  check(f <= remaining(m) + 1e-10, "Portion exceeds remaining meal");
  save(a, "meals", { ...m, out: m.out + f }, op);
  if (op === "binMeal")
    return save(a, "bins", {
      name: m.name,
      meal: m.id,
      fraction: f,
      reason: d.reason,
    });
  check(d.name?.trim(), "Name the leftover meal");
  return save(
    a,
    "meals",
    {
      name: d.name,
      date: validateDate(d.date),
      category: m.category || "Meal",
      parent: m.id,
      prepared: m.prepared,
      out: 0,
      weight: m.weight ? m.weight * f : null,
      lines: m.lines.map((l) => ({ id: l.id, qty: l.qty * f })),
      snapshot: m.snapshot.map((x) => ({
        ...x,
        grams: x.grams * f,
        nutrients: scale(x.nutrients, f),
      })),
    },
    op,
  );
}
