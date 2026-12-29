import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { CellHookData, RowInput } from 'jspdf-autotable';
import kopUrl from '../../assets/kop-bbkk.png';
import { OFFICIAL_FOOTER, TEMPLATE_TEXT } from '../../constants/templates';
import type {
  AirMinumFormData,
  AnyLhuPayload,
  KimiaAirFormData,
  MakananFormData,
  SignatureFields,
  UsapAlatFormData,
} from '../../types/lhu';
import {
  formatIndonesianLongDate,
  formatLetterNumber,
  formatQuotedSampleCell,
  formatResultWithUnit,
  formatShortDateWithTime,
  getSignatureLines,
  normalizeAbbreviationDots,
  normalizeDecimalComma,
} from '../../utils/formatters';

type PdfWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY: number };
};

const A4_W = 210;
const A4_H = 297;
const MARGIN_LEFT = 30; // 3.00cm official left margin
const MARGIN_RIGHT = 20; // 2.00cm official right margin
const CONTENT_W = A4_W - MARGIN_LEFT - MARGIN_RIGHT; // 160.00mm (16.00cm)
const CONTENT_CENTER_X = MARGIN_LEFT + CONTENT_W / 2; // 110.00mm
// Kop image (1813x2564px) visible ink spans x=85..1721 (1636px); scale so ink aligns to exact 30mm left & 20mm right
const KOP_INK_SPAN_MM = A4_W * (1636 / 1813);
const KOP_SCALE = CONTENT_W / KOP_INK_SPAN_MM;
const KOP_W = A4_W * KOP_SCALE; // 177.32mm
const KOP_H = A4_H * KOP_SCALE; // 250.78mm
const KOP_X = MARGIN_LEFT - KOP_W * (85 / 1813); // 21.69mm so ink left aligns at 30mm and right at 20mm
// Reserve ~22mm below Arial 9pt footer box consistently across all 4 templates
const FOOTER_DISCLAIMER_Y = 249;
const FOOTER_SAFE_TOP_Y = 244;
const TABLE_BOTTOM_MARGIN = 53;

let cachedKopDataUrl: string | null = null;

async function getKopDataUrl(): Promise<string> {
  if (cachedKopDataUrl) return cachedKopDataUrl;
  const response = await fetch(kopUrl);
  const blob = await response.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal memuat aset kop surat'));
    reader.readAsDataURL(blob);
  });
  cachedKopDataUrl = dataUrl;
  return dataUrl;
}

function drawKopBackground(doc: jsPDF, kopDataUrl: string): void {
  doc.addImage(kopDataUrl, 'PNG', KOP_X, 0, KOP_W, KOP_H, 'bbkk_kop', 'FAST');
}

interface StyledToken {
  text: string;
  url?: string;
}

interface TextSpan {
  text: string;
  bold?: boolean;
  italics?: boolean;
}

function getSpaceWidth(doc: jsPDF): number {
  return doc.getTextWidth('a b') - doc.getTextWidth('ab');
}

function measureSpanText(doc: jsPDF, text: string, bold?: boolean, italics?: boolean): number {
  const style = bold && italics ? 'bolditalic' : bold ? 'bold' : italics ? 'italic' : 'normal';
  doc.setFont('times', style);
  const trimmed = text.replace(/ +$/, '');
  const trailingSpaces = text.length - trimmed.length;
  return doc.getTextWidth(trimmed) + trailingSpaces * getSpaceWidth(doc);
}

function drawStyledHeaderLines(
  doc: jsPDF,
  data: CellHookData,
  lines: ReadonlyArray<ReadonlyArray<TextSpan>>,
  fontSizePt: number,
): void {
  const lineHeightMm = fontSizePt * 0.42;
  const totalHeightMm = lines.length * lineHeightMm;
  const startY =
    data.cell.y + (data.cell.height - totalHeightMm) / 2 + fontSizePt * 0.31;

  doc.setFontSize(fontSizePt);
  doc.setTextColor(0, 0, 0);

  lines.forEach((spans, idx) => {
    const lineW = spans.reduce(
      (sum, span) => sum + measureSpanText(doc, span.text, span.bold, span.italics),
      0,
    );
    let cursorX = data.cell.x + (data.cell.width - lineW) / 2;
    const baselineY = startY + idx * lineHeightMm;

    for (const span of spans) {
      const style =
        span.bold && span.italics
          ? 'bolditalic'
          : span.bold
            ? 'bold'
            : span.italics
              ? 'italic'
              : 'normal';
      doc.setFont('times', style);
      doc.text(span.text, cursorX, baselineY);
      cursorX += measureSpanText(doc, span.text, span.bold, span.italics);
    }
  });
}

