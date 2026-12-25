// Маршруты, шапка, корзина, поиск и все нажатия покупателя.
import { SCENES } from "./scenes.js";
import { state, onChange, catalog, product, count, put, setQty, toggleFav, placeOrder, save, lines, totals } from "./store.js";
import { find, shine } from "./find.js";
import { esc, tenge, goods, icons, toast, thumb, photo, colorName, price } from "./ui.js";
import * as views from "./views.js";

const $ = (q, root = document) => root.querySelector(q);
const $$ = (q, root = document) => [...root.querySelectorAll(q)];
const main = $("#main-content");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- маршруты ---------- */

let route = { name: "", arg: "" };
const read = () => {
  const hash = decodeURIComponent(location.hash.slice(1)) || "glavnaya";
  const at = hash.indexOf("-");
  return at < 0 ? { name: hash, arg: "" } : { name: hash.slice(0, at), arg: hash.slice(at + 1) };
};

const PAGES = {
  glavnaya: { view: () => views.home(), title: "Обиход: вещи для дома", after: startHero },
  katalog: { view: () => views.catalogPage(), title: () => `${catalog().categories.find((c) => c.id === views.sieve.cat)?.name ?? "Каталог"} — Обиход` },
  tovar: { view: (arg) => views.itemPage(arg, chosen[arg]), title: (arg) => `${product(arg)?.name ?? "Товар"} — Обиход`, after: startItem },
  podbor: { view: () => views.parts(), title: "Подбор детали — Обиход" },
  oformlenie: { view: () => views.payPage(), title: "Оформление — Обиход" },
  zakaz: { view: (arg) => views.orderPage(Number(arg)), title: (arg) => `Заказ ${arg} — Обиход` },
  kabinet: { view: () => views.cabinet(), title: "Мои заказы — Обиход" },
  izbrannoe: { view: () => views.favourites(), title: "Избранное — Обиход" },
};
const chosen = {}; // какой цвет выбран у товара
const scrolls = new Map(); // куда вернуться по кнопке «назад»
let desk = null;
let viewer = null;
let pageKey = "";

const closeViewer = () => { viewer?.close(); viewer = null; };

async function paint({ keep = false } = {}) {
  const next = read();
  const key = `${next.name}-${next.arg}`;
  if (next.name === "admin") {
    desk ??= await import("./admin.js");
    closeViewer();
    document.body.classList.add("owner");
    $("#top").hidden = $("#foot").hidden = true;
    drawStrip(true);
    desk.draw(main, next.arg);
    document.title = "Сторона владельца — Обиход";
    if (key !== pageKey) scrollTo(0, 0);
    pageKey = key;
    route = next;
    return;
  }
  if (route.name === "admin" || !$("#top").innerHTML) {
    document.body.classList.remove("owner");
    $("#top").hidden = $("#foot").hidden = false;
    drawStrip(false);
    drawFoot();
  }
  const page = PAGES[next.name] ?? PAGES.glavnaya;
  if (next.name === "katalog" && key !== pageKey) {
    const same = route.name === "katalog";
    views.sieve.cat = catalog().categories.some((c) => c.id === next.arg) ? next.arg : "";
    if (!same) views.clearSieve(!keepQuery);
    else views.clearSieve();
    keepQuery = false;
  }
  closeViewer();
  const top = scrollY;
  route = next;
  main.innerHTML = page.view(next.arg);
  document.title = typeof page.title === "function" ? page.title(next.arg) : page.title;
  drawTop();
  page.after?.(next.arg);
  if (keep || key === pageKey) scrollTo(0, top);
  else scrollTo(0, back ? scrolls.get(key) ?? 0 : 0);
  if (key !== pageKey && pageKey && !back) main.focus({ preventScroll: true });
  back = false;
  pageKey = key;
}
let keepQuery = false;
let back = false;
addEventListener("popstate", () => (back = true));

function go(hash) {
  if (location.hash === hash) paint();
  else location.hash = hash;
}

