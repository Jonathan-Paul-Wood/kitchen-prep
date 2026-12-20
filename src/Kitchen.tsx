import React, { useEffect, useState } from "react";
import {
  ChefHat,
  LayoutDashboard,
  CalendarDays,
  BookOpen,
  Carrot,
  ShoppingBasket,
  ChartNoAxesCombined,
  Users,
  History,
  Refrigerator,
  PackageOpen,
  Trash2,
  Menu,
  Moon,
  Sun,
  Plus,
  Search,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  X,
  LogOut,
  Utensils,
  Check,
  Clock,
  Upload,
  Scale,
  Globe,
  Copy,
  Pencil,
  CheckCircle2,
  Settings,
  Heart,
} from "lucide-react";
import Papa from "papaparse";
import { Bowl } from "./art";
import {
  api,
  upload,
  Choose,
  Field,
  Nutrition,
  Dictionary,
  Editor,
  units,
  date,
  day,
  round,
  money,
  core,
  display,
} from "./lib";

const nav = {
  home: ["Overview", LayoutDashboard],
  meals: ["Meal planner", CalendarDays, "meal"],
  recipes: ["Recipe book", BookOpen, "recipe"],
  ingredients: ["Ingredients", Carrot, "ingredient"],
  shopping: ["Shopping lists", ShoppingBasket, "list"],
  pantry: ["Pantry", PackageOpen, "item"],
  fridge: ["Fridge", Refrigerator],
  nutrition: ["Nutrition", ChartNoAxesCombined, "entry"],
  bins: ["Bin history", Trash2],
  people: ["People", Users, "person"],
  audit: ["Audit log", History],
  settings: ["Settings", Settings],
};
const blank = (t) =>
  ({
    ingredients: {
      units: {},
      nutrients: Object.fromEntries(core.map((k) => [k, ""])),
    },
    recipes: { yield: 2, lines: [] },
    meals: { date: day(), category: "Dinner", lines: [] },
    shopping: { lines: [], name: "Groceries · " + display(day()) },
    people: {},
  })[t] || {};
