// Сторона владельца: заказы, товары и загрузка прайса из Excel.
import { PRODUCTS } from "./data.js";
import { state, catalog, product, edit, setStatus, save, forget, reset, STATUSES, CANCELLED, WAYS, PAYS } from "./store.js";
import { readTable, writeXlsx, guessColumns, toNumber, FIELDS } from "./xlsx.js";
import { esc, tenge, goods, plural, when, dayName, icons, thumb, toast, colorName, stateName } from "./ui.js";

const $ = (q) => document.querySelector(q);
const DAY = 86400000;
const midnight = (t) => new Date(t).setHours(0, 0, 0, 0);
const framed = window.self !== window.top; // внутри рамки браузер не даёт скачивать файлы

let page = "";
let host = null;
let known = state.orders[0]?.no ?? 0;

export function draw(main, arg) {
  host = main;
  page = ["tovary", "prais"].includes(arg) ? arg : "";
  const fresh = state.orders.filter((o) => o.status === "new").length;
  const link = (id, name, n = 0) => `<a href="#admin${id && `-${id}`}"${page === id ? ' aria-current="page"' : ""}>${name}${n ? `<em class="num" aria-label="Новых: ${n}">${n}</em>` : ""}</a>`;
  main.innerHTML = `<div class="desk"><nav aria-label="Управление магазином"><a class="logo" href="#glavnaya" aria-label="В магазин">обиход</a>
      ${link("", "Заказы", fresh)}${link("tovary", "Товары")}${link("prais", "Прайс")}<a class="out" href="#glavnaya">В магазин</a></nav>
    <div class="desk-main" id="desk">${{ "": ordersPage, tovary: goodsPage, prais: pricePage }[page]()}</div></div>`;
  const newest = state.orders[0]?.no ?? 0;
  if (newest > known) toast(`Новый заказ ${newest}`);
  known = newest;
}
const redraw = (focus) => {
  const y = scrollY;
  draw(host, page);
  scrollTo(0, y);
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
};

/* ---------- заказы ---------- */

let filter = "all";
let opened = 0;

function ordersPage() {
  const live = state.orders.filter((o) => o.status !== "off");
  const today = midnight(Date.now());
  const days = Array.from({ length: 14 }, (_, i) => {
    const from = midnight(today - (13 - i) * DAY + DAY / 2);
    const own = live.filter((o) => midnight(o.time) === from);
    return { from, n: own.length, sum: own.reduce((s, o) => s + o.total, 0) };
  });
  const now = days.at(-1);
  const all = days.reduce((s, d) => ({ n: s.n + d.n, sum: s.sum + d.sum }), { n: 0, sum: 0 });
  const wait = state.orders.filter((o) => ["new", "pack"].includes(o.status)).length;
  const low = catalog().products.filter((p) => p.stock > 0 && p.stock < 10).length;
  const kpi = (label, value, note) => `<div class="panel kpi"><span>${label}</span><b>${value}</b><span>${note}</span></div>`;
  const orders = (n) => `${n} ${plural(n, "заказ", "заказа", "заказов")}`;
  const list = state.orders.filter((o) => filter === "all" || o.status === filter);
  return `<h1>Заказы</h1>
    <div class="kpis">${kpi("Сегодня", tenge(now.sum), orders(now.n))}${kpi("Надо собрать", wait, plural(wait, "заказ ждёт", "заказа ждут", "заказов ждут"))}${kpi("Средний чек", tenge(all.n ? all.sum / all.n : 0), "за 14 дней")}${kpi("Заканчивается", low, `<button class="link" data-do="ending">${plural(low, "товар", "товара", "товаров")}</button>`)}</div>
    <section class="panel"><h2>Продажи&nbsp;за&nbsp;14&nbsp;дней: ${tenge(all.sum)}</h2>${chart(days)}</section>
    <section class="panel"><div class="tabs" role="group" aria-label="Какие заказы показать">${[["all", "Все"], ...[...STATUSES, CANCELLED].map((s) => [s.id, s.name])].map(([id, name]) => { const n = id === "all" ? state.orders.length : state.orders.filter((o) => o.status === id).length; return `<button class="tab" id="tab-${id}" data-do="filter" data-id="${id}" aria-pressed="${filter === id}">${name} <span class="num">${n}</span></button>`; }).join("")}</div>
      ${list.length ? `<table class="stack orders-table"><thead><tr><th>Заказ</th><th>Покупатель</th><th>Что купили</th><th class="right">Сумма</th><th>Статус</th></tr></thead><tbody>${list.slice(0, 60).map(orderRow).join("")}</tbody></table>` : `<p class="soft">Таких заказов сейчас нет.</p>`}</section>`;
}