let growing = null; // плитка, из которой вырастает карточка товара
addEventListener("hashchange", () => {
  scrolls.set(pageKey, lastScroll);
  closeAll();
  const from = growing;
  growing = null;
  if (!document.startViewTransition || calm.matches || document.hidden) return paint();
  const next = read();
  if (from && next.name === "tovar") from.style.viewTransitionName = "shot";
  const change = document.startViewTransition(async () => {
    if (from) from.style.viewTransitionName = "";
    await paint();
    const shot = $("#shot");
    if (from && shot) shot.style.viewTransitionName = "shot";
  });
  change.finished.finally(() => { const shot = $("#shot"); if (shot) shot.style.viewTransitionName = ""; });
});
let lastScroll = 0;
addEventListener("scroll", () => {
  lastScroll = scrollY;
  headTone();
}, { passive: true });

/* ---------- шапка и подвал ---------- */

function drawStrip(owner) {
  $("#strip").innerHTML = owner
    ? `<p><span>Вы на стороне владельца.<span class="wide-only"> Всё, что поменяете, сразу видно в магазине.</span></span><a href="#glavnaya">Вернуться в магазин</a></p>`
    : `<p><span>Это пример<span class="wide-only"> магазина, товары вымышлены</span>.</span><a href="#admin">Посмотреть глазами владельца</a></p>`;
}

function drawTop() {
  const { categories } = catalog();
  const n = count();
  const here = (name, arg = "") => (route.name === name && (route.arg || "") === arg ? ' aria-current="page"' : "");
  $("#top").innerHTML = `<div class="bar">
    <button class="icon small-only" data-act="menu" aria-label="Меню" style="justify-self:start">${icons.menu}</button>
    <a class="logo" href="#glavnaya" aria-label="Обиход, на главную">обиход</a>
    <nav aria-label="Разделы">${categories.slice(0, 7).map((c) => `<a href="#katalog-${esc(c.id)}"${here("katalog", c.id)}>${esc(c.name)}</a>`).join("")}<a class="all" href="#katalog"${here("katalog")}>Весь каталог</a></nav>
    <div class="tools"><button class="find" data-act="search" aria-label="Поиск">${icons.search}<span>Название или артикул</span></button>
      <a class="icon hide-small" href="#izbrannoe" aria-label="Избранное">${icons.heart}</a><a class="icon hide-small" href="#kabinet" aria-label="Мои заказы">${icons.user}</a>
      <button class="icon bag" data-act="cart" aria-label="Корзина${n ? `, ${goods(n)}` : ""}">${icons.bag}${n ? `<b class="num">${n}</b>` : ""}</button></div></div>`;
  fitBar();
  headTone();
}
// Разделы, которым не хватило места в шапке, прячем целиком: вместо них ссылка «Весь каталог»
function fitBar() {
  const nav = $("#top nav");
  if (!nav) return; // на стороне владельца шапки магазина нет
  const links = [...nav.querySelectorAll("a:not(.all)")], all = nav.querySelector(".all");
  links.forEach((a) => (a.hidden = false));
  all.hidden = links.length === catalog().categories.length;
  while (links.length && nav.scrollWidth > nav.clientWidth) {
    links.pop().hidden = true;
    all.hidden = false;
  }
}
addEventListener("resize", fitBar);
document.fonts?.addEventListener("loadingdone", fitBar);

function headTone() {
  const hero = $("#hero");
  $("#top").classList.toggle("lift", Boolean(hero)); // шапка лежит поверх первого экрана и не сдвигает страницу, когда меняет цвет
  $("#top").classList.toggle("over", Boolean(hero) && hero.getBoundingClientRect().bottom > 90);
}

function drawFoot() {
  const { categories } = catalog();
  $("#foot").innerHTML = `<div class="foot"><p class="foot-sign">Лампы, колонки и посуда, к которым всегда можно купить деталь. Магазин вымышленный: он показывает, как может работать ваш.</p>
    <div><h3>Каталог</h3><ul>${categories.slice(0, 6).map((c) => `<li><a href="#katalog-${esc(c.id)}">${esc(c.name)}</a></li>`).join("")}</ul></div>
    <div><h3>Покупателю</h3><ul><li><a href="#kabinet">Мои заказы</a></li><li><a href="#izbrannoe">Избранное</a></li><li><a href="#podbor">Подбор детали</a></li></ul></div>
    <div><h3>Владельцу</h3><ul><li><a href="#admin">Заказы</a></li><li><a href="#admin-tovary">Товары и цены</a></li><li><a href="#admin-prais">Загрузка прайса</a></li></ul></div></div>
    <p class="foot-word" aria-hidden="true">обиход</p>`;
}

