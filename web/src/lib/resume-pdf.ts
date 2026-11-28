// web/src/lib/resume-pdf.ts
// Renders a stored resume draft as an A4 PDF with the bundled Noto Sans fonts embedded.
// Self-contained PDF writer (no external dependency): a small TrueType reader, an Identity-H
// CID font and a simple text layout with word wrapping. Server-only — it reads the font files.
import fs from "node:fs";
import path from "node:path";
import type { ResumeDraft } from "./resume-draft";

/** The parts of the profile the PDF prints. */
export type PdfProfile = { name: string; city: string; email: string };

const FONT_DIR = path.resolve(process.cwd(), "assets", "fonts");
const FONT_FILES = { regular: "NotoSans-Regular.ttf", bold: "NotoSans-Bold.ttf" } as const;
type Face = keyof typeof FONT_FILES;

// ---------------------------------------------------------------------------------------------
// TrueType: only the tables the PDF needs (metrics, advance widths, cmap)
// ---------------------------------------------------------------------------------------------

type TableRecord = { offset: number; length: number };

type LoadedFont = {
  bytes: Uint8Array;
  ascent: number;
  descent: number;
  capHeight: number;
  bbox: [number, number, number, number];
  /** Advance width per glyph id, in 1/1000 em. */
  advances: number[];
  /** Unicode code point → glyph id. */
  glyphs: Map<number, number>;
};

const u8 = (bytes: Uint8Array, offset: number): number => bytes[offset] ?? 0;
const u16 = (bytes: Uint8Array, offset: number): number => (u8(bytes, offset) << 8) | u8(bytes, offset + 1);
const i16 = (bytes: Uint8Array, offset: number): number => (u16(bytes, offset) << 16) >> 16;
const u32 = (bytes: Uint8Array, offset: number): number =>
  ((u8(bytes, offset) << 24) | (u8(bytes, offset + 1) << 16) | (u8(bytes, offset + 2) << 8) | u8(bytes, offset + 3)) >>> 0;

function readTables(bytes: Uint8Array): Map<string, TableRecord> {
  const tables = new Map<string, TableRecord>();
  const count = u16(bytes, 4);
  for (let index = 0; index < count; index += 1) {
    const record = 12 + index * 16;
    const tag = String.fromCharCode(
      u8(bytes, record),
      u8(bytes, record + 1),
      u8(bytes, record + 2),
      u8(bytes, record + 3),
    );
    tables.set(tag, { offset: u32(bytes, record + 8), length: u32(bytes, record + 12) });
  }
  return tables;
}

/** Glyph id for one code point inside a format 4 segment. */
function glyphFromSegment(
  bytes: Uint8Array,
  rangeOffsets: number,
  index: number,
  rangeOffset: number,
  code: number,
  start: number,
  delta: number,
): number {
  if (rangeOffset === 0) return (code + delta) & 0xffff;
  const address = rangeOffsets + index * 2 + rangeOffset + (code - start) * 2;
  const raw = u16(bytes, address);
  return raw === 0 ? 0 : (raw + delta) & 0xffff;
}

function readCmap4(bytes: Uint8Array, offset: number, glyphs: Map<number, number>): void {
  const segments = u16(bytes, offset + 6) / 2;
  const endCodes = offset + 14;
  const startCodes = endCodes + segments * 2 + 2;
  const deltas = startCodes + segments * 2;
  const rangeOffsets = deltas + segments * 2;
  for (let index = 0; index < segments; index += 1) {
    const end = u16(bytes, endCodes + index * 2);
    const start = u16(bytes, startCodes + index * 2);
    const delta = u16(bytes, deltas + index * 2);
    const rangeOffset = u16(bytes, rangeOffsets + index * 2);
    for (let code = start; code <= end && code !== 0xffff; code += 1) {
      const glyph = glyphFromSegment(bytes, rangeOffsets, index, rangeOffset, code, start, delta);
      if (glyph !== 0) glyphs.set(code, glyph);
    }
  }
}

