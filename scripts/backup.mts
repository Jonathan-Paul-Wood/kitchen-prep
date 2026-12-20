import { DatabaseSync, backup } from "node:sqlite";
import { create, extract } from "tar";
import { mkdtemp, mkdir, readdir, rm, copyFile } from "node:fs/promises";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { createReadStream, createWriteStream } from "node:fs";
const root = process.env.DATA_ROOT || "data";
await mkdir(root, { recursive: true });
const dbName = "kitchen.db";
const file = /^[0-9a-f]{36}\.(jpg|png|gif|pdf)$/;
const contents = await readdir(root);
if (process.argv.includes("--restore")) {
  if (contents.length) throw Error("Restore requires an empty volume");
  const temp = await mkdtemp(join(root, ".restore-"));
  const filePath = join(temp, "archive.tar.gz");
  try {
    await pipeline(process.stdin, createWriteStream(filePath));
    await extract({
      file: filePath,
      cwd: root,
      strict: true,
      filter: (path, entry) => {
        if (entry.type !== "File" || (path !== dbName && !file.test(path)))
          throw Error("Unexpected archive entry");
        return true;
      },
    });
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
  if (!(await readdir(root)).includes(dbName)) throw Error("Missing database");
  const db = new DatabaseSync(join(root, dbName));
  if (db.prepare("pragma integrity_check").get().integrity_check !== "ok")
    throw Error("Integrity check failed");
  db.exec("delete from sessions");
  db.close();
} else {
  const temp = await mkdtemp(join(root, ".backup-"));
  try {
    const src = new DatabaseSync(join(root, dbName), { readOnly: true });
    const copy = join(temp, dbName);
    await backup(src, copy);
    src.close();
    const db = new DatabaseSync(copy);
    db.exec("delete from sessions");
    db.close();
    const files = contents.filter((n) => file.test(n));
    for (const n of files) await copyFile(join(root, n), join(temp, n));
    const archive = join(temp, "backup.tar.gz");
    await create({ file: archive, cwd: temp, gzip: true, portable: true }, [
      dbName,
      ...files,
    ]);
    await pipeline(createReadStream(archive), process.stdout);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
