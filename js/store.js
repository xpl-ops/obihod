// Состояние магазина: корзина, избранное, заказы, правки владельца.
// В примере всё живёт в браузере посетителя; в настоящем магазине здесь были бы запросы к серверу.
import { PRODUCTS, CATEGORIES } from "./data.js";

const KEY = "obihod-2";

export const STATUSES = [
  { id: "new", name: "Принят", done: "Заказ принят", note: "Проверяем, что всё есть на складе" },
  { id: "pack", name: "Собираем", done: "Собран", note: "Складываем и упаковываем" },
  { id: "way", name: "В пути", done: "Передан в доставку", note: "Курьер уже везёт" },
  { id: "done", name: "Получен", done: "Вы получили заказ", note: "Спасибо, что выбрали нас" },
];
export const CANCELLED = { id: "off", name: "Отменён" };

const DAY = 86400000;
const at = (daysAgo, hours, minutes) => {
  const d = new Date();
  d.setHours(hours, minutes, 0, 0);
  return d.getTime() - daysAgo * DAY;
};

// Выдуманные заказы, чтобы админка открывалась не пустой. mine — их видит покупатель в кабинете.
function sampleOrders() {
  const people = ["Ольга Р.", "Денис К.", "Марат А.", "Ирина Л.", "Софья Т.", "Павел Н.", "Алия С.", "Роман В.", "Екатерина М.", "Тимур Б.", "Юлия Ш.", "Антон Г."];
  const sets = [
    [["para", "kobalt", 2]], [["kupol", "tomat", 1], ["d-lampa", "moloko", 1]], [["shaiba", "tomat", 1]], [["nosik", "stal", 1], ["stopka", "nabor", 1]],
    [["rebro", "moloko", 1]], [["brusok", "grafit", 1]], [["trojka", "dub", 2]], [["polden", "moloko", 1], ["luna", "dub", 1]], [["rosa", "zelen", 1]],
    [["kolokol", "bor", 2]], [["d-kryshka", "stal", 1]], [["etazhi", "nabor", 2]], [["d-shnur", "grafit", 1]], [["luna", "dub", 1]],
  ];
  const perDay = [3, 5, 4, 5, 3, 4, 6, 4, 3, 5, 4, 5, 3, 2];
  const statuses = ["new", "new", "pack", "pack", "pack", "way", "way", "way", "way", "way"];
  const plan = perDay.flatMap((n, days) => Array.from({ length: n }, (_, k) => [days, 20 - Math.floor((k * 11) / n), (k * 23 + days * 17) % 60]));
  return plan.map(([days, h, m], i) => {
    const status = statuses[i] ?? (i === 17 || i === 38 ? "off" : "done");
    const items = sets[(i * 5 + 1) % sets.length].map(([id, color, qty]) => ({ id, color, qty, price: PRODUCTS.find((p) => p.id === id).price }));
    const time = Math.min(at(days, h, m), Date.now() - (i + 1) * 600000);
    return makeOrder({ no: 10480 - i, time, items, status, name: people[(i * 7) % people.length], phone: `+7 ••• •••-${String(10 + ((i * 37) % 89))}-${String(10 + ((i * 53) % 89))}`, way: ["courier", "point", "courier", "self"][i % 4], pay: ["card", "sbp", "later"][i % 3], mine: i === 6 || i === 31 });
  });
}

function makeOrder({ no, time, items, status, ...rest }) {
  const goods = items.reduce((n, i) => n + i.price * i.qty, 0);
  const off = rest.off ?? 0;
  const ship = deliveryPrice(rest.way, goods - off);
  const reached = STATUSES.findIndex((s) => s.id === status);
  const log = STATUSES.slice(0, reached + 1).map((s, i) => ({ id: s.id, time: Math.min(time + i * 9.4 * 3600000, Date.now() - (reached - i) * 60000) }));
  return { no, time, items, status, log: log.length ? log : [{ id: "new", time }], off, ship, total: goods - off + ship, address: "", city: "Москва", ...rest };
}

export const FREE_FROM = 5000;
export const WAYS = {
  courier: { name: "Курьером", note: "Завтра или в другой день", price: 390 },
  point: { name: "В пункт выдачи", note: "Через 1–2 дня, хранят неделю", price: 190 },
  self: { name: "Забрать из магазина", note: "Сегодня через два часа", price: 0 },
};
export const PAYS = {
  card: { name: "Картой на сайте", note: "Мир, Visa, Mastercard" },
  sbp: { name: "Через СБП", note: "По QR-коду из приложения банка" },
  later: { name: "При получении", note: "Картой или наличными" },
};
export const deliveryPrice = (way, sum) => (sum >= FREE_FROM ? 0 : WAYS[way]?.price ?? 0);