function readCmap12(bytes: Uint8Array, offset: number, glyphs: Map<number, number>): void {
  const groups = u32(bytes, offset + 12);
  for (let index = 0; index < groups; index += 1) {
    const group = offset + 16 + index * 12;
    const start = u32(bytes, group);
    const end = u32(bytes, group + 4);
    const first = u32(bytes, group + 8);
    for (let code = start; code <= end; code += 1) glyphs.set(code, first + (code - start));
  }
}

/** Prefers the full Unicode subtable (3/10, format 12), falls back to the BMP one (3/1, format 4). */
function readCmap(bytes: Uint8Array, table: TableRecord): Map<number, number> {
  const glyphs = new Map<number, number>();
  const count = u16(bytes, table.offset + 2);
  let bestOffset = -1;
  let bestScore = 0;
  for (let index = 0; index < count; index += 1) {
    const record = table.offset + 4 + index * 8;
    const platform = u16(bytes, record);
    const encoding = u16(bytes, record + 2);
    const offset = table.offset + u32(bytes, record + 4);
    const format = u16(bytes, offset);
    const score =
      platform === 3 && encoding === 10 && format === 12
        ? 3
        : platform === 3 && encoding === 1 && format === 4
          ? 2
          : platform === 0 && format === 4
            ? 1
            : 0;
    if (score > bestScore) {
      bestScore = score;
      bestOffset = offset;
    }
  }
  if (bestOffset < 0) return glyphs;
  if (u16(bytes, bestOffset) === 12) readCmap12(bytes, bestOffset, glyphs);
  else readCmap4(bytes, bestOffset, glyphs);
  return glyphs;
}

function parseFont(bytes: Uint8Array): LoadedFont {
  const tables = readTables(bytes);
  const head = tables.get("head");
  const hhea = tables.get("hhea");
  const maxp = tables.get("maxp");
  const hmtx = tables.get("hmtx");
  const cmap = tables.get("cmap");
  if (!head || !hhea || !maxp || !hmtx || !cmap) {
    throw new Error("The bundled resume font is missing a required table.");
  }

  const unitsPerEm = u16(bytes, head.offset + 18) || 1000;
  const scale = 1000 / unitsPerEm;
  const scaled = (value: number) => Math.round(value * scale);

  const numGlyphs = u16(bytes, maxp.offset + 4);
  const metrics = Math.max(1, u16(bytes, hhea.offset + 34));
  const advances: number[] = [];
  for (let glyph = 0; glyph < numGlyphs; glyph += 1) {
    const index = Math.min(glyph, metrics - 1);
    advances.push(scaled(u16(bytes, hmtx.offset + index * 4)));
  }

  const os2 = tables.get("OS/2");
  const capHeight =
    os2 && u16(bytes, os2.offset) >= 2
      ? scaled(i16(bytes, os2.offset + 88))
      : scaled(i16(bytes, hhea.offset + 4) * 0.7);

  return {
    bytes,
    ascent: scaled(i16(bytes, hhea.offset + 4)),
    descent: scaled(i16(bytes, hhea.offset + 6)),
    capHeight,
    bbox: [
      scaled(i16(bytes, head.offset + 36)),
      scaled(i16(bytes, head.offset + 38)),
      scaled(i16(bytes, head.offset + 40)),
      scaled(i16(bytes, head.offset + 42)),
    ],
    advances,
    glyphs: readCmap(bytes, cmap),
  };
}

const FONT_CACHE = new Map<Face, LoadedFont>();

function loadFont(face: Face): LoadedFont {
  const cached = FONT_CACHE.get(face);
  if (cached) return cached;
  const file = path.join(FONT_DIR, FONT_FILES[face]);
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(fs.readFileSync(/*turbopackIgnore: true*/ file));
  } catch {
    throw new Error(`Resume font not found at ${file}. It is part of the repository (web/assets/fonts).`);
  }
  const font = parseFont(bytes);
  FONT_CACHE.set(face, font);
  return font;
}