/* ---------- первый экран ---------- */

function startHero() {
  const hero = $("#hero");
  if (!hero) return;
  const place = () => {
    const tall = matchMedia("(max-width: 860px)").matches;
    const shot = tall ? SCENES.roomTall : SCENES.room;
    const box = hero.getBoundingClientRect();
    if (!box.width) return;
    // Снимок заполняет экран с обрезкой, поэтому точки пересчитываются вместе с ним.
    const k = Math.max(box.width / shot.w, box.height / shot.h);
    const dx = (box.width - shot.w * k) / 2, dy = (box.height - shot.h * k) / 2;
    const at = (p) => [p.x * shot.w * k + dx, p.y * shot.h * k + dy];
    const low = tall ? 90 : 20;
    $("#spots").innerHTML =
      shot.spots.map((s) => {
        const p = product(s.id);
        const [x, y] = at(s);
        if (!p || p.hidden || x < 24 || x > box.width - 24 || y > box.height - low) return "";
        return `<a class="spot${x > box.width - 130 ? " edge" : ""}" href="#tovar-${s.id}" style="left:${x}px;top:${y}px" aria-label="${esc(p.name)}, ${tenge(p.price)}"><span><b>${esc(p.name)}</b>${tenge(p.price)}</span></a>`;
      }).join("") +
      (shot.lamp ? (() => { const [x, y] = at(shot.lamp); return `<button class="lamp" data-act="light" tabindex="-1" aria-hidden="true" style="left:${x}px;top:${y}px;width:${shot.lamp.w * shot.w * k}px;height:${shot.lamp.h * shot.h * k}px"></button>`; })() : "");
  };
  place();
  heroWatch?.disconnect();
  heroWatch = new ResizeObserver(place);
  heroWatch.observe(hero);
}
let heroWatch = null;

function light() {
  const hero = $("#hero");
  const on = hero.classList.toggle("lit");
  const button = $("#switch");
  button.setAttribute("aria-pressed", on);
  $("span", button).textContent = on ? "Выключить свет" : "Включить свет";
}

/* ---------- товар ---------- */

let seen = null;
function startItem() {
  seen?.disconnect();
  const buy = $("#buy"), bar = $("#sticky");
  if (!buy || !bar) return;
  seen = new IntersectionObserver(([e]) => bar.classList.toggle("on", !e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: "-60px 0px 0px" });
  seen.observe(buy);
}

async function spin(button) {
  const label = $("span", button);
  if (viewer) {
    closeViewer();
    label.textContent = "Покрутить";
    return;
  }
  const id = button.dataset.id, p = product(id), about = $(".about");
  label.textContent = "Открываем…";
  button.disabled = true;
  try {
    const { openViewer } = await import("./viewer.js");
    if (route.name !== "tovar" || route.arg !== id) return;
    viewer = openViewer($("#stage"), { id, color: about.dataset.color, tone: getComputedStyle($("#stage")).getPropertyValue("--tone").trim(), size: p.size });
    label.textContent = "Вернуть снимок";
  } catch {
    label.textContent = "Покрутить";
    toast("3D не загрузилось. Проверьте интернет и нажмите ещё раз");
  }
  button.disabled = false;
}

/* ---------- окна: корзина, поиск, меню ---------- */

