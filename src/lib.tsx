import React, { useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { Markdown } from "@tiptap/markdown";
import { Paperclip, Bold, Italic, List, Heading2, X, Plus } from "lucide-react";
export const core = [
  "Calories (kcal)",
  "Protein (g)",
  "Carbohydrate (g)",
  "Fat (g)",
  "Fiber (g)",
];
export const date = (offset = 0) => {
  let d = new Date();
  d.setDate(d.getDate() + offset);
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
export const day = (n = 0) => date(n).slice(0, 10);
export const display = (s) =>
  new Date(s.slice(0, 10) + "T12:00").toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
export const round = (n) => Number((+n).toFixed(4));
export const money = (n) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    n,
  );
export const units = (f) => ({
  oz: 28.349523125,
  lb: 453.59237,
  kg: 1000,
  ...f?.units,
  g: 1,
});
export async function api(path, data?: any) {
  let r = await fetch("/v1/" + path, {
    method: data ? "POST" : "GET",
    headers: {
      "X-Kitchen": "1",
      ...(data instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
    },
    body: data instanceof FormData ? data : JSON.stringify(data),
  });
  let x = await r.json().catch(() => null);
  if (!r.ok) {
    if (r.status === 401 && location.hash) location.href = location.pathname;
    throw Error(x?.detail || "Request failed");
  }
  return x;
}
export const upload = async (file) => {
  let b = new FormData();
  b.append("file", file);
  return api("files", b);
};
export function Editor({ value, change = null, error = null }: any) {
  const e = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ link: { openOnClick: !change } }),
      Image,
      Markdown,
    ],
    content: value || "",
    contentType: "markdown",
    editable: !!change,
    onUpdate: ({ editor }) => change(editor.getMarkdown()),
  });
  if (!e) return null;
  return (
    <div className={change ? "editor" : "reading"}>
      {change && (
        <div className="row toolbar">
          <button
            title="Bold"
            onClick={() => e.chain().focus().toggleBold().run()}
          >
            <Bold />
          </button>
          <button
            title="Italic"
            onClick={() => e.chain().focus().toggleItalic().run()}
          >
            <Italic />
          </button>
          <button
            title="Heading"
            onClick={() => e.chain().focus().toggleHeading({ level: 2 }).run()}
          >
            <Heading2 />
          </button>
          <button
            title="List"
            onClick={() => e.chain().focus().toggleBulletList().run()}
          >
            <List />
          </button>
          <label className="btn">
            <Paperclip />
            Attach
            <input
              hidden
              type="file"
              accept="image/png,image/jpeg,image/gif,application/pdf"
              onChange={async (ev) => {
                let f = ev.target.files[0];
                if (!f) return;
                try {
                  let src = await upload(f);
                  if (src.endsWith(".pdf"))
                    e.chain()
                      .focus()
                      .insertContent({
                        type: "text",
                        text: f.name,
                        marks: [{ type: "link", attrs: { href: src } }],
                      })
                      .run();
                  else e.chain().focus().setImage({ src }).run();
                } catch (ex) {
                  error(ex.message);
                }
              }}
            />
          </label>
        </div>
      )}
      <EditorContent editor={e} />
    </div>
  );
}
export function Field({ d, k, title, set, type = "text", ...rest }: any) {
  return (
    <label>
      {title}
      <input
        {...rest}
        type={type}
        value={d[k] ?? ""}
        onChange={(e) => set({ ...d, [k]: e.target.value })}
      />
    </label>
  );
}
export function Choose({ items, val, on, empty = "Choose…" }: any) {
  return (
    <select value={val || ""} onChange={(e) => on(+e.target.value)}>
      <option value="">{empty}</option>
      {items.map((x) => (
        <option key={x.id} value={x.id}>
          {x.name}
          {x.date ? " · " + display(x.date) : ""}
        </option>
      ))}
    </select>
  );
}
export function Nutrition({ parts }) {
  const [q, Q] = useState("");
  const keys = [
    ...new Set<string>([
      ...core,
      ...parts.flatMap((x) => Object.keys(x.nutrients)),
    ]),
  ];
  return (
    <>
      <input
        placeholder="Find a nutrient"
        value={q}
        onChange={(e) => Q(e.target.value)}
      />
      <div className="scroll">
        {keys
          .filter((k) => k.toLowerCase().includes(q.toLowerCase()))
          .map((k) => {
            let have = parts.filter((x) => x.nutrients[k] != null);
            return (
              <div className="spread line" key={k}>
                <span>{k}</span>
                <b>
                  {have.length
                    ? round(
                        have.reduce(
                          (sum, x) => sum + x.nutrients[k] * (x.factor ?? 1),
                          0,
                        ),
                      )
                    : "—"}
                  {have.length < parts.length && have.length > 0 ? " *" : ""}
                </b>
              </div>
            );
          })}
      </div>
      <small>* Partial data · — Unknown quantity</small>
    </>
  );
}
export function Dictionary({ value, on, placeholder, options = [] }: any) {
  const [key, K] = useState("");
  return (
    <>
      <div className="scroll">
        {Object.keys(value).map((k) => (
          <div className="row line" key={k}>
            <span className="grow">{k}</span>
            <input
              className="short"
              type="number"
              min="0"
              step="any"
              value={value[k]}
              onChange={(e) => on({ ...value, [k]: e.target.value })}
            />
            <button
              title="Remove"
              onClick={() => {
                let v = { ...value };
                delete v[k];
                on(v);
              }}
            >
              <X />
            </button>
          </div>
        ))}
      </div>
      <div className="row">
        <input
          className="grow"
          list={placeholder}
          placeholder={placeholder}
          value={key}
          onChange={(e) => K(e.target.value)}
        />
        <datalist id={placeholder}>
          {options.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </datalist>
        <button
          onClick={() => {
            if (key.trim()) {
              on({ ...value, [key.trim()]: value[key.trim()] ?? "" });
              K("");
            }
          }}
        >
          <Plus /> Add
        </button>
      </div>
    </>
  );
}