function drawWrappedSpans(
  doc: jsPDF,
  spans: ReadonlyArray<TextSpan>,
  startX: number,
  startY: number,
  maxWidth: number,
  lineHeightMm: number,
  fontSizePt: number,
): number {
  doc.setFontSize(fontSizePt);
  doc.setFont('times', 'normal');
  const spaceW = getSpaceWidth(doc);

  const words: Array<{ text: string; bold?: boolean; italics?: boolean }> = [];
  for (const span of spans) {
    const parts = span.text.split(/(\s+)/).filter(Boolean);
    for (const part of parts) {
      words.push({ text: part, bold: span.bold, italics: span.italics });
    }
  }

  const lines: Array<Array<{ text: string; bold?: boolean; italics?: boolean; w: number }>> = [];
  let currentLine: Array<{ text: string; bold?: boolean; italics?: boolean; w: number }> = [];
  let currentW = 0;

  for (const token of words) {
    const isSpace = /^\s+$/.test(token.text);
    if (isSpace && currentLine.length === 0) continue;

    const style =
      token.bold && token.italics
        ? 'bolditalic'
        : token.bold
          ? 'bold'
          : token.italics
            ? 'italic'
            : 'normal';
    doc.setFont('times', style);
    const w = isSpace ? spaceW : doc.getTextWidth(token.text);

    if (!isSpace && currentLine.length > 0 && currentW + w > maxWidth) {
      while (currentLine.length > 0 && /^\s+$/.test(currentLine[currentLine.length - 1].text)) {
        currentLine.pop();
      }
      lines.push(currentLine);
      currentLine = [{ ...token, w }];
      currentW = w;
    } else {
      currentLine.push({ ...token, w });
      currentW += w;
    }
  }

  while (currentLine.length > 0 && /^\s+$/.test(currentLine[currentLine.length - 1].text)) {
    currentLine.pop();
  }
  if (currentLine.length > 0) lines.push(currentLine);

  lines.forEach((line, idx) => {
    let cursorX = startX;
    const baselineY = startY + idx * lineHeightMm;
    for (const token of line) {
      if (!/^\s+$/.test(token.text)) {
        const style =
          token.bold && token.italics
            ? 'bolditalic'
            : token.bold
              ? 'bold'
              : token.italics
                ? 'italic'
                : 'normal';
        doc.setFont('times', style);
        doc.text(token.text, cursorX, baselineY);
      }
      cursorX += token.w;
    }
  });

  doc.setFont('times', 'normal');
  return startY + lines.length * lineHeightMm;
}

function drawOfficialFooter(doc: jsPDF, marginLeft: number, marginRight: number): void {
  const contentW = A4_W - marginLeft - marginRight;
  const disclaimerY = FOOTER_DISCLAIMER_Y;

  doc.setFont('times', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(89, 89, 89);
  doc.text(OFFICIAL_FOOTER.disclaimerId, marginLeft, disclaimerY);

  doc.setFont('times', 'italic');
  doc.text(OFFICIAL_FOOTER.disclaimerEn, marginLeft, disclaimerY + 3.6);

  // Match exact 3-line official footer wrap in Arial (Helvetica) 8pt
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const spaceW = getSpaceWidth(doc);

  const lines: StyledToken[][] = [
    [
      {
        text: 'Kementerian Kesehatan tidak menerima suap dan/atau gratifikasi dalam bentuk apapun. Jika terdapat potensi suap',
      },
    ],
    [
      { text: 'atau gratifikasi silakan laporkan melalui HALO KEMENKES 1500567 dan ' },
      { text: OFFICIAL_FOOTER.wbsUrl, url: OFFICIAL_FOOTER.wbsUrl },
      { text: '. Untuk verifikasi' },
    ],
    [
      { text: 'keaslian tanda tangan elektronik, silakan unggah dokumen pada laman ' },
      { text: OFFICIAL_FOOTER.tteUrl, url: OFFICIAL_FOOTER.tteUrl },
      { text: OFFICIAL_FOOTER.antiGratifikasiSuffix },
    ],
  ];

  const padX = 2.4;
  const lineH = 3.85;
  const padTop = 4.5;
  const padBottom = 2.4;
  const boxY = disclaimerY + 5.6;
  const boxH = padTop + (lines.length - 1) * lineH + padBottom;

  doc.setDrawColor(102, 102, 102);
  doc.setLineWidth(0.28);
  doc.rect(marginLeft, boxY, contentW, boxH, 'S');

  lines.forEach((line, lineIdx) => {
    let cursorX = marginLeft + padX;
    const baselineY = boxY + padTop + lineIdx * lineH;
    for (const token of line) {
      const trimmed = token.text.replace(/ +$/, '');
      const trailingSpaces = token.text.length - trimmed.length;
      const wordW = doc.getTextWidth(trimmed);
      if (token.url) {
        doc.setTextColor(51, 102, 238);
        doc.text(trimmed, cursorX, baselineY);
        doc.setDrawColor(51, 102, 238);
        doc.setLineWidth(0.2);
        doc.line(cursorX, baselineY + 0.55, cursorX + wordW, baselineY + 0.55);
        doc.link(cursorX, baselineY - 2.9, wordW, 3.6, { url: token.url });
      } else {
        doc.setTextColor(102, 102, 102);
        doc.text(trimmed, cursorX, baselineY);
      }
      cursorX += wordW + trailingSpaces * spaceW;
    }
  });

  doc.setDrawColor(0, 0, 0);
  doc.setTextColor(0, 0, 0);
}

function drawTitleAndNumber(
  doc: jsPDF,
  y: number,
  letterNumberText: string,
  withAsterisk: boolean,
  compact = false,
): number {
  const titleSpans: TextSpan[] = [
    { text: 'LAPORAN HASIL UJI (', bold: true },
    { text: 'TEST REPORT', bold: true, italics: true },
    { text: withAsterisk ? ')*' : ')', bold: true },
  ];

  const titlePt = compact ? 12.5 : 13.5;
  const numPt = compact ? 10.5 : 11;
  const titleY = y + 4.5;

  doc.setFontSize(titlePt);
  const titleW = titleSpans.reduce(
    (sum, s) => sum + measureSpanText(doc, s.text, s.bold, s.italics),
    0,
  );
  let cursorX = CONTENT_CENTER_X - titleW / 2;
  for (const span of titleSpans) {
    doc.setFont('times', span.italics ? 'bolditalic' : 'bold');
    doc.text(span.text, cursorX, titleY);
    cursorX += measureSpanText(doc, span.text, span.bold, span.italics);
  }

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.35);
  doc.line(
    CONTENT_CENTER_X - titleW / 2,
    titleY + 0.9,
    CONTENT_CENTER_X + titleW / 2,
    titleY + 0.9,
  );

  doc.setFont('times', 'normal');
  doc.setFontSize(numPt);
  doc.text(letterNumberText, CONTENT_CENTER_X, titleY + (compact ? 4.6 : 5.5), {
    align: 'center',
  });
  return titleY + (compact ? 13.5 : 16);
}