function chart(days) {
  const top = Math.max(...days.map((d) => d.sum), 1);
  const peak = days.findIndex((d) => d.sum === top);
  const short = (n) => (n >= 1000 ? `${Math.round(n / 1000)} тыс.` : n);
  return `<div class="bars" role="group" aria-label="Продажи по дням">${days
    .map((d, i) => {
      const name = i === 13 ? "сегодня" : new Date(d.from).getDate();
      const full = `${i === 13 ? "Сегодня" : dayName(d.from)}: ${tenge(d.sum)}, ${d.n} ${plural(d.n, "заказ", "заказа", "заказов")}`;
      return `<button type="button" class="col" aria-label="${full}"><i style="height:${(d.sum / top) * 100}%">${i === peak || i === 13 ? `<s>${short(d.sum)}</s>` : ""}<u>${full}</u></i><span>${name}</span></button>`;
    })
    .join("")}</div>
    <details class="as-table"><summary>Показать таблицей</summary><table><thead><tr><th>День</th><th class="right">Заказов</th><th class="right">Продажи</th></tr></thead><tbody>${[...days].reverse().map((d) => `<tr><td>${dayName(d.from)}</td><td class="right num">${d.n}</td><td class="right num">${tenge(d.sum)}</td></tr>`).join("")}</tbody></table></details>`;
}

function orderRow(o) {
  const on = opened === o.no;
  const pieces = o.items.reduce((n, i) => n + i.qty, 0);
  const row = `<tr class="${on ? "open" : ""}"><td><button class="link" id="open-${o.no}" data-do="open" data-no="${o.no}" aria-expanded="${on}"><b class="num">${o.no}</b></button><br><small class="soft">${when(o.time)}</small></td>
    <td>${esc(o.name)}${o.mine ? '<br><small class="soft">из этого браузера</small>' : ""}</td>
    <td class="full"><div class="pics">${o.items.slice(0, 4).map((i) => (product(i.id) ? thumb(product(i.id), i.color || undefined) : "")).join("")}<span class="soft" style="align-self:center">${pieces} шт.</span></div></td>
    <td class="right num"><b>${tenge(o.total)}</b></td>
    <td><select class="move ${o.status}" id="move-${o.no}" data-do="status" data-no="${o.no}" aria-label="Статус заказа ${o.no}">${[...STATUSES, CANCELLED].map((s) => `<option value="${s.id}"${s.id === o.status ? " selected" : ""}>${s.name}</option>`).join("")}</select></td></tr>`;
  if (!on) return row;
  return `${row}<tr class="open"><td colspan="5" class="full"><div class="order-in"><ul>${o.items.map((i) => { const p = product(i.id); return `<li><span>${p ? `${esc(p.name)}${p.colors?.length > 1 ? `, ${colorName(i.color)}` : ""} <small class="soft num">${esc(p.sku)}</small>` : "Товар снят с продажи"}</span><b class="num">${i.qty} × ${tenge(i.price)}</b></li>`; }).join("")}</ul>
    <p>${esc(o.name)}, <span class="num">${esc(o.phone)}</span><br>${WAYS[o.way].name}: ${esc(o.way === "self" ? "Примерная, 20" : `${o.city}${o.address ? `, ${o.address}` : ""}`)}${o.day && o.way === "courier" ? `, ${dayName(o.time + o.day * DAY)}, ${o.slot}` : ""}<br>${PAYS[o.pay].name}, доставка ${o.ship ? tenge(o.ship) : "бесплатно"}${o.off ? `, скидка ${tenge(o.off)}` : ""}</p></div></td></tr>`;
}

