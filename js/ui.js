// Мелочи, из которых собраны страницы: цены, склонения, значки, плитка товара.
import { COLORS } from "./data.js";
import { state, catalog, STATUSES, CANCELLED } from "./store.js";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const tenge = (n) => `${Math.round(n).toLocaleString("ru-RU")}\u00a0₸`;
export const plural = (n, one, few, many) => {
  const a = Math.abs(n) % 100, b = a % 10;
  return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many;
};
export const goods = (n) => `${n}\u00a0${plural(n, "товар", "товара", "товаров")}`;

const day = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" });
const clock = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" });
const midnight = (t) => new Date(t).setHours(0, 0, 0, 0);
export const when = (time, withClock = true) => {
  const ago = Math.round((midnight(Date.now()) - midnight(time)) / 86400000);
  const name = ago === 0 ? "сегодня" : ago === 1 ? "вчера" : day.format(time);
  return withClock ? `${name}, ${clock.format(time)}` : name;
};
export const dayName = (time) => day.format(time);

const svg = (d, box = 24) => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true">${d}</svg>`;
export const icons = {
  search: svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>'),
  heart: svg('<path d="M12 20.2S3.6 15.4 3.6 9.3A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.4 2.7c0 6.1-8.4 10.9-8.4 10.9z"/>'),
  user: svg('<circle cx="12" cy="8" r="4.2"/><path d="M4 20.6c.9-4 4-6 8-6s7.1 2 8 6"/>'),
  bag: svg('<path d="M5 8.2h14l1 12.3H4z"/><path d="M8.7 10.8V7.2a3.3 3.3 0 0 1 6.6 0v3.6"/>'),
  menu: svg('<path d="M3.5 8h17M3.5 16h17"/>'),
  close: svg('<path d="m5.5 5.5 13 13m0-13-13 13"/>'),
  plus: svg('<path d="M12 4.5v15M4.5 12h15"/>'),
  check: svg('<path d="m4.8 12.6 4.7 4.7L19.5 7"/>'),
  spin: svg('<path d="M20.5 12c0 2-3.8 3.7-8.5 3.7S3.5 14 3.5 12 7.3 8.3 12 8.3c2 0 3.8.3 5.3.8"/><path d="m17.9 5.6.3 3.9-3.9.6"/>'),
  sieve: svg('<path d="M3.5 7h17M7 12h10M10.2 17h3.6"/>'),
  file: svg('<path d="M13.5 3H6.2v18h11.6V7.3z"/><path d="M13.3 3.2v4.3h4.4M12 11.5v6m-2.5-2.4 2.5 2.5 2.5-2.5"/>'),
  back: svg('<path d="M14.5 5.5 8 12l6.5 6.5"/>'),
};

// Число не отрывается от единицы: «60 см» не разъедется на две строки, даже если прайс чужой.
export const title = (s) => esc(s).replace(/(\d) (?=(мм|см|м|г|кг|мл|л|В|Вт|А·ч|шт|штук|штуки)(?![а-яё]))/gi, "$1\u00a0");

export const colorName = (id) => COLORS[id]?.name ?? "";
export const colorHex = (id) => COLORS[id]?.hex ?? "#ccc";
export const toneOf = (p) => catalog().categories.find((c) => c.id === p.cat)?.tone ?? "#dcd8ce";
export const hasPhoto = (p) => Boolean(p.colors?.length);
export const photo = (p, color, small = false) => `img/${p.id}-${color ?? p.colors[0]}${small ? "-s" : ""}.webp`;

export const picture = (p, color, sizes, eager = false) =>
  `<img src="${photo(p, color, true)}" srcset="${photo(p, color, true)} 560w, ${photo(p, color)} 1100w" sizes="${sizes}" alt="" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
export const thumb = (p, color) =>
  hasPhoto(p)
    ? `<img class="thumb" style="--tone:${toneOf(p)}" src="${photo(p, color, true)}" alt="" loading="lazy">`
    : `<span class="thumb letter" style="--tone:${toneOf(p)}" aria-hidden="true">${esc(p.name[0])}</span>`;

export const price = (p) =>
  p.old ? `<span class="less">${tenge(p.price)}</span> <s>${tenge(p.old)}</s>` : tenge(p.price);

export const heart = (p) => {
  const on = state.fav.includes(p.id);
  return `<button class="icon heart" data-act="fav" data-id="${esc(p.id)}" aria-pressed="${on}" aria-label="${on ? "Убрать из избранного" : "В избранное"}: ${esc(p.name)}">${icons.heart}</button>`;
};

export function tile(p, { big = false, color = p.colors?.[0], cta = true, sizes = "(max-width: 860px) 50vw, 25vw", eager = false } = {}) {
  const gone = p.stock <= 0;
  const view = hasPhoto(p) ? picture(p, color, big ? "(max-width: 860px) 100vw, 50vw" : sizes, eager) : "";
  const dots = p.colors?.length > 1 && cta
    ? `<div class="dots" role="group" aria-label="Цвет">${p.colors.map((c) => `<button class="dot" style="--c:${colorHex(c)}" data-act="dot" data-color="${c}" aria-pressed="${c === color}" aria-label="${colorName(c)}"></button>`).join("")}</div>`
    : "";
  return `<article class="tile${big ? " big" : ""}${gone ? " gone" : ""}${hasPhoto(p) ? "" : " bare"}" data-id="${esc(p.id)}" data-color="${color ?? ""}" style="--tone:${toneOf(p)}">
    <a href="#tovar-${esc(p.id)}" data-act="open">${view}
      <div class="tile-name"><h3>${title(p.name)}</h3><p>${esc(p.type)}</p></div>
      <div class="tile-price num">${gone ? "Скоро привезём" : price(p)}</div>
    </a>
    ${heart(p)}${dots}
    ${cta && !gone ? `<button class="plus" data-act="plus" aria-label="В корзину: ${esc(p.name)}">${icons.plus}</button>` : ""}
  </article>`;
}

export const stateName = (id) => (STATUSES.find((s) => s.id === id) ?? CANCELLED).name;
export const badge = (id) => `<span class="state ${id}">${stateName(id)}</span>`;

let timer = 0;
export function toast(text) {
  const box = document.querySelector("#toast");
  box.textContent = text;
  box.classList.add("on");
  clearTimeout(timer);
  timer = setTimeout(() => box.classList.remove("on"), 2800);
}
