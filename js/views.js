// Страницы покупателя. Каждая функция возвращает готовую разметку.
import { COLORS } from "./data.js";
import { SCENES } from "./scenes.js";
import { state, catalog, product, lines, totals, count, WAYS, PAYS, STATUSES, FREE_FROM } from "./store.js";
import { find } from "./find.js";
import { esc, title as tidy, tenge, goods, plural, when, dayName, icons, tile, thumb, picture, photo, heart, toneOf, hasPhoto, colorHex, colorName, badge } from "./ui.js";

const PHOTO_ITEM = "(max-width: 860px) 100vw, 60vw";

/* ---------- главная ---------- */

function hero() {
  const art = (time) => `<picture class="${time === "day" ? "noon" : "dusk"}"><source media="(max-width: 860px)" srcset="img/room-tall-${time}.webp"><img src="img/room-${time}.webp" alt="" ${time === "day" ? 'fetchpriority="high"' : ""}></picture>`;
  return `<section class="hero" id="hero" aria-label="Комната с вещами магазина">
    ${art("day")}${art("night")}
    <div class="hero-text">
      <h1>Вещи, которые чинятся</h1>
      <p>Лампы, колонки и посуда для дома. К&nbsp;каждой можно купить деталь взамен сломанной.</p>
      <div class="row"><a class="btn white" href="#katalog">Смотреть каталог</a><a class="btn ghost" href="#podbor">Подобрать деталь</a></div>
    </div>
    <div id="spots"></div>
    <button class="switch" id="switch" data-act="light" aria-pressed="false"><span>Включить свет</span><i></i></button>
  </section>`;
}

export function categoriesBand() {
  const { categories, products } = catalog();
  const face = { svet: ["kupol", "moloko"], zvuk: ["shaiba", "kobalt"], kuhnya: ["nosik", "stal"], dom: ["rebro", "kobalt"], detali: ["d-shnur", "tomat"] };
  const list = categories.slice(0, 10), two = list.length > 5; // больше пяти разделов встают в два ряда
  return `<section class="cats${two ? " two" : ""}${two && list.length % 2 ? " odd" : ""}" style="--n:${two ? Math.ceil(list.length / 2) : list.length}" aria-label="Разделы">${list
    .map((c) => {
      const own = products.filter((p) => p.cat === c.id);
      const [id, color] = face[c.id] ?? [];
      const p = own.find((x) => x.id === id) ?? own.find(hasPhoto) ?? own[0];
      return `<article class="tile${hasPhoto(p) ? "" : " bare"}" style="--tone:${c.tone}"><a href="#katalog-${esc(c.id)}">${hasPhoto(p) ? picture(p, p.id === id ? color : undefined, "(max-width: 860px) 62vw, 20vw") : ""}
        <div class="tile-name"><h3>${esc(c.name)}</h3><p>${esc(c.note ?? "")}</p></div><div class="tile-price">${goods(own.length)}</div></a></article>`;
    })
    .join("")}</section>`;
}

function popular() {
  const all = catalog().products;
  const top = [...all].filter((p) => p.cat !== "detali" && p.stock > 0).sort((a, b) => (b.sold ?? 0) - (a.sold ?? 0));
  const mixed = [];
  for (const p of top) if (mixed.filter((m) => m.cat === p.cat).length < 3 && mixed.length < 9) mixed.push(p);
  const star = mixed.find((p) => p.id === "brusok") ?? mixed[0];
  const rest = mixed.filter((p) => p !== star).slice(0, 8);
  return `<div class="head"><h2>Чаще всего берут</h2><a class="link" href="#katalog">Весь каталог, ${goods(all.length)}</a></div>
    <section class="wall" aria-label="Популярные товары">${tile(star, { big: hasPhoto(star), color: star.colors?.[1] })}${rest.map((p) => tile(p)).join("")}</section>`;
}

function story() {
  const p = product("nosik");
  if (!p || p.hidden) return "";
  return `<section class="story">
    <figure><img src="img/kitchen.webp" alt="Чайник «Носик», кружки и миски на столе" loading="lazy"></figure>
    <div class="story-text"><h2>Чайник, который ждёт вас</h2>
      <p>«Носик» нагревает воду до выбранной температуры и держит её, пока вы возитесь с кофе. Струя тонкая и ровная, как из лейки.</p>
      <ul class="facts"><li><b>40–100°</b><span>Температура меняется с шагом в один градус</span></li><li><b>30 мин</b><span>Держит воду горячей после кипячения</span></li><li><b>3 450 ₸</b><span>Стоит новая крышка, если старая потерялась</span></li></ul>
      <div class="row"><a class="btn" href="#tovar-nosik">Посмотреть чайник</a><b class="num">${tenge(p.price)}</b></div></div>
  </section>`;
}