/* ---------- товары ---------- */

let seek = "";
let shelf = "all";
let shown = 60;

function goodsPage() {
  const all = catalog().all;
  const groups = { all: ["Все", () => true], low: ["Заканчиваются", (p) => p.stock > 0 && p.stock < 10], none: ["Закончились", (p) => p.stock <= 0], hidden: ["Скрытые", (p) => p.hidden] };
  return `<h1>Товары</h1><section class="panel"><div class="tabs" role="group" aria-label="Какие товары показать">${Object.entries(groups).map(([id, [name, test]]) => `<button class="tab" id="shelf-${id}" data-do="shelf" data-id="${id}" aria-pressed="${shelf === id}">${name} <span class="num">${all.filter(test).length}</span></button>`).join("")}
      <input class="seek" id="seek" type="text" placeholder="Название или артикул" value="${esc(seek)}" aria-label="Найти товар" autocomplete="off"></div>
    <div id="goods">${goodsTable(groups[shelf][1])}</div></section>`;
}
function goodsTable(test = () => true) {
  const names = Object.fromEntries(catalog().categories.map((c) => [c.id, c.name]));
  const q = seek.trim().toLowerCase();
  const list = catalog().all.filter((p) => test(p) && (!q || `${p.name} ${p.type} ${p.sku} ${p.brand ?? ""}`.toLowerCase().includes(q)));
  if (!list.length) return `<p class="soft">Ничего не нашлось.</p>`;
  return `<table class="stack goods-table"><thead><tr><th>Товар</th><th>Раздел</th><th class="right">Цена, ₸</th><th class="right">Остаток</th><th>На витрине</th></tr></thead><tbody>${list.slice(0, shown).map((p) => `<tr>
      <td class="full"><div class="goods">${thumb(p)}<div><b>${esc(p.name)}</b><small>${esc(p.type)}${p.sku && !p.type.includes(p.sku) ? ` <span class="num">${esc(p.sku)}</span>` : ""}</small></div></div></td>
      <td class="full-hide">${esc(names[p.cat] ?? "")}</td>
      <td class="right"><label><span class="on-small">Цена, ₸</span><input class="cell" id="price-${esc(p.id)}" data-do="price" data-id="${esc(p.id)}" inputmode="numeric" value="${p.price}" aria-label="Цена: ${esc(p.name)}"></label></td>
      <td class="right"><label><span class="on-small">Остаток</span><input class="cell short${p.stock < 10 ? " low" : ""}" id="stock-${esc(p.id)}" data-do="stock" data-id="${esc(p.id)}" inputmode="numeric" value="${p.stock}" aria-label="Остаток: ${esc(p.name)}"></label></td>
      <td class="right-small"><label><span class="on-small">Виден</span><input type="checkbox" class="toggle" id="show-${esc(p.id)}" data-do="show" data-id="${esc(p.id)}"${p.hidden ? "" : " checked"} aria-label="На витрине: ${esc(p.name)}"></label></td></tr>`).join("")}</tbody></table>
    ${list.length > shown ? `<p style="padding-top:18px"><button class="btn small ghost" data-do="more">Показать ещё, осталось ${list.length - shown}</button></p>` : ""}`;
}
const tests = { all: () => true, low: (p) => p.stock > 0 && p.stock < 10, none: (p) => p.stock <= 0, hidden: (p) => p.hidden };

/* ---------- прайс ---------- */

let load = null; // { name, rows, head, map, mode }
let fault = "";
let done = null;

