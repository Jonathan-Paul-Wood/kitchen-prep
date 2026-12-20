import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  check,
  database,
  Problem,
  root,
  rows,
  search,
  tables,
  transaction,
  type Table,
} from "../../../server/db";
import {
  admin,
  duration,
  login,
  logout,
  setup,
  user,
} from "../../../server/auth";
import { action, edit } from "../../../server/kitchen";
import { preview } from "../../../server/imports";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const types = {
  jpg: "image/jpeg",
  gif: "image/gif",
  png: "image/png",
  pdf: "application/pdf",
};
const signatures = {
  jpg: "ffd8ff",
  gif: "47494638",
  png: "89504e47",
  pdf: "255044462d",
};
function json(value: unknown, status = 200) {
  return NextResponse.json(value ?? null, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
async function limited(req: NextRequest) {
  const max = 12000000;
  if (+req.headers.get("content-length") > max)
    throw new Problem("Upload exceeds 12 MB", 413);
  const reader = req.body?.getReader();
  check(reader);
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new Problem("Upload exceeds 12 MB", 413);
    }
    chunks.push(value);
  }
  return new Response(Buffer.concat(chunks), {
    headers: {
      "content-type": req.headers.get("content-type") || "application/json",
    },
  });
}
async function handle(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  try {
    const parts = (await params).path,
      path = parts.join("/"),
      secret = req.cookies.get("kitchen")?.value || "";
    if (req.method === "GET") {
      if (path === "setup") return json(setup());
      const a = user(secret);
      if (path === "state")
        return json(
          transaction(
            () => ({
              me: a,
              ...Object.fromEntries(tables.map((t) => [t, rows(t)])),
            }),
            false,
          ),
        );
      if (path === "catalog")
        return json(search(req.nextUrl.searchParams.get("q") || ""));
      if (path === "audit") {
        admin(a);
        return json(
          database().prepare("select * from audit order by id desc").all(),
        );
      }
      if (parts[0] === "files") {
        const name = parts[1];
        check(/^[a-f0-9]{36}\.(jpg|gif|png|pdf)$/.test(name));
        const ext = name.split(".")[1];
        const data = await readFile(join(root, name)).catch(() => {
          throw new Problem("File missing", 404);
        });
        return new Response(new Uint8Array(data), {
          headers: {
            "Content-Type": types[ext],
            "Cache-Control": "no-store",
            "Content-Disposition":
              ext === "pdf" ? 'attachment; filename="' + name + '"' : "inline",
          },
        });
      }
      throw new Problem("Not found", 404);
    }
    if (req.headers.get("X-Kitchen") !== "1")
      throw new Problem("Missing request header", 403);
    if (path === "logout") {
      logout(secret);
      const res = json(null);
      res.cookies.delete("kitchen");
      return res;
    }
    if (path !== "login") user(secret);
    const body = await limited(req);
    if (path === "files") {
      const file = (await body.formData()).get("file");
      user(secret);
      check(file instanceof File && file.size <= 8000000, "File exceeds 8 MB");
      const data = Buffer.from(await file.arrayBuffer());
      const ext = Object.keys(signatures).find((k) =>
        data.subarray(0, 5).toString("hex").startsWith(signatures[k]),
      );
      check(ext, "Choose JPEG, PNG, GIF or PDF");
      const name = randomBytes(18).toString("hex") + "." + ext;
      await writeFile(join(root, name), data, { flag: "wx" });
      return json("/v1/files/" + name);
    }
    const d = await body.json();
    check(d && typeof d === "object" && !Array.isArray(d));
    if (path === "login") {
      const key =
        req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ||
        "local";
      const result = transaction(() => login(d, key));
      const res = json(result.id);
      res.cookies.set("kitchen", result.secret, {
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.SECURE_COOKIE === "true",
        maxAge: duration,
        path: "/",
      });
      return res;
    }
    const a = user(secret);
    if (path === "imports/preview") return json(await preview(d));
    return json(
      transaction(() =>
        parts[0] === "actions"
          ? action(a, parts[1], d)
          : edit(a, path as Table, d),
      ),
    );
  } catch (e) {
    if (e instanceof Problem) return json({ detail: e.message }, e.status);
    if (e instanceof TypeError || e instanceof SyntaxError)
      return json({ detail: "Check the supplied fields" }, 422);
    console.error(
      "Kitchen API failure",
      e instanceof Error ? e.name : "Unknown",
    );
    return json({ detail: "Request failed" }, 500);
  }
}
export { handle as GET, handle as POST };