function family() {
  const line = SCENES.family;
  if (!line) return "";
  const known = line.spots.filter((s) => product(s.id));
  if (known.length < line.spots.length) return "";
  return `<div class="head"><h2>Всё в одном масштабе</h2><p>Так вещи выглядят рядом. Самая высокая здесь — табурет, 46 сантиметров.</p></div>
    <section class="family" tabindex="0" aria-label="Вещи в одном масштабе"><div class="family-in"><img src="img/family.webp" width="${line.w}" height="${line.h}" alt="" loading="lazy">
    ${line.spots.map((s) => { const p = product(s.id); return `<a href="#tovar-${s.id}" style="left:${s.x * 100}%">${esc(p.name)}<span class="num">${tenge(p.price)}</span></a>`; }).join("")}</div></section>`;
}

const service = () => `<section class="service" aria-label="Условия">
  <div><b>Завтра</b><p>Привезём по Алматы, если заказать до 18:00. В другие города везём от двух до пяти дней.</p></div>
  <div><b>60 дней</b><p>Можно вернуть вещь, если не подошла. Даже если коробка уже открыта.</p></div>
  <div><b>5 лет</b><p>Гарантия на каждую вещь. Когда она кончится, останутся запчасти.</p></div></section>`;

// Владелец загрузил свой прайс вместо примера: на главной уже его товары, а не наши лампы.
function ownHero() {
  const { products, categories } = catalog();
  return `<section class="own"><h1>Магазин из вашего прайса</h1>
    <p>${goods(products.length)}, ${categories.length} ${plural(categories.length, "раздел", "раздела", "разделов")}. Цены и остатки взяты из файла.</p>
    <button class="own-find" data-act="search">${icons.search}<span>Название или артикул</span></button></section>`;
}

export function home() {
  if (!catalog().products.length) return hero() + emptyShop();
  if (state.custom?.mode === "replace") return ownHero() + categoriesBand() + popular() + service();
  return hero() + categoriesBand() + popular() + finder() + story() + family() + service();
}

const emptyShop = () => `<div class="empty"><h2>В каталоге пока пусто</h2><p>Загрузите прайс на стороне владельца, и товары появятся здесь.</p><a class="btn" href="#admin-prais">Загрузить прайс</a></div>`;

/* ---------- подбор детали ---------- */

export const pick = { group: "", id: "", year: 0 };
const GROUPS = { kupol: "лампа", kolokol: "светильник", nosik: "чайник", shaiba: "колонка", trojka: "табурет", luna: "ночник", polden: "часы" };

function fitting() {
  const parts = catalog().products.filter((p) => p.fits);
  const owners = [...new Set(parts.flatMap((p) => p.fits.map((f) => f.id)))].filter((id) => product(id));
  if (!owners.includes(pick.id)) pick.id = owners.includes("kupol") ? "kupol" : owners[0];
  const spans = parts.flatMap((p) => p.fits.filter((f) => f.id === pick.id));
  const from = Math.min(...spans.map((s) => s.from)), to = Math.max(2026, ...spans.map((s) => s.to));
  if (pick.year < from || pick.year > to) pick.year = Math.min(to, Math.max(from, 2025));
  const years = Array.from({ length: to - from + 1 }, (_, i) => to - i);
  const found = parts.filter((p) => p.fits.some((f) => f.id === pick.id && f.from <= pick.year && pick.year <= f.to));
  const others = parts.filter((p) => !found.includes(p) && p.fits.some((f) => f.id === pick.id));
  return { owners, years, found, others };
}

export function finder() {
  if (!catalog().products.some((p) => p.fits)) return "";
  const { owners, years } = fitting();
  const kind = (id) => GROUPS[id] ?? "вещь";
  const kinds = [...new Set(owners.map(kind))];
  const now = kind(pick.id);
  const option = (v, name, on) => `<option value="${esc(v)}"${on ? " selected" : ""}>${esc(name)}</option>`;
  return `<section class="finder" id="finder"><div class="finder-top">
      <p class="say">У меня <select id="pick-kind" data-pick="kind" aria-label="Что за вещь">${kinds.map((k) => option(k, k, k === now)).join("")}</select>
      <select id="pick-id" data-pick="id" aria-label="Модель">${owners.filter((id) => kind(id) === now).map((id) => option(id, `«${product(id).name}»`, id === pick.id)).join("")}</select>
      <span style="white-space:nowrap"><select id="pick-year" data-pick="year" aria-label="Год выпуска">${years.map((y) => option(y, `${y} года`, y === pick.year)).join("")}</select>,</span> нужна деталь</p>
      <div id="finder-note">${finderNote()}</div></div>
    <div class="wall" id="finder-found">${finderFound()}</div></section>`;
}
export function finderNote() {
  const { found, others } = fitting();
  const later = others.map((p) => `«${p.name}» подходит к моделям ${p.fits.filter((f) => f.id === pick.id).map((f) => `${f.from}–${f.to}`).join(", ")} годов`)[0];
  const text = found.length
    ? `${plural(found.length, "Подходит", "Подходят", "Подходят")} ${found.length} ${plural(found.length, "деталь", "детали", "деталей")}.${later ? ` ${later}.` : ""}`
    : `К этому году выпуска деталей пока нет.${later ? ` ${later}.` : ""}`;
  return `<p class="finder-note">${esc(text)}</p>`;
}
export function finderFound() {
  const { found } = fitting();
  const own = product(pick.id);
  const mine = { ...own, type: "Ваша вещь" };
  const color = own.colors?.[0];
  return [tile(mine, { cta: false, color, sizes: "(max-width: 860px) 50vw, 50vw" }), ...found.map((p) => tile(p, { color: p.colors?.includes(color) ? color : p.colors?.[0], sizes: "(max-width: 860px) 50vw, 50vw" }))].join("");
}
export function pickKind(kind) {
  const { owners } = fitting();
  pick.id = owners.find((id) => (GROUPS[id] ?? "вещь") === kind) ?? owners[0];
  pick.year = 0;
}

