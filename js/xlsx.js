// Чтение прайса из .xlsx и .csv и запись .xlsx прямо в браузере, без библиотек.
// Файл никуда не отправляется: разбирается на компьютере владельца магазина.

/* ---------- чтение ---------- */

export async function readTable(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return readXlsx(bytes);
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new Error("Это старый формат .xls. Откройте файл в Excel и сохраните как .xlsx.");
  return readCsv(bytes);
}

async function readXlsx(bytes) {
  const files = unzip(bytes);
  const read = async (name) => (files.has(name) ? new DOMParser().parseFromString(new TextDecoder().decode(await files.get(name)()), "application/xml") : null);
  const all = (node, tag) => [...node.getElementsByTagNameNS("*", tag)];

  const book = await read("xl/workbook.xml");
  if (!book) throw new Error("В файле нет таблицы Excel.");
  const links = await read("xl/_rels/workbook.xml.rels");
  const first = all(book, "sheet").find((s) => s.getAttribute("state") !== "hidden") ?? all(book, "sheet")[0];
  const link = first.getAttribute("r:id") ?? [...first.attributes].find((a) => a.localName === "id")?.value;
  const target = all(links, "Relationship").find((r) => r.getAttribute("Id") === link)?.getAttribute("Target") ?? "worksheets/sheet1.xml";
  const sheet = await read(target.startsWith("/") ? target.slice(1) : `xl/${target}`);
  if (!sheet) throw new Error("Лист в файле не читается.");

  const shared = await read("xl/sharedStrings.xml");
  const strings = shared
    ? all(shared, "si").map((si) => all(si, "t").filter((t) => t.parentNode.localName !== "rPh").map((t) => t.textContent).join(""))
    : [];

  const rows = [];
  for (const row of all(sheet, "row")) {
    const cells = [];
    for (const cell of all(row, "c")) {
      const ref = cell.getAttribute("r");
      const at = ref ? column(ref) : cells.length;
      const kind = cell.getAttribute("t");
      const value = all(cell, "v")[0]?.textContent ?? "";
      cells[at] = kind === "s" ? strings[+value] ?? "" : kind === "inlineStr" ? all(cell, "t").map((t) => t.textContent).join("") : value;
    }
    rows.push(Array.from(cells, (c) => String(c ?? "").trim()));
  }
  return { rows: rows.filter((r) => r.some(Boolean)), sheet: first.getAttribute("name") };
}

const column = (ref) => [...ref.replace(/\d+/g, "")].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

function unzip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("Файл повреждён или это не Excel.");
  const files = new Map();
  let at = view.getUint32(end + 16, true);
  for (let i = view.getUint16(end + 10, true); i > 0; i--) {
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    files.set(name, async () => {
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = bytes.subarray(start, start + size);
      if (method === 0) return data;
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return files;
}

function readCsv(bytes) {
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder("windows-1251").decode(bytes);
  }
  text = text.replace(/^\uFEFF/, "");
  const head = text.split(/\r?\n/, 5).join("\n");
  const count = (ch) => head.split(ch).length;
  const comma = [";", "\t", ","].sort((a, b) => count(b) - count(a))[0];
  const rows = [[]];
  let cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === comma || ch === "\n") {
      rows.at(-1).push(cell.trim());
      cell = "";
      if (ch === "\n") rows.push([]);
    } else if (ch !== "\r") cell += ch;
  }
  rows.at(-1).push(cell.trim());
  return { rows: rows.filter((r) => r.some(Boolean)), sheet: "" };
}

/* ---------- запись ---------- */