const fresh = () => ({
  cart: [],
  fav: [],
  orders: sampleOrders(),
  edits: {},
  custom: null,
  profile: { name: "", phone: "", email: "", city: "Москва", address: "" },
  promo: "",
  next: 10481,
});

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export const state = Object.assign(fresh(), read());
const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);

// Вернёт false, если хранилище закрыто или переполнено: тогда магазин помнит всё до закрытия вкладки.
export function save(reason = "") {
  let kept = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    kept = false;
  }
  listeners.forEach((fn) => fn(reason));
  return kept;
}

// Владелец меняет статус в одной вкладке, покупатель видит это в другой.
addEventListener("storage", (e) => {
  if (e.key !== KEY) return;
  Object.assign(state, fresh(), read());
  forget();
  listeners.forEach((fn) => fn("other-tab"));
});

export function reset() {
  delete state.undo;
  Object.assign(state, fresh());
  forget();
  save("reset");
}

/* ---------- каталог ---------- */

let shelf = null;
export function forget() {
  shelf = null;
}
export function catalog() {
  if (shelf) return shelf;
  const own = state.custom;
  const base = own?.mode === "replace" ? [] : PRODUCTS;
  const all = [...base, ...(own?.products ?? [])].map((p) => ({ ...p, ...state.edits[p.id] }));
  const names = new Map((own?.mode === "replace" ? [] : CATEGORIES).map((c) => [c.id, c]));
  for (const c of own?.categories ?? []) names.set(c.id, c);
  const used = new Set(all.filter((p) => !p.hidden).map((p) => p.cat));
  shelf = {
    all,
    products: all.filter((p) => !p.hidden),
    categories: [...names.values()].filter((c) => used.has(c.id)),
    byId: Object.fromEntries(all.map((p) => [p.id, p])),
  };
  return shelf;
}
export const product = (id) => catalog().byId[id];

export function edit(id, change) {
  state.edits[id] = { ...state.edits[id], ...change };
  forget();
  save("catalog");
}

/* ---------- корзина ---------- */

export const lines = () =>
  state.cart.flatMap((line) => {
    const p = product(line.id);
    return p ? [{ ...line, product: p, sum: p.price * line.qty }] : [];
  });
export const count = () => lines().reduce((n, l) => n + l.qty, 0);
export function totals(way = "courier") {
  const goods = lines().reduce((n, l) => n + l.sum, 0);
  const off = state.promo === "ДОМ10" ? Math.round(goods * 0.1) : 0;
  const ship = goods ? deliveryPrice(way, goods - off) : 0;
  return { goods, off, ship, total: goods - off + ship };
}

export function put(id, color, qty = 1) {
  const p = product(id);
  const line = state.cart.find((l) => l.id === id && l.color === color);
  const taken = state.cart.filter((l) => l.id === id).reduce((n, l) => n + l.qty, 0);
  const room = Math.max(0, p.stock - taken);
  const added = Math.min(qty, room);
  if (!added) return 0;
  if (line) line.qty += added;
  else state.cart.push({ id, color, qty: added });
  save("cart");
  return added;
}
export function setQty(id, color, qty) {
  const line = state.cart.find((l) => l.id === id && l.color === color);
  if (!line) return;
  const others = state.cart.filter((l) => l.id === id && l !== line).reduce((n, l) => n + l.qty, 0);
  line.qty = Math.min(qty, Math.max(1, product(id).stock - others));
  if (qty <= 0) state.cart.splice(state.cart.indexOf(line), 1);
  save("cart");
}

export function toggleFav(id) {
  const i = state.fav.indexOf(id);
  if (i < 0) state.fav.unshift(id);
  else state.fav.splice(i, 1);
  save("fav");
  return i < 0;
}

/* ---------- заказы ---------- */

export function placeOrder(form) {
  const { off } = totals(form.way);
  const items = lines().map((l) => ({ id: l.id, color: l.color, qty: l.qty, price: l.product.price }));
  const order = makeOrder({ no: state.next++, time: Date.now(), items, status: "new", off, mine: true, ...form });
  state.orders.unshift(order);
  for (const i of items) state.edits[i.id] = { ...state.edits[i.id], stock: Math.max(0, product(i.id).stock - i.qty) };
  state.profile = { ...state.profile, name: form.name, phone: form.phone, email: form.email, city: form.city, address: form.address };
  state.cart = [];
  state.promo = "";
  forget();
  save("order");
  return order;
}

export function setStatus(no, status) {
  const order = state.orders.find((o) => o.no === no);
  if (!order || order.status === status) return;
  const target = STATUSES.findIndex((s) => s.id === status);
  order.status = status;
  if (target >= 0) {
    order.log = STATUSES.slice(0, target + 1).map((s) => order.log.find((l) => l.id === s.id) ?? { id: s.id, time: Date.now() });
  }
  save("order");
}