export const parts = () => `<h1 class="hush">Подбор детали</h1>${finder()}<div class="head"><h2>Все детали</h2><p>Если не помните год выпуска, посмотрите на дно вещи: он напечатан рядом с артикулом.</p></div>
  <section class="wall">${catalog().products.filter((p) => p.fits).map((p) => tile(p)).join("")}</section>`;

/* ---------- каталог ---------- */

export const sieve = { cat: "", q: "", colors: new Set(), stuff: new Set(), brands: new Set(), stock: false, from: null, to: null, sort: "hot", limit: 48 };
export function clearSieve(all = false) {
  sieve.colors.clear();
  sieve.stuff.clear();
  sieve.brands.clear();
  Object.assign(sieve, { stock: false, from: null, to: null, limit: 48 });
  if (all) Object.assign(sieve, { q: "", sort: "hot" });
}

const STUFF = [["стал", "Сталь"], ["дуб", "Дуб"], ["стекл", "Стекло"], ["керамик", "Керамика"], ["фарфор", "Фарфор"], ["алюмин", "Алюминий"], ["пластик", "Пластик"], ["ткан", "Ткань"], ["силикон", "Силикон"], ["бук", "Бук"], ["картон", "Картон"], ["медь", "Медь"], ["хлопок", "Хлопок"]];
const stuffOf = (p) => STUFF.filter(([key]) => (p.material ?? "").toLowerCase().includes(key)).map(([, name]) => name);

const SORTS = {
  hot: ["Популярные", (a, b) => (b.sold ?? 0) - (a.sold ?? 0)],
  cheap: ["Дешевле", (a, b) => a.price - b.price],
  dear: ["Дороже", (a, b) => b.price - a.price],
  new: ["Новинки", (a, b) => (b.added ?? 0) - (a.added ?? 0)],
};

// Отбор без одного из условий нужен, чтобы посчитать, сколько товаров даст каждая галочка.
function pass(p, skip = "") {
  if (skip !== "price" && ((sieve.from !== null && p.price < sieve.from) || (sieve.to !== null && p.price > sieve.to))) return false;
  if (skip !== "colors" && sieve.colors.size && !p.colors?.some((c) => sieve.colors.has(c))) return false;
  if (skip !== "stuff" && sieve.stuff.size && !stuffOf(p).some((s) => sieve.stuff.has(s))) return false;
  if (skip !== "brands" && sieve.brands.size && !sieve.brands.has(p.brand)) return false;
  if (skip !== "stock" && sieve.stock && p.stock <= 0) return false;
  return true;
}

export function picked() {
  const { products, categories } = catalog();
  const hit = sieve.q ? find(sieve.q, { products, categories }) : null;
  let base = hit ? hit.items : products;
  if (sieve.cat) base = base.filter((p) => p.cat === sieve.cat);
  let shown = base.filter((p) => pass(p));
  if (!(hit && sieve.sort === "hot")) shown = [...shown].sort(SORTS[sieve.sort][1]);
  shown = [...shown.filter((p) => p.stock > 0), ...shown.filter((p) => p.stock <= 0)];
  return { base, shown, as: hit?.as ?? "" };
}

const check = (group, value, label, n, on, extra = "") =>
  `<label class="check${n || on ? "" : " none"}"><input type="checkbox" data-sieve="${group}" value="${esc(value)}" id="f-${group}-${esc(value)}"${on ? " checked" : ""}>${extra}<span>${esc(label)}</span><em class="num">${n}</em></label>`;