export function writeXlsx(rows, widths = []) {
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  const letter = (i) => String.fromCharCode(65 + i);
  const body = rows
    .map((row, y) => {
      const cells = row.map((v, x) => {
        const ref = `${letter(x)}${y + 1}`;
        const style = y === 0 ? ' s="1"' : "";
        return typeof v === "number" ? `<c r="${ref}"${style}><v>${v}</v></c>` : `<c r="${ref}"${style} t="inlineStr"><is><t>${esc(v)}</t></is></c>`;
      });
      return `<row r="${y + 1}">${cells.join("")}</row>`;
    })
    .join("");
  const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const ns = "http://schemas.openxmlformats.org";
  return zip({
    "[Content_Types].xml": `${xml}<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    "_rels/.rels": `${xml}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${xml}<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets><sheet name="Прайс" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${xml}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${ns}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": `${xml}<styleSheet xmlns="${ns}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`,
    "xl/worksheets/sheet1.xml": `${xml}<worksheet xmlns="${ns}/spreadsheetml/2006/main">${cols ? `<cols>${cols}</cols>` : ""}<sheetData>${body}</sheetData></worksheet>`,
  });
}

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc32 = (bytes) => {
  let c = 0xffffffff;
  for (const b of bytes) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

function zip(files) {
  const parts = [], index = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const title = new TextEncoder().encode(name), data = new TextEncoder().encode(text), crc = crc32(data);
    const common = [20, 0x0800, 0, 0, 0x21];
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    common.forEach((v, i) => local.setUint16(4 + i * 2, v, true));
    [crc, data.length, data.length].forEach((v, i) => local.setUint32(14 + i * 4, v, true));
    local.setUint16(26, title.length, true);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    common.forEach((v, i) => entry.setUint16(6 + i * 2, v, true));
    [crc, data.length, data.length].forEach((v, i) => entry.setUint32(16 + i * 4, v, true));
    entry.setUint16(28, title.length, true);
    entry.setUint32(42, offset, true);
    parts.push(local.buffer, title, data);
    index.push(entry.buffer, title);
    offset += 30 + title.length + data.length;
  }
  const size = index.reduce((n, p) => n + p.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  [index.length / 2, index.length / 2].forEach((v, i) => end.setUint16(8 + i * 2, v, true));
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...index, end.buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

/* ---------- разбор прайса ---------- */

export const FIELDS = {
  sku: { name: "Артикул", words: ["артикул", "арт", "код", "код товара", "sku", "номер детали", "номер", "vendor code", "part number"] },
  name: { name: "Название", words: ["наименование", "название", "товар", "номенклатура", "name", "описание", "позиция"] },
  brand: { name: "Марка", words: ["бренд", "марка", "производитель", "фирма", "brand", "изготовитель"] },
  cat: { name: "Раздел", words: ["категория", "раздел", "группа", "группа товаров", "тип", "вид", "category"] },
  fit: { name: "Подходит к", words: ["применимость", "применяемость", "совместимость", "подходит", "подходит к", "автомобиль", "марка авто", "модель авто", "марка автомобиля", "марка модель"] },
  price: { name: "Цена", words: ["цена", "розница", "стоимость", "розничная цена", "price", "цена руб", "цена тг", "цена тенге", "прайс", "ррц"] },
  stock: { name: "Остаток", words: ["остаток", "остатки", "количество", "кол-во", "кол во", "наличие", "склад", "в наличии", "stock", "qty"] },
};

const plain = (s) => String(s).toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9 -]/g, " ").replace(/\s+/g, " ").trim();

// Какой столбец за что отвечает: сначала точное совпадение заголовка, потом по началу слова.
export function guessColumns(rows) {
  let best = { score: 0, row: -1, map: {} };
  rows.slice(0, 15).forEach((cells, row) => {
    const map = {};
    let score = 0;
    for (const exact of [true, false]) {
      for (const [field, { words }] of Object.entries(FIELDS)) {
        if (map[field] !== undefined) continue;
        const at = cells.findIndex((cell, i) => {
          const text = plain(cell);
          if (!text || text.length > 40 || Object.values(map).includes(i)) return false;
          return words.some((w) => (exact ? text === w : text.startsWith(w)));
        });
        if (at >= 0) {
          map[field] = at;
          score += exact ? 2 : 1;
        }
      }
    }
    if (score > best.score) best = { score, row, map };
  });
  return best.map.name !== undefined && best.map.price !== undefined ? best : { score: 0, row: -1, map: best.map };
}

export const toNumber = (text) => {
  const clean = String(text).replace(/[\s\u00a0\u202f]/g, "").replace(/(руб|р|₽|тенге|тг|₸|шт)\.?$/i, "").replace(",", ".");
  return /^[<>~]?\d+(\.\d+)?$/.test(clean) ? parseFloat(clean.replace(/^[<>~]/, "")) : NaN;
};