function pricePage() {
  if (load) return review();
  return `<h1>Загрузка прайса</h1>
    ${done ? `<section class="panel"><h2>${done.text}</h2><div class="row"><a class="btn" href="#katalog">Посмотреть в магазине</a><button class="btn ghost" data-do="undo">Отменить загрузку</button></div>${done.kept ? "" : '<p class="fine">Прайс большой: в этом примере он проживёт до закрытия вкладки. В настоящем магазине он хранится на сервере.</p>'}</section>` : ""}
    <label class="dropzone" id="drop">${icons.file}<h2>Перетащите сюда прайс</h2><p>Excel (.xlsx) или CSV. Столбцы магазин узнает сам: артикул, название, цену и остаток.</p><span class="btn">Выбрать файл</span><input type="file" id="file" accept=".xlsx,.csv,.xls,.txt" aria-label="Выбрать файл прайса"></label>
    ${fault ? `<p class="panel" role="alert" style="color:#a3200c">${esc(fault)}</p>` : ""}
    <section class="panel"><h2>Нет прайса под рукой</h2><p style="margin-bottom:16px">Возьмите готовый. Это настоящие файлы Excel, магазин читает их так же, как ваш.</p>
      <div class="row"><button class="btn small ghost" data-do="sample" data-id="ours">Новые цены на эти товары</button><button class="btn small ghost" data-do="sample" data-id="tools">Прайс другого магазина</button>${framed ? "" : `<button class="link" data-do="template">Скачать каталог в Excel</button>`}</div></section>
    <section class="panel"><h2>Вернуть пример к началу</h2><p style="margin-bottom:16px">Уберёт ваши заказы, правки и загруженный прайс.</p><button class="btn small ghost" data-do="reset">Вернуть</button></section>`;
}

async function take(file) {
  fault = "";
  done = null;
  try {
    const { rows } = await readTable(file);
    if (rows.length < 2) throw new Error("В файле нет строк с товарами.");
    const guess = guessColumns(rows);
    load = { name: file.name, rows, head: guess.row, map: guess.map, mode: "add" };
    const ours = plan();
    if (!ours.changed && !ours.same && ours.fresh > 5) load.mode = "replace";
  } catch (e) {
    load = null;
    fault = e.message || "Файл не прочитался. Проверьте, что это .xlsx или .csv.";
  }
  redraw();
}

const TONES = ["#f3c467", "#bbe6d0", "#f3b19d", "#d0c2ea", "#ece4d4", "#b5cff2", "#f0c1cf", "#d3e09b"];
const LATIN = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "c", ч: "ch", ш: "sh", щ: "sch", ы: "y", э: "e", ю: "yu", я: "ya" };
const slug = (s) => [...String(s).toLowerCase()].map((c) => LATIN[c] ?? c).join("").replace(/[^a-z0-9]+/g, "").slice(0, 40);
const key = (s) => String(s ?? "").toLowerCase().replace(/[^a-zа-я0-9]/g, "");