let opener = null;
function freeze(on) {
  const root = document.documentElement;
  root.style.paddingRight = on ? `${innerWidth - root.clientWidth}px` : ""; // иначе без полосы прокрутки страница прыгнет вбок
  root.style.overflow = on ? "hidden" : "";
}
function openLayer(id, fill) {
  closeAll();
  $("#toast").classList.remove("on");
  opener = document.activeElement;
  const el = $(id);
  if (fill) el.innerHTML = fill();
  el.hidden = false;
  $("#veil").hidden = false;
  freeze(true);
  (el.querySelector("input") ?? el.querySelector("button"))?.focus({ preventScroll: true });
}
function closeAll() {
  const open = ["#cart", "#search", "#menu"].map((q) => $(q)).filter((el) => !el.hidden);
  open.forEach((el) => (el.hidden = true));
  const sheet = $("#sieve.on");
  sheet?.classList.remove("on");
  $("#veil").hidden = true;
  freeze(false);
  if (open.length || sheet) opener?.focus?.({ preventScroll: true });
}
addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeAll();
  if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) { e.preventDefault(); openSearch(); }
  if (e.key === "Tab") {
    const layer = $$(".cart, .search, .menu").find((el) => !el.hidden);
    if (!layer) return;
    const all = $$("a[href], button:not([disabled]), input", layer).filter((el) => el.offsetParent !== null);
    const first = all[0], last = all.at(-1);
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

const menuView = () => `<div class="bar"><button class="icon" data-act="close-all" aria-label="Закрыть меню" style="justify-self:start">${icons.close}</button><a class="logo" href="#glavnaya">обиход</a><span></span></div>
  <ul>${catalog().categories.map((c) => `<li><a href="#katalog-${esc(c.id)}">${esc(c.name)}<span class="soft num" style="font-size:18px;letter-spacing:0">${catalog().products.filter((p) => p.cat === c.id).length}</span></a></li>`).join("")}
  <li class="lesser"><a href="#podbor">Подбор детали</a></li><li class="lesser"><a href="#izbrannoe">Избранное</a></li><li class="lesser"><a href="#kabinet">Мои заказы</a></li><li class="lesser"><a href="#admin">Сторона владельца</a></li></ul>`;

let marked = -1;
const openSearch = () => {
  openLayer("#search", () => `<form class="search-line" id="search-form" role="search">${icons.search.replace("<svg", '<svg width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"')}<input id="q" name="q" type="text" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="Лампа, чайник или артикул" aria-label="Поиск по товарам"><button class="icon" type="button" data-act="close-all" aria-label="Закрыть поиск">${icons.close}</button></form><div class="search-body" id="found">${hints()}</div>`);
  marked = -1;
};
function hints() {
  const all = catalog().products;
  const own = all.some((p) => p.id === "nosik");
  const list = own ? ["лампа", "чайник", "колонка", "кружки", "1038", "yfcnjkmyfz kfvgf"] : [...new Set(all.map((p) => p.brand || p.name.split(" ")[0]))].slice(0, 5).concat(all[0]?.sku ? [all[0].sku] : []);
  return `<p class="soft">Попробуйте название, артикул с ценника или слово с опечаткой</p><div class="hints">${list.map((w) => `<button class="hint" data-act="hint" data-word="${esc(w)}">${esc(w)}</button>`).join("")}</div>`;
}
function drawFound(q) {
  const box = $("#found");
  marked = -1;
  if (!q.trim()) return (box.innerHTML = hints());
  const { items, as } = find(q, catalog());
  if (!items.length) return (box.innerHTML = `<p>По запросу «${esc(q)}» ничего нет. Проверьте артикул или напишите одно слово.</p>${hints()}`);
  const word = as || q;
  box.innerHTML = `${as ? `<p class="soft">Показываем «${esc(as)}»</p>` : ""}<div class="found">${items.slice(0, 8).map((p) => `<a href="#tovar-${esc(p.id)}">${thumb(p)}<span><b>${shine(p.name, word)}</b><small>${shine(p.type || p.brand || "", word)}</small>${p.sku && !p.type?.includes(p.sku) ? `<small class="num">${shine(p.sku, word)}</small>` : ""}</span><span class="num">${price(p)}</span></a>`).join("")}</div>
    ${items.length > 8 ? `<p><button class="btn small" data-act="all-found">Показать все, ${items.length}</button></p>` : ""}`;
}
function showAll(q) {
  Object.assign(views.sieve, { q, cat: "" });
  views.clearSieve();
  views.sieve.sort = "hot";
  keepQuery = true;
  if (read().name === "katalog" && !read().arg) { closeAll(); pageKey = "katalog-"; paint(); scrollTo(0, 0); }
  else go("#katalog");
}

/* ---------- нажатия ---------- */

const holder = (el) => el.closest("[data-id]")?.dataset ?? {};
function added(name, n) {
  if (!n) return toast("Больше на складе нет");
  toast(`«${name}» в корзине`);
  const badge = $(".bag b");
  badge?.classList.add("pop");
}

const ACTS = {
  skip: (e) => { e.preventDefault(); main.focus(); },
  "close-all": closeAll,
  menu: () => openLayer("#menu", menuView),
  cart: () => openLayer("#cart", views.cartPanel),
  search: openSearch,
  light,
  hint: (e, el) => { const q = $("#q"); q.value = el.dataset.word; drawFound(q.value); q.focus(); },
  "all-found": () => showAll($("#q").value),
  fav: (e, el) => {
    const on = toggleFav(el.dataset.id);
    $$(`.heart[data-id="${CSS.escape(el.dataset.id)}"]`).forEach((b) => b.setAttribute("aria-pressed", on));
    toast(on ? "Сохранили в избранном" : "Убрали из избранного");
  },
  open: (e, el) => {
    const { id, color } = holder(el);
    if (color) chosen[id] = color;
    growing = $("img", el);
  },
  dot: (e, el) => {
    const tile = el.closest(".tile"), p = product(tile.dataset.id), color = el.dataset.color;
    tile.dataset.color = chosen[p.id] = color;
    $$(".dot", tile).forEach((d) => d.setAttribute("aria-pressed", d === el));
    const img = $("a img", tile);
    img.srcset = `${photo(p, color, true)} 560w, ${photo(p, color)} 1100w`;
    img.src = photo(p, color, true);
  },
  plus: (e, el) => {
    const { id, color } = holder(el), p = product(id);
    const n = put(id, color ?? "", 1);
    added(p.name, n);
    if (!n) return;
    el.classList.add("ok");
    el.innerHTML = icons.check;
    setTimeout(() => { el.classList.remove("ok"); el.innerHTML = icons.plus; }, 1400);
  },
  hue: (e, el) => {
    const about = el.closest(".about"), p = product(about.dataset.id), color = el.dataset.color;
    about.dataset.color = chosen[p.id] = color;
    $$(".hue", about).forEach((b) => b.setAttribute("aria-pressed", b === el));
    $("#hue-name").textContent = colorName(color);
    const next = new Image();
    next.src = photo(p, color);
    const swap = () => { const shot = $("#shot"); if (shot && about.dataset.color === color) shot.src = next.src; };
    next.decode().then(swap, swap);
    viewer?.color(color);
  },
  qty: (e, el) => {
    const out = $("#qty"), p = product($(".about").dataset.id);
    out.textContent = Math.max(1, Math.min(p.stock, Number(out.textContent) + Number(el.dataset.by)));
  },
  add: () => {
    const { id, color } = $(".about").dataset, p = product(id);
    const n = put(id, color ?? "", Number($("#qty")?.textContent ?? 1));
    if (!n) return toast("Больше на складе нет");
    openLayer("#cart", views.cartPanel);
  },
  wait: (e, el) => { el.textContent = "Напомним, когда привезут"; el.disabled = true; },
  spin: (e, el) => spin(el),
  "line-qty": (e, el) => {
    const { id, color } = holder(el), line = state.cart.find((l) => l.id === id && l.color === color);
    if (line) setQty(id, color, line.qty + Number(el.dataset.by));
  },
  "line-drop": (e, el) => { const { id, color } = holder(el); setQty(id, color, 0); },
  sieve: () => { opener = document.activeElement; $("#sieve").classList.add("on"); $("#veil").hidden = false; freeze(true); },
  "sieve-done": closeAll,
  clear: () => { views.clearSieve(); paint({ keep: true }); },
  "clear-all": () => { views.clearSieve(true); views.sieve.cat = ""; go("#katalog"); },
  more: () => { views.sieve.limit += 48; paint({ keep: true }); },
  unchip: (e, el) => {
    const { group, value } = el.dataset;
    if (group === "price") views.sieve.from = views.sieve.to = null;
    else if (group === "stock") views.sieve.stock = false;
    else views.sieve[group].delete(value);
    paint({ keep: true });
  },
  day: (e, el) => { keepForm(); views.draft.day = Number(el.dataset.day); $("#way-more").innerHTML = views.wayMore(); },
  slot: (e, el) => { keepForm(); views.draft.slot = el.dataset.slot; $("#way-more").innerHTML = views.wayMore(); },
  again: (e, el) => {
    const order = state.orders.find((o) => o.no === Number(el.dataset.no));
    const n = order.items.reduce((sum, i) => sum + (product(i.id) ? put(i.id, i.color, i.qty) : 0), 0);
    n ? openLayer("#cart", views.cartPanel) : toast("Этих вещей сейчас нет на складе");
  },
};

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || document.body.classList.contains("owner")) return;
  ACTS[el.dataset.act]?.(e, el);
});