// ---------------------------------------------------------------------------------------------
// PDF objects and serialisation
// ---------------------------------------------------------------------------------------------

type PdfObject = { dict: string; stream?: Uint8Array };

function serialize(objects: PdfObject[]): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let size = 0;
  const push = (chunk: Uint8Array) => {
    chunks.push(chunk);
    size += chunk.byteLength;
  };
  const write = (text: string) => push(encoder.encode(text));

  write("%PDF-1.7\n%\u00E2\u00E3\u00CF\u00D3\n");
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(size);
    write(`${index + 1} 0 obj\n${object.dict}\n`);
    if (object.stream) {
      write("stream\n");
      push(object.stream);
      write("\nendstream\n");
    }
    write("endobj\n");
  });

  const startxref = size;
  write(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`);
  for (const offset of offsets) write(`${String(offset).padStart(10, "0")} 00000 n \n`);
  write(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${startxref}\n%%EOF\n`);

  const output = new Uint8Array(size);
  let cursor = 0;
  for (const chunk of chunks) {
    output.set(chunk, cursor);
    cursor += chunk.byteLength;
  }
  return output;
}

/** UTF-16BE hex for a code point, as the ToUnicode CMap expects it. */
function utf16Hex(code: number): string {
  if (code <= 0xffff) return code.toString(16).padStart(4, "0");
  const value = code - 0x10000;
  const high = 0xd800 + (value >> 10);
  const low = 0xdc00 + (value & 0x3ff);
  return `${high.toString(16).padStart(4, "0")}${low.toString(16).padStart(4, "0")}`;
}

function toUnicodeCMap(used: Map<number, number>): Uint8Array {
  const entries = [...used.entries()].sort((a, b) => a[0] - b[0]);
  const lines: string[] = [
    "/CIDInit /ProcSet findresource begin",
    "12 dict begin",
    "begincmap",
    "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def",
    "/CMapName /Adobe-Identity-UCS def",
    "/CMapType 2 def",
    "1 begincodespacerange",
    "<0000> <FFFF>",
    "endcodespacerange",
  ];
  for (let start = 0; start < entries.length; start += 100) {
    const block = entries.slice(start, start + 100);
    lines.push(`${block.length} beginbfchar`);
    for (const [glyph, code] of block) {
      lines.push(`<${glyph.toString(16).padStart(4, "0")}> <${utf16Hex(code)}>`);
    }
    lines.push("endbfchar");
  }
  lines.push("endcmap", "CMapName currentdict /CMap defineresource pop", "end", "end");
  return new TextEncoder().encode(lines.join("\n"));
}

type Reserve = () => number;
type SetObject = (id: number, dict: string, stream?: Uint8Array) => void;

/** Embeds one TrueType face as a Type0 / CIDFontType2 font and returns the resource object id. */
function embedFont(face: Face, font: LoadedFont, used: Map<number, number>, reserve: Reserve, set: SetObject): number {
  const type0Id = reserve();
  const cidId = reserve();
  const descriptorId = reserve();
  const fileId = reserve();
  const toUnicodeId = reserve();

  const baseName = face === "bold" ? "NotoSans-Bold" : "NotoSans-Regular";
  const widths = [...used.keys()]
    .sort((a, b) => a - b)
    .map((glyph) => `${glyph} [${font.advances[glyph] ?? 500}]`)
    .join(" ");

  set(fileId, `<< /Length ${font.bytes.byteLength} /Length1 ${font.bytes.byteLength} >>`, font.bytes);
  set(
    descriptorId,
    `<< /Type /FontDescriptor /FontName /${baseName} /Flags 32 /FontBBox [${font.bbox.join(" ")}] /ItalicAngle 0 /Ascent ${font.ascent} /Descent ${font.descent} /CapHeight ${font.capHeight} /StemV 80 /FontFile2 ${fileId} 0 R >>`,
  );
  set(
    cidId,
    `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${baseName} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptorId} 0 R /CIDToGIDMap /Identity /DW 500 /W [${widths}] >>`,
  );

  const cmap = toUnicodeCMap(used);
  set(toUnicodeId, `<< /Length ${cmap.byteLength} >>`, cmap);
  set(
    type0Id,
    `<< /Type /Font /Subtype /Type0 /BaseFont /${baseName} /Encoding /Identity-H /DescendantFonts [${cidId} 0 R] /ToUnicode ${toUnicodeId} 0 R >>`,
  );
  return type0Id;
}

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 56;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

