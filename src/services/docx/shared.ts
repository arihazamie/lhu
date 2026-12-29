import {
  AlignmentType,
  BorderStyle,
  ExternalHyperlink,
  Footer,
  Header,
  HorizontalPositionRelativeFrom,
  ImageRun,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  UnderlineType,
  VerticalPositionRelativeFrom,
  WidthType,
} from 'docx';
import kopUrl from '../../assets/kop-bbkk.png';
import { OFFICIAL_FOOTER } from '../../constants/templates';
import type { SignatureFields } from '../../types/lhu';
import { getSignatureLines } from '../../utils/formatters';

export const FONT_FAMILY = 'Times New Roman';

// A4 Portrait in twips (dxa): 210mm x 297mm, with real 3.00cm left and 2.00cm right margins
export const A4_PAGE_SIZE = {
  width: 11906,
  height: 16838,
} as const;

export const A4_MARGIN_LEFT_DXA = 1701; // 3.00cm
export const A4_MARGIN_RIGHT_DXA = 1134; // 2.00cm
export const A4_CONTENT_WIDTH_DXA =
  A4_PAGE_SIZE.width - A4_MARGIN_LEFT_DXA - A4_MARGIN_RIGHT_DXA; // 9071 dxa = 16.00cm

export const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'auto' },
  left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
  right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
  insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'auto' },
  insideVertical: { style: BorderStyle.NONE, size: 0, color: 'auto' },
} as const;

export const THIN_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
  left: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
  right: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
} as const;

export const BOX_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 6, color: '666666' },
  bottom: { style: BorderStyle.SINGLE, size: 6, color: '666666' },
  left: { style: BorderStyle.SINGLE, size: 6, color: '666666' },
  right: { style: BorderStyle.SINGLE, size: 6, color: '666666' },
} as const;

export const HEADER_SHADING = {
  type: ShadingType.CLEAR,
  color: 'auto',
  fill: 'F2F4F7',
} as const;

export const GROUP_SHADING = {
  type: ShadingType.CLEAR,
  color: 'auto',
  fill: 'FAFAFA',
} as const;

let cachedKopBytes: Uint8Array | null = null;

export async function getKopImageBytes(): Promise<Uint8Array> {
  if (cachedKopBytes) return cachedKopBytes;
  const response = await fetch(kopUrl);
  const buffer = await response.arrayBuffer();
  cachedKopBytes = new Uint8Array(buffer);
  return cachedKopBytes;
}

export function run(
  text: string,
  opts?: {
    font?: string;
    sizePt?: number;
    bold?: boolean;
    italics?: boolean;
    underline?: boolean;
    color?: string;
  },
): TextRun {
  return new TextRun({
    text,
    font: opts?.font ?? FONT_FAMILY,
    size: Math.round((opts?.sizePt ?? 10) * 2),
    bold: opts?.bold,
    italics: opts?.italics,
    color: opts?.color ?? '000000',
    underline: opts?.underline ? { type: UnderlineType.SINGLE } : undefined,
  });
}

export function createOfficialHeader(kopBytes: Uint8Array): Header {
  // Align letterhead ink bounds (x=85..1721 out of 1813px) flush with 3.00cm left and 2.00cm right margins
  return new Header({
    children: [
      new Paragraph({
        spacing: { before: 0, after: 0 },
        children: [
          new ImageRun({
            type: 'png',
            data: kopBytes,
            transformation: {
              width: 670,
              height: 947,
            },
            floating: {
              behindDocument: true,
              allowOverlap: true,
              horizontalPosition: {
                relative: HorizontalPositionRelativeFrom.PAGE,
                offset: 780802, // 1,080,000 EMU (30mm) - 299,198 EMU (left transparent edge in image)
              },
              verticalPosition: {
                relative: VerticalPositionRelativeFrom.PAGE,
                offset: 0,
              },
            },
          }),
        ],
      }),
    ],
  });
}