/* ---------- поля ---------- */

function keepForm() {
  for (const id of ["name", "phone", "email", "city", "address"]) { const el = $(`#${id}`); if (el) state.profile[id] = el.value.trim(); }
}

function phoneMask(input) {
  let d = input.value.replace(/\D/g, "");
  if (!d) return;
  if (d[0] === "8" || d[0] === "7") d = d.slice(1);
  d = d.slice(0, 10);
  const parts = [d.slice(0, 3), d.slice(3, 6), d.slice(6, 8), d.slice(8, 10)];
  input.value = `+7${parts[0] ? ` ${parts[0]}` : ""}${parts[1] ? ` ${parts[1]}` : ""}${parts[2] ? `-${parts[2]}` : ""}${parts[3] ? `-${parts[3]}` : ""}`;
}

document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.id === "q") return drawFound(el.value);
  if (el.id === "phone" && !e.inputType?.startsWith("delete")) phoneMask(el);
  if (el.closest(".field.bad")) { const box = el.closest(".field"); box.classList.remove("bad"); $("small", box)?.remove(); el.removeAttribute("aria-invalid"); }
  if (el.dataset.price) {
    const from = $("#price-from"), to = $("#price-to");
    if (el === from && +from.value > +to.value) from.value = to.value;
    if (el === to && +to.value < +from.value) to.value = from.value;
    const low = +from.min, high = +from.max, part = (v) => ((v - low) / (high - low)) * 100;
    $("#range-fill").style.left = `calc(${part(+from.value)}% - 10px)`;
    $("#range-fill").style.right = `calc(${100 - part(+to.value)}% - 10px)`;
    $("#text-from").textContent = tenge(+from.value);
    $("#text-to").textContent = tenge(+to.value);
  }
});