export function catalogPage() {
  const { categories, products } = catalog();
  if (!products.length) return emptyShop();
  const cat = categories.find((c) => c.id === sieve.cat);
  const { base, shown, as } = picked();
  const title = sieve.q ? `«${esc(sieve.q)}»` : cat ? esc(cat.name) : state.custom?.mode === "replace" ? "Весь каталог" : "Всё для дома";
  const tone = cat ? `--tone:${cat.tone}` : "";
  const prices = base.map((p) => p.price), low = Math.min(...prices, Infinity), high = Math.max(...prices, 0);
  const from = Math.max(low, sieve.from ?? low), to = Math.min(high, sieve.to ?? high);
  const part = (v) => (high > low ? ((v - low) / (high - low)) * 100 : 0);
  const facet = (key, values) => values.map((v) => [v, base.filter((p) => pass(p, key) && (key === "colors" ? p.colors?.includes(v) : key === "stuff" ? stuffOf(p).includes(v) : p.brand === v)).length]);
  const colors = facet("colors", Object.keys(COLORS).filter((c) => base.some((p) => p.colors?.includes(c))));
  const stuff = facet("stuff", STUFF.map(([, n]) => n).filter((n) => base.some((p) => stuffOf(p).includes(n))));
  const brands = facet("brands", [...new Set(base.map((p) => p.brand).filter(Boolean))].slice(0, 14));

  const chips = [
    ...[...sieve.colors].map((c) => ["colors", c, colorName(c)]), ...[...sieve.stuff].map((s) => ["stuff", s, s]), ...[...sieve.brands].map((s) => ["brands", s, s]),
    ...(sieve.from !== null || sieve.to !== null ? [["price", "", `${tenge(from)} – ${tenge(to)}`]] : []), ...(sieve.stock ? [["stock", "", "Есть на складе"]] : []),
  ];

  return `<div class="shop-head" style="${tone}"><h1>${title}<sup class="num">${shown.length}</sup></h1>
      <div class="row"><button class="btn ghost small small-only" data-act="sieve" id="sieve-open">${icons.sieve}Фильтры${chips.length ? `, ${chips.length}` : ""}</button>
      <label class="sort"><span class="soft hide-small">Сначала</span><select id="sort" data-sort aria-label="Порядок">${Object.entries(SORTS).map(([id, [name]]) => `<option value="${id}"${id === sieve.sort ? " selected" : ""}>${name}</option>`).join("")}</select></label></div></div>
    ${as ? `<p class="chips" style="${tone}">Искали «${esc(sieve.q)}», показываем «${esc(as)}»</p>` : ""}
    ${chips.length ? `<div class="chips" style="${tone}">${chips.map(([g, v, n]) => `<button class="chip" data-act="unchip" data-group="${g}" data-value="${esc(v)}">${esc(n)} <span aria-hidden="true">×</span></button>`).join("")}<button class="link" data-act="clear">Сбросить всё</button></div>` : ""}
    <div class="shop"><form class="sieve" id="sieve" aria-label="Фильтры" onsubmit="return false">
      <fieldset><legend>Раздел</legend><a class="check" href="#katalog"${sieve.cat ? "" : ' style="font-weight:550"'}>Все<em class="num">${products.length}</em></a>${categories.map((c) => `<a class="check" href="#katalog-${esc(c.id)}"${c.id === sieve.cat ? ' style="font-weight:550" aria-current="page"' : ""}>${esc(c.name)}<em class="num">${products.filter((p) => p.cat === c.id).length}</em></a>`).join("")}</fieldset>
      ${high > low ? `<fieldset><legend>Цена</legend><div class="range"><i id="range-fill" style="left:calc(${part(from)}% - 10px);right:calc(${100 - part(to)}% - 10px)"></i>
        <input type="range" id="price-from" data-price="from" min="${low}" max="${high}" step="10" value="${from}" aria-label="Цена от"><input type="range" id="price-to" data-price="to" min="${low}" max="${high}" step="10" value="${to}" aria-label="Цена до"></div>
        <p class="range-text num"><span id="text-from">${tenge(from)}</span><span id="text-to">${tenge(to)}</span></p></fieldset>` : ""}
      ${brands.length ? `<fieldset><legend>Марка</legend>${brands.map(([v, n]) => check("brands", v, v, n, sieve.brands.has(v))).join("")}</fieldset>` : ""}
      ${colors.length > 1 ? `<fieldset><legend>Цвет</legend>${colors.map(([v, n]) => check("colors", v, colorName(v), n, sieve.colors.has(v), `<i style="--c:${colorHex(v)}"></i>`)).join("")}</fieldset>` : ""}
      ${stuff.length > 1 ? `<fieldset><legend>Материал</legend>${stuff.map(([v, n]) => check("stuff", v, v, n, sieve.stuff.has(v))).join("")}</fieldset>` : ""}
      <fieldset>${check("stock", "yes", "Есть на складе", base.filter((p) => pass(p, "stock") && p.stock > 0).length, sieve.stock)}</fieldset>
      <button class="btn small-only sieve-done" type="button" data-act="sieve-done">Показать ${goods(shown.length)}</button>
    </form>
    <div>${shown.length ? `<section class="wall" id="wall" aria-label="Товары">${shown.slice(0, sieve.limit).map((p) => tile(p, { color: p.colors?.find((c) => sieve.colors.has(c)) ?? p.colors?.[0], sizes: "(max-width: 1180px) 50vw, 28vw" })).join("")}</section>
      ${shown.length > sieve.limit ? `<p style="padding:32px var(--pad)"><button class="btn ghost" data-act="more">Показать ещё ${Math.min(48, shown.length - sieve.limit)}</button></p>` : ""}`
      : `<div class="empty">${icons.search}<h2>Ничего не нашлось</h2><p>${chips.length ? "С такими фильтрами товаров нет. Уберите один из них." : "Попробуйте другое слово или артикул с ценника."}</p><button class="btn" data-act="clear-all">Показать весь каталог</button></div>`}</div></div>`;
}

/* ---------- товар ---------- */

const tomorrow = (n = 1) => dayName(Date.now() + n * 86400000);