function drawMetadataRows(
  doc: jsPDF,
  startY: number,
  marginLeft: number,
  marginRight: number,
  labelWidth: number,
  rows: ReadonlyArray<{ label: string; italicPart?: string; value: string }>,
  fontSizePt = 10,
  rowGapMm = 1.2,
): number {
  const colonX = marginLeft + labelWidth;
  const valueX = colonX + 3.2;
  const maxValW = A4_W - valueX - marginRight;
  let y = startY;

  doc.setFontSize(fontSizePt);

  for (const row of rows) {
    if (row.italicPart) {
      let cx = marginLeft;
      doc.setFont('times', 'normal');
      const openText = `${row.label} (`;
      doc.text(openText, cx, y);
      cx += measureSpanText(doc, openText);
      doc.setFont('times', 'italic');
      doc.text(row.italicPart, cx, y);
      cx += measureSpanText(doc, row.italicPart, false, true);
      doc.setFont('times', 'normal');
      doc.text(')', cx, y);
    } else {
      doc.setFont('times', 'normal');
      doc.text(row.label, marginLeft, y);
    }

    doc.setFont('times', 'normal');
    doc.text(':', colonX, y);
    const wrapped = doc.splitTextToSize(row.value || '', maxValW);
    doc.text(wrapped, valueX, y);
    const lineCount = Math.max(1, wrapped.length);
    y += lineCount * (fontSizePt * 0.42) + rowGapMm;
  }

  return y + (rowGapMm < 1 ? 1 : 2);
}

function drawSignatureBlock(
  doc: jsPDF,
  startY: number,
  sig: SignatureFields,
  marginLeft: number,
  marginRight: number,
  topMarginNewPage: number,
  kopDataUrl: string,
  fontSizePt = 10,
  compact = false,
): void {
  const { dateLine, roleLine, signatureSpace, nameLine } = getSignatureLines(sig);
  const roleStep = compact ? 4.5 : 5;
  const ttdStep = compact ? 22.5 : 26;
  const nameStep = compact ? 40.5 : 47;
  const manualNameStep = compact ? 22 : 26;
  const sigNeededH = signatureSpace ? (compact ? 44 : 52) : compact ? 28 : 34;

  let y = startY;
  if (y + sigNeededH > FOOTER_SAFE_TOP_Y) {
    doc.addPage();
    drawKopBackground(doc, kopDataUrl);
    y = topMarginNewPage;
  }

  const contentW = A4_W - marginLeft - marginRight;
  const sigX = marginLeft + contentW * 0.56;

  doc.setFont('times', 'normal');
  doc.setFontSize(fontSizePt);
  const oneSpaceW = getSpaceWidth(doc);
  const shiftedX = sigX - oneSpaceW;
  const maxSigW = A4_W - marginRight - shiftedX;

  if (dateLine.trimStart()) {
    doc.text(doc.splitTextToSize(dateLine, A4_W - marginRight - sigX), sigX, y);
  }
  doc.text(doc.splitTextToSize(roleLine || '', maxSigW), shiftedX, y + roleStep);

  if (signatureSpace) {
    // Align "${ttd_pengirim}" under the second "a" in "${jabatan_pengirim},"
    const ttdOffset = doc.getTextWidth('${jab');
    doc.text(signatureSpace, sigX + ttdOffset, y + ttdStep);
    doc.setFont('times', 'bold');
    doc.text(doc.splitTextToSize(nameLine || '', maxSigW), shiftedX, y + nameStep);
  } else {
    doc.setFont('times', 'bold');
    doc.text(doc.splitTextToSize(nameLine || '', maxSigW), shiftedX, y + manualNameStep);
  }
  doc.setFont('times', 'normal');
}

function ensureSpaceOrAddPage(
  doc: jsPDF,
  y: number,
  neededH: number,
  topMargin: number,
  kopDataUrl: string,
): number {
  if (y + neededH > FOOTER_SAFE_TOP_Y) {
    doc.addPage();
    drawKopBackground(doc, kopDataUrl);
    return topMargin;
  }
  return y;
}