document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset.price) {
    const from = $("#price-from"), to = $("#price-to");
    views.sieve.from = +from.value <= +from.min ? null : +from.value;
    views.sieve.to = +to.value >= +to.max - 9 ? null : +to.value;
    redrawCatalog(el.id);
  } else if (el.dataset.sieve) {
    const group = el.dataset.sieve;
    if (group === "stock") views.sieve.stock = el.checked;
    else el.checked ? views.sieve[group].add(el.value) : views.sieve[group].delete(el.value);
    views.sieve.limit = 48;
    redrawCatalog(el.id);
  } else if (el.dataset.sort !== undefined) {
    views.sieve.sort = el.value;
    redrawCatalog(el.id);
  } else if (el.dataset.pick) {
    if (el.dataset.pick === "kind") views.pickKind(el.value);
    if (el.dataset.pick === "id") views.pick.id = el.value;
    if (el.dataset.pick === "year") views.pick.year = Number(el.value);
    $("#finder").outerHTML = views.finder();
    $(`#${el.id}`)?.focus({ preventScroll: true });
  } else if (el.name === "way") {
    keepForm();
    views.draft.way = el.value;
    $("#way-more").innerHTML = views.wayMore();
    drawBill();
  } else if (el.name === "pay") {
    views.draft.pay = el.value;
    $("#pay-go").textContent = views.payText();
  } else if (el.closest("#pay-form")) {
    keepForm(); // страницу обновили — вписанное осталось
    save("profile");
  }
});

// Каталог перерисовывается целиком, но палец и фокус остаются там же, где были.
function redrawCatalog(id) {
  const sheet = $("#sieve.on");
  const inner = $("#sieve")?.scrollTop ?? 0;
  paint({ keep: true });
  if (sheet) $("#sieve").classList.add("on");
  if ($("#sieve")) $("#sieve").scrollTop = inner;
  document.getElementById(id)?.focus({ preventScroll: true });
}