export function itemPage(id, color) {
  const p = product(id);
  if (!p || p.hidden) return `<div class="empty"><h2>Такого товара нет</h2><p>Возможно, его убрали из продажи.</p><a class="btn" href="#katalog">В каталог</a></div>`;
  const { categories, products } = catalog();
  const cat = categories.find((c) => c.id === p.cat);
  const c = p.colors?.includes(color) ? color : p.colors?.[0];
  const gone = p.stock <= 0;
  const spares = products.filter((x) => x.fits?.some((f) => f.id === p.id));
  const owners = p.fits?.map((f) => ({ p: product(f.id), f })).filter((o) => o.p) ?? [];
  const near = products.filter((x) => x.id !== p.id && x.cat !== "detali" && (x.cat === p.cat || x.cat === "dom")).sort((a, b) => (b.cat === p.cat) - (a.cat === p.cat) || (b.sold ?? 0) - (a.sold ?? 0)).slice(0, 4);
  const stock = gone ? ["gone", "Закончился. Привезём через две недели"] : p.stock < 10 ? ["few", `Осталось ${p.stock} ${plural(p.stock, "штука", "штуки", "штук")}. Привезём ${tomorrow()}`] : ["", `Есть на складе. Привезём ${tomorrow()}`];
  const specs = { "Артикул": p.sku, ...(p.brand ? { "Марка": p.brand } : {}), ...(p.size ? { "Размер": `${p.size.w} × ${p.size.d} × ${p.size.h} см` } : {}), ...(p.material ? { "Материал": p.material } : {}), ...p.specs };
  return `<div class="item" style="--tone:${toneOf(p)}">
    <div class="stage" id="stage">${hasPhoto(p) ? `<img id="shot" src="${photo(p, c)}" alt="${esc(p.type)} «${esc(p.name)}», ${colorName(c)}" fetchpriority="high">` : `<p class="bare-sku" aria-hidden="true">${esc(p.sku || p.name)}</p>`}
      ${hasPhoto(p) ? `<div class="stage-tools"><button class="btn white small" data-act="spin" data-id="${esc(p.id)}" id="spin">${icons.spin}<span>Покрутить</span></button></div>` : ""}</div>
    <div class="about" data-id="${esc(p.id)}" data-color="${c ?? ""}">
      <nav class="crumbs" aria-label="Путь"><a href="#katalog">Каталог</a><span aria-hidden="true">/</span><a href="#katalog-${esc(p.cat)}">${esc(cat?.name)}</a></nav>
      <div style="display:flex;justify-content:space-between;gap:16px;align-items:start"><h1>${tidy(p.name)}</h1>${heart(p)}</div>
      <p class="kind">${esc(p.type)}</p>
      <p class="cost num">${p.old ? `<span>${tenge(p.price)}</span><s>${tenge(p.old)}</s><em>−${Math.round((1 - p.price / p.old) * 100)}%</em>` : `<span>${tenge(p.price)}</span>`}</p>
      ${p.colors?.length > 1 ? `<p>Цвет: <span id="hue-name">${colorName(c)}</span></p><div class="hues" role="group" aria-label="Цвет">${p.colors.map((x) => `<button class="hue" style="--c:${colorHex(x)}" data-act="hue" data-color="${x}" aria-pressed="${x === c}" aria-label="${colorName(x)}"></button>`).join("")}</div>` : ""}
      ${gone ? `<div class="buy" style="grid-template-columns:1fr"><button class="btn ghost" data-act="wait">Сообщить, когда появится</button></div>`
        : `<div class="buy" id="buy"><div class="step"><button data-act="qty" data-by="-1" aria-label="Меньше">−</button><output id="qty">1</output><button data-act="qty" data-by="1" aria-label="Больше">+</button></div><button class="btn" data-act="add" id="add">В корзину</button></div>`}
      <p class="stock ${stock[0]}">${stock[1]}</p>
      ${p.text ? `<p class="text">${esc(p.text)}</p>` : ""}
      <dl class="specs">${Object.entries(specs).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      ${owners.length ? `<h2>К чему подходит</h2>${owners.map(({ p: o, f }) => `<div class="part">${thumb(o)}<div><a href="#tovar-${esc(o.id)}">${esc(o.type)} «${esc(o.name)}»</a><p>Выпуск ${f.from}–${f.to} годов</p></div></div>`).join("")}` : ""}
      ${p.size && hasPhoto(p) ? `<h2>Размер рядом с кружкой</h2>${scale(p, c)}` : ""}
      ${spares.length ? `<h2>Детали к этой вещи</h2>${spares.map((s) => `<div class="part" data-id="${esc(s.id)}" data-color="${s.colors?.includes(c) ? c : s.colors?.[0] ?? ""}">${thumb(s, s.colors?.includes(c) ? c : undefined)}<div><a href="#tovar-${esc(s.id)}">${esc(s.name)}</a><p class="num">${esc(s.type)}, ${tenge(s.price)}</p></div><button class="plus" data-act="plus" aria-label="В корзину: ${esc(s.name)}">${icons.plus}</button></div>`).join("")}` : ""}
    </div></div>
    ${near.length ? `<div class="head"><h2>Хорошо смотрятся рядом</h2></div><section class="wall">${near.map((x) => tile(x)).join("")}</section>` : ""}
    ${gone ? "" : `<div class="sticky-buy" id="sticky"><div><b>${esc(p.name)}</b><span class="num">${tenge(p.price)}</span></div><button class="btn small" data-act="add">В корзину</button></div>`}`;
}