export function createOfficialFooter(): Footer {
  return new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.LEFT,
        spacing: { before: 0, after: 45, line: 215 },
        children: [
          run(OFFICIAL_FOOTER.disclaimerId, { sizePt: 8, color: '595959' }),
          new TextRun({ break: 1 }),
          run(OFFICIAL_FOOTER.disclaimerEn, { sizePt: 8, italics: true, color: '595959' }),
        ],
      }),
      new Table({
        width: { size: A4_CONTENT_WIDTH_DXA, type: WidthType.DXA },
        columnWidths: [A4_CONTENT_WIDTH_DXA],
        indent: { size: 0, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        borders: {
          ...BOX_BORDERS,
          insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'auto' },
          insideVertical: { style: BorderStyle.NONE, size: 0, color: 'auto' },
        },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: A4_CONTENT_WIDTH_DXA, type: WidthType.DXA },
                margins: { top: 65, bottom: 65, left: 100, right: 100 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.LEFT,
                    spacing: { before: 0, after: 0, line: 240 },
                    children: [
                      run(
                        'Kementerian Kesehatan tidak menerima suap dan/atau gratifikasi dalam bentuk apapun. Jika terdapat potensi suap',
                        {
                          font: 'Arial',
                          sizePt: 8,
                          color: '666666',
                        },
                      ),
                      new TextRun({ break: 1 }),
                      run('atau gratifikasi silakan laporkan melalui HALO KEMENKES 1500567 dan ', {
                        font: 'Arial',
                        sizePt: 8,
                        color: '666666',
                      }),
                      new ExternalHyperlink({
                        link: OFFICIAL_FOOTER.wbsUrl,
                        children: [
                          run(OFFICIAL_FOOTER.wbsUrl, {
                            font: 'Arial',
                            sizePt: 8,
                            color: '3366EE',
                            underline: true,
                          }),
                        ],
                      }),
                      run('. Untuk verifikasi', {
                        font: 'Arial',
                        sizePt: 8,
                        color: '666666',
                      }),
                      new TextRun({ break: 1 }),
                      run(
                        'keaslian tanda tangan elektronik, silakan unggah dokumen pada laman ',
                        {
                          font: 'Arial',
                          sizePt: 8,
                          color: '666666',
                        },
                      ),
                      new ExternalHyperlink({
                        link: OFFICIAL_FOOTER.tteUrl,
                        children: [
                          run(OFFICIAL_FOOTER.tteUrl, {
                            font: 'Arial',
                            sizePt: 8,
                            color: '3366EE',
                            underline: true,
                          }),
                        ],
                      }),
                      run(OFFICIAL_FOOTER.antiGratifikasiSuffix, {
                        font: 'Arial',
                        sizePt: 8,
                        color: '666666',
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

export function createReportTitleParagraphs(
  letterNumberText: string,
  withAsterisk: boolean,
  compact = false,
): Paragraph[] {
  const titlePt = compact ? 12.5 : 13.5;
  const numPt = compact ? 10.5 : 11;
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 240, after: compact ? 20 : 40 },
      children: [
        run('LAPORAN HASIL UJI (', { sizePt: titlePt, bold: true, underline: true }),
        run('TEST REPORT', {
          sizePt: titlePt,
          bold: true,
          italics: true,
          underline: true,
        }),
        run(withAsterisk ? ')*' : ')', { sizePt: titlePt, bold: true, underline: true }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: compact ? 320 : 380 },
      children: [run(letterNumberText, { sizePt: numPt })],
    }),
  ];
}

export function createMetadataTable(
  rows: ReadonlyArray<{ label: string; value: string; italicPart?: string }>,
  colWidths: [number, number, number],
  fontSizePt = 10,
  compact = false,
): Table {
  const padV = compact ? 8 : 20;
  const lineH = compact ? 200 : 240;
  return new Table({
    width: { size: colWidths[0] + colWidths[1] + colWidths[2], type: WidthType.DXA },
    columnWidths: [...colWidths],
    indent: { size: 0, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: rows.map((item) => {
      const labelRuns: TextRun[] = item.italicPart
        ? [
          run(item.label, { sizePt: fontSizePt }),
          run(' (', { sizePt: fontSizePt }),
          run(item.italicPart, { sizePt: fontSizePt, italics: true }),
          run(')', { sizePt: fontSizePt }),
        ]
        : [run(item.label, { sizePt: fontSizePt })];

      return new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: colWidths[0], type: WidthType.DXA },
            margins: { top: padV, bottom: padV, left: 0, right: 0 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0, line: lineH },
                children: labelRuns,
              }),
            ],
          }),
          new TableCell({
            width: { size: colWidths[1], type: WidthType.DXA },
            margins: { top: padV, bottom: padV, left: 0, right: 40 },
            children: [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { before: 0, after: 0, line: lineH },
                children: [run(':', { sizePt: fontSizePt })],
              }),
            ],
          }),
          new TableCell({
            width: { size: colWidths[2], type: WidthType.DXA },
            margins: { top: padV, bottom: padV, left: 40, right: 0 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0, line: lineH },
                children: [run(item.value, { sizePt: fontSizePt })],
              }),
            ],
          }),
        ],
      });
    }),
  });
}

