/** Minimal, dependency-free XLSX reader for modern Chromium (Owlbear Rodeo).
 * Reads cached cell values from a selected worksheet; it never evaluates formulas. */
type CellMap = Record<string, string>;
function decodeXml(value: string) {
  return value.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}
function columnNumber(ref: string) {
  const letters = ref.match(/^[A-Z]+/i)?.[0]?.toUpperCase() || "A";
  let n = 0; for (const c of letters) n = n * 26 + c.charCodeAt(0) - 64; return n;
}
function cellText(cell: Element, shared: string[]) {
  const type = cell.getAttribute("t");
  if (type === "inlineStr") return Array.from(cell.getElementsByTagName("t")).map(x => x.textContent || "").join("");
  const v = cell.getElementsByTagName("v")[0]?.textContent ?? "";
  if (type === "s") return shared[Number(v)] ?? "";
  if (type === "b") return v === "1" ? "TRUE" : "FALSE";
  return decodeXml(v);
}
async function unzip(buffer: ArrayBuffer, filename: string): Promise<string> {
  const bytes = new Uint8Array(buffer); const view = new DataView(buffer);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("This file is not a valid XLSX archive.");
  const count = view.getUint16(eocd + 10, true); let offset = view.getUint32(eocd + 16, true);
  for (let i = 0; i < count; i++) {
    if (view.getUint32(offset, true) !== 0x02014b50) throw new Error("Invalid XLSX directory.");
    const method = view.getUint16(offset + 10, true); const compressedSize = view.getUint32(offset + 20, true);
    const nameLength = view.getUint16(offset + 28, true); const extraLength = view.getUint16(offset + 30, true); const commentLength = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = new TextDecoder().decode(bytes.slice(offset + 46, offset + 46 + nameLength));
    if (name === filename) {
      const localNameLength = view.getUint16(localOffset + 26, true); const localExtraLength = view.getUint16(localOffset + 28, true);
      const start = localOffset + 30 + localNameLength + localExtraLength;
      const compressed = bytes.slice(start, start + compressedSize);
      if (method === 0) return new TextDecoder().decode(compressed);
      if (method !== 8) throw new Error(`Unsupported XLSX compression method: ${method}`);
      const Decompressor = (globalThis as any).DecompressionStream as (new (format: string) => TransformStream) | undefined;
      if (!Decompressor) throw new Error("Your browser cannot decompress XLSX files. Please export the sheet as CSV instead.");
      const stream = new Blob([compressed]).stream().pipeThrough(new Decompressor("deflate-raw"));
      return await new Response(stream).text();
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  throw new Error(`Missing XLSX component: ${filename}`);
}
export async function readXlsxSheet(file: File, wantedSheet = "v2.1.9"): Promise<CellMap> {
  const buffer = await file.arrayBuffer();
  const workbook = new DOMParser().parseFromString(await unzip(buffer, "xl/workbook.xml"), "application/xml");
  const rels = new DOMParser().parseFromString(await unzip(buffer, "xl/_rels/workbook.xml.rels"), "application/xml");
  const sheets = Array.from(workbook.getElementsByTagName("sheet"));
  const selected = sheets.find(s => s.getAttribute("name") === wantedSheet) || sheets[0];
  if (!selected) throw new Error("No worksheet was found in this workbook.");
  const relId = selected.getAttribute("r:id") || selected.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
  const relationship = Array.from(rels.getElementsByTagName("Relationship")).find(r => r.getAttribute("Id") === relId);
  const target = relationship?.getAttribute("Target");
  if (!target) throw new Error(`Could not locate worksheet ${wantedSheet}.`);
  const sheetPath = target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\//, "")}`;
  let shared: string[] = [];
  try {
    const stringsDoc = new DOMParser().parseFromString(await unzip(buffer, "xl/sharedStrings.xml"), "application/xml");
    shared = Array.from(stringsDoc.getElementsByTagName("si")).map(si => Array.from(si.getElementsByTagName("t")).map(t => t.textContent || "").join(""));
  } catch { /* Inline strings are also supported. */ }
  const sheetDoc = new DOMParser().parseFromString(await unzip(buffer, sheetPath), "application/xml");
  const cells: CellMap = {};
  for (const cell of Array.from(sheetDoc.getElementsByTagName("c"))) {
    const ref = cell.getAttribute("r"); if (ref) cells[ref] = cellText(cell, shared);
  }
  return cells;
}