// Сверяет прайс с каталогом: что добавится, что поменяется, какие строки пропустим.
function plan() {
  const { rows, head, map, mode } = load;
  const mine = new Map(mode === "replace" ? [] : catalog().all.map((p) => [key(p.sku), p]));
  const cell = (row, field) => (map[field] === undefined ? "" : row[map[field]] ?? "");
  const out = [], sections = new Map(), ids = new Set(catalog().all.map((p) => p.id));
  if (mode === "replace") ids.clear();
  let section = "";
  for (const row of rows.slice(head + 1)) {
    const name = cell(row, "name"), sku = cell(row, "sku"), raw = cell(row, "price");
    const filled = row.filter(Boolean);
    if (filled.length === 1 && !raw) { section = filled[0]; continue; } // строка-заголовок раздела посреди прайса
    if ((!name && !sku) || /^(итог|всего)/i.test(name || sku)) continue;
    const price = toNumber(raw);
    const left = cell(row, "stock");
    const number = toNumber(left);
    const stock = map.stock === undefined ? 10 : Number.isNaN(number) ? (/есть|налич|много|\+|да/i.test(left) && !/^нет|отсут/i.test(left) ? 10 : 0) : Math.floor(number);
    const old = sku ? mine.get(key(sku)) : undefined;
    if (!(price > 0)) { out.push({ kind: "bad", name: name || sku, sku, why: raw ? `Цена «${raw}» не похожа на число` : "Нет цены" }); continue; }
    if (old) {
      const same = old.price === price && (map.stock === undefined || old.stock === stock);
      out.push({ kind: same ? "same" : "changed", id: old.id, name: old.name, sku, price, was: old.price, stock, wasStock: old.stock });
      continue;
    }
    const group = cell(row, "cat") || section || "Разное";
    let id = `p${slug(sku || name) || out.length}`;
    while (ids.has(id)) id += "x";
    ids.add(id);
    const cat = slug(group) || "raznoe";
    const known = mode === "replace" ? undefined : catalog().categories.find((c) => c.name.toLowerCase() === group.toLowerCase());
    if (!known && !sections.has(cat)) sections.set(cat, { id: cat, name: group, note: "", tone: TONES[sections.size % TONES.length] });
    const brand = cell(row, "brand"), fit = cell(row, "fit");
    out.push({ kind: "new", name: name || sku, sku, price, stock, product: { id, sku, name: name || sku, brand, ...(fit ? { fit, specs: { "Подходит к": fit } } : {}), type: [brand, fit || sku].filter(Boolean).join(", "), cat: known?.id ?? cat, price, stock, colors: [], added: 20, sold: 0 } });
  }
  const n = (kind) => out.filter((r) => r.kind === kind).length;
  return { rows: out, sections: [...sections.values()], fresh: n("new"), changed: n("changed"), same: n("same"), bad: n("bad") };
}