function buildPdf(
  pageStreams: string[],
  used: Record<Face, Map<number, number>>,
  fonts: Record<Face, LoadedFont>,
): Uint8Array {
  const objects: PdfObject[] = [];
  const reserve: Reserve = () => {
    objects.push({ dict: "<< >>" });
    return objects.length;
  };
  const set: SetObject = (id, dict, stream) => {
    objects[id - 1] = { dict, stream };
  };

  const catalogId = reserve();
  const pagesId = reserve();
  const pageIds = pageStreams.map(() => reserve());
  const contentIds = pageStreams.map(() => reserve());

  const regularId = embedFont("regular", fonts.regular, used.regular, reserve, set);
  const boldId = embedFont("bold", fonts.bold, used.bold, reserve, set);

  set(catalogId, `<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  set(
    pagesId,
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`,
  );

  pageIds.forEach((id, index) => {
    set(
      id,
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 ${regularId} 0 R /F2 ${boldId} 0 R >> >> /Contents ${contentIds[index] ?? 0} 0 R >>`,
    );
  });

  contentIds.forEach((id, index) => {
    const stream = new TextEncoder().encode(pageStreams[index] ?? "");
    set(id, `<< /Length ${stream.byteLength} >>`, stream);
  });

  return serialize(objects);
}

// ---------------------------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------------------------

type TextStyle = { face?: Face; size?: number; color?: string; indent?: number; spaceAfter?: number };

class Painter {
  private readonly fonts: Record<Face, LoadedFont>;
  private readonly pages: string[][] = [[]];
  private y = PAGE_HEIGHT - MARGIN;
  /** Glyph id → code point, per face, for the ToUnicode CMap. */
  readonly used: Record<Face, Map<number, number>> = { regular: new Map(), bold: new Map() };

  constructor(fonts: Record<Face, LoadedFont>) {
    this.fonts = fonts;
  }

  private current(): string[] {
    const page = this.pages.at(-1);
    if (!page) throw new Error("The PDF painter has no page.");
    return page;
  }

  private encode(text: string, face: Face): { hex: string; width: number } {
    const font = this.fonts[face];
    const used = this.used[face];
    let hex = "";
    let width = 0;
    for (const char of text) {
      const code = char.codePointAt(0) ?? 0;
      const glyph = font.glyphs.get(code) ?? 0;
      if (glyph !== 0 && !used.has(glyph)) used.set(glyph, code);
      hex += glyph.toString(16).padStart(4, "0");
      width += (font.advances[glyph] ?? 500) / 1000;
    }
    return { hex, width };
  }

  private measure(text: string, face: Face, size: number): number {
    return this.encode(text, face).width * size;
  }

  private wrap(text: string, face: Face, size: number, width: number): string[] {
    const lines: string[] = [];
    for (const paragraph of text.split("\n")) {
      const words = paragraph.split(/\s+/).filter(Boolean);
      if (words.length === 0) {
        lines.push("");
        continue;
      }
      let line = "";
      for (const word of words) {
        const candidate = line ? `${line} ${word}` : word;
        if (!line || this.measure(candidate, face, size) <= width) line = candidate;
        else {
          lines.push(line);
          line = word;
        }
      }
      lines.push(line);
    }
    return lines;
  }

  private ensureSpace(height: number): void {
    if (this.y - height >= MARGIN) return;
    this.pages.push([]);
    this.y = PAGE_HEIGHT - MARGIN;
  }

  private drawLine(text: string, face: Face, size: number, x: number, color: string): void {
    const { hex } = this.encode(text, face);
    const name = face === "bold" ? "/F2" : "/F1";
    this.current().push(
      `BT ${color} rg ${name} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${this.y.toFixed(2)} Tm <${hex}> Tj ET`,
    );
  }

  paragraph(text: string, style: TextStyle = {}): void {
    if (!text.trim()) return;
    const face = style.face ?? "regular";
    const size = style.size ?? 10;
    const color = style.color ?? "0 0 0";
    const indent = style.indent ?? 0;
    const lineHeight = size * 1.4;
    for (const line of this.wrap(text, face, size, CONTENT_WIDTH - indent)) {
      this.ensureSpace(lineHeight);
      if (line) this.drawLine(line, face, size, MARGIN + indent, color);
      this.y -= lineHeight;
    }
    this.y -= style.spaceAfter ?? 0;
  }

  section(title: string): void {
    this.ensureSpace(30);
    this.y -= 4;
    this.paragraph(title.toUpperCase(), { face: "bold", size: 9, color: "0.353 0.412 0.494", spaceAfter: 1 });
    this.ensureSpace(8);
    this.current().push(
      `0.831 0.851 0.878 RG 0.7 w ${MARGIN.toFixed(2)} ${this.y.toFixed(2)} m ${(PAGE_WIDTH - MARGIN).toFixed(2)} ${this.y.toFixed(2)} l S`,
    );
    this.y -= 8;
  }

  bullet(text: string): void {
    const size = 10;
    const lineHeight = size * 1.4;
    this.wrap(text, "regular", size, CONTENT_WIDTH - 14).forEach((line, index) => {
      this.ensureSpace(lineHeight);
      if (index === 0) {
        this.current().push(`0 0 0 rg ${(MARGIN + 3).toFixed(2)} ${(this.y + 3).toFixed(2)} 2 2 re f`);
      }
      if (line) this.drawLine(line, "regular", size, MARGIN + 14, "0 0 0");
      this.y -= lineHeight;
    });
  }

  gap(points: number): void {
    this.y -= points;
  }

  finish(): string[] {
    return this.pages.map((operations) => operations.join("\n"));
  }
}

/** Renders the resume (not the cover letter — that travels as text) as an A4 PDF. */
export async function renderResumePdf(profile: PdfProfile, draft: ResumeDraft): Promise<Uint8Array> {
  const fonts: Record<Face, LoadedFont> = { regular: loadFont("regular"), bold: loadFont("bold") };
  const painter = new Painter(fonts);

  painter.paragraph(profile.name, { face: "bold", size: 20, spaceAfter: 2 });
  if (draft.headline) painter.paragraph(draft.headline, { size: 11, color: "0.2 0.255 0.333", spaceAfter: 2 });
  const contact = [profile.city, profile.email].filter(Boolean).join(" · ");
  if (contact) painter.paragraph(contact, { size: 9, color: "0.392 0.455 0.533", spaceAfter: 8 });

  if (draft.summary) {
    painter.section("Professional summary");
    painter.paragraph(draft.summary, { spaceAfter: 8 });
  }

  if (draft.projects.length > 0) {
    painter.section("Projects");
    for (const project of draft.projects) {
      painter.paragraph(project.name, { face: "bold", size: 11, spaceAfter: 1 });
      if (project.url) painter.paragraph(project.url, { size: 8, color: "0.114 0.306 0.847", spaceAfter: 2 });
      for (const bullet of project.bullets) painter.bullet(bullet.text);
      painter.gap(6);
    }
  }

  if (draft.skills.length > 0) {
    painter.section("Skills");
    painter.paragraph(draft.skills.map((skill) => skill.name).join(" · "), { spaceAfter: 8 });
  }

  return buildPdf(painter.finish(), painter.used, fonts);
}
