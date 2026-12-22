// Поиск: по названию, разделу, марке и артикулу. Прощает опечатки и забытую раскладку.
import { COLORS } from "./data.js";
import { esc } from "./ui.js";

const KEYS_EN = "`qwertyuiop[]asdfghjkl;'zxcvbnm,.";
const KEYS_RU = "ёйцукенгшщзхъфывапролджэячсмитьбю";
const toRussian = (s) => [...s].map((ch) => KEYS_RU[KEYS_EN.indexOf(ch)] ?? ch).join("");

const plain = (s) => String(s ?? "").toLowerCase().replace(/ё/g, "е").replace(/[«»"'().,]/g, " ").replace(/\s+/g, " ").trim();
const code = (s) => String(s ?? "").toLowerCase().replace(/[^a-zа-я0-9]/g, "");

// Как ещё называют те же вещи.
const ALSO = {
  svet: "светильник люстра освещение свет", zvuk: "динамик музыка bluetooth блютуз аудио звук", kuhnya: "посуда чашка тарелка кухня",
  dom: "интерьер декор дом", detali: "запчасть деталь ремонт сменный", para: "чашка чашки", nosik: "термопот электрочайник", stopka: "тарелка тарелки пиала",
  rosa: "кувшин бутылка", trojka: "стул скамейка", etazhi: "коробка коробки ящик хранение", bashnya: "свеча свечи", luna: "лампа шар", kolokol: "люстра лампа", "d-shnur": "провод кабель",
  "d-lampa": "лампа", "d-akkum": "батарея батарейка",
};

// «веста» находит Vesta: русское слово сравнивается с латинским в одной азбуке. Марки, которые так не прочитать, даны списком.
const LATIN = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "c", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya" };
const latin = (s) => [...s].map((ch) => LATIN[ch] ?? ch).join("");
const MAKES = { renault: "рено", hyundai: "хендай хундай хендэ хюндай", volkswagen: "фольксваген", chevrolet: "шевроле", skoda: "шкода", bmw: "бмв", mitsubishi: "мицубиси митсубиси", peugeot: "пежо", citroen: "ситроен", daewoo: "дэу деу", chery: "чери", geely: "джили", haval: "хавал хавейл", mercedes: "мерс" };

const memory = new WeakMap();
function words(p, categories) {
  if (memory.has(p)) return memory.get(p);
  const split = (s, weight) => plain(s).split(" ").flatMap((w) => (w.includes("-") ? [w, ...w.split("-")] : [w])).filter((w) => w.length > 1).map((w) => [w, weight]);
  const list = [
    ...split(p.name, 6), ...split(p.type, 5), ...split(p.brand, 5), ...split(p.fit, 4),
    ...split(categories.find((c) => c.id === p.cat)?.name, 3), ...split(ALSO[p.id], 3), ...split(ALSO[p.cat], 2),
    ...split(p.material, 2), ...(p.colors ?? []).flatMap((c) => split(COLORS[c]?.name, 2)),
  ];
  for (const [word, weight] of [...list]) if (MAKES[word]) list.push(...split(MAKES[word], weight));
  memory.set(p, list);
  return list;
}

// Сколько букв отличается; дальше двух не считаем.
function apart(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...next) > limit) return limit + 1;
    row = next;
  }
  return row[b.length];
}

const stem = (w) => (w.length > 4 ? w.replace(/(ами|ями|ов|ев|ей|ой|ый|ий|ая|ое|ые|ие|ам|ям|ах|ях|ом|ем|а|я|ы|и|у|ю|е|о|ь)$/, "") : w);

function score(p, tokens, categories, loose) {
  let total = 0;
  for (const typed of tokens) {
    let best = 0;
    const foreign = latin(typed);
    for (const [word, weight] of words(p, categories)) {
      const token = /^[a-z][a-z0-9-]+$/.test(word) ? foreign : typed, root = stem(token);
      if (word === token) best = Math.max(best, weight * 3);
      else if (word.startsWith(token)) best = Math.max(best, weight * 2.4);
      else if (root.length > 2 && word.startsWith(root)) best = Math.max(best, weight * 2);
      else if (token.length > 3 && word.includes(token)) best = Math.max(best, weight);
      else if (loose && token.length > 3) {
        const limit = token.length > 6 ? 2 : 1;
        if (apart(token, word.slice(0, token.length + 1), limit) <= limit || apart(root, stem(word), limit) <= limit) best = Math.max(best, weight * 0.8);
      }
    }
    if (!best) return 0;
    total += best;
  }
  return total;
}

export function find(query, { products, categories }) {
  const typed = plain(query);
  if (!typed) return { items: [], as: "" };

  const digits = typed.replace(/\D/g, "");
  const bySku = (key) => {
    const hits = products
      .map((p) => {
        const sku = code(p.sku);
        return [p, sku === key ? 9 : sku.endsWith(key) || sku.startsWith(key) ? 6 : sku.includes(key) ? 4 : digits.length >= 3 && sku.replace(/\D/g, "").startsWith(digits) ? 3 : 0];
      })
      .filter(([, n]) => n);
    return hits.length ? { items: hits.sort((a, b) => b[1] - a[1]).map(([p]) => p), as: "", sku: true } : null;
  };
  // «прожектор 100 вт» — это слова с числом, а «w 914/2» — артикул
  const wordy = typed.split(" ").some((w) => /^[a-zа-я]{4,}$/.test(w));
  const exact = !wordy && digits.length >= 2 && bySku(code(typed));
  if (exact) return exact;

  const tries = [[typed, false], [plain(toRussian(query.toLowerCase())), false], [typed, true], [plain(toRussian(query.toLowerCase())), true]];
  for (const [text, loose] of tries) {
    const tokens = text.split(" ").filter(Boolean);
    const hits = products.map((p) => [p, score(p, tokens, categories, loose)]).filter(([, n]) => n);
    if (hits.length) {
      hits.sort((a, b) => b[1] - a[1] || (b[0].sold ?? 0) - (a[0].sold ?? 0));
      const top = hits[0][1];
      return { items: hits.filter(([, n]) => n >= top * 0.34).map(([p]) => p), as: text === typed ? "" : text };
    }
  }
  return (wordy && digits.length >= 3 && bySku(digits)) || { items: [], as: "" };
}

// Подсветить найденное в строке. Возвращает готовую разметку.
export function shine(text, query) {
  const safe = esc(text);
  const token = plain(query).split(" ").filter((w) => w.length > 1).sort((a, b) => b.length - a.length)[0];
  if (!token) return safe;
  const at = plain(text).length === text.length ? plain(text).indexOf(token) : text.toLowerCase().indexOf(token);
  return at < 0 ? safe : `${esc(text.slice(0, at))}<mark>${esc(text.slice(at, at + token.length))}</mark>${esc(text.slice(at + token.length))}`;
}