function review() {
  const { name, rows, head, map, mode } = load;
  const width = Math.max(...rows.slice(0, 40).map((r) => r.length));
  const titles = Array.from({ length: width }, (_, i) => (head >= 0 && rows[head][i] ? rows[head][i] : `Столбец ${i + 1}`));
  const ready = map.name !== undefined && map.price !== undefined;
  const p = ready ? plan() : null;
  const select = (field) => `<label class="field"><span>${FIELDS[field].name}</span><select id="map-${field}" data-do="map" data-field="${field}"><option value="">нет в файле</option>${titles.map((t, i) => `<option value="${i}"${map[field] === i ? " selected" : ""}>${esc(t.slice(0, 40))}</option>`).join("")}</select></label>`;
  const tag = { new: ["new", "новый"], changed: ["", "поменяется"], same: ["same", "без изменений"], bad: ["bad", "пропустим"] };
  const order = { bad: 0, changed: 1, new: 2, same: 3 };
  const go = p ? p.fresh + p.changed : 0;
  return `<h1>Проверьте прайс</h1><section class="panel"><h2>${esc(name)}</h2><p class="soft" style="margin-bottom:16px">${ready ? "Столбцы узнали по заголовкам. Если что-то не так, выберите другой." : "Не поняли, где название и цена. Выберите столбцы сами."}</p><div class="map">${Object.keys(FIELDS).map(select).join("")}</div>
      <div class="picks" style="grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))" role="radiogroup" aria-label="Что сделать">
        <label class="pick"><input type="radio" name="mode" value="add" id="mode-add" data-do="mode"${mode === "add" ? " checked" : ""}><span><b>Обновить и добавить</b>Знакомым артикулам поменяем цену и остаток, новые появятся рядом</span></label>
        <label class="pick"><input type="radio" name="mode" value="replace" id="mode-replace" data-do="mode"${mode === "replace" ? " checked" : ""}><span><b>Заменить весь каталог</b>В магазине останутся только товары из этого файла</span></label></div></section>
    ${p ? `<section class="panel"><div class="verdict">${[["fresh", "новых"], ["changed", "поменяются"], ["same", "без изменений"], ["bad", "пропустим"]].filter(([k]) => p[k]).map(([k, t]) => `<div><b>${p[k]}</b>${t}</div>`).join("") || "<p>В файле нет строк с товарами.</p>"}</div>
      <div class="row" style="margin-bottom:22px"><button class="btn" data-do="apply"${go ? "" : " disabled"}>${go ? `Загрузить ${goods(go)}` : "Менять нечего"}</button><button class="btn ghost" data-do="cancel">Не загружать</button></div>
      <div class="scroll"><table><thead><tr><th>Что будет</th><th>Товар</th><th class="right">Цена</th><th class="right">Остаток</th></tr></thead><tbody>${[...p.rows].sort((a, b) => order[a.kind] - order[b.kind]).slice(0, 80).map((r) => `<tr><td><span class="tag ${tag[r.kind][0]}">${tag[r.kind][1]}</span></td><td><b style="font-weight:500">${esc(r.name)}</b><br><small class="soft num">${esc(r.kind === "bad" ? `${r.sku ? `${r.sku}. ` : ""}${r.why}` : r.sku || "без артикула")}</small></td><td class="right num" style="white-space:nowrap">${r.kind === "bad" ? "" : `${r.kind === "changed" && r.was !== r.price ? `<s class="soft">${tenge(r.was)}</s> ` : ""}${tenge(r.price)}`}</td><td class="right num" style="white-space:nowrap">${r.kind === "bad" ? "" : `${r.kind === "changed" && r.wasStock !== r.stock ? `<s class="soft">${r.wasStock}</s> ` : ""}${r.stock}`}</td></tr>`).join("")}</tbody></table></div>${p.rows.length > 80 ? `<p class="fine">Показаны первые 80 строк из ${p.rows.length}.</p>` : ""}</section>`
      : `<section class="panel scroll"><table><tbody>${rows.slice(0, 8).map((r) => `<tr>${titles.map((_, i) => `<td>${esc(r[i] ?? "")}</td>`).join("")}</tr>`).join("")}</tbody></table><p style="padding-top:18px"><button class="btn small ghost" data-do="cancel">Выбрать другой файл</button></p></section>`}`;
}

function apply() {
  const p = plan();
  state.undo = structuredClone({ custom: state.custom, edits: state.edits });
  if (load.mode === "replace") {
    state.custom = { mode: "replace", products: p.rows.filter((r) => r.product).map((r) => r.product), categories: p.sections };
    state.edits = {};
  } else {
    const own = state.custom ?? { mode: "add", products: [], categories: [] };
    for (const r of p.rows) if (r.kind === "changed") state.edits[r.id] = { ...state.edits[r.id], price: r.price, stock: r.stock, ...(product(r.id).old <= r.price ? { old: undefined } : {}) };
    own.products.push(...p.rows.filter((r) => r.product).map((r) => r.product));
    own.categories.push(...p.sections.filter((s) => !own.categories.some((c) => c.id === s.id)));
    state.custom = own;
  }
  forget();
  state.cart = state.cart.filter((l) => product(l.id));
  const kept = save("catalog");
  const parts = [p.fresh && `${p.fresh} ${plural(p.fresh, "новый товар", "новых товара", "новых товаров")}`, p.changed && `${p.changed} ${plural(p.changed, "обновлённый", "обновлённых", "обновлённых")}`].filter(Boolean);
  done = { text: `Готово: ${parts.join(", ")}`, kept };
  load = null;
  redraw();
  scrollTo(0, 0);
}

/* ---------- готовые прайсы ---------- */