function sanitizePdfText(text: string): string {
  // Standard PDF Times font uses WinAnsi; replace Greek beta with ASCII "beta" for crisp vector text
  return text.replace(/β/g, 'beta');
}

function buildBakuMutuHeadLines(
  doc: jsPDF,
  englishLabel: string,
  headerText: string,
  cellWidthMm: number,
): TextSpan[][] {
  doc.setFont('times', 'normal');
  doc.setFontSize(8);
  const wrapped = doc.splitTextToSize(headerText, Math.max(20, cellWidthMm - 5));
  return [
    [
      { text: 'Baku Mutu (', bold: true },
      { text: englishLabel, bold: true, italics: true },
      { text: '):', bold: true },
    ],
    ...wrapped.map((line: string) => [{ text: line }]),
  ];
}

function renderAirMinum(doc: PdfWithAutoTable, data: AirMinumFormData, kopDataUrl: string): void {
  const marginL = MARGIN_LEFT;
  const marginR = MARGIN_RIGHT;
  const topY = 46;

  let y = drawTitleAndNumber(doc, topY, formatLetterNumber(data.letterNumber, 'upper'), true);
  y = drawMetadataRows(
    doc,
    y,
    marginL,
    marginR,
    56,
    [
      {
        label: 'Jenis Sampel',
        italicPart: 'Sample types',
        value: normalizeAbbreviationDots(data.jenisSampel),
      },
      {
        label: 'Berasal dari',
        italicPart: 'Derived from',
        value: normalizeAbbreviationDots(data.berasalDari),
      },
      {
        label: 'Diambil/dikirim oleh',
        italicPart: 'Taken/sent by',
        value: normalizeAbbreviationDots(data.petugas),
      },
      {
        label: 'Diterima tanggal',
        italicPart: 'Received on',
        value: formatIndonesianLongDate(data.diterimaTanggalIso),
      },
    ],
    10,
  );

  y = drawWrappedSpans(
    doc,
    [
      { text: 'Hasil uji sebagai berikut (' },
      { text: 'Results as follow', italics: true },
      { text: '):' },
    ],
    marginL,
    y + 0.5,
    A4_W - marginL - marginR,
    4.5,
    10,
  );

  const takenLine = formatShortDateWithTime(data.diambilTanggalIso, data.diambilJam);
  const examinedLine = formatShortDateWithTime(data.diperiksaTanggalIso, data.diperiksaJam);
  const dateCell = [takenLine, examinedLine].filter(Boolean).join('\n');

  const styledHead: Record<string, { lines: ReadonlyArray<ReadonlyArray<TextSpan>>; fontSize: number }> = {
    '0:0': {
      fontSize: 9,
      lines: [
        [{ text: 'Titik Pengambilan Sampel', bold: true }],
        [{ text: '(Sampling point)', italics: true }],
      ],
    },
    '0:1': {
      fontSize: 9,
      lines: [
        [{ text: 'Diambil Tgl/Jam', bold: true }],
        [{ text: '(Taken date/time)', italics: true }],
        [{ text: 'Diperiksa Tgl/Jam', bold: true }],
        [{ text: '(Examined date/time)', italics: true }],
      ],
    },
    '0:2': {
      fontSize: 9,
      lines: [
        [{ text: 'Hasil Uji CFU/ml Sampel', bold: true }],
        [{ text: 'Test Results CFU/ml Sample', italics: true }],
      ],
    },
    '0:4': {
      fontSize: 8,
      lines: buildBakuMutuHeadLines(doc, 'Requirements', TEMPLATE_TEXT.airMinum.bakuMutuHeader, 42),
    },
  };

  autoTable(doc, {
    startY: y + 1,
    margin: { top: topY, left: marginL, right: marginR, bottom: TABLE_BOTTOM_MARGIN },
    theme: 'grid',
    showHead: 'everyPage',
    styles: {
      font: 'times',
      fontSize: 9.5,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.2,
      halign: 'center',
      valign: 'middle',
      cellPadding: 2.5,
    },
    headStyles: {
      fillColor: [242, 244, 247],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      fontSize: 9,
    },
    columnStyles: {
      0: { cellWidth: 33 },
      1: { cellWidth: 33 },
      2: { cellWidth: 26 },
      3: { cellWidth: 26 },
      4: { cellWidth: 42 },
    },
    head: [
      [
        { content: 'Titik Pengambilan Sampel\n(Sampling point)', rowSpan: 2 },
        {
          content: 'Diambil Tgl/Jam\n(Taken date/time)\nDiperiksa Tgl/Jam\n(Examined date/time)',
          rowSpan: 2,
        },
        { content: 'Hasil Uji CFU/ml Sampel\nTest Results CFU/ml Sample', colSpan: 2 },
        {
          content: `Baku Mutu (Requirements):\n${TEMPLATE_TEXT.airMinum.bakuMutuHeader}`,
          rowSpan: 2,
          styles: { fontSize: 8, fontStyle: 'normal' },
        },
      ],
      [
        { content: 'Total Coliform' },
        { content: 'Escherichia coli', styles: { fontStyle: 'bolditalic' } },
      ],
    ],
    body: [
      [
        normalizeAbbreviationDots(data.titikPengambilan),
        dateCell,
        formatResultWithUnit(data.totalColiform, 'CFU/ml'),
        formatResultWithUnit(data.escherichiaColi, 'CFU/ml'),
        formatResultWithUnit(data.bakuMutu, 'CFU/ml'),
      ],
    ],
    willDrawCell: (hookData) => {
      if (hookData.section === 'head') {
        const key = `${hookData.row.index}:${hookData.column.index}`;
        if (styledHead[key]) hookData.cell.text = [];
      }
    },
    didDrawCell: (hookData) => {
      if (hookData.section === 'head') {
        const spec = styledHead[`${hookData.row.index}:${hookData.column.index}`];
        if (spec) drawStyledHeaderLines(doc, hookData, spec.lines, spec.fontSize);
      }
    },
    willDrawPage: (hookData) => {
      if (hookData.pageNumber > 1) {
        drawKopBackground(doc, kopDataUrl);
      }
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 40) + 7;
  const contentW = A4_W - marginL - marginR;

  y = ensureSpaceOrAddPage(doc, y, 24, topY, kopDataUrl);
  y = drawWrappedSpans(
    doc,
    [
      { text: TEMPLATE_TEXT.airMinum.methodPrefix },
      { text: TEMPLATE_TEXT.airMinum.methodInfoEn, italics: true },
      { text: TEMPLATE_TEXT.airMinum.methodMid },
      { text: TEMPLATE_TEXT.airMinum.methodTestEn, italics: true },
      { text: TEMPLATE_TEXT.airMinum.methodBodyBeforeItalic },
      { text: TEMPLATE_TEXT.airMinum.methodItalic, italics: true },
      { text: TEMPLATE_TEXT.airMinum.methodSuffix },
    ],
    marginL,
    y,
    contentW,
    4.6,
    10,
  );
  y += 2;

  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  doc.text(TEMPLATE_TEXT.airMinum.noteId, marginL, y);
  doc.setFont('times', 'italic');
  doc.text(TEMPLATE_TEXT.airMinum.noteEn, marginL, y + 4.5);

  drawSignatureBlock(doc, y + 14, data.signature, marginL, marginR, topY, kopDataUrl, 10);
}

function renderKimiaAir(doc: PdfWithAutoTable, data: KimiaAirFormData, kopDataUrl: string): void {
  const marginL = MARGIN_LEFT;
  const marginR = MARGIN_RIGHT;
  const topY = 43;
  const contentW = A4_W - marginL - marginR;

  let y = drawTitleAndNumber(doc, topY, formatLetterNumber(data.letterNumber, 'title'), false, true);
  y = drawMetadataRows(
    doc,
    y,
    marginL,
    marginR,
    31,
    [
      { label: 'Jenis air', value: normalizeAbbreviationDots(data.jenisAir) },
      { label: 'Berasal dari', value: normalizeAbbreviationDots(data.berasalDari) },
      { label: 'Petugas', value: normalizeAbbreviationDots(data.petugas) },
      {
        label: 'Diambil/diterima tgl.',
        value: formatIndonesianLongDate(data.diambilDiterimaTanggalIso),
      },
      { label: 'Lokasi pengambilan', value: normalizeAbbreviationDots(data.lokasiPengambilan) },
    ],
    9,
    0.45,
  );

  doc.setFont('times', 'bold');
  doc.setFontSize(9);
  doc.text(TEMPLATE_TEXT.kimiaAir.subtitleLine1, CONTENT_CENTER_X, y + 1, { align: 'center' });
  doc.setFontSize(8.3);
  doc.text(TEMPLATE_TEXT.kimiaAir.subtitleLine2, CONTENT_CENTER_X, y + 4.4, { align: 'center' });
  doc.text(TEMPLATE_TEXT.kimiaAir.subtitleLine3, CONTENT_CENTER_X, y + 7.8, { align: 'center' });
  y += 10;

  const bodyRows: RowInput[] = [];
  for (const group of data.groups) {
    if (group.parameters.length === 0) continue;
    bodyRows.push([
      { content: '', styles: { fillColor: [250, 250, 250] } },
      {
        content: group.title,
        styles: { fillColor: [250, 250, 250], fontStyle: 'bold', halign: 'left', fontSize: 8.3 },
      },
      { content: '', styles: { fillColor: [250, 250, 250] } },
      { content: '', styles: { fillColor: [250, 250, 250] } },
      { content: '', styles: { fillColor: [250, 250, 250] } },
      { content: '', styles: { fillColor: [250, 250, 250] } },
      { content: '', styles: { fillColor: [250, 250, 250] } },
    ]);

    group.parameters.forEach((param, idx) => {
      bodyRows.push([
        `${idx + 1}.`,
        {
          content: normalizeAbbreviationDots(param.name),
          styles: { halign: 'left', fontSize: 8.3 },
        },
        param.unit,
        param.maxLimit,
        { content: param.method, styles: { fontSize: 7.2 } },
        normalizeDecimalComma(param.result),
        {
          content: normalizeAbbreviationDots(param.note),
          styles: { halign: 'left', fontSize: 7.2 },
        },
      ]);
    });
  }

  autoTable(doc, {
    startY: y,
    margin: { top: topY, left: marginL, right: marginR, bottom: TABLE_BOTTOM_MARGIN },
    theme: 'grid',
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    styles: {
      font: 'times',
      fontSize: 7.8,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.2,
      halign: 'center',
      valign: 'middle',
      cellPadding: { top: 0.6, bottom: 0.6, left: 1.3, right: 1.3 },
    },
    headStyles: {
      fillColor: [242, 244, 247],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      fontSize: 7.9,
    },
    columnStyles: {
      0: { cellWidth: 8 },
      1: { cellWidth: 38 },
      2: { cellWidth: 15 },
      3: { cellWidth: 28 },
      4: { cellWidth: 26 },
      5: { cellWidth: 22 },
      6: { cellWidth: 23 },
    },
    head: [
      [
        'No.',
        'Parameter yang diperiksa',
        'Satuan',
        'Kadar maksimum yang diperbolehkan',
        'Metode Pengujian',
        'Hasil Pengujian',
        'Keterangan',
      ],
    ],
    body: bodyRows,
    willDrawPage: (hookData) => {
      if (hookData.pageNumber > 1) {
        drawKopBackground(doc, kopDataUrl);
      }
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 60) + 3.5;
  y = ensureSpaceOrAddPage(doc, y, 12, topY, kopDataUrl);

  doc.setFont('times', 'normal');
  doc.setFontSize(8.7);
  doc.text(TEMPLATE_TEXT.kimiaAir.noteId, marginL, y);

  doc.setFont('times', 'bold');
  const labelKesimpulan = 'Kesimpulan:';
  doc.text(labelKesimpulan, marginL, y + 4);
  const labelW = doc.getTextWidth(labelKesimpulan) + getSpaceWidth(doc);

  doc.setFont('times', 'normal');
  const conclLines = doc.splitTextToSize(
    normalizeAbbreviationDots(data.kesimpulan),
    contentW - labelW,
  );
  doc.text(conclLines, marginL + labelW, y + 4);
  const afterConclY = y + 4 + conclLines.length * 3.7 + 4;

  drawSignatureBlock(doc, afterConclY, data.signature, marginL, marginR, topY, kopDataUrl, 9.5, true);
}

function renderMakanan(doc: PdfWithAutoTable, data: MakananFormData, kopDataUrl: string): void {
  const marginL = MARGIN_LEFT;
  const marginR = MARGIN_RIGHT;
  const topY = 46;
  const contentW = A4_W - marginL - marginR;

  let y = drawTitleAndNumber(doc, topY, formatLetterNumber(data.letterNumber, 'upper'), true);
  y = drawMetadataRows(
    doc,
    y,
    marginL,
    marginR,
    48,
    [
      {
        label: 'Jenis Sampel',
        italicPart: 'Sample types',
        value: normalizeAbbreviationDots(data.jenisSampel),
      },
      {
        label: 'Berasal dari',
        italicPart: 'Derived from',
        value: normalizeAbbreviationDots(data.berasalDari),
      },
      {
        label: 'Petugas',
        italicPart: 'Officer',
        value: normalizeAbbreviationDots(data.petugas),
      },
      {
        label: 'Diterima tanggal',
        italicPart: 'Received on',
        value: formatIndonesianLongDate(data.diterimaTanggalIso),
      },
    ],
    10,
  );

  const sampleCell = formatQuotedSampleCell(
    normalizeAbbreviationDots(data.jenisMakanan),
    normalizeAbbreviationDots(data.titikPengambilan),
  );
  const takenLine = formatShortDateWithTime(data.diambilTanggalIso, data.diambilJam);
  const examinedLine = formatShortDateWithTime(data.diperiksaTanggalIso, data.diperiksaJam);
  const dateCell = [takenLine, examinedLine].filter(Boolean).join('\n');

  const styledHead: Record<string, { lines: ReadonlyArray<ReadonlyArray<TextSpan>>; fontSize: number }> = {
    '0:0': {
      fontSize: 9,
      lines: [
        [{ text: 'Jenis Makanan &', bold: true }],
        [{ text: 'Titik Pengambilan Sampel', bold: true }],
        [{ text: '(Sampling point)', italics: true }],
      ],
    },
    '0:1': {
      fontSize: 9,
      lines: [
        [{ text: 'Diambil Tgl/Jam', bold: true }],
        [{ text: '(Taken date/time)', italics: true }],
        [{ text: 'Diperiksa Tgl/Jam', bold: true }],
        [{ text: '(Examined date/time)', italics: true }],
      ],
    },
    '0:2': {
      fontSize: 9,
      lines: [
        [{ text: 'Hasil Uji CFU/gram Sampel', bold: true }],
        [{ text: 'Test Results CFU/gram Sample', italics: true }],
      ],
    },
    '0:4': {
      fontSize: 8,
      lines: buildBakuMutuHeadLines(doc, 'Quality Standard', TEMPLATE_TEXT.makanan.bakuMutuHeader, 43),
    },
  };

  autoTable(doc, {
    startY: y + 1,
    margin: { top: topY, left: marginL, right: marginR, bottom: TABLE_BOTTOM_MARGIN },
    theme: 'grid',
    showHead: 'everyPage',
    styles: {
      font: 'times',
      fontSize: 9.5,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.2,
      halign: 'center',
      valign: 'middle',
      cellPadding: 2.5,
    },
    headStyles: {
      fillColor: [242, 244, 247],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      fontSize: 9,
    },
    columnStyles: {
      0: { cellWidth: 34 },
      1: { cellWidth: 33 },
      2: { cellWidth: 25 },
      3: { cellWidth: 25 },
      4: { cellWidth: 43 },
    },
    head: [
      [
        {
          content: 'Jenis Makanan &\nTitik Pengambilan Sampel\n(Sampling point)',
          rowSpan: 2,
        },
        {
          content: 'Diambil Tgl/Jam\n(Taken date/time)\nDiperiksa Tgl/Jam\n(Examined date/time)',
          rowSpan: 2,
        },
        { content: 'Hasil Uji CFU/gram Sampel\nTest Results CFU/gram Sample', colSpan: 2 },
        {
          content: `Baku Mutu (Quality Standard):\n${TEMPLATE_TEXT.makanan.bakuMutuHeader}`,
          rowSpan: 2,
          styles: { fontSize: 8, fontStyle: 'normal' },
        },
      ],
      [
        { content: 'Total Coliform' },
        { content: 'Escherichia coli', styles: { fontStyle: 'bolditalic' } },
      ],
    ],
    body: [
      [
        sampleCell,
        dateCell,
        formatResultWithUnit(data.totalColiform, 'CFU/gr'),
        formatResultWithUnit(data.escherichiaColi, 'CFU/gr'),
        data.bakuMutu,
      ],
    ],
    willDrawCell: (hookData) => {
      if (hookData.section === 'head') {
        const key = `${hookData.row.index}:${hookData.column.index}`;
        if (styledHead[key]) hookData.cell.text = [];
      }
    },
    didDrawCell: (hookData) => {
      if (hookData.section === 'head') {
        const spec = styledHead[`${hookData.row.index}:${hookData.column.index}`];
        if (spec) drawStyledHeaderLines(doc, hookData, spec.lines, spec.fontSize);
      }
    },
    willDrawPage: (hookData) => {
      if (hookData.pageNumber > 1) {
        drawKopBackground(doc, kopDataUrl);
      }
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 40) + 7;
  y = ensureSpaceOrAddPage(doc, y, 28, topY, kopDataUrl);
  y = drawWrappedSpans(
    doc,
    [
      { text: TEMPLATE_TEXT.makanan.methodPrefix },
      { text: TEMPLATE_TEXT.makanan.methodTestEn, italics: true },
      { text: sanitizePdfText(TEMPLATE_TEXT.makanan.methodBodyBeforeItalic) },
      { text: sanitizePdfText(TEMPLATE_TEXT.makanan.methodEnglishTitle), italics: true },
    ],
    marginL,
    y,
    contentW,
    4.5,
    9.8,
  );
  y += 2;

  doc.setFont('times', 'normal');
  doc.setFontSize(9.8);
  doc.text(TEMPLATE_TEXT.makanan.noteId, marginL, y);
  doc.setFont('times', 'italic');
  doc.text(TEMPLATE_TEXT.makanan.noteEn, marginL, y + 4.5);

  drawSignatureBlock(doc, y + 14, data.signature, marginL, marginR, topY, kopDataUrl, 10);
}

function renderUsapAlat(doc: PdfWithAutoTable, data: UsapAlatFormData, kopDataUrl: string): void {
  const marginL = MARGIN_LEFT;
  const marginR = MARGIN_RIGHT;
  const topY = 46;
  const contentW = A4_W - marginL - marginR;

  let y = drawTitleAndNumber(doc, topY, formatLetterNumber(data.letterNumber, 'upper'), true);
  y = drawMetadataRows(
    doc,
    y,
    marginL,
    marginR,
    48,
    [
      {
        label: 'Jenis Sampel',
        italicPart: 'Sample types',
        value: normalizeAbbreviationDots(data.jenisSampel),
      },
      {
        label: 'Berasal dari',
        italicPart: 'Derived from',
        value: normalizeAbbreviationDots(data.berasalDari),
      },
      {
        label: 'Petugas',
        italicPart: 'Officer',
        value: normalizeAbbreviationDots(data.petugas),
      },
      {
        label: 'Diterima tanggal',
        italicPart: 'Received on',
        value: formatIndonesianLongDate(data.diterimaTanggalIso),
      },
    ],
    10,
  );

  const sampleCell = formatQuotedSampleCell(
    normalizeAbbreviationDots(data.jenisAlat),
    normalizeAbbreviationDots(data.titikPengambilan),
  );
  const takenLine = formatShortDateWithTime(data.diambilTanggalIso, data.diambilJam);
  const examinedLine = formatShortDateWithTime(data.diperiksaTanggalIso, data.diperiksaJam);
  const dateCell = [takenLine, examinedLine].filter(Boolean).join('\n');

  const styledHead: Record<string, { lines: ReadonlyArray<ReadonlyArray<TextSpan>>; fontSize: number }> = {
    '0:0': {
      fontSize: 9,
      lines: [
        [{ text: 'Jenis Sampel &', bold: true }],
        [{ text: 'Titik Pengambilan Sampel', bold: true }],
        [{ text: '(Sampling point)', italics: true }],
      ],
    },
    '0:1': {
      fontSize: 9,
      lines: [
        [{ text: 'Diambil Tgl/Jam', bold: true }],
        [{ text: '(Taken date/time)', italics: true }],
        [{ text: 'Diperiksa Tgl/Jam', bold: true }],
        [{ text: '(Examined date/time)', italics: true }],
      ],
    },
    '0:2': {
      fontSize: 9,
      lines: [
        [{ text: 'Jumlah Koloni/cm²', bold: true }],
        [{ text: 'Total Colony/cm²', italics: true }],
        [{ text: '(CFU/cm²)', bold: true }],
      ],
    },
    '0:3': {
      fontSize: 8,
      lines: buildBakuMutuHeadLines(doc, 'Quality Standard', TEMPLATE_TEXT.usapAlat.bakuMutuHeader, 46),
    },
  };

  autoTable(doc, {
    startY: y + 1,
    margin: { top: topY, left: marginL, right: marginR, bottom: TABLE_BOTTOM_MARGIN },
    theme: 'grid',
    showHead: 'everyPage',
    styles: {
      font: 'times',
      fontSize: 9.5,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.2,
      halign: 'center',
      valign: 'middle',
      cellPadding: 2.5,
    },
    headStyles: {
      fillColor: [242, 244, 247],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      fontSize: 9,
    },
    columnStyles: {
      0: { cellWidth: 40 },
      1: { cellWidth: 37 },
      2: { cellWidth: 37 },
      3: { cellWidth: 46 },
    },
    head: [
      [
        'Jenis Sampel &\nTitik Pengambilan Sampel\n(Sampling point)',
        'Diambil Tgl/Jam\n(Taken date/time)\nDiperiksa Tgl/Jam\n(Examined date/time)',
        'Jumlah Koloni/cm²\nTotal Colony/cm²\n(CFU/cm²)',
        {
          content: `Baku Mutu (Quality Standard):\n${TEMPLATE_TEXT.usapAlat.bakuMutuHeader}`,
          styles: { fontSize: 8, fontStyle: 'normal' },
        },
      ],
    ],
    body: [
      [
        sampleCell,
        dateCell,
        formatResultWithUnit(data.jumlahKoloni, 'CFU/cm2'),
        data.bakuMutu,
      ],
    ],
    willDrawCell: (hookData) => {
      if (hookData.section === 'head') {
        const key = `${hookData.row.index}:${hookData.column.index}`;
        if (styledHead[key]) hookData.cell.text = [];
      }
    },
    didDrawCell: (hookData) => {
      if (hookData.section === 'head') {
        const spec = styledHead[`${hookData.row.index}:${hookData.column.index}`];
        if (spec) drawStyledHeaderLines(doc, hookData, spec.lines, spec.fontSize);
      }
    },
    willDrawPage: (hookData) => {
      if (hookData.pageNumber > 1) {
        drawKopBackground(doc, kopDataUrl);
      }
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 40) + 7;
  y = ensureSpaceOrAddPage(doc, y, 24, topY, kopDataUrl);
  y = drawWrappedSpans(
    doc,
    [
      { text: TEMPLATE_TEXT.usapAlat.methodPrefix },
      { text: TEMPLATE_TEXT.usapAlat.methodInfoEn, italics: true },
      { text: TEMPLATE_TEXT.usapAlat.methodMid },
      { text: TEMPLATE_TEXT.usapAlat.methodTestEn, italics: true },
      { text: TEMPLATE_TEXT.usapAlat.methodBodyPrefix },
      { text: TEMPLATE_TEXT.usapAlat.methodEnglishTitle, italics: true },
    ],
    marginL,
    y,
    contentW,
    4.6,
    10,
  );
  y += 2;

  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  doc.text(TEMPLATE_TEXT.usapAlat.noteId, marginL, y);
  doc.setFont('times', 'italic');
  doc.text(TEMPLATE_TEXT.usapAlat.noteEn, marginL, y + 4.5);

  drawSignatureBlock(doc, y + 14, data.signature, marginL, marginR, topY, kopDataUrl, 10);
}

export async function generateLhuPdf(payload: AnyLhuPayload): Promise<Uint8Array> {
  const kopDataUrl = await getKopDataUrl();
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  }) as PdfWithAutoTable;

  drawKopBackground(doc, kopDataUrl);

  if (payload.type === 'air_minum') {
    renderAirMinum(doc, payload.data, kopDataUrl);
  } else if (payload.type === 'kimia_air' || payload.type === 'fisika_air') {
    renderKimiaAir(doc, payload.data, kopDataUrl);
  } else if (payload.type === 'makanan') {
    renderMakanan(doc, payload.data, kopDataUrl);
  } else {
    renderUsapAlat(doc, payload.data, kopDataUrl);
  }

  // Draw official disclaimer + anti-gratifikasi Kemenkes box on EVERY page
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);
    drawOfficialFooter(doc, MARGIN_LEFT, MARGIN_RIGHT);
  }

  const arrayBuffer = doc.output('arraybuffer');
  return new Uint8Array(arrayBuffer);
}
