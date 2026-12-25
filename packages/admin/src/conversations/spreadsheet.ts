// A table as an Excel file. Every table program opens it with its letters and dates as they are, and a text that begins
// with "=" stays a text. A CSV file has none of that: Excel reads it differently in every country.
import { strToU8, Zip, ZipDeflate } from 'fflate';

type Cell = string | Date;

interface Column<Item> {
  name: string;
  /** In letters, about. */
  width: number;
  cell: (item: Item) => Cell;
}

/** So many letters fit in a cell. */
const MAX_LETTERS = 32_767;
const DAY = 86_400_000;
const MINUTE = 60_000;
/** The day that Excel counts from. */
const DAY_ZERO = Date.parse('1899-12-30');
/** The places of these in `STYLES`. The first one, 0, is for every cell with nothing in it. */
const STYLE = { text: 1, head: 2, date: 3 };

const TYPES = 'http://schemas.openxmlformats.org/package/2006/content-types';
const LINKS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const SHEET = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

const CONTENT = `<Types xmlns="${TYPES}">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="${TYPE}.styles+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="${TYPE}.worksheet+xml"/>
</Types>`;

const START = `<Relationships xmlns="${LINKS}">
<Relationship Id="rId1" Type="${OFFICE}/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

const PARTS = `<Relationships xmlns="${LINKS}">
<Relationship Id="rId1" Type="${OFFICE}/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="${OFFICE}/styles" Target="styles.xml"/>
</Relationships>`;

/**
 * The format 22 is a date with its time, as the program of the reader writes it. The format 49 is text: a cell with "="
 * at its beginning stays a text also after somebody opened it and pressed Enter.
 */
const STYLES = `<styleSheet xmlns="${SHEET}">
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border/></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="4">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="22" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" horizontal="left"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

/** One sheet with a line for each item, under the names of the columns. Dates are in the time of this computer. */
export function spreadsheet<Item>(title: string, columns: Column<Item>[], items: Item[]): Blob {
  const files = {
    '[Content_Types].xml': CONTENT,
    '_rels/.rels': START,
    'xl/workbook.xml': `<workbook xmlns="${SHEET}" xmlns:r="${OFFICE}">
<sheets><sheet name="${escaped(title)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': PARTS,
    'xl/styles.xml': STYLES,
    'xl/worksheets/sheet1.xml': sheetOf(columns, items),
  };
  return new Blob(packed(files), { type: `${TYPE}.sheet` });
}

/** The pieces of a ZIP file with these files in it. */
function packed(files: Record<string, string>): BlobPart[] {
  const pieces: BlobPart[] = [];
  const zip = new Zip((error, piece) => {
    if (error) {
      throw error;
    }
    pieces.push(piece);
  });
  for (const [name, xml] of Object.entries(files)) {
    const file = new ZipDeflate(name);
    zip.add(file);
    file.push(strToU8(whole(xml)), true);
  }
  zip.end();
  return pieces;
}

function sheetOf<Item>(columns: Column<Item>[], items: Item[]): string {
  const widths = columns.map(({ width }, index) => {
    const place = index + 1;
    return `<col min="${place}" max="${place}" width="${width}" customWidth="1"/>`;
  });
  const head = columns.map(({ name }) => textCell(name, STYLE.head));
  const body = items.map((item) => columns.map(({ cell }) => cellOf(cell(item))));
  const lines = [head, ...body].map((cells) => `<row>${cells.join('')}</row>`);
  return `<worksheet xmlns="${SHEET}">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${widths.join('')}</cols>
<sheetData>${lines.join('\n')}</sheetData>
</worksheet>`;
}

function cellOf(cell: Cell): string {
  if (typeof cell === 'string') {
    return textCell(cell, STYLE.text);
  }
  const here = cell.getTime() - cell.getTimezoneOffset() * MINUTE;
  return `<c s="${STYLE.date}"><v>${(here - DAY_ZERO) / DAY}</v></c>`;
}

function textCell(text: string, style: number): string {
  const inside = escaped(text.slice(0, MAX_LETTERS));
  return `<c s="${style}" t="inlineStr"><is><t xml:space="preserve">${inside}</t></is></c>`;
}

function whole(xml: string): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${xml}`;
}

/**
 * Without the characters that no XML file can have. Excel reads "_x000D_" as a character with that number, so where
 * somebody wrote just that, its first "_" is given by its own number.
 */
function escaped(text: string): string {
  return text
    .toWellFormed()
    .replaceAll(/[^\P{Cc}\t\n\r]|[\uFFFE\uFFFF]/gu, '')
    .replaceAll(/_(?=x[\dA-Fa-f]{4}_)/gu, '_x005F_')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