const SAMPLES = {
  ours: () => {
    const jump = { "ОБ-1038": [69500, 20], "ОБ-2126": [32450, 40], "ОБ-3015": [9950, 80], "ОБ-4031": [14500, 25], "ОБ-3081": [46000, 14], "ОБ-9007": [2100, 240] };
    const rows = PRODUCTS.map((p) => [p.sku, p.cat === "detali" ? p.name : `${p.type} «${p.name}»`, ...(jump[p.sku] ?? [p.price, p.stock])]);
    return ["Новые цены.xlsx", [["Артикул", "Наименование", "Цена", "Остаток"], ...rows, ["ОБ-3090", "Доска разделочная «Край», дуб", 12000, 18], ["ОБ-4071", "Плед «Ряд», шерсть 140 × 200", 31000, 9], ["ОБ-1064", "Фонарь «Луч», заряжается от USB-C", 16500, 26], ["ОБ-3095", "Половник «Черпак»", "по запросу", 5]], [14, 46, 12, 12]];
  },
  tools: () => {
    const groups = {
      "Ручной инструмент": [["Молоток слесарный 500 г", "Кремень", 4450, 34], ["Плоскогубцы 180 мм", "Кремень", 3200, 51], ["Ключ разводной 250 мм", "Кремень", 5750, 17], ["Набор отвёрток, 6 штук", "Вершок", 6450, 22], ["Ножовка по дереву 400 мм", "Вершок", 3900, 13], ["Набор ключей 8–19 мм, 8 штук", "Кремень", 13200, 9], ["Стамеска 20 мм", "Вершок", 2600, 0], ["Струбцина 300 мм", "Вершок", 4800, 28]],
      "Электроинструмент": [["Дрель-шуруповёрт 18 В, два аккумулятора", "Мастак", 39500, 12], ["Лобзик 650 Вт", "Мастак", 21500, 7], ["Шлифмашина угловая 125 мм", "Мастак", 19250, 15], ["Перфоратор 800 Вт", "Мастак", 43000, 4], ["Фен строительный 2000 Вт", "Мастак", 13500, 11], ["Аккумулятор 18 В, 4 А·ч", "Мастак", 16000, 26]],
      "Измерения": [["Рулетка 5 м", "Вершок", 1950, 88], ["Уровень 60 см, три глазка", "Вершок", 4350, 31], ["Дальномер лазерный 40 м", "Вершок", 14750, 10], ["Угольник 300 мм", "Вершок", 2150, 42], ["Штангенциркуль 150 мм", "Вершок", 5900, 19]],
      "Крепёж": [["Саморезы 3,5 × 35 мм, 200 штук", "Гайка", 1300, 140], ["Дюбели 6 × 40 мм, 100 штук", "Гайка", 950, 210], ["Болты М8 × 40 мм, 50 штук", "Гайка", 2700, 64], ["Уголок монтажный 50 × 50 мм", "Гайка", 225, 520], ["Анкер 10 × 100 мм", "Гайка", 190, 380]],
      "Малярное": [["Валик 180 мм со сменной шубкой", "Мазок", 1750, 47], ["Кисть плоская 50 мм", "Мазок", 850, 93], ["Лента малярная 48 мм × 50 м", "Мазок", 1200, 120], ["Шпатель 100 мм", "Мазок", 1050, 58], ["Ванночка для краски", "Мазок", 800, 36]],
    };
    const rows = [["Прайс-лист, розница"], ["Код", "Номенклатура", "Производитель", "Группа товаров", "Розница, тг", "Остаток на складе"]];
    let n = 1001;
    for (const [group, list] of Object.entries(groups)) for (const [name, brand, price, stock] of list) rows.push([`${{ Кремень: "KR", Вершок: "VR", Мастак: "MS", Гайка: "GK", Мазок: "MZ" }[brand]}-${n++}`, name, brand, group, price, stock]);
    return ["Инструменты, розница.xlsx", rows, [12, 48, 16, 22, 14, 18]];
  },
};
function sample(id) {
  const [name, rows, widths] = SAMPLES[id]();
  return new File([writeXlsx(rows, widths)], name);
}

