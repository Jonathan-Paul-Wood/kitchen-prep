import { lookup } from "node:dns/promises";
import { get as http } from "node:http";
import { get as https } from "node:https";
import { isIP } from "node:net";
import ipaddr from "ipaddr.js";
import { parse as html } from "parse5";
import { check, Problem, type Row } from "./db";

async function download(url: URL, depth = 0): Promise<string> {
  check(depth < 4, "Too many redirects");
  check(
    ["http:", "https:"].includes(url.protocol) &&
      ["", "80", "443"].includes(url.port) &&
      !url.username &&
      !url.password,
    "Use a public recipe URL",
  );
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  const { address, family } = await lookup(hostname);
  check(
    ipaddr.parse(address).range() === "unicast",
    "Only public websites allowed",
  );
  // Connect directly to the validated address while keeping the original host and TLS identity.
  const get = url.protocol === "https:" ? https : http;
  const response = await new Promise<import("node:http").IncomingMessage>(
    (resolve, reject) => {
      get(
        {
          hostname: address,
          family,
          servername: isIP(hostname) ? undefined : hostname,
          port: url.port || undefined,
          agent: false,
          path: url.pathname + url.search,
          headers: {
            Host: url.host,
            "User-Agent": "KitchenPrep/2.0",
            "Accept-Encoding": "identity",
          },
          signal: AbortSignal.timeout(
            Number(process.env.REQUEST_TIMEOUT_SECONDS || 12) * 1000,
          ),
        },
        resolve,
      ).on("error", reject);
    },
  );
  try {
    if (
      [301, 302, 303, 307, 308].includes(response.statusCode) &&
      response.headers.location
    )
      return download(new URL(response.headers.location, url), depth + 1);
    check(
      response.statusCode === 200 && !response.headers["content-encoding"],
      "Website unavailable. Upload a saved HTML page instead.",
    );
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of response) {
      size += chunk.length;
      check(size <= 6000000, "Page exceeds 6 MB");
      chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString();
  } finally {
    response.destroy();
  }
}
function* nodes(root: Row): Generator<Row> {
  const stack = [root];
  while (stack.length) {
    const x = stack.pop();
    if (!x || typeof x !== "object") continue;
    yield x;
    const children = x.nodeName ? x.childNodes || [] : Object.values(x);
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
  }
}
function steps(x: unknown): string {
  if (Array.isArray(x)) return x.map(steps).join("\n\n");
  if (x && typeof x === "object") {
    const r = x as Row;
    return steps(r.text || r.itemListElement || r.name || "");
  }
  return [...nodes(html(String(x ?? "")))]
    .filter((n) => n.nodeName === "#text")
    .map((n) => n.value.trim())
    .join(" ")
    .trim();
}
export async function preview(d: Row) {
  try {
    if (d.url) check(process.env.URL_IMPORT !== "false", "URL import disabled");
    const data: string = d.url ? await download(new URL(d.url)) : d.html;
    const blocks = /^[\s]*[\[{]/.test(data)
      ? [data]
      : [...nodes(html(data))]
          .filter(
            (x) =>
              x.tagName === "script" &&
              x.attrs.some(
                (a) => a.name === "type" && a.value === "application/ld+json",
              ),
          )
          .map((n) => n.childNodes[0]?.value);
    for (const block of blocks) {
      let parsed;
      try {
        parsed = JSON.parse(block);
      } catch {
        continue;
      }
      for (const r of nodes(parsed)) {
        if (
          !String(r["@type"]).includes("Recipe") ||
          !Array.isArray(r.recipeIngredient)
        )
          continue;
        return {
          name: steps(r.name || "Imported recipe"),
          instructions: steps(r.recipeInstructions),
          raw: r.recipeIngredient.map(steps),
          tags: String(r.recipeCategory || ""),
          yield: Number(String(r.recipeYield).match(/\d+/)?.[0] || 1),
        };
      }
    }
    throw new Problem(
      "No structured recipe found. Try a page containing Recipe JSON-LD or paste the instructions into a new recipe.",
    );
  } catch (e) {
    if (e instanceof Problem) throw e;
    throw new Problem("Could not read recipe. Try uploading saved HTML.");
  }
}