export function createSignatureTable(
  sig: SignatureFields,
  totalWidthDxa: number,
  fontSizePt = 10,
  compact = false,
): Table {
  const { dateLine, roleLine, signatureSpace, nameLine } = getSignatureLines(sig);
  const oneSpaceDxa = 60; // ~3pt (1 space in Times New Roman)
  const leftWidth = Math.round(totalWidthDxa * 0.54) - oneSpaceDxa;
  const rightWidth = totalWidthDxa - leftWidth;
  const ttdGap = compact ? 620 : 800;
  const manualGap = compact ? 480 : 620;
  const ttdIndent = (compact ? 400 : 440) + oneSpaceDxa;

  const rightParagraphs: Paragraph[] = [
    new Paragraph({
      indent: { left: oneSpaceDxa },
      spacing: { before: 0, after: 20 },
      children: [run(dateLine, { sizePt: fontSizePt })],
    }),
    new Paragraph({
      spacing: { before: 0, after: signatureSpace ? ttdGap : manualGap },
      children: [run(roleLine, { sizePt: fontSizePt })],
    }),
  ];

  if (signatureSpace) {
    rightParagraphs.push(
      new Paragraph({
        // Align "${ttd_pengirim}" under the second "a" in "${jabatan_pengirim},"
        indent: { left: ttdIndent },
        spacing: { before: 0, after: ttdGap },
        children: [run(signatureSpace, { sizePt: fontSizePt })],
      }),
    );
  }

  rightParagraphs.push(
    new Paragraph({
      spacing: { before: 0, after: 0 },
      children: [run(nameLine, { sizePt: fontSizePt, bold: true })],
    }),
  );

  return new Table({
    width: { size: totalWidthDxa, type: WidthType.DXA },
    columnWidths: [leftWidth, rightWidth],
    indent: { size: 0, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: leftWidth, type: WidthType.DXA },
            margins: { top: 0, bottom: 0, left: 0, right: 0 },
            children: [new Paragraph({ children: [] })],
          }),
          new TableCell({
            width: { size: rightWidth, type: WidthType.DXA },
            margins: { top: 0, bottom: 0, left: 0, right: 0 },
            children: rightParagraphs,
          }),
        ],
      }),
    ],
  });
}

export function multilineParagraphs(
  text: string,
  opts?: {
    sizePt?: number;
    bold?: boolean;
    italics?: boolean;
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
  },
): Paragraph[] {
  const lines = text.split('\n');
  return lines.map(
    (line) =>
      new Paragraph({
        alignment: opts?.alignment ?? AlignmentType.CENTER,
        spacing: { before: 0, after: 0, line: 220 },
        children: [
          run(line, {
            sizePt: opts?.sizePt ?? 9.5,
            bold: opts?.bold,
            italics: opts?.italics,
          }),
        ],
      }),
  );
}

export function makeCell(options: {
  widthDxa: number;
  children: Paragraph[];
  rowSpan?: number;
  columnSpan?: number;
  shading?: typeof HEADER_SHADING | typeof GROUP_SHADING;
  padV?: number;
  padH?: number;
  vAlign?: 'top' | 'center' | 'bottom';
}): TableCell {
  const padV = options.padV ?? 55;
  const padH = options.padH ?? 70;
  return new TableCell({
    width: { size: options.widthDxa, type: WidthType.DXA },
    rowSpan: options.rowSpan,
    columnSpan: options.columnSpan,
    shading: options.shading,
    verticalAlign: options.vAlign ?? 'center',
    margins: { top: padV, bottom: padV, left: padH, right: padH },
    children: options.children,
  });
}