// Предмет и кружка высотой 9 см на одной линии, в одном масштабе.
function scale(p) {
  const { w, h } = p.size, mug = 12, gap = 6, wide = w + gap + mug + 16, tall = Math.max(h, 10) + 9;
  const k = 440 / Math.max(wide, tall * 1.5);
  const W = 440, base = tall * k - 26, x0 = (W - (w + gap + mug) * k) / 2 + 14;
  const line = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#8d8e95" stroke-width="1.2"/>`;
  const top = base - h * k;
  return `<div class="scale"><svg viewBox="0 0 ${W} ${tall * k}" role="img" aria-label="Высота ${h} см, ширина ${w} см, рядом кружка высотой 9 см">
    <image href="img/cut-${p.id}.webp" x="${x0}" y="${top}" width="${w * k}" height="${h * k}" preserveAspectRatio="xMidYMax meet"/>
    <image href="img/cut-mug.webp" x="${x0 + (w + gap) * k}" y="${base - 9.1 * k}" width="${mug * k}" height="${9.1 * k}" preserveAspectRatio="xMidYMax meet"/>
    ${line(x0 - 14, top, x0 - 14, base)}${line(x0 - 18, top, x0 - 10, top)}${line(x0 - 18, base, x0 - 10, base)}
    <text x="${x0 - 20}" y="${(top + base) / 2}" text-anchor="middle" transform="rotate(-90 ${x0 - 20} ${(top + base) / 2})">${h} см</text>
    ${line(x0, base + 9, x0 + w * k, base + 9)}${line(x0, base + 5, x0, base + 13)}${line(x0 + w * k, base + 5, x0 + w * k, base + 13)}
    <text x="${x0 + (w * k) / 2}" y="${base + 24}" text-anchor="middle">${w} см</text></svg></div>`;
}

/* ---------- корзина ---------- */

const stepper = (l) => `<div class="step"><button data-act="line-qty" data-by="-1" aria-label="Меньше">−</button><output>${l.qty}</output><button data-act="line-qty" data-by="1" aria-label="Больше"${l.qty >= l.product.stock ? " disabled" : ""}>+</button></div>`;

export function cartPanel() {
  const list = lines(), sum = totals();
  const close = `<button class="icon" data-act="close-all" aria-label="Закрыть корзину">${icons.close}</button>`;
  if (!list.length) return `<header><h2>Корзина</h2>${close}</header><div></div><div class="empty">${icons.bag}<h3>Здесь пока пусто</h3><p>Нажмите плюс на любой плитке, и вещь появится тут.</p><a class="btn" href="#katalog" data-act="close-all">В каталог</a></div>`;
  const left = FREE_FROM - (sum.goods - sum.off);
  return `<header><h2>Корзина</h2>${close}</header>
    <div class="free">${left > 0 ? `До бесплатной доставки ещё <b class="num">${tenge(left)}</b>` : "Доставка будет бесплатной"}<div><i style="width:${Math.min(100, ((sum.goods - sum.off) / FREE_FROM) * 100)}%"></i></div></div>
    <ul>${list.map((l) => `<li class="line" data-id="${esc(l.id)}" data-color="${l.color ?? ""}">${thumb(l.product, l.color || undefined)}<div><div class="line-top"><b><a href="#tovar-${esc(l.id)}" data-act="close-all">${esc(l.product.name)}</a></b><span class="num">${tenge(l.sum)}</span></div><p>${esc(l.product.type)}${l.product.colors?.length > 1 ? `, ${colorName(l.color)}` : ""}</p><div class="line-low">${stepper(l)}<button class="drop" data-act="line-drop">Убрать</button></div></div></li>`).join("")}</ul>
    <div class="cart-low"><p class="sum all num"><span>Итого</span><span>${tenge(sum.goods - sum.off)}</span></p><a class="btn wide" href="#oformlenie" data-act="close-all">Оформить заказ</a></div>`;
}

/* ---------- оформление ---------- */

export const draft = { way: "courier", pay: "card", day: 1, slot: "14–18" };

