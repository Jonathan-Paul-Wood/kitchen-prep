import { hashSync, verifySync } from "@node-rs/argon2";
import { createHash, randomBytes } from "node:crypto";
import { check, database, get, save, Problem, type Row } from "./db";

export const duration = 14 * 86400;
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
export function user(secret: string): number {
  const r = database()
    .prepare("select user from sessions where token=? and expires>?")
    .get(digest(secret), Date.now() / 1000);
  if (!r) throw new Problem("Sign in again", 401);
  return Number(r.user);
}
export function logout(secret: string) {
  database().prepare("delete from sessions where token=?").run(digest(secret));
}
export function admin(actor: number) {
  check(get("people", actor).admin, "Admin required");
}
export function setup() {
  return !database().prepare("select 1 from auth").get();
}
export function account(actor: number, d: Row) {
  if (actor) admin(actor);
  const db = database(),
    username = d.username?.trim();
  check(username && d.name?.trim(), "Enter a name and username");
  check(
    !db
      .prepare("select 1 from auth where username=? and id<>?")
      .get(username, d.id || 0),
    "Username taken",
  );
  if (actor && actor === d.id)
    check(d.admin === true, "Keep your own admin access");
  const p = save(
    actor || 1,
    "people",
    {
      id: d.id,
      rev: d.rev,
      name: d.name,
      username,
      admin: d.admin === true,
      tags: d.tags || "",
    },
    d.password ? "account & password" : "account",
  );
  if (!d.id || d.password) {
    check(
      typeof d.password === "string" &&
        d.password.length >= 10 &&
        d.password.length <= 256,
      "Password must contain 10–256 characters",
    );
    const hash = hashSync(d.password, {
      algorithm: 2,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });
    check(hash.startsWith("$argon2id$"));
    db.prepare("insert or replace into auth values(?,?,?)").run(
      p.id,
      username,
      hash,
    );
    db.prepare("delete from sessions where user=?").run(p.id);
  } else
    db.prepare("update auth set username=? where id=?").run(username, p.id);
  return p;
}
const attempts = new Map<string, number[]>();
export function login(d: Row, key: string) {
  const db = database(),
    t = Date.now() / 1000;
  const recent = (attempts.get(key) || []).filter((v) => t - v < 60);
  check(recent.length < 12, "Too many attempts. Wait one minute.");
  attempts.set(key, [...recent, t]);
  let id: number;
  if (d.setup) {
    check(setup(), "Already configured");
    id = account(0, { ...d, id: null, admin: true }).id;
  } else {
    const r = db
      .prepare("select * from auth where username=?")
      .get(d.username?.trim() || "");
    check(
      r &&
        typeof d.password === "string" &&
        verifySync(String(r.hash), d.password),
      "Invalid credentials",
    );
    id = Number(r.id);
    check(!get("people", id).archived, "Account disabled");
  }
  attempts.delete(key);
  const secret = randomBytes(40).toString("base64url");
  db.prepare("delete from sessions where expires<?").run(t);
  db.prepare("insert into sessions values(?,?,?)").run(
    digest(secret),
    id,
    t + duration,
  );
  return { id, secret };
}