/* ---------- нажатия ---------- */

const DO = {
  filter: (el) => { filter = el.dataset.id; redraw(el.id); },
  open: (el) => { opened = opened === Number(el.dataset.no) ? 0 : Number(el.dataset.no); redraw(el.id); },
  shelf: (el) => { shelf = el.dataset.id; shown = 60; redraw(el.id); },
  ending: () => { shelf = "low"; location.hash = "#admin-tovary"; },
  more: () => { shown += 60; $("#goods").innerHTML = goodsTable(tests[shelf]); },
  sample: (el) => take(sample(el.dataset.id)),
  apply,
  cancel: () => { load = null; redraw(); },
  undo: () => {
    Object.assign(state, { custom: null, edits: {} }, state.undo);
    delete state.undo;
    forget();
    save("catalog");
    done = null;
    redraw();
    toast("Вернули, как было до загрузки");
  },
  reset: (el) => {
    if (el.dataset.sure) { reset(); forget(); done = null; redraw(); return toast("Пример снова как новый"); }
    el.dataset.sure = "1";
    el.textContent = "Точно вернуть? Нажмите ещё раз";
  },
  template: () => {
    const rows = [["Артикул", "Наименование", "Цена", "Остаток"], ...catalog().all.map((p) => [p.sku, p.name, p.price, p.stock])];
    const link = document.createElement("a");
    link.href = URL.createObjectURL(writeXlsx(rows, [16, 46, 12, 12]));
    link.download = "Каталог.xlsx";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  },
};
const owner = () => document.body.classList.contains("owner");

document.addEventListener("click", (e) => {
  const el = e.target.closest("button[data-do]");
  if (el && owner()) DO[el.dataset.do]?.(el);
});

document.addEventListener("change", (e) => {
  const el = e.target, what = el.dataset.do;
  if (!owner()) return;
  if (el.id === "file" && el.files[0]) return take(el.files[0]);
  if (what === "status") {
    setStatus(Number(el.dataset.no), el.value);
    toast(`Заказ ${el.dataset.no}: ${stateName(el.value).toLowerCase()}. Покупатель уже видит`);
    return redraw(el.id);
  }
  if (what === "price" || what === "stock") {
    const p = product(el.dataset.id), value = Math.round(toNumber(el.value));
    if (!(value >= (what === "price" ? 1 : 0))) { el.value = p[what]; return toast(what === "price" ? "Цена должна быть числом больше нуля" : "Остаток должен быть числом"); }
    el.value = value;
    if (value === p[what]) return;
    edit(p.id, what === "price" ? { price: value, ...(p.old <= value ? { old: undefined } : {}) } : { stock: value });
    if (what === "stock") el.classList.toggle("low", value < 10);
    return toast(what === "price" ? `«${p.name}»: теперь ${tenge(value)}` : `«${p.name}»: на складе ${value}`);
  }
  if (what === "show") {
    const p = product(el.dataset.id);
    edit(p.id, { hidden: !el.checked });
    return toast(el.checked ? `«${p.name}» снова на витрине` : `«${p.name}» убрали с витрины`);
  }
  if (what === "map") {
    if (el.value === "") delete load.map[el.dataset.field];
    else load.map[el.dataset.field] = Number(el.value);
    return redraw(el.id);
  }
  if (what === "mode") { load.mode = el.value; redraw(el.id); }
});

document.addEventListener("input", (e) => {
  if (!owner() || e.target.id !== "seek") return;
  seek = e.target.value;
  shown = 60;
  $("#goods").innerHTML = goodsTable(tests[shelf]);
});

for (const type of ["dragover", "dragleave", "drop"])
  document.addEventListener(type, (e) => {
    if (!owner() || page !== "prais") return;
    e.preventDefault();
    $("#drop")?.classList.toggle("over", type === "dragover");
    if (type === "drop" && e.dataTransfer.files[0]) take(e.dataTransfer.files[0]);
  });