export function payPage() {
  if (!lines().length) return `<div class="empty">${icons.bag}<h2>Оформлять пока нечего</h2><p>Добавьте что-нибудь в корзину и возвращайтесь.</p><a class="btn" href="#katalog">В каталог</a></div>`;
  const me = state.profile;
  const field = (id, label, extra = "", cls = "") => `<label class="field ${cls}" id="box-${id}"><span>${label}</span><input id="${id}" name="${id}" value="${esc(me[id] ?? "")}" ${extra}></label>`;
  return `<div class="pay"><form class="pay-form" id="pay-form" novalidate><h1>Оформление</h1>
    <section><h2>Кто получит</h2><div class="grid2">${field("name", "Имя и фамилия", 'autocomplete="name"')}${field("phone", "Телефон", 'type="tel" inputmode="tel" autocomplete="tel" placeholder="+7 700 000-00-00"')}${field("email", "Почта, если нужен чек письмом", 'type="email" autocomplete="email"', "wide2")}</div></section>
    <section><h2>Как передать</h2><div class="picks" role="radiogroup" aria-label="Доставка">${Object.entries(WAYS).map(([id, w]) => `<label class="pick"><input type="radio" name="way" value="${id}" id="way-${id}"${draft.way === id ? " checked" : ""}><span><b>${w.name}</b>${w.note}</span><b class="num" id="cost-${id}">${shipText(id)}</b></label>`).join("")}</div><div id="way-more">${wayMore()}</div></section>
    <section><h2>Как заплатить</h2><div class="picks" role="radiogroup" aria-label="Оплата">${Object.entries(PAYS).map(([id, w]) => `<label class="pick"><input type="radio" name="pay" value="${id}" id="pay-${id}"${draft.pay === id ? " checked" : ""}><span><b>${w.name}</b>${w.note}</span></label>`).join("")}</div></section>
    <button class="btn wide" id="pay-go">${payText()}</button><p class="fine">Это пример магазина: заказ появится в кабинете и у владельца, но деньги не спишутся и курьер не приедет.</p></form>
    <aside class="bill" id="bill" aria-label="Ваш заказ">${bill()}</aside></div>`;
}
const shipText = (way) => { const s = totals(way).ship; return s ? tenge(s) : "Бесплатно"; };
export const payText = () => `${draft.pay === "later" ? "Оформить" : "Оплатить"} ${tenge(totals(draft.way).total)}`;

export function wayMore() {
  const me = state.profile;
  if (draft.way === "self") return `<p style="padding-top:16px">Алматы, улица Примерная, 20. Каждый день с 10 до 21.</p>`;
  if (draft.way === "point") return `<div class="grid2" style="padding-top:16px"><label class="field"><span>Город</span><input id="city" name="city" value="${esc(me.city)}" autocomplete="address-level2"></label><label class="field" id="box-address"><span>Улица рядом с пунктом</span><input id="address" name="address" value="${esc(me.address)}"></label></div>`;
  const week = new Intl.DateTimeFormat("ru-RU", { weekday: "short" });
  const days = Array.from({ length: 7 }, (_, i) => { const t = Date.now() + (i + 1) * 86400000; return `<button type="button" class="day" data-act="day" data-day="${i + 1}" aria-pressed="${draft.day === i + 1}"><b>${i === 0 ? "Завтра" : week.format(t)}</b>${dayName(t)}</button>`; }).join("");
  const slots = ["10–14", "14–18", "18–22"].map((s) => `<button type="button" class="day" data-act="slot" data-slot="${s}" aria-pressed="${draft.slot === s}">${s}</button>`).join("");
  return `<div class="grid2" style="padding-top:16px"><label class="field"><span>Город</span><input id="city" name="city" value="${esc(me.city)}" autocomplete="address-level2"></label><label class="field" id="box-address"><span>Улица, дом, квартира</span><input id="address" name="address" value="${esc(me.address)}" autocomplete="street-address"></label></div><div class="days" role="group" aria-label="День">${days}</div><div class="days" role="group" aria-label="Время">${slots}</div>`;
}

export function bill() {
  const list = lines(), sum = totals(draft.way);
  return `<h2>${goods(count())}</h2><ul>${list.map((l) => `<li class="line" data-id="${esc(l.id)}" data-color="${l.color ?? ""}">${thumb(l.product, l.color || undefined)}<div><div class="line-top"><b>${esc(l.product.name)}</b><span class="num">${tenge(l.sum)}</span></div><p>${l.product.colors?.length > 1 ? `${colorName(l.color)}, ` : ""}${l.qty} шт.</p></div></li>`).join("")}</ul>
    <form class="promo" id="promo-form"><input id="promo" name="promo" placeholder="Промокод, например ДОМ10" value="${esc(state.promo)}" aria-label="Промокод"><button class="btn small ghost">Применить</button></form>
    <p class="sum num"><span>Товары</span><span>${tenge(sum.goods)}</span></p>${sum.off ? `<p class="sum num"><span>Скидка по промокоду</span><span>−${tenge(sum.off)}</span></p>` : ""}<p class="sum num"><span>Доставка</span><span>${sum.ship ? tenge(sum.ship) : "Бесплатно"}</span></p><p class="sum all num"><span>Итого</span><span>${tenge(sum.total)}</span></p>`;
}
export const refreshCosts = () => Object.keys(WAYS).forEach((id) => { const el = document.querySelector(`#cost-${id}`); if (el) el.textContent = shipText(id); });

/* ---------- заказ ---------- */

