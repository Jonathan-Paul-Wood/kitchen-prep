import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import starter from "./starter.json";

export type Row = Record<string, any>;
export const root = process.env.DATA_ROOT || join(process.cwd(), "data");
export const tables = [
  "people",
  "ingredients",
  "recipes",
  "meals",
  "shopping",
  "nutrition",
  "pantry",
  "bins",
] as const;
export type Table = (typeof tables)[number];
export class Problem extends Error {
  status: number;
  constructor(message: string, status = 422) {
    super(message);
    this.status = status;
  }
}
export function check(ok: unknown, msg = "Invalid input"): asserts ok {
  if (!ok) throw new Problem(msg);
}
export function num(value: unknown, zero = false) {
  const n =
    typeof value === "number" || (typeof value === "string" && value.trim())
      ? Number(value)
      : NaN;
  check(
    n <= 1e12 && (zero ? n >= 0 : n > 0),
    "Enter a valid " + (zero ? "non-negative" : "positive") + " number",
  );
  return n;
}
export const now = () => new Date().toISOString().replace("Z", "000+00:00");
let connection: DatabaseSync, catalog: DatabaseSync;
export function database() {
  if (connection) return connection;
  mkdirSync(root, { recursive: true });
  catalog = new DatabaseSync("foods.db", { readOnly: true });
  connection = new DatabaseSync(join(root, "kitchen.db"));
  try {
    connection.exec("pragma busy_timeout=10000; pragma journal_mode=wal");
    transaction(() => {
      for (const t of tables)
        connection.exec(
          "create table if not exists " +
            t +
            "(id integer primary key,body text)",
        );
      connection.exec(`create table if not exists auth(id integer primary key,username text unique collate nocase,hash);
 create table if not exists sessions(token primary key,user,expires);
 create table if not exists audit(id integer primary key,actor,stamp,kind,target,label,action,diff)`);
      const version = connection
        .prepare("pragma user_version")
        .get().user_version;
      check(version === 0 || version === 1, "Unsupported database version");
      if (version === 0) {
        const lookup = catalog.prepare("select body from catalog where id=?");
        for (const f of starter.foods)
          save(0, "ingredients", {
            ...JSON.parse(String(lookup.get(f.fdc).body)),
            ...f,
          });
        for (const r of starter.recipes) save(0, "recipes", { ...r });
        connection.exec("pragma user_version=1");
      }
    });
    return connection;
  } catch (e) {
    connection.close();
    catalog.close();
    connection = undefined;
    throw e;
  }
}
export function search(q: string) {
  database();
  return catalog
    .prepare(
      "select body from catalog where name like ? order by name like ? desc,length(name) limit 40",
    )
    .all("%" + q.trim().split(/\s+/).join("%") + "%", q + "%")
    .map((r) => JSON.parse(String(r.body)));
}
// No asynchronous work inside a transaction. A single connection serves each Node process.
export function transaction<T>(fn: () => T, write = true): T {
  const db = database();
  db.exec(write ? "BEGIN IMMEDIATE" : "BEGIN");
  try {
    const value = fn();
    db.exec("COMMIT");
    return value;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
export function rows(t: Table): Row[] {
  check(tables.includes(t));
  return database()
    .prepare("select body from " + t)
    .all()
    .map((r) => JSON.parse(String(r.body)));
}
export function get(t: Table, id: number): Row {
  check(
    tables.includes(t) && Number.isSafeInteger(id),
    "Select a valid record",
  );
  const row = database()
    .prepare("select body from " + t + " where id=?")
    .get(id);
  check(row, "Missing " + t + " record");
  return JSON.parse(String(row.body));
}
export function save(actor: number, t: Table, data: Row, action = "save") {
  check(tables.includes(t));
  const db = database(),
    old = data.id ? get(t, data.id) : {};
  if (data.id)
    check(data.rev === old.rev, "Record changed. Refresh before editing.");
  else
    data.id = db
      .prepare("insert into " + t + "(body) values(null)")
      .run().lastInsertRowid;
  data.rev = (old.rev || 0) + 1;
  data.updated = now();
  db.prepare("update " + t + " set body=? where id=?").run(
    JSON.stringify(data),
    data.id,
  );
  if (actor) {
    const diff = {};
    for (const k of new Set([...Object.keys(data), ...Object.keys(old)])) {
      if (
        !["rev", "updated", "snapshot"].includes(k) &&
        !isDeepStrictEqual(data[k], old[k])
      )
        diff[k] = [old[k], data[k]];
    }
    db.prepare(
      "insert into audit(actor,stamp,kind,target,label,action,diff) values(?,?,?,?,?,?,?)",
    ).run(
      actor,
      data.updated,
      t,
      data.id,
      data.name,
      action,
      JSON.stringify(diff),
    );
  }
  return data;
}