function drawBill() {
  if (!$("#bill")) return;
  $("#bill").innerHTML = views.bill();
  $("#pay-go").textContent = views.payText();
  views.refreshCosts();
}

document.addEventListener("submit", (e) => {
  if (e.target.id === "search-form") {
    e.preventDefault();
    const items = $$("#found a");
    if (marked >= 0 && items[marked]) return items[marked].click();
    const q = $("#q").value.trim();
    if (!q) return;
    const { items: found, sku } = find(q, catalog());
    if (found.length === 1 || (sku && found.length)) go(`#tovar-${found[0].id}`);
    else showAll(q);
  }
  if (e.target.id === "promo-form") {
    e.preventDefault();
    const code = $("#promo").value.trim().toUpperCase();
    state.promo = code === "ДОМ10" ? code : "";
    save("promo");
    drawBill();
    toast(state.promo ? `Скидка ${tenge(totals(views.draft.way).off)}` : code ? "Такого промокода нет. Попробуйте ДОМ10" : "Впишите промокод");
  }
  if (e.target.id === "me-form") {
    e.preventDefault();
    for (const [k, v] of new FormData(e.target)) state.profile[k] = v.trim();
    save("profile");
    toast("Сохранили");
    paint({ keep: true });
  }
  if (e.target.id === "pay-form") {
    e.preventDefault();
    pay(new FormData(e.target));
  }
});

addEventListener("keydown", (e) => {
  if ($("#search").hidden || !["ArrowDown", "ArrowUp"].includes(e.key)) return;
  const items = $$("#found a");
  if (!items.length) return;
  e.preventDefault();
  marked = (marked + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
  items.forEach((a, i) => a.classList.toggle("on", i === marked));
  items[marked].scrollIntoView({ block: "nearest" });
});

function pay(data) {
  const get = (k) => String(data.get(k) ?? "").trim();
  const wrong = [];
  if (get("name").length < 2) wrong.push(["name", "Напишите, кто получит заказ"]);
  if (get("phone").replace(/\D/g, "").length !== 11) wrong.push(["phone", "Нужен номер из 11 цифр, чтобы курьер дозвонился"]);
  if (get("email") && !/^\S+@\S+\.\S+$/.test(get("email"))) wrong.push(["email", "Похоже, в адресе почты ошибка"]);
  if (views.draft.way !== "self" && get("address").length < 4) wrong.push(["address", views.draft.way === "point" ? "Напишите улицу, и мы подберём пункт рядом" : "Напишите улицу, дом и квартиру"]);
  $$(".field.bad").forEach((b) => { b.classList.remove("bad"); $("small", b)?.remove(); });
  if (wrong.length) {
    for (const [id, text] of wrong) {
      const box = $(`#box-${id}`), input = $("input", box);
      box.classList.add("bad");
      box.insertAdjacentHTML("beforeend", `<small id="err-${id}">${text}</small>`);
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", `err-${id}`);
    }
    const first = $(`#${wrong[0][0]}`);
    first.focus({ preventScroll: true });
    first.scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" });
    return;
  }
  const order = placeOrder({ name: get("name"), phone: get("phone"), email: get("email"), city: get("city") || state.profile.city, address: get("address"), way: views.draft.way, pay: views.draft.pay, day: views.draft.day, slot: views.draft.slot });
  go(`#zakaz-${order.no}`);
  toast(`Заказ ${order.no} принят`);
}

/* ---------- изменения состояния ---------- */

onChange((why) => {
  if (document.body.classList.contains("owner")) {
    if (why === "other-tab") paint({ keep: true });
    return;
  }
  drawTop();
  if (!$("#cart").hidden) $("#cart").innerHTML = views.cartPanel();
  if (route.name === "oformlenie" && why === "cart") lines().length ? drawBill() : paint({ keep: true });
  if (why === "other-tab" || (why === "fav" && ["izbrannoe", "kabinet"].includes(route.name))) paint({ keep: true });
});

paint();