export function orderPage(no) {
  const o = state.orders.find((x) => x.no === no && x.mine);
  if (!o) return `<div class="empty"><h2>Такого заказа нет</h2><p>Проверьте номер или откройте список своих заказов.</p><a class="btn" href="#kabinet">Мои заказы</a></div>`;
  const at = STATUSES.findIndex((s) => s.id === o.status);
  const title = o.status === "off" ? `Заказ ${no} отменён` : o.status === "done" ? `Заказ ${no} у вас` : o.status === "way" ? `Заказ ${no} едет к вам` : o.status === "pack" ? `Собираем заказ ${no}` : `Заказ ${no} принят`;
  const where = o.way === "self" ? "Заберёте из магазина на Лесной, 20" : `${o.city}${o.address ? `, ${o.address}` : ""}`;
  const time = o.way === "courier" && o.day ? `${dayName(o.time + o.day * 86400000)}, с ${o.slot.replace("–", " до ")}` : o.way === "self" ? "Через два часа после заказа" : "Через 1–2 дня";
  return `<section class="track" aria-label="Где заказ"><h1>${title}</h1><p>${o.status === "off" ? "Деньги вернутся на карту за три дня." : STATUSES[at].note + "."}</p>
    ${o.status === "off" ? "" : `<ol class="steps">${STATUSES.map((s, i) => `<li class="${i < at ? "past" : i === at ? "now" : ""}"${i === at ? ' aria-current="step"' : ""}><b>${i <= at ? s.done : s.name}</b><span>${i <= at ? when(o.log.find((l) => l.id === s.id)?.time ?? o.time) : ""}</span></li>`).join("")}</ol>`}</section>
    <div class="order"><section><h2>Что внутри</h2>${o.items.map((i) => { const p = product(i.id); return `<div class="part">${p ? thumb(p, i.color || undefined) : ""}<div>${p ? `<a href="#tovar-${esc(p.id)}">${esc(p.name)}</a><p>${esc(p.type)}${p.colors?.length > 1 ? `, ${colorName(i.color)}` : ""}</p>` : "Товар снят с продажи"}</div><span class="num">${i.qty > 1 ? `${i.qty} × ` : ""}${tenge(i.price)}</span></div>`; }).join("")}
      <div class="row" style="margin-top:26px"><button class="btn" data-act="again" data-no="${no}">Заказать ещё раз</button><a class="btn ghost" href="#kabinet">Все заказы</a></div></section>
    <section><h2>Доставка и оплата</h2><dl class="specs"><div><dt>Получатель</dt><dd>${esc(o.name)}, ${esc(o.phone)}</dd></div><div><dt>Способ</dt><dd>${WAYS[o.way].name}</dd></div><div><dt>Куда</dt><dd>${esc(where)}</dd></div><div><dt>Когда</dt><dd>${esc(time)}</dd></div><div><dt>Оплата</dt><dd>${PAYS[o.pay].name}</dd></div>${o.off ? `<div><dt>Скидка</dt><dd class="num">−${tenge(o.off)}</dd></div>` : ""}<div><dt>Доставка</dt><dd class="num">${o.ship ? tenge(o.ship) : "Бесплатно"}</dd></div><div><dt>Итого</dt><dd class="num"><b>${tenge(o.total)}</b></dd></div></dl>
      <p class="fine">Хотите увидеть, как меняется статус? Откройте <a class="link" href="#admin">сторону владельца</a>, выберите другой статус у заказа ${no} и вернитесь сюда.</p></section></div>`;
}

/* ---------- кабинет и избранное ---------- */

export function cabinet() {
  const mine = state.orders.filter((o) => o.mine);
  const me = state.profile;
  return `<div class="shop-head"><h1>${me.name ? `Здравствуйте, ${esc(me.name.split(" ")[0])}` : "Мой обиход"}</h1></div><div class="cab">
    <section><h2>Заказы</h2><div class="orders">${mine.map((o) => `<a href="#zakaz-${o.no}"><b>Заказ ${o.no}</b><span class="soft">${when(o.time, false)}, <span class="num">${tenge(o.total)}</span></span><span class="pics">${o.items.slice(0, 5).map((i) => (product(i.id) ? thumb(product(i.id), i.color || undefined) : "")).join("")}</span>${badge(o.status)}</a>`).join("")}</div></section>
    <section><h2>Избранное</h2>${favWall() || `<p class="soft">Нажмите на сердечко у товара, и он окажется здесь.</p>`}</section>
    <section><h2>Мои данные</h2><form class="grid2" id="me-form" style="max-width:760px">${[["name", "Имя и фамилия"], ["phone", "Телефон"], ["email", "Почта"], ["address", "Адрес доставки"]].map(([k, n]) => `<label class="field"><span>${n}</span><input id="me-${k}" name="${k}" value="${esc(me[k])}"></label>`).join("")}<button class="btn" style="justify-self:start">Сохранить</button></form></section></div>`;
}
const favWall = () => { const list = state.fav.map(product).filter((p) => p && !p.hidden); return list.length ? `<div class="wall">${list.map((p) => tile(p)).join("")}</div>` : ""; };
export const favourites = () => `<div class="shop-head"><h1>Избранное<sup class="num">${state.fav.filter((id) => product(id)).length}</sup></h1></div>${favWall() || `<div class="empty">${icons.heart}<h2>Пока ничего не выбрано</h2><p>Нажмите на сердечко у товара, и он окажется здесь.</p><a class="btn" href="#katalog">В каталог</a></div>`}`;