function Brand() {
  return (
    <div className="brand">
      <span>
        <ChefHat size={30} />
      </span>
      Kitchen Prep
    </div>
  );
}
export default function Kitchen() {
  const [db, D] = useState<any>(null),
    [setup, Setup] = useState(false),
    [d, S] = useState<any>({}),
    [modal, M] = useState(""),
    [t, T] = useState(""),
    [route, R] = useState(location.hash),
    [err, E] = useState(""),
    [busy, B] = useState(false),
    [menu, U] = useState(false),
    [dark, H] = useState(
      localStorage.theme
        ? localStorage.theme === "dark"
        : matchMedia("(prefers-color-scheme: dark)").matches,
    );
  const [monthView, Y] = useState(false);
  const [q, Q] = useState(""),
    [filter, F] = useState(""),
    [sort, O] = useState(""),
    [page, P] = useState(0),
    [week, W] = useState(0),
    [catalog, C] = useState([]),
    [person, A] = useState(0),
    [from, J] = useState(day(-6)),
    [until, L] = useState(day()),
    [nutrient, N] = useState(core[0]),
    [favorites, V] = useState<number[]>(JSON.parse(localStorage.favs || "[]"));
  const [section = "home", sid] = route.slice(1).split("/"),
    p = Object.hasOwn(nav, section) ? section : "home";
  const go = (page, id?) => {
    location.hash = page + (id ? "/" + id : "");
    M("");
    U(false);
    E("");
    window.scrollTo(0, 0);
  };
  const open = (mode, type = "", data = {}) => {
    E("");
    T(type);
    S(structuredClone(data));
    M(mode);
  };
  const set = (x) => S((v) => ({ ...v, ...x }));
  const field = (k, title, type = "text", opts = {}) => (
    <Field {...{ key: k, d, k, title, set: S, type, ...opts }} />
  );
  const run = async (fn) => {
    if (busy) return;
    B(true);
    E("");
    try {
      await fn();
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  };
  async function refresh() {
    const x = await api("state");
    x.audit = x.people.find((a) => a.id === x.me).admin
      ? await api("audit")
      : [];
    D(x);
    return x;
  }
  async function commit(path, data, dest?, detail = false) {
    await run(async () => {
      let r = await api(path, data);
      await refresh();
      M("");
      if (dest) go(dest, detail ? r.id : undefined);
    });
  }
  const cmd = (name, data = d, dest?, detail = false) =>
    commit("actions/" + name, data, dest, detail);
  useEffect(() => {
    api("setup")
      .then(async (s) => {
        Setup(s);
        if (!s)
          try {
            await refresh();
            return;
          } catch {}
        D(false);
      })
      .catch((e) => E(e.message));
    window.onhashchange = () => {
      R(location.hash);
      P(0);
      Q("");
      F("");
      O("");
      U(false);
      M("");
      E("");
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    if (modal !== "catalog" && modal !== "lookup") return;
    let valid = true;
    const timer = setTimeout(
      () =>
        api("catalog?q=" + encodeURIComponent(d.search || ""))
          .then((x) => valid && C(x))
          .catch((e) => E(e.message)),
      250,
    );
    return () => {
      valid = false;
      clearTimeout(timer);
    };
  }, [modal, d.search]);
  useEffect(() => {
    const esc = (e) => {
      if (e.key === "Escape") {
        M("");
        U(false);
        E("");
      }
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  const error = err && (
    <div role="alert" className="error">
      {err}
      <button onClick={() => E("")}>
        <X />
      </button>
    </div>
  );
  if (db === null) return <main>Loading kitchen…{error}</main>;
  if (!db)
    return (
      <div className="login">
        <aside>
          <Brand />
          <div>
            <Bowl hero />
            <h1>From plan to plate.</h1>
            <p>Recipes, groceries and meals in one shared kitchen.</p>
          </div>
          <small>Kitchen Prep · Household edition</small>
        </aside>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await api("login", { ...d, setup });
              Setup(false);
              S({});
              await refresh();
              go("home");
            });
          }}
        >
          <div className="mobile">
            <Brand />
          </div>
          <small className="eyebrow">
            {setup ? "FIRST-TIME SETUP" : "YOUR KITCHEN"}
          </small>
          <h1>{setup ? "Set up your kitchen" : "Welcome back"}</h1>
          <p>
            {setup
              ? "Create the first household administrator."
              : "Sign in to plan your next meal."}
          </p>
          {setup && field("name", "Your name", "text", { required: true })}
          {field("username", "Username", "text", {
            required: true,
            autoComplete: "username",
          })}
          {field("password", "Password", "password", {
            required: true,
            minLength: 10,
            placeholder: "At least 10 characters",
            autoComplete: setup ? "new-password" : "current-password",
          })}
          {error}
          <button className="primary" disabled={busy}>
            {setup ? "Create kitchen" : "Sign in"}
            <ArrowRight />
          </button>
        </form>
      </div>
    );
  const all = (type) => db[type].filter((x) => !x.archived);
  const get = (type, id) => db[type].find((x) => x.id === +id);
  const food = (i) => get("ingredients", i),
    recipe = (i) => get("recipes", i),
    meal = (i) => get("meals", i);
  const me = get("people", db.me),
    people = all("people"),
    foods = all("ingredients"),
    recipes = all("recipes"),
    meals = all("meals"),
    logs = all("nutrition"),
    lists = all("shopping"),
    pantry = all("pantry").filter((x) => x.qty > 0);
  const left = (m) =>
    Math.max(
      0,
      Number(
        (
          1 -
          m.out -
          logs
            .filter((x) => x.meal === m.id)
            .reduce((s, x) => s + x.fraction, 0)
        ).toFixed(10),
      ),
    );
  const fridge = meals.filter((x) => x.prepared && left(x) > 0);
  const stock = (i) => pantry.find((x) => x.food === i)?.qty || 0;
  const parts = (m) =>
    m.snapshot?.map((x) => ({ ...x, factor: 1 })) ||
    m.lines.flatMap((l) => {
      let r = recipe(l.id);
      return r.lines.map((z) => {
        let f = food(z.id),
          grams = (z.qty * units(f)[z.unit] * l.qty) / r.yield;
        return { ...f, grams, factor: grams / 100 };
      });
    });
  function amounts(m) {
    const map = new Map();
    for (let x of parts(m)) map.set(x.id, (map.get(x.id) || 0) + x.grams);
    return [...map].map(([id, qty]) => ({ id, qty: round(qty) }));
  }
  const mealFor = (r, n = 1) => ({ lines: [{ id: r.id, qty: n }] });
  const fav = (id) => {
    let v = favorites.includes(id)
      ? favorites.filter((x) => x !== id)
      : [...favorites, id];
    V(v);
    localStorage.favs = JSON.stringify(v);
  };
  const link = (type, id, name?) => (
    <button className="link" onClick={() => go(type, id)}>
      {name || get(type, id)?.name}
    </button>
  );
  function edit(type, data = blank(type)) {
    open("edit", type, data);
  }
  function plan(r) {
    edit("meals", {
      ...blank("meals"),
      name: r.name,
      lines: [{ id: r.id, qty: r.yield }],
    });
  }
  function add(type) {
    if (type === "nutrition") return consume(fridge[0]);
    if (type === "pantry") return open("stock", type);
    edit(type);
  }
  function consume(m, n?) {
    open("consume", "nutrition", {
      meal: m?.id,
      entries: [
        n || { person: db.me, date: date(), fraction: m ? left(m) : 1 },
      ],
    });
  }
  function price(i) {
    let h = lists
      .flatMap((x) =>
        x.lines.filter((l) => l.id === i && l.confirmed && l.price !== ""),
      )
      .sort((a, b) => (b.priced || "").localeCompare(a.priced || ""))
      .slice(0, 3);
    return h.length
      ? round(h.reduce((s, l) => s + (l.price * 100) / l.basis, 0) / h.length)
      : "";
  }
  function merge(lines, items, source) {
    let result = structuredClone(lines);
    items.forEach((x) => {
      let l = result.find((y) => y.id === x.id);
      if (!l) {
        l = { id: x.id, qty: 0, basis: 100, price: price(x.id), sources: [] };
        result.push(l);
      }
      l.qty = round(+l.qty + +x.qty);
      l.sources.push(source);
    });
    return result;
  }
  function shop(type, x) {
    let items =
      type === "meals"
        ? amounts(x)
        : type === "recipes"
          ? amounts(mealFor(x, x.yield))
          : [{ id: x.id, qty: 100 }];
    edit("shopping", { ...blank("shopping"), lines: merge([], items, x.name) });
  }
  const title = nav[p][0],
    kind = p === "fridge" ? "meals" : p;
  const record = sid && Array.isArray(db[kind]) ? get(kind, sid) : null;
  const openList = lists.filter((x) => !x.done).at(-1);
  const cost = (x) =>
    x.lines.reduce((s, l) => s + (l.price * l.qty) / l.basis, 0);
  const progress = (x) => x.lines.filter((l) => l.bought).length;
  const when = (m) =>
    m.prepared ? (left(m) ? "In fridge" : "Finished") : m.category;
  const tile = (r) => (
    <article className="tile" key={r.id}>
      <button className="cover" onClick={() => go("recipes", r.id)}>
        {r.cover ? <img src={r.cover} /> : <Bowl id={r.id} />}
      </button>
      <button
        className={"heart " + (favorites.includes(r.id) ? "liked" : "")}
        title="Favorite"
        onClick={() => fav(r.id)}
      >
        <Heart size={17} />
      </button>
      <div>
        <small>{r.tags?.split(",")[0] || "Recipe"}</small>
        <h3>{link("recipes", r.id)}</h3>
        <div className="spread">
          <span className="meta">
            <Clock />
            {r.minutes || "—"} min · {r.yield} servings
          </span>
          <button className="icon" title="Plan meal" onClick={() => plan(r)}>
            <Plus />
          </button>
        </div>
      </div>
    </article>
  );
  function row(x, type = kind) {
    let Icon = nav[type][1],
      name = x.name,
      sub = x.category || x.tags || "",
      end = "";
    if (type === "meals") {
      sub = display(x.date) + " · " + when(x);
      end = x.prepared
        ? round(left(x) * 100) + "% left"
        : x.lines.length + " recipes";
    }
    if (type === "shopping") {
      sub = x.done
        ? "Completed"
        : progress(x) + " / " + x.lines.length + " bought";
      end = money(cost(x));
    }
    if (type === "nutrition") {
      sub = get("people", x.person).name + " · " + x.date.replace("T", " ");
      end = round(x.fraction * 100) + "%";
    }
    if (type === "pantry") {
      name = food(x.food).name;
      sub = food(x.food).category;
      end = round(x.qty) + " g";
    }
    if (type === "people") end = x.admin ? "Admin" : "Member";
    if (type === "bins") {
      sub = x.reason + " · " + display(x.updated);
      end = x.food ? x.qty + " g" : round(x.fraction * 100) + "%";
    }
    if (type === "audit") {
      name = x.action + " · " + x.label;
      sub =
        get("people", x.actor)?.name +
        " · " +
        new Date(x.stamp).toLocaleString();
      end = x.kind;
    }
    return (
      <button className="item" key={x.id} onClick={() => go(type, x.id)}>
        <span className="badge">
          <Icon />
        </span>
        <span className="grow">
          <strong>{name}</strong>
          <small>{sub}</small>
        </span>
        <span className="end">{end}</span>
        <ChevronRight />
      </button>
    );
  }
  const empty = (text) => <div className="empty">{text}</div>;
  function dashboard() {
    let next = meals
      .filter((m) => !m.prepared && m.date >= day())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 3);
    return (
      <>
        <div className="hero">
          <div>
            <small className="eyebrow">
              {new Date().toLocaleDateString(undefined, {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </small>
            <h1>What’s cooking, {me.name.split(" ")[0]}?</h1>
            <p>
              {next.length
                ? next[0].name + " is up next."
                : "Start with a favorite recipe or plan something new."}
            </p>
            <div className="row">
              <button className="primary" onClick={() => add("meals")}>
                <Plus />
                Plan a meal
              </button>
              <button onClick={() => add("nutrition")}>
                <Utensils />
                Log food
              </button>
            </div>
          </div>
          <Bowl hero />
        </div>
        <div className="stats">
          {[
            ["fridge", fridge.length, "Meals in fridge"],
            ["pantry", pantry.length, "Pantry items"],
            [
              "shopping",
              openList ? openList.lines.length - progress(openList) : 0,
              "Items to buy",
            ],
            [
              "nutrition",
              logs.filter((x) => x.date.startsWith(day())).length,
              "Portions today",
            ],
          ].map(([k, n, label]: any) => {
            let Icon = nav[k][1];
            return (
              <button key={k} onClick={() => go(k)}>
                <span className="badge">
                  <Icon />
                </span>
                <span>
                  <b>{n}</b>
                  <small>{label}</small>
                </span>
              </button>
            );
          })}
        </div>
        <div className="two">
          <section>
            <div className="spread">
              <h2>Upcoming meals</h2>
              {link("meals", null, "Planner →")}
            </div>
            {next.length ? (
              next.map((x) => row(x, "meals"))
            ) : (
              <div className="empty">
                <CalendarDays />
                <p>Your calendar is clear.</p>
                <button onClick={() => add("meals")}>Schedule a meal</button>
              </div>
            )}
          </section>
          <section>
            <div className="spread">
              <h2>Shopping list</h2>
              {link("shopping", null, "All lists →")}
            </div>
            {openList ? (
              <>
                {row(openList, "shopping")}
                <progress
                  max={openList.lines.length}
                  value={progress(openList)}
                />
                <small>Estimated total · {money(cost(openList))}</small>
              </>
            ) : (
              <div className="empty">
                <ShoppingBasket />
                <p>No active shopping list.</p>
                <button onClick={() => add("shopping")}>Build a list</button>
              </div>
            )}
          </section>
        </div>
        <div className="spread">
          <h2>Recipe inspiration</h2>
          {link("recipes", null, "View recipe book →")}
        </div>
        <div className="grid">
          {recipes
            .slice()
            .sort(
              (a, b) => +favorites.includes(b.id) - +favorites.includes(a.id),
            )
            .slice(0, 3)
            .map(tile)}
        </div>
      </>
    );
  }
  function calendar() {
    let start = week * 7 - ((new Date().getDay() + 6) % 7);
    let days = 7;
    if (monthView) {
      let today = new Date(),
        first = new Date(today.getFullYear(), today.getMonth() + week, 1, 12);
      start = Math.round((+first - +new Date(day() + "T12:00")) / 86400000);
      days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    }
    return (
      <section>
        <div className="spread">
          <h3>
            {display(day(start))} – {display(day(start + days - 1))}
          </h3>
          <div className="row">
            <button
              onClick={() => {
                W(0);
                Y(!monthView);
              }}
            >
              {monthView ? "Week" : "Month"}
            </button>
            <button onClick={() => W(week - 1)}>
              <ChevronLeft />
            </button>
            <button onClick={() => W(0)}>Today</button>
            <button onClick={() => W(week + 1)}>
              <ChevronRight />
            </button>
          </div>
        </div>
        <div className={monthView ? "week month" : "week"}>
          {Array.from({ length: days }, (_, i) => {
            let dt = day(start + i);
            return (
              <div
                style={
                  monthView && !i
                    ? {
                        gridColumnStart:
                          window.innerWidth <= 640
                            ? 1
                            : ((new Date(dt + "T12:00").getDay() + 6) % 7) + 1,
                      }
                    : undefined
                }
                className={dt === day() ? "today" : ""}
                key={i}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  let m = meal(e.dataTransfer.getData("text"));
                  if (m && !m.prepared) commit("meals", { ...m, date: dt });
                }}
              >
                <small>{display(dt).split(",")[0]}</small>
                <b>{+dt.slice(-2)}</b>
                {meals
                  .filter((m) => m.date === dt)
                  .map((m) => (
                    <button
                      key={m.id}
                      draggable={!m.prepared}
                      onDragStart={(e) => e.dataTransfer.setData("text", m.id)}
                      onClick={() => go("meals", m.id)}
                    >
                      {m.name}
                    </button>
                  ))}
                <button
                  className="link"
                  title="Plan this day"
                  onClick={() => edit("meals", { ...blank("meals"), date: dt })}
                >
                  <Plus />
                </button>
              </div>
            );
          })}
        </div>
      </section>
    );
  }
  const entries = logs.filter(
    (x) =>
      (!person || x.person === person) &&
      x.date.slice(0, 10) >= from &&
      x.date.slice(0, 10) <= until,
  );
  const dataFor = (x) =>
    meal(x.meal).snapshot.map((s) => ({ ...s, factor: x.fraction }));
  function report() {
    const days = {};
    for (let x of entries) {
      let dt = x.date.slice(0, 10);
      days[dt] ??= [];
      days[dt].push(...dataFor(x));
    }
    const data = entries.flatMap(dataFor);
    let keys = [
      ...new Set([...core, ...data.flatMap((x) => Object.keys(x.nutrients))]),
    ];
    let series = Object.keys(days)
      .sort()
      .map((k) => {
        let a = days[k].filter((x) => x.nutrients[nutrient] != null);
        return {
          k,
          total: a.reduce((s, x) => s + x.nutrients[nutrient] * x.factor, 0),
          known: a.length,
          partial: a.length < days[k].length,
        };
      });
    return (
      <section>
        <div className="row">
          <label>
            Person
            <Choose items={people} val={person} on={A} empty="Everyone" />
          </label>
          <label>
            From
            <input
              type="date"
              value={from}
              onChange={(e) => J(e.target.value)}
            />
          </label>
          <label>
            Through
            <input
              type="date"
              value={until}
              onChange={(e) => L(e.target.value)}
            />
          </label>
          <label className="grow">
            Nutrient
            <select value={nutrient} onChange={(e) => N(e.target.value)}>
              {keys.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        </div>
        {entries.length ? (
          <>
            <div className="chart">
              {series.map((x) => (
                <div key={x.k}>
                  <small>
                    {x.known ? round(x.total) + (x.partial ? "*" : "") : "—"}
                  </small>
                  <div
                    style={{
                      height:
                        (100 * x.total) /
                          Math.max(...series.map((v) => v.total), 0.0001) +
                        "px",
                    }}
                  />
                  <small>{x.k.slice(5)}</small>
                </div>
              ))}
            </div>
            <p>
              {nutrient} ·{" "}
              {series.some((x) => x.known)
                ? round(series.reduce((s, x) => s + x.total, 0))
                : "—"}{" "}
              total ·{" "}
              {series.some((x) => x.known)
                ? round(
                    series.reduce((s, x) => s + x.total, 0) /
                      series.filter((x) => x.known).length,
                  )
                : "—"}{" "}
              per recorded day
            </p>
            <small>* Partial data. Days without records are excluded.</small>
            <details>
              <summary>All nutrient totals · {entries.length} entries</summary>
              <Nutrition parts={data} />
            </details>
            <a
              className="btn"
              download="nutrition.csv"
              href={
                "data:text/csv;charset=utf-8," +
                encodeURIComponent(
                  Papa.unparse(
                    series.map((x) => ({
                      date: x.k,
                      nutrient,
                      total: x.known ? x.total : "",
                      partial: x.partial,
                    })),
                    { escapeFormulae: true },
                  ),
                )
              }
            >
              Export daily totals
            </a>
          </>
        ) : (
          empty("No portions logged in this period.")
        )}
      </section>
    );
  }
  function library() {
    let rows =
      p === "fridge"
        ? fridge
        : p === "pantry"
          ? pantry
          : p === "nutrition"
            ? entries
            : all(p);
    let options = [
      ...new Set<string>(
        rows
          .flatMap((x) => [
            x.category,
            ...(x.tags || "").split(",").map((v) => v.trim()),
          ])
          .filter(Boolean),
      ),
    ];
    if (p === "recipes") options.unshift("Favorites");
    rows = rows.filter(
      (x) =>
        (!filter ||
          (filter === "Favorites"
            ? favorites.includes(x.id)
            : [
                x.category,
                ...(x.tags || "").split(",").map((s) => s.trim()),
              ].includes(filter))) &&
        [
          x.name,
          x.description,
          x.aliases,
          x.reason,
          x.prepared ? "prepared fridge" : x.date ? "planned" : "",
          x.done ? "completed" : "",
          x.actor && get("people", x.actor)?.name,
          x.category,
          x.tags,
          x.date,
          x.action,
          x.label,
          x.kind,
          x.person && get("people", x.person)?.name,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    );
    rows.sort((a, b) =>
      sort === "az"
        ? String(a.name || a.label).localeCompare(b.name || b.label)
        : sort === "old"
          ? a.id - b.id
          : p === "meals" && !sort
            ? b.date.localeCompare(a.date)
            : b.id - a.id,
    );
    let current = Math.min(page, Math.max(0, Math.ceil(rows.length / 12) - 1)),
      part = rows.slice(current * 12, current * 12 + 12);
    return (
      <>
        {p === "meals" && calendar()}
        {p === "nutrition" && report()}
        <div className="filters">
          <label className="search">
            <Search />
            <input
              placeholder={"Search " + title.toLowerCase()}
              value={q}
              onChange={(e) => {
                Q(e.target.value);
                P(0);
              }}
            />
          </label>
          {!!options.length && (
            <select
              value={filter}
              onChange={(e) => {
                F(e.target.value);
                P(0);
              }}
            >
              <option value="">All categories</option>
              {options.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          )}
          <select value={sort} onChange={(e) => O(e.target.value)}>
            <option value="">Newest first</option>
            <option value="az">Name A–Z</option>
            <option value="old">Oldest first</option>
          </select>
        </div>
        {!part.length ? (
          empty(
            {
              fridge: "Prepare a meal to put it in the fridge.",
              pantry:
                "Complete a shopping list or add an ingredient to stock your pantry.",
              bins: "Binned food will appear here.",
            }[p] || "No matching records.",
          )
        ) : p === "recipes" ? (
          <div className="grid">{part.map(tile)}</div>
        ) : (
          <section>{part.map((x) => row(x))}</section>
        )}
        <div className="spread">
          <small>{rows.length} results</small>
          <div className="row">
            <button disabled={!current} onClick={() => P(current - 1)}>
              <ChevronLeft />
            </button>
            {current + 1}
            <button
              disabled={current * 12 + 12 >= rows.length}
              onClick={() => P(current + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      </>
    );
  }
  function detail(x) {
    const canEdit =
      nav[kind][2] &&
      !x.prepared &&
      !x.done &&
      kind !== "pantry" &&
      (kind !== "people" || me.admin) &&
      !x.archived;
    const mealPage = kind === "meals",
      r = kind === "recipes",
      ing = kind === "ingredients",
      list = kind === "shopping";
    const ready = x.prepared && left(x) > 0;
    const snap = mealPage ? parts(x) : r ? parts(mealFor(x)) : null;
    return (
      <>
        <div className="row">
          <button onClick={() => go(p)}>
            <ChevronLeft />
            {title}
          </button>
          {canEdit && (
            <>
              <button
                onClick={() =>
                  kind === "nutrition"
                    ? consume(meal(x.meal), x)
                    : edit(kind, x)
                }
              >
                <Pencil />
                Edit
              </button>
              {!(kind === "people" && x.id === db.me) && (
                <button
                  onClick={() =>
                    confirm("Archive this record?") &&
                    cmd("archive", { id: x.id, type: kind }, kind)
                  }
                >
                  Archive
                </button>
              )}
            </>
          )}
          {(ing || r || (mealPage && !x.prepared)) && (
            <button onClick={() => shop(kind, x)}>
              <ShoppingBasket />
              Build list
            </button>
          )}
          {r && (
            <>
              <button
                onClick={() => open("cook", kind, { ...x, portions: x.yield })}
              >
                Cook mode
              </button>
              <button className="primary" onClick={() => plan(x)}>
                Plan meal
              </button>
            </>
          )}
          {mealPage && x.lines.length > 0 && (
            <button
              onClick={() =>
                edit("meals", {
                  name: x.name,
                  date: day(),
                  category: x.category,
                  lines: x.lines,
                })
              }
            >
              <Copy />
              Repeat meal
            </button>
          )}
          {mealPage && !x.prepared && (
            <button
              className="primary"
              onClick={() => open("prepare", kind, { meal: x.id })}
            >
              Prepare meal
            </button>
          )}
          {ready && (
            <>
              <button className="primary" onClick={() => consume(x)}>
                Log portions
              </button>
              <button
                onClick={() =>
                  open("leftover", kind, {
                    meal: x.id,
                    name: x.name + " leftovers",
                    date: day(1),
                    fraction: left(x),
                  })
                }
              >
                Create leftover meal
              </button>
              <button
                onClick={() =>
                  open("binMeal", kind, {
                    meal: x.id,
                    fraction: left(x),
                    reason: "Spoiled",
                  })
                }
              >
                Bin
              </button>
            </>
          )}
          {list && !x.done && (
            <button
              className="primary"
              onClick={() =>
                confirm(
                  "Stock checked items and close this list? Unchecked items will be skipped.",
                ) && cmd("complete", x, "pantry")
              }
            >
              Complete list
            </button>
          )}
        </div>
        <section>
          <small className="eyebrow">{x.category || x.kind || title}</small>
          <h1>{x.name || x.label}</h1>
          <p>{x.tags}</p>
          {x.description && <p>{x.description}</p>}
          {r && (
            <div className="two">
              <div>
                {x.cover ? (
                  <img className="art" src={x.cover} />
                ) : (
                  <Bowl id={x.id} />
                )}
                <p>
                  {x.minutes} min · Makes {x.yield} servings
                </p>
                {x.url && /^https?:/.test(x.url) && (
                  <a href={x.url} target="_blank" rel="noreferrer">
                    Original recipe
                  </a>
                )}
              </div>
              <div>
                <h3>Ingredients</h3>
                {x.lines.map((l, i) => (
                  <div className="spread line" key={i}>
                    {link("ingredients", l.id)}
                    <span>
                      {l.qty} {l.unit} {l.note}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {r && (
            <>
              <h2>Instructions</h2>
              <Editor key={x.id} value={x.instructions} />
            </>
          )}
          {mealPage && (
            <>
              <p>
                {display(x.date)} · {when(x)}{" "}
                {x.prepared &&
                  " · " +
                    round(left(x) * 100) +
                    "% remaining" +
                    (x.weight ? " (" + round(x.weight * left(x)) + " g)" : "")}
              </p>
              {x.parent && link("meals", x.parent, "Original meal")}
              {x.lines.map((l, i) => (
                <div key={i} className="spread line">
                  {link("recipes", l.id)}
                  {round(l.qty)} servings
                </div>
              ))}
              <h3>Ingredients</h3>
              {snap.map((s, i) => (
                <div className="spread line" key={i}>
                  {link("ingredients", s.id, s.name)} {round(s.grams)} g
                </div>
              ))}
              {logs
                .filter((z) => z.meal === x.id)
                .map((z) => row(z, "nutrition"))}
            </>
          )}
          {snap && (
            <details>
              <summary>Nutrition · {r ? "per serving" : "whole meal"}</summary>
              <Nutrition parts={snap} />
            </details>
          )}
          {ing && (
            <>
              <p>
                {x.source}{" "}
                {x.fdc && (
                  <a
                    href={
                      "https://fdc.nal.usda.gov/food-details/" +
                      x.fdc +
                      "/nutrients"
                    }
                  >
                    FDC {x.fdc}
                  </a>
                )}
              </p>
              <p>
                Pantry · {stock(x.id)} g{" "}
                {price(x.id) !== "" &&
                  " · Suggested " + money(price(x.id)) + " / 100 g"}
              </p>
              <button onClick={() => open("stock", "pantry", { food: x.id })}>
                Stock pantry
              </button>
              <h3>Nutrition per 100 g</h3>
              <Nutrition parts={[x]} />
              <h3>Confirmed prices</h3>
              {lists
                .filter((s) =>
                  s.lines.some(
                    (l) => l.id === x.id && l.confirmed && l.price !== "",
                  ),
                )
                .map((s) => {
                  let l = s.lines.find((l) => l.id === x.id);
                  return (
                    <div key={s.id} className="spread line">
                      {link("shopping", s.id)}
                      {money(l.price)} / {l.basis} g
                    </div>
                  );
                })}
              <h3>Used in</h3>
              {recipes
                .filter((r) => r.lines.some((l) => l.id === x.id))
                .map((r) => row(r, "recipes"))}
            </>
          )}
          {list && (
            <>
              <div className="spread">
                <h3>
                  {x.done
                    ? "Completed"
                    : progress(x) + " of " + x.lines.length + " bought"}
                </h3>
                <b>{money(cost(x))} · known prices</b>
              </div>
              {x.lines
                .slice()
                .sort((a, b) =>
                  (food(a.id).category || "").localeCompare(
                    food(b.id).category || "",
                  ),
                )
                .map((l, i) => (
                  <div className="row line" key={i}>
                    <input
                      type="checkbox"
                      aria-label={"Bought " + food(l.id).name}
                      checked={!!l.bought}
                      disabled={!!x.done || busy}
                      onChange={() =>
                        commit("shopping", {
                          ...x,
                          lines: x.lines.map((z) =>
                            z === l ? { ...z, bought: !z.bought } : z,
                          ),
                        })
                      }
                    />
                    <div className="grow">
                      {link("ingredients", l.id)}
                      <small>
                        {food(l.id).category} · {l.sources.join(", ")}
                      </small>
                    </div>
                    <b>{l.qty} g</b>
                    <span>
                      {l.price === ""
                        ? "—"
                        : money((l.price * l.qty) / l.basis)}
                    </span>
                  </div>
                ))}
            </>
          )}
          {kind === "pantry" && (
            <>
              <p>{x.qty} g in stock</p>
              <div className="row">
                {link("ingredients", x.food)}
                <button
                  onClick={() => open("stock", "pantry", { food: x.food })}
                >
                  Add stock
                </button>
                <button
                  className="primary"
                  onClick={() =>
                    open("snack", kind, {
                      food: x.food,
                      person: db.me,
                      date: date(),
                    })
                  }
                >
                  Log snack
                </button>
                <button
                  onClick={() =>
                    open("binFood", kind, {
                      food: x.food,
                      qty: x.qty,
                      reason: "Spoiled",
                    })
                  }
                >
                  Bin
                </button>
              </div>
            </>
          )}
          {kind === "nutrition" && (
            <>
              {link("people", x.person)} · {x.date.replace("T", " ")} ·{" "}
              {round(x.fraction * 100)}% of {link("meals", x.meal)}
              <Nutrition parts={dataFor(x)} />
            </>
          )}
          {kind === "people" && (
            <>
              <p>
                @{x.username} · {x.admin ? "Administrator" : "Member"}
              </p>
              <button
                onClick={() => {
                  A(x.id);
                  go("nutrition");
                }}
              >
                View nutrition
              </button>
            </>
          )}
          {kind === "bins" && (
            <>
              <p>
                {x.reason} · {new Date(x.updated).toLocaleString()}
              </p>
              {x.food
                ? link("ingredients", x.food, x.qty + " g")
                : link("meals", x.meal, round(x.fraction * 100) + "% of meal")}
            </>
          )}
          {kind === "audit" && (
            <>
              <p>
                {get("people", x.actor)?.name} · {x.action} ·{" "}
                {new Date(x.stamp).toLocaleString()}
              </p>
              {link(x.kind, x.target, "View record")}
              <pre>{JSON.stringify(JSON.parse(x.diff), null, 2)}</pre>
            </>
          )}
        </section>
      </>
    );
  }
  function form() {
    const rec = t === "recipes",
      list = t === "shopping",
      ing = t === "ingredients",
      m = t === "meals";
    const change = (i, patch) =>
      set({ lines: d.lines.map((v, j) => (i === j ? { ...v, ...patch } : v)) });
    const selectFood = (idx?) => {
      C([]);
      open("lookup", t, { ...d, idx, search: "" });
    };
    function append() {
      let items, source;
      if (d.src === "range") {
        let selected = meals.filter(
          (m) => !m.prepared && m.date >= d.start && m.date <= d.end,
        );
        if (!selected.length) return E("No planned meals in this range");
        let lines = d.lines;
        for (let x of selected) lines = merge(lines, amounts(x), x.name);
        return set({ lines });
      }
      const obj = get(d.src, d.pick);
      if (!obj) return E("Choose a source");
      if (d.src !== "meals" && !(d.amount > 0))
        return E("Enter a positive amount");
      E("");
      source = obj.name;
      items =
        d.src === "ingredients"
          ? [{ id: d.pick, qty: +d.amount }]
          : d.src === "recipes"
            ? amounts(mealFor(obj, d.amount))
            : amounts(obj);
      set({ lines: merge(d.lines, items, source), pick: null });
    }
    return (
      <>
        {field("name", "Name")}
        {t === "people" ? (
          <>
            {field("username", "Username")}
            {field(
              "password",
              d.id ? "Reset password (leave blank to keep)" : "Password",
              "password",
              { autoComplete: "new-password" },
            )}
            {field("tags", "Dietary preferences")}
            <label>
              <input
                type="checkbox"
                checked={!!d.admin}
                onChange={(e) => set({ admin: e.target.checked })}
              />{" "}
              Administrator
            </label>
          </>
        ) : (
          <>
            {m && (
              <div className="two">
                {field("date", "Date", "date")}
                {field("category", "Meal type", "text", { list: "mealtypes" })}
                <datalist id="mealtypes">
                  {["Breakfast", "Lunch", "Dinner", "Snack"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </datalist>
              </div>
            )}
            {ing && (
              <>
                {field("category", "Classification")}
                {field("aliases", "Other names")}
                {field("description", "Description")}
                {field("source", "Data source")}
              </>
            )}
            {(ing || rec) &&
              field(
                "tags",
                ing ? "Dietary tags, comma separated" : "Tags, comma separated",
              )}
            {ing && (
              <>
                <h3>Nutrients per 100 g</h3>
                <Dictionary
                  value={d.nutrients}
                  on={(nutrients) => set({ nutrients })}
                  placeholder="Nutrient (unit)"
                  options={[
                    ...new Set(foods.flatMap((f) => Object.keys(f.nutrients))),
                  ]}
                />
                <h3>Grams per measure</h3>
                <Dictionary
                  value={d.units}
                  on={(units) => set({ units })}
                  placeholder="cup, clove, ml…"
                />
              </>
            )}
            {rec && (
              <>
                <div className="two">
                  {field("yield", "Servings", "number")}
                  {field("minutes", "Time in minutes", "number")}
                </div>
                {field("url", "Source URL")}
                <label>
                  Cover photo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/gif"
                    onChange={(e) => {
                      let f = e.target.files[0];
                      if (f) run(async () => set({ cover: await upload(f) }));
                    }}
                  />
                </label>
                {d.cover && <img width="110" src={d.cover} />}
              </>
            )}
            {list && (
              <div className="inset">
                <h3>Add to list</h3>
                <div className="row">
                  {[
                    ["meals", "Meal"],
                    ["recipes", "Recipe"],
                    ["ingredients", "Ingredient"],
                    ["range", "Date range"],
                  ].map(([k, n]) => (
                    <button
                      key={k}
                      className={d.src === k ? "primary" : ""}
                      onClick={() =>
                        set({
                          src: k,
                          pick: null,
                          start: day(),
                          end: day(6),
                          amount: 100,
                        })
                      }
                    >
                      {n}
                    </button>
                  ))}
                </div>
                {d.src && (
                  <>
                    <div className="row">
                      {d.src === "range" ? (
                        <>
                          {field("start", "From", "date")}
                          {field("end", "Through", "date")}
                        </>
                      ) : (
                        <Choose
                          items={all(d.src).filter((x) => !x.prepared)}
                          val={d.pick}
                          on={(pick) =>
                            set({
                              pick,
                              amount:
                                d.src === "recipes" ? recipe(pick)?.yield : 100,
                            })
                          }
                        />
                      )}
                      {["recipes", "ingredients"].includes(d.src) &&
                        field(
                          "amount",
                          d.src === "recipes" ? "Servings" : "Grams",
                          "number",
                        )}
                      <button onClick={append}>
                        <Plus />
                        Add
                      </button>
                    </div>
                  </>
                )}
                <button onClick={() => selectFood()}>
                  Find USDA ingredient
                </button>
              </div>
            )}
            {!ing && (
              <>
                <div className="spread">
                  <h3>
                    {m ? "Recipes" : list ? "Shopping items" : "Ingredients"}
                  </h3>
                  {!list && (
                    <button
                      onClick={() =>
                        set({
                          lines: [...d.lines, { qty: m ? 1 : 100, unit: "g" }],
                        })
                      }
                    >
                      <Plus />
                      Add {m ? "recipe" : "ingredient"}
                    </button>
                  )}
                </div>
                {d.lines.map((l, i) => (
                  <div className="inset" key={i}>
                    {l.raw && <p>Original · {l.raw}</p>}
                    <div className="row">
                      <div className="grow">
                        {list ? (
                          <>
                            <strong>{food(l.id).name}</strong>
                            <small>{l.sources.join(", ")}</small>
                          </>
                        ) : (
                          <Choose
                            items={m ? recipes : foods}
                            val={l.id}
                            on={(id) => change(i, { id, unit: "g" })}
                          />
                        )}
                      </div>
                      <label>
                        {m ? "Servings" : list ? "Grams" : "Amount"}
                        <input
                          className="short"
                          type="number"
                          step="any"
                          value={l.qty ?? ""}
                          onChange={(e) => change(i, { qty: e.target.value })}
                        />
                      </label>
                      {rec && (
                        <select
                          className="short"
                          value={l.unit}
                          onChange={(e) => change(i, { unit: e.target.value })}
                        >
                          {Object.keys(units(food(l.id))).map((k) => (
                            <option key={k}>{k}</option>
                          ))}
                        </select>
                      )}
                      <button
                        title="Remove"
                        onClick={() =>
                          set({ lines: d.lines.filter((_, j) => i !== j) })
                        }
                      >
                        <X />
                      </button>
                    </div>
                    {rec && (
                      <div className="row">
                        <input
                          className="grow"
                          placeholder="Preparation notes"
                          value={l.note || ""}
                          onChange={(e) => change(i, { note: e.target.value })}
                        />
                        <button onClick={() => selectFood(i)}>
                          USDA search
                        </button>
                      </div>
                    )}
                    {list && (
                      <div className="row">
                        <label>
                          {l.confirmed ? "Price $" : "Estimate $"}
                          <input
                            className="short"
                            type="number"
                            step="any"
                            value={l.price}
                            onChange={(e) =>
                              change(i, {
                                price: e.target.value,
                                confirmed: true,
                              })
                            }
                          />
                        </label>
                        <label>
                          Per grams
                          <input
                            className="short"
                            type="number"
                            value={l.basis}
                            onChange={(e) =>
                              change(i, {
                                basis: e.target.value,
                                confirmed: true,
                              })
                            }
                          />
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            checked={!!l.confirmed}
                            onChange={(e) =>
                              change(i, { confirmed: e.target.checked })
                            }
                          />{" "}
                          Confirm
                        </label>
                        <small>{stock(l.id)} g in pantry</small>
                      </div>
                    )}
                  </div>
                ))}
                {rec && (
                  <>
                    <button onClick={() => selectFood()}>Add from USDA</button>
                    <h3>Instructions</h3>
                    <Editor
                      value={d.instructions}
                      change={(instructions) => set({ instructions })}
                      error={E}
                    />
                  </>
                )}
                {list && (
                  <div className="spread">
                    <h3>Estimated total {money(cost(d))}</h3>
                    <button
                      onClick={() =>
                        set({
                          lines: d.lines
                            .map((l) => ({
                              ...l,
                              qty: round(l.qty - stock(l.id)),
                            }))
                            .filter((l) => l.qty > 0),
                          deducted: true,
                        })
                      }
                      disabled={d.deducted}
                    >
                      Subtract pantry stock
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
        <footer>
          <button onClick={() => M("")}>Cancel</button>
          <button className="primary" onClick={() => commit(t, d, t, true)}>
            <Check />
            Save {nav[t][2]}
          </button>
        </footer>
      </>
    );
  }
  function stockModal() {
    const m = meal(d.meal);
    function fraction(l, update) {
      let value = l.byWeight ? l.grams : l.fraction;
      return (
        <>
          <div className="row">
            {[
              [1, "Whole"],
              [0.5, "½"],
              [1 / 3, "⅓"],
              [0.25, "¼"],
              [0.125, "⅛"],
              [left(m), "All left"],
            ].map(([v, label]: any) => (
              <button
                className={!l.byWeight && +l.fraction === v ? "primary" : ""}
                key={label}
                onClick={() => update({ fraction: v, byWeight: false })}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="row">
            <label>
              {l.byWeight ? "Grams" : "Percent of meal"}
              <input
                type="number"
                step="any"
                value={
                  l.byWeight
                    ? (value ?? "")
                    : value === ""
                      ? ""
                      : round(value * 100)
                }
                onChange={(e) => {
                  let v = e.target.value;
                  update(
                    l.byWeight
                      ? { grams: v, fraction: +v / m.weight }
                      : { fraction: v === "" ? "" : +v / 100 },
                  );
                }}
              />
            </label>
            {m.weight && (
              <button
                onClick={() =>
                  update({
                    byWeight: !l.byWeight,
                    grams: round(l.fraction * m.weight),
                  })
                }
              >
                <Scale />
                {l.byWeight ? "Use percent" : "Use grams"}
              </button>
            )}
          </div>
        </>
      );
    }
    if (modal === "snack")
      return (
        <>
          <p>
            Use {food(d.food).name} directly from the pantry. {stock(d.food)} g
            available.
          </p>
          <Choose
            items={people}
            val={d.person}
            on={(person) => set({ person })}
          />
          {field("qty", "Grams eaten", "number")}
          {field("date", "Eaten at", "datetime-local")}
          <button
            className="primary"
            onClick={() => cmd("snack", d, "nutrition")}
          >
            Log snack
          </button>
        </>
      );
    if (modal === "prepare") {
      const items = amounts(m),
        short = items.some((x) => x.qty > stock(x.id));
      return (
        <>
          <h3>{m.name}</h3>
          <p>These amounts will come out of the pantry.</p>
          {items.map((x) => (
            <div className="spread line" key={x.id}>
              {food(x.id).name}
              <b>{x.qty} g</b>
              <small>{stock(x.id)} g in stock</small>
            </div>
          ))}
          {field(
            "weight",
            "Total prepared weight in grams (enables portions by weight)",
            "number",
          )}
          {short && (
            <label className="inset">
              <input
                type="checkbox"
                checked={!!d.allowShort}
                onChange={(e) => set({ allowShort: e.target.checked })}
              />{" "}
              Some items are short. Use available stock only and assume the rest
              was supplied separately.
            </label>
          )}
          <button
            className="primary"
            disabled={short && !d.allowShort}
            onClick={() => cmd("prepare", d, "fridge")}
          >
            Move to fridge
          </button>
        </>
      );
    }
    if (modal === "consume") {
      let change = (i, v) =>
        set({
          entries: d.entries.map((l, j) => (i === j ? { ...l, ...v } : l)),
        });
      return (
        <>
          {!d.entries[0].id && (
            <Choose
              items={fridge}
              val={m?.id}
              on={(i) => consume(meal(i))}
              empty="Choose a prepared meal"
            />
          )}
          {!m ? (
            <>
              <p>Prepare a meal first to log portions.</p>
              <button onClick={() => go("meals")}>Open meal planner</button>
            </>
          ) : (
            <>
              <p>
                {m.name} · {round(left(m) * 100)}% left{" "}
                {m.weight && " · " + round(left(m) * m.weight) + " g"}
              </p>
              {d.entries.map((l, i) => (
                <div className="inset" key={i}>
                  <div className="row">
                    <Choose
                      items={people}
                      val={l.person}
                      on={(person) => change(i, { person })}
                    />
                    <input
                      type="datetime-local"
                      value={l.date}
                      onChange={(e) => change(i, { date: e.target.value })}
                    />
                    {i > 0 && (
                      <button
                        onClick={() =>
                          set({ entries: d.entries.filter((_, j) => i !== j) })
                        }
                      >
                        <X />
                      </button>
                    )}
                  </div>
                  {fraction(l, (v) => change(i, v))}
                </div>
              ))}
              {!d.entries[0].id && (
                <div className="row">
                  <button
                    onClick={() =>
                      set({
                        entries: [
                          ...d.entries,
                          {
                            person: people.find(
                              (v) => !d.entries.some((l) => l.person === v.id),
                            )?.id,
                            date: date(),
                            fraction: 0,
                          },
                        ],
                      })
                    }
                  >
                    Add person
                  </button>
                  <button
                    onClick={() =>
                      set({
                        entries: d.entries.map((l) => ({
                          ...l,
                          byWeight: false,
                          fraction: left(m) / d.entries.length,
                        })),
                      })
                    }
                  >
                    Split remaining equally
                  </button>
                </div>
              )}
              <footer>
                <b>
                  Total ·{" "}
                  {round(
                    d.entries.reduce((s, l) => s + Number(l.fraction), 0) * 100,
                  )}
                  %
                </b>
                <button
                  className="primary"
                  onClick={() => cmd("consume", d, "nutrition")}
                >
                  Log consumption
                </button>
              </footer>
            </>
          )}
        </>
      );
    }
    return (
      <>
        {modal === "stock" && (
          <Choose items={foods} val={d.food} on={(food) => set({ food })} />
        )}
        {m ? fraction(d, set) : field("qty", "Grams", "number")}
        {modal === "leftover" && (
          <>
            {field("name", "Meal name")}
            {field("date", "Meal date", "date")}
          </>
        )}
        {modal.startsWith("bin") && (
          <select
            value={d.reason}
            onChange={(e) => set({ reason: e.target.value })}
          >
            <option>Spoiled</option>
            <option>Given away</option>
            <option>Discarded</option>
          </select>
        )}
        <footer>
          <button
            className="primary"
            onClick={() => cmd(modal, d, m ? "fridge" : "pantry")}
          >
            Confirm
          </button>
        </footer>
      </>
    );
  }
  function importer() {
    if (modal === "csv")
      return (
        <>
          <p>
            One row per ingredient. Use name, description, category and tags.
            Other columns are nutrient names with units per 100 g. Leave
            unknowns blank.
          </p>
          <a
            download="ingredients.csv"
            href="data:text/csv;charset=utf-8,name,description,category,tags,Calories%20(kcal),Protein%20(g),Fiber%20(g),Vitamin%20C%20(mg)%0A"
          >
            Download template
          </a>
          <input
            type="file"
            accept=".csv"
            onChange={(e) => {
              let f = e.target.files[0];
              if (f)
                Papa.parse(f, {
                  header: true,
                  skipEmptyLines: "greedy",
                  complete: (r) => {
                    if (r.errors.length) return E(r.errors[0].message);
                    let rows = r.data.map(
                      ({
                        name,
                        description,
                        category,
                        tags,
                        ...nutrients
                      }) => ({ name, description, category, tags, nutrients }),
                    );
                    set({ rows });
                  },
                });
            }}
          />
          {d.rows && (
            <>
              <p>
                {d.rows.length} new ingredients. Existing records will be kept.
              </p>
              <div className="scroll">
                {d.rows.map((r, i) => (
                  <p key={i}>
                    {r.name || "Missing name"}{" "}
                    {foods.some((f) => f.name === r.name) && " · duplicate"}
                  </p>
                ))}
              </div>
              <button className="primary" onClick={() => cmd("csv", d)}>
                Import rows
              </button>
            </>
          )}
        </>
      );
    if (modal === "import")
      return (
        <>
          <p>
            Use a public recipe page with Recipe JSON-LD. Review ingredient
            matches and quantities before saving.
          </p>
          {field("url", "Recipe URL", "url")}
          <label>
            Or upload a saved page
            <input
              type="file"
              accept=".html,.htm,.json"
              onChange={async (e) => {
                let f = e.target.files[0];
                if (f) set({ html: await f.text(), url: "" });
              }}
            />
          </label>
          <button
            className="primary"
            onClick={() =>
              run(async () => {
                let r = await api("imports/preview", d);
                edit("recipes", {
                  ...r,
                  url: d.url,
                  lines: r.raw.map((raw) => {
                    let f = foods.find((x) =>
                      raw.toLowerCase().includes(x.name.toLowerCase()),
                    );
                    let grams = raw.match(/^([0-9.]+)\s*(g|grams|kg|oz|lb)\b/i);
                    return {
                      raw,
                      id: f?.id,
                      unit: grams
                        ? grams[2].toLowerCase().replace("grams", "g")
                        : "g",
                      qty: grams ? grams[1] : "",
                      note: raw,
                    };
                  }),
                });
              })
            }
          >
            Review recipe
          </button>
        </>
      );
    return (
      <>
        {field("search", "Search 8,204 USDA records", "search", {
          placeholder: "Try “apple raw”",
          autoFocus: true,
        })}
        {modal === "lookup" && (
          <button onClick={() => M("edit")}>Back to editor</button>
        )}
        {catalog.map((f) => (
          <button
            key={f.fdc}
            className="item"
            onClick={() =>
              run(async () => {
                if (modal === "catalog") return edit("ingredients", f);
                let match = foods.find((x) => x.fdc === f.fdc);
                if (!match) {
                  match = await api("ingredients", f);
                  await refresh();
                }
                if (t === "recipes") {
                  let lines = [...d.lines],
                    i = d.idx ?? lines.length;
                  lines[i] = { qty: 100, ...lines[i], id: match.id, unit: "g" };
                  set({ lines });
                } else
                  set({
                    lines: merge(
                      d.lines,
                      [{ id: match.id, qty: 100 }],
                      match.name,
                    ),
                  });
                M("edit");
              })
            }
          >
            <span className="grow">
              {f.name}
              <small>
                {f.source} · {f.nutrients[core[0]] ?? "—"} kcal / 100 g
              </small>
            </span>
            <Plus />
          </button>
        ))}
      </>
    );
  }
  function dialog() {
    if (modal === "edit") return form();
    if (["import", "lookup", "catalog", "csv"].includes(modal))
      return importer();
    if (modal === "cook")
      return (
        <>
          {field("portions", "Servings", "number")}
          {d.lines.map((l, i) => (
            <label key={i} className="line">
              <input type="checkbox" /> {round((l.qty * d.portions) / d.yield)}{" "}
              {l.unit} {food(l.id).name} {l.note}
            </label>
          ))}
          <Editor value={d.instructions} />
        </>
      );
    return stockModal();
  }
  const modalName = {
    edit: (d.id ? "Edit " : "New ") + nav[t]?.[2],
    snack: "Log a snack",
    stock: "Stock pantry",
    prepare: "Prepare meal",
    consume: "Log portions",
    leftover: "Save leftovers",
    binFood: "Bin ingredient",
    binMeal: "Bin meal",
    catalog: "USDA catalog",
    lookup: "USDA catalog",
    import: "Import recipe",
    csv: "Import ingredients",
    cook: d.name,
  }[modal];
  const theme = (
    <button
      title="Switch theme"
      onClick={() => {
        localStorage.theme = dark ? "light" : "dark";
        H(!dark);
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
  const item = (k) => {
    let [name, Icon] = nav[k];
    return (
      <button className={p === k ? "active" : ""} key={k} onClick={() => go(k)}>
        <Icon />
        {name}
      </button>
    );
  };
  return (
    <div className="app">
      {menu && <div className="shade" onClick={() => U(false)} />}
      <aside className={menu ? "shown" : ""}>
        <Brand />
        <nav>
          {Object.keys(nav)
            .filter((k) => k !== "audit" || me.admin)
            .map((k, i) => (
              <React.Fragment key={k}>
                {i === 4 && <small>INVENTORY</small>}
                {k === "nutrition" && <small>HOUSEHOLD</small>}
                {item(k)}
              </React.Fragment>
            ))}
        </nav>
        <div className="profile">
          <span className="avatar">{me.name[0]}</span>
          <span className="grow">
            {me.name}
            <small>{me.admin ? "Administrator" : "Member"}</small>
          </span>
          <button
            title="Log out"
            onClick={() =>
              run(async () => {
                await api("logout", {});
                location.href = location.pathname;
              })
            }
          >
            <LogOut />
          </button>
        </div>
      </aside>
      <main>
        <header>
          <button className="mobile" onClick={() => U(true)}>
            <Menu />
          </button>
          <h2>{title}</h2>
          <div className="grow" />
          {theme}
          <button
            className="primary"
            onClick={() =>
              open("consume", "nutrition", {
                meal: fridge[0]?.id,
                entries: [
                  {
                    date: date(),
                    person: db.me,
                    fraction: fridge.length ? left(fridge[0]) : 1,
                  },
                ],
              })
            }
          >
            <Plus />
            Log food
          </button>
        </header>
        <div className="page">
          {!modal && error}
          {p === "home" ? (
            dashboard()
          ) : p === "settings" ? (
            <section>
              <h2>Appearance</h2>
              {theme}
              <p>
                Prices use USD. Ingredient weights are stored in grams. Recipe
                measurements use food-specific conversions.
              </p>
              <h2>Household</h2>
              <p>
                Everyone can view and log portions. Administrators manage
                accounts and can review changes.
              </p>
              <button onClick={() => go("people")}>Manage people</button>
            </section>
          ) : record ? (
            detail(record)
          ) : (
            <>
              <div className="spread">
                <h1>{title}</h1>
                <div className="row">
                  {p === "ingredients" && (
                    <>
                      <button onClick={() => open("csv")}>
                        <Upload />
                        CSV
                      </button>
                      <button
                        onClick={() => {
                          C([]);
                          open("catalog");
                        }}
                      >
                        USDA catalog
                      </button>
                    </>
                  )}
                  {p === "recipes" && (
                    <button onClick={() => open("import")}>
                      <Globe />
                      Import recipe
                    </button>
                  )}
                  {nav[p][2] && (p !== "people" || me.admin) && (
                    <button className="primary" onClick={() => add(p)}>
                      <Plus />
                      {p === "nutrition" ? "Log portions" : "Add " + nav[p][2]}
                    </button>
                  )}
                  {p === "fridge" && (
                    <button onClick={() => go("meals")}>Meal planner</button>
                  )}
                </div>
              </div>
              {library()}
            </>
          )}
        </div>
      </main>
      <div className="bottom">
        {["home", "meals", "shopping", "fridge"].map(item)}
        <button onClick={() => U(true)}>
          <Menu />
          More
        </button>
      </div>
      {modal && (
        <div className="overlay">
          <section
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-label={modalName}
          >
            <div className="spread">
              <h2>{modalName}</h2>
              <button
                title="Close"
                onClick={() => {
                  M("");
                  E("");
                }}
              >
                <X />
              </button>
            </div>
            {error}
            <fieldset disabled={busy}>{dialog()}</fieldset>
          </section>
        </div>
      )}
    </div>
  );
}
