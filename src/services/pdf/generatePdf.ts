import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { CellHookData, RowInput } from 'jspdf-autotable';
import footerGratifikasiUrl from '../../assets/footer-gratifikasi.png';
import kopUrl from '../../assets/kop-bbkk.png';
import { OFFICIAL_FOOTER, TEMPLATE_TEXT } from '../../constants/templates';
import type {
  AirMinumFormData,
  AnyLhuPayload,
  KimiaAirFormData,
  KimiaMakananFormData,
  MakananFormData,
  MikroUdaraFormData,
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
  splitItalicScientificTerms,
  splitMethodWithEnglishParts,
} from '../../utils/formatters';

type PdfWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY: number };
};

const A4_W = 210;
const A4_H = 297;
const TITLE_FONT_PT = 12;
const BODY_FONT_PT = 11;
const TABLE_FONT_PT = 10;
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

const assetDataUrlCache = new Map<string, string>();

async function fetchAssetDataUrl(url: string, errorLabel: string): Promise<string> {
  const cached = assetDataUrlCache.get(url);
  if (cached) return cached;
  const response = await fetch(url);
  const blob = await response.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(errorLabel));
    reader.readAsDataURL(blob);
  });
  assetDataUrlCache.set(url, dataUrl);
  return dataUrl;
}

function getKopDataUrl(): Promise<string> {
  return fetchAssetDataUrl(kopUrl, 'Gagal memuat aset kop surat');
}

function getFooterGratifikasiDataUrl(): Promise<string> {
  return fetchAssetDataUrl(footerGratifikasiUrl, 'Gagal memuat aset gambar footer');
}

function drawKopBackground(doc: jsPDF, kopDataUrl: string): void {
  doc.addImage(kopDataUrl, 'PNG', KOP_X, 0, KOP_W, KOP_H, 'bbkk_kop', 'FAST');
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

function drawOfficialFooter(
  doc: jsPDF,
  marginLeft: number,
  marginRight: number,
  footerDataUrl: string,
): void {
  const contentW = A4_W - marginLeft - marginRight;
  const disclaimerY = FOOTER_DISCLAIMER_Y;

  doc.setFont('times', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(89, 89, 89);
  doc.text(OFFICIAL_FOOTER.disclaimerId, marginLeft, disclaimerY);

  doc.setFont('times', 'italic');
  doc.text(OFFICIAL_FOOTER.disclaimerEn, marginLeft, disclaimerY + 3.6);

  // Uploaded footer box image is 974x98px; scale proportionally to 16.00cm content width
  const imgH = contentW * (98 / 974);
  doc.addImage(
    footerDataUrl,
    'PNG',
    marginLeft,
    disclaimerY + 5.6,
    contentW,
    imgH,
    'bbkk_footer_gratifikasi',
    'FAST',
  );

  doc.setDrawColor(0, 0, 0);
  doc.setTextColor(0, 0, 0);
}

function drawTitleAndNumber(doc: jsPDF, y: number, letterNumberText: string): number {
  const titleSpans: TextSpan[] = [
    { text: 'LAPORAN HASIL UJI (', bold: true },
    { text: 'TEST REPORT', bold: true, italics: true },
    { text: ')*', bold: true },
  ];

  const titleY = y + 4.5;

  doc.setFontSize(TITLE_FONT_PT);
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

  doc.setFont('times', 'normal');
  doc.setFontSize(TITLE_FONT_PT);
  doc.text(letterNumberText, CONTENT_CENTER_X, titleY + 5, {
    align: 'center',
  });
  return titleY + 14.5;
}

function drawMetadataRows(
  doc: jsPDF,
  startY: number,
  marginLeft: number,
  marginRight: number,
  labelWidth: number,
  rows: ReadonlyArray<{ label: string; italicPart?: string; value: string }>,
  fontSizePt = BODY_FONT_PT,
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
  fontSizePt = BODY_FONT_PT,
): void {
  const { dateLine, roleLine, signatureSpace, nameLine } = getSignatureLines(sig);
  const roleStep = 5.2;
  const ttdStep = 26;
  const nameStep = 47;
  const manualNameStep = 26;
  const sigNeededH = signatureSpace ? 52 : 34;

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
  doc.setFontSize(TABLE_FONT_PT);
  const wrapped = doc.splitTextToSize(headerText, Math.max(20, cellWidthMm - 4));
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

  let y = drawTitleAndNumber(doc, topY, formatLetterNumber(data.letterNumber));
  y = drawMetadataRows(
    doc,
    y,
    marginL,
    marginR,
    63,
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
    BODY_FONT_PT,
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
    4.9,
    BODY_FONT_PT,
  );

  const takenLine = formatShortDateWithTime(data.diambilTanggalIso, data.diambilJam);
  const examinedLine = formatShortDateWithTime(data.diperiksaTanggalIso, data.diperiksaJam);
  const dateCell = [takenLine, examinedLine].filter(Boolean).join('\n');

  const styledHead: Record<string, { lines: ReadonlyArray<ReadonlyArray<TextSpan>>; fontSize: number }> = {
    '0:0': {
      fontSize: TABLE_FONT_PT,
      lines: [
        [{ text: 'Titik Pengambilan Sampel', bold: true }],
        [{ text: '(Sampling point)', italics: true }],
      ],
    },
    '0:1': {
      fontSize: TABLE_FONT_PT,
      lines: [
        [{ text: 'Diambil Tgl/Jam', bold: true }],
        [{ text: '(Taken date/time)', italics: true }],
        [{ text: 'Diperiksa Tgl/Jam', bold: true }],
        [{ text: '(Examined date/time)', italics: true }],
      ],
    },
    '0:2': {
      fontSize: TABLE_FONT_PT,
      lines: [
        [{ text: 'Hasil Uji CFU/ml Sampel', bold: true }],
        [{ text: 'Test Results CFU/ml Sample', italics: true }],
      ],
    },
    '0:4': {
      fontSize: TABLE_FONT_PT,
      lines: buildBakuMutuHeadLines(doc, 'Requirements', data.peraturanBakuMutu, 43),
    },
  };

  autoTable(doc, {
    startY: y + 1,
    margin: { top: topY, left: marginL, right: marginR, bottom: TABLE_BOTTOM_MARGIN },
    theme: 'grid',
    showHead: 'everyPage',
    styles: {
      font: 'times',
      fontSize: TABLE_FONT_PT,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.2,
      halign: 'center',
      valign: 'middle',
      cellPadding: 2,
    },
    headStyles: {
      fillColor: [242, 244, 247],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      fontSize: TABLE_FONT_PT,
    },
    columnStyles: {
      0: { cellWidth: 32 },
      1: { cellWidth: 32 },
      2: { cellWidth: 26.5 },
      3: { cellWidth: 26.5 },
      4: { cellWidth: 43 },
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
          content: `Baku Mutu (Requirements):\n${data.peraturanBakuMutu}`,
          rowSpan: 2,
          styles: { fontSize: TABLE_FONT_PT, fontStyle: 'normal' },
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

  y = ensureSpaceOrAddPage(doc, y, 28, topY, kopDataUrl);
  y = drawWrappedSpans(
    doc,
    [
      { text: TEMPLATE_TEXT.airMinum.methodPrefix },
      { text: TEMPLATE_TEXT.airMinum.methodInfoEn, italics: true },
      { text: TEMPLATE_TEXT.airMinum.methodMid },
      { text: TEMPLATE_TEXT.airMinum.methodTestEn, italics: true },
      { text: TEMPLATE_TEXT.airMinum.methodClosePrefix },
      ...splitItalicScientificTerms(data.metodePengujian),
    ],
    marginL,
    y,
    contentW,
    4.9,
    BODY_FONT_PT,
  );
  y += 2;

  doc.setFont('times', 'normal');
  doc.setFontSize(BODY_FONT_PT);
  doc.text(TEMPLATE_TEXT.airMinum.noteId, marginL, y);
  doc.setFont('times', 'italic');
  doc.text(TEMPLATE_TEXT.airMinum.noteEn, marginL, y + 4.9);

  drawSignatureBlock(doc, y + 14, data.signature, marginL, marginR, topY, kopDataUrl, BODY_FONT_PT);
}

function renderKimiaAir(doc: PdfWithAutoTable, data: KimiaAirFormData, kopDataUrl: string): void {
  const marginL = MARGIN_LEFT;
  const marginR = MARGIN_RIGHT;
  const topY = 46;
  const contentW = A4_W - marginL - marginR;

  let y = drawTitleAndNumber(doc, topY, formatLetterNumber(data.letterNumber));
  y = drawMetadataRows(
    doc,
    y,
    marginL,
    marginR,
    38,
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
    BODY_FONT_PT,
    1.0,
  );

  doc.setFont('times', 'bold');
  doc.setFontSize(BODY_FONT_PT);
  doc.text(TEMPLATE_TEXT.kimiaAir.subtitleLine1, CONTENT_CENTER_X, y + 1.4, { align: 'center' });
  const subLines = data.peraturanSubjudul
    .split(/\r?\n/)
    .flatMap((raw) => doc.splitTextToSize(raw, CONTENT_W) as string[]);
  subLines.forEach((line, idx) => {
    doc.text(line, CONTENT_CENTER_X, y + 5.9 + idx * 4.5, { align: 'center' });
  });
  y += 4.9 + Math.max(1, subLines.length) * 4.5;

  const bodyRows: RowInput[] = [];
  for (const group of data.groups) {
    if (group.parameters.length === 0) continue;
    bodyRows.push([
      { content: '', styles: { fillColor: [250, 250, 250] } },
      {
        content: group.title,
        styles: {
          fillColor: [250, 250, 250],
          fontStyle: 'bold',
          halign: 'left',
          fontSize: TABLE_FONT_PT,
        },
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
          styles: { halign: 'left', fontSize: TABLE_FONT_PT },
        },
        param.unit,
        param.maxLimit,
        { content: param.method, styles: { fontSize: TABLE_FONT_PT } },
        normalizeDecimalComma(param.result),
        {
          content: normalizeAbbreviationDots(param.note),
          styles: { halign: 'left', fontSize: TABLE_FONT_PT },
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
      fontSize: TABLE_FONT_PT,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.2,
      halign: 'center',
      valign: 'middle',
      cellPadding: { top: 1.2, bottom: 1.2, left: 1.3, right: 1.3 },
    },
    headStyles: {
      fillColor: [242, 244, 247],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      fontSize: TABLE_FONT_PT,
    },
    columnStyles: {
      0: { cellWidth: 10 },
      1: { cellWidth: 35 },
      2: { cellWidth: 17 },
      3: { cellWidth: 28 },
      4: { cellWidth: 26 },
      5: { cellWidth: 22 },
      6: { cellWidth: 22 },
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

  y = (doc.lastAutoTable?.finalY ?? y + 60) + 5;
  y = ensureSpaceOrAddPage(doc, y, 16, topY, kopDataUrl);

  doc.setFont('times', 'normal');
  doc.setFontSize(BODY_FONT_PT);
  doc.text(TEMPLATE_TEXT.kimiaAir.noteId, marginL, y);

  doc.setFont('times', 'bold');
  const labelKesimpulan = 'Kesimpulan:';
  doc.text(labelKesimpulan, marginL, y + 4.9);
  const labelW = doc.getTextWidth(labelKesimpulan) + getSpaceWidth(doc);

  doc.setFont('times', 'normal');
  const conclLines = doc.splitTextToSize(
    normalizeAbbreviationDots(data.kesimpulan),
    contentW - labelW,
  );
  doc.text(conclLines, marginL + labelW, y + 4.9);
  const afterConclY = y + 4.9 + conclLines.length * 4.5 + 4.8;

  drawSignatureBlock(
    doc,
    afterConclY,
    data.signature,
    marginL,
    marginR,
    topY,
    kopDataUrl,
    BODY_FONT_PT,
  );
}

function renderMakanan(doc: PdfWithAutoTable, data: MakananFormData, kopDataUrl: string): void {
  const marginL = MARGIN_LEFT;
  const marginR = MARGIN_RIGHT;
  const topY = 46;
  const contentW = A4_W - marginL - marginR;

  let y = drawTitleAndNumber(doc, topY, formatLetterNumber(data.letterNumber));
  y = drawMetadataRows(
    doc,
    y,
    marginL,
    marginR,
    54,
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
    BODY_FONT_PT,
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
      fontSize: TABLE_FONT_PT,
      lines: [
        [{ text: 'Jenis Makanan &', bold: true }],
        [{ text: 'Titik Pengambilan Sampel', bold: true }],
        [{ text: '(Sampling point)', italics: true }],
      ],
    },
    '0:1': {
      fontSize: TABLE_FONT_PT,
      lines: [
        [{ text: 'Diambil Tgl/Jam', bold: true }],
        [{ text: '(Taken date/time)', italics: true }],
        [{ text: 'Diperiksa Tgl/Jam', bold: true }],
        [{ text: '(Examined date/time)', italics: true }],
      ],
    },
    '0:2': {
      fontSize: TABLE_FONT_PT,
      lines: [
        [{ text: 'Hasil Uji CFU/gram Sampel', bold: true }],
        [{ text: 'Test Results CFU/gram Sample', italics: true }],
      ],
    },
    '0:4': {
      fontSize: TABLE_FONT_PT,
      lines: buildBakuMutuHeadLines(doc, 'Quality Standard', data.peraturanBakuMutu, 42),
    },
  };

  autoTable(doc, {
    startY: y + 1,
    margin: { top: topY, left: marginL, right: marginR, bottom: TABLE_BOTTOM_MARGIN },
    theme: 'grid',
    showHead: 'everyPage',
    styles: {
      font: 'times',
      fontSize: TABLE_FONT_PT,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.2,
      halign: 'center',
      valign: 'middle',
      cellPadding: 2,
    },
    headStyles: {
      fillColor: [242, 244, 247],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      fontSize: TABLE_FONT_PT,
    },
    columnStyles: {
      0: { cellWidth: 33 },
      1: { cellWidth: 32 },
      2: { cellWidth: 26.5 },
      3: { cellWidth: 26.5 },
      4: { cellWidth: 42 },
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
          content: `Baku Mutu (Quality Standard):\n${data.peraturanBakuMutu}`,
          rowSpan: 2,
          styles: { fontSize: TABLE_FONT_PT, fontStyle: 'normal' },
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
  const { primaryText: makananPrimary, englishText: makananEn } = splitMethodWithEnglishParts(
    data.metodePengujian,
    data.metodePengujianEn,
  );
  const makananMethodSpans: TextSpan[] = [
    { text: TEMPLATE_TEXT.makanan.methodPrefix },
    { text: TEMPLATE_TEXT.makanan.methodTestEn, italics: true },
    { text: TEMPLATE_TEXT.makanan.methodClosePrefix },
    { text: sanitizePdfText(makananPrimary) },
  ];
  if (makananEn) {
    makananMethodSpans.push({ text: sanitizePdfText(makananEn), italics: true });
  }
  y = drawWrappedSpans(doc, makananMethodSpans, marginL, y, contentW, 4.9, BODY_FONT_PT);
  y += 2;

  doc.setFont('times', 'normal');
  doc.setFontSize(BODY_FONT_PT);
  doc.text(TEMPLATE_TEXT.makanan.noteId, marginL, y);
  doc.setFont('times', 'italic');
  doc.text(TEMPLATE_TEXT.makanan.noteEn, marginL, y + 4.9);

  drawSignatureBlock(doc, y + 14, data.signature, marginL, marginR, topY, kopDataUrl, BODY_FONT_PT);
}

function renderUsapAlat(doc: PdfWithAutoTable, data: UsapAlatFormData, kopDataUrl: string): void {
  const marginL = MARGIN_LEFT;
  const marginR = MARGIN_RIGHT;
  const topY = 46;
  const contentW = A4_W - marginL - marginR;

  let y = drawTitleAndNumber(doc, topY, formatLetterNumber(data.letterNumber));
  y = drawMetadataRows(
    doc,
    y,
    marginL,
    marginR,
    54,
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
    BODY_FONT_PT,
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
      fontSize: TABLE_FONT_PT,
      lines: [
        [{ text: 'Jenis Sampel &', bold: true }],
        [{ text: 'Titik Pengambilan Sampel', bold: true }],
        [{ text: '(Sampling point)', italics: true }],
      ],
    },
    '0:1': {
      fontSize: TABLE_FONT_PT,
      lines: [
        [{ text: 'Diambil Tgl/Jam', bold: true }],
        [{ text: '(Taken date/time)', italics: true }],
        [{ text: 'Diperiksa Tgl/Jam', bold: true }],
        [{ text: '(Examined date/time)', italics: true }],
      ],
    },
    '0:2': {
      fontSize: TABLE_FONT_PT,
      lines: [
        [{ text: 'Jumlah Koloni/cm²', bold: true }],
        [{ text: 'Total Colony/cm²', italics: true }],
        [{ text: '(CFU/cm²)', bold: true }],
      ],
    },
    '0:3': {
      fontSize: TABLE_FONT_PT,
      lines: buildBakuMutuHeadLines(doc, 'Quality Standard', data.peraturanBakuMutu, 46),
    },
  };

  autoTable(doc, {
    startY: y + 1,
    margin: { top: topY, left: marginL, right: marginR, bottom: TABLE_BOTTOM_MARGIN },
    theme: 'grid',
    showHead: 'everyPage',
    styles: {
      font: 'times',
      fontSize: TABLE_FONT_PT,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.2,
      halign: 'center',
      valign: 'middle',
      cellPadding: 2,
    },
    headStyles: {
      fillColor: [242, 244, 247],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      fontSize: TABLE_FONT_PT,
    },
    columnStyles: {
      0: { cellWidth: 39 },
      1: { cellWidth: 36 },
      2: { cellWidth: 39 },
      3: { cellWidth: 46 },
    },
    head: [
      [
        'Jenis Sampel &\nTitik Pengambilan Sampel\n(Sampling point)',
        'Diambil Tgl/Jam\n(Taken date/time)\nDiperiksa Tgl/Jam\n(Examined date/time)',
        'Jumlah Koloni/cm²\nTotal Colony/cm²\n(CFU/cm²)',
        {
          content: `Baku Mutu (Quality Standard):\n${data.peraturanBakuMutu}`,
          styles: { fontSize: TABLE_FONT_PT, fontStyle: 'normal' },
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
  y = ensureSpaceOrAddPage(doc, y, 28, topY, kopDataUrl);
  const { primaryText: usapPrimary, englishText: usapEn } = splitMethodWithEnglishParts(
    data.metodePengujian,
    data.metodePengujianEn,
  );
  const usapMethodSpans: TextSpan[] = [
    { text: TEMPLATE_TEXT.usapAlat.methodPrefix },
    { text: TEMPLATE_TEXT.usapAlat.methodInfoEn, italics: true },
    { text: TEMPLATE_TEXT.usapAlat.methodMid },
    { text: TEMPLATE_TEXT.usapAlat.methodTestEn, italics: true },
    { text: TEMPLATE_TEXT.usapAlat.methodClosePrefix },
    { text: sanitizePdfText(usapPrimary) },
  ];
  if (usapEn) {
    usapMethodSpans.push({ text: sanitizePdfText(usapEn), italics: true });
  }
  y = drawWrappedSpans(doc, usapMethodSpans, marginL, y, contentW, 4.9, BODY_FONT_PT);
  y += 2;

  doc.setFont('times', 'normal');
  doc.setFontSize(BODY_FONT_PT);
  doc.text(TEMPLATE_TEXT.usapAlat.noteId, marginL, y);
  doc.setFont('times', 'italic');
  doc.text(TEMPLATE_TEXT.usapAlat.noteEn, marginL, y + 4.9);

  drawSignatureBlock(doc, y + 14, data.signature, marginL, marginR, topY, kopDataUrl, BODY_FONT_PT);
}

function renderMikroUdara(
  doc: PdfWithAutoTable,
  data: MikroUdaraFormData,
  kopDataUrl: string,
): void {
  const marginL = MARGIN_LEFT;
  const marginR = MARGIN_RIGHT;
  const topY = 46;
  const contentW = A4_W - marginL - marginR;

  let y = drawTitleAndNumber(doc, topY, formatLetterNumber(data.letterNumber));
  y = drawMetadataRows(
    doc,
    y,
    marginL,
    marginR,
    63,
    [
      {
        label: 'Berasal dari',
        italicPart: 'Derived from',
        value: normalizeAbbreviationDots(data.berasalDari),
      },
      {
        label: 'Lokasi Sampling',
        italicPart: 'Sampling location',
        value: normalizeAbbreviationDots(data.lokasiSampling),
      },
      {
        label: 'Tanggal Sampling',
        italicPart: 'Date of Sampling',
        value: formatIndonesianLongDate(data.tanggalSamplingIso),
      },
    ],
    BODY_FONT_PT,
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
    contentW,
    4.9,
    BODY_FONT_PT,
  );

  const styledHead: Record<string, { lines: ReadonlyArray<ReadonlyArray<TextSpan>>; fontSize: number }> = {
    '0:4': {
      fontSize: TABLE_FONT_PT,
      lines: [
        [
          { text: 'Hasil (', bold: true },
          { text: 'Results', bold: true, italics: true },
          { text: ')', bold: true },
        ],
      ],
    },
  };

  const bodyRows: RowInput[] = [
    [
      '',
      { content: data.groupTitle, styles: { fontStyle: 'bold', halign: 'left' } },
      '',
      '',
      '',
      '',
    ],
    ...data.parameters.map(
      (param, idx): RowInput => [
        String(idx + 1),
        { content: normalizeAbbreviationDots(param.name), styles: { halign: 'left' } },
        param.method,
        param.bakuMutu,
        normalizeDecimalComma(param.result),
        { content: normalizeAbbreviationDots(param.note), styles: { halign: 'left' } },
      ],
    ),
  ];

  autoTable(doc, {
    startY: y + 1,
    margin: { top: topY, left: marginL, right: marginR, bottom: TABLE_BOTTOM_MARGIN },
    theme: 'grid',
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    styles: {
      font: 'times',
      fontSize: TABLE_FONT_PT,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.2,
      halign: 'center',
      valign: 'middle',
      cellPadding: 2,
    },
    headStyles: {
      fillColor: [242, 244, 247],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      fontSize: TABLE_FONT_PT,
    },
    columnStyles: {
      0: { cellWidth: 10 },
      1: { cellWidth: 42 },
      2: { cellWidth: 24 },
      3: { cellWidth: 24 },
      4: { cellWidth: 29 },
      5: { cellWidth: 31 },
    },
    head: [['No.', 'Parameter', 'Metode', 'Baku Mutu', 'Hasil (Results)', 'Keterangan']],
    body: bodyRows,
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

  y = (doc.lastAutoTable?.finalY ?? y + 35) + 6;
  y = ensureSpaceOrAddPage(doc, y, 36, topY, kopDataUrl);

  const t = TEMPLATE_TEXT.mikroUdara;
  y = drawWrappedSpans(
    doc,
    [
      { text: t.notePrefix },
      { text: t.noteEn, italics: true },
      { text: t.noteSuffix },
    ],
    marginL,
    y,
    contentW,
    4.9,
    BODY_FONT_PT,
  );
  y += 1.2;

  doc.setFont('times', 'normal');
  doc.setFontSize(BODY_FONT_PT);
  const regLines = doc.splitTextToSize(`Baku Mutu: ${data.peraturanBakuMutu}`, contentW) as string[];
  doc.text(regLines, marginL, y);
  y += regLines.length * 4.9 + 2;

  const conclText = `Kesimpulan: ${normalizeAbbreviationDots(data.kesimpulan)}`;
  const padX = 2.5;
  const conclLines = doc.splitTextToSize(conclText, contentW - padX * 2) as string[];
  const boxH = 4.6 + (conclLines.length - 1) * 4.9 + 3.4;
  y = ensureSpaceOrAddPage(doc, y, boxH + 6, topY, kopDataUrl);

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.25);
  doc.rect(marginL, y, contentW, boxH, 'S');
  conclLines.forEach((line, idx) => {
    doc.text(line, marginL + padX, y + 5.1 + idx * 4.9);
  });

  drawSignatureBlock(
    doc,
    y + boxH + 10,
    data.signature,
    marginL,
    marginR,
    topY,
    kopDataUrl,
    BODY_FONT_PT,
  );
}

function drawCenteredSpanLine(doc: jsPDF, spans: ReadonlyArray<TextSpan>, centerY: number): void {
  const totalW = spans.reduce(
    (sum, s) => sum + measureSpanText(doc, s.text, s.bold, s.italics),
    0,
  );
  let cursorX = CONTENT_CENTER_X - totalW / 2;
  for (const s of spans) {
    const style = s.bold && s.italics ? 'bolditalic' : s.bold ? 'bold' : s.italics ? 'italic' : 'normal';
    doc.setFont('times', style);
    doc.text(s.text, cursorX, centerY);
    cursorX += measureSpanText(doc, s.text, s.bold, s.italics);
  }
}

function renderKimiaMakanan(
  doc: PdfWithAutoTable,
  data: KimiaMakananFormData,
  kopDataUrl: string,
): void {
  const marginL = MARGIN_LEFT;
  const marginR = MARGIN_RIGHT;
  const topY = 46;
  const contentW = A4_W - marginL - marginR;

  let y = drawTitleAndNumber(doc, topY, formatLetterNumber(data.letterNumber));
  y = drawMetadataRows(
    doc,
    y,
    marginL,
    marginR,
    69,
    [
      {
        label: 'Jenis Sampel',
        italicPart: 'Sample types',
        value: normalizeAbbreviationDots(data.jenisSampel),
      },
      {
        label: 'Jenis Makanan',
        italicPart: 'Food types',
        value: normalizeAbbreviationDots(data.jenisMakanan),
      },
      {
        label: 'Berasal dari',
        italicPart: 'Derived from',
        value: normalizeAbbreviationDots(data.berasalDari),
      },
      {
        label: 'Titik pengambilan sampel',
        italicPart: 'Sampling point',
        value: normalizeAbbreviationDots(data.titikPengambilan),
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
    BODY_FONT_PT,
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
    contentW,
    4.9,
    BODY_FONT_PT,
  );

  doc.setFontSize(BODY_FONT_PT);
  const regRawLines = data.peraturanBakuMutu.split(/\r?\n/);
  const prefixSpans: TextSpan[] = [
    { text: 'Baku Mutu (', bold: true },
    { text: 'Requirements', bold: true, italics: true },
    { text: '): ', bold: true },
  ];
  const prefixW = prefixSpans.reduce(
    (sum, s) => sum + measureSpanText(doc, s.text, s.bold, s.italics),
    0,
  );
  doc.setFont('times', 'bold');
  const firstWrapped = doc.splitTextToSize(
    regRawLines[0] ?? '',
    Math.max(30, contentW - prefixW),
  ) as string[];
  const firstSpans: TextSpan[] = [...prefixSpans, { text: firstWrapped[0] ?? '', bold: true }];
  y += 2;
  drawCenteredSpanLine(doc, firstSpans, y);
  doc.setFont('times', 'bold');
  const remainingLines = [
    ...firstWrapped.slice(1),
    ...regRawLines.slice(1).flatMap((line) => doc.splitTextToSize(line, contentW) as string[]),
  ];
  remainingLines.forEach((line, idx) => {
    doc.text(line, CONTENT_CENTER_X, y + 4.6 * (idx + 1), { align: 'center' });
  });
  y += 4.6 * remainingLines.length + 2.5;

  autoTable(doc, {
    startY: y,
    margin: { top: topY, left: marginL, right: marginR, bottom: TABLE_BOTTOM_MARGIN },
    theme: 'grid',
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    styles: {
      font: 'times',
      fontSize: TABLE_FONT_PT,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.2,
      halign: 'center',
      valign: 'middle',
      cellPadding: 2,
    },
    headStyles: {
      fillColor: [242, 244, 247],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      fontSize: TABLE_FONT_PT,
    },
    columnStyles: {
      0: { cellWidth: 11 },
      1: { cellWidth: 39 },
      2: { cellWidth: 38 },
      3: { cellWidth: 37 },
      4: { cellWidth: 35 },
    },
    head: [
      [
        'No.',
        'Parameter yang diperiksa',
        'Metode Pengujian',
        'Kadar yang Diperbolehkan',
        'Hasil Pengujian',
      ],
    ],
    body: data.parameters.map((param, idx): RowInput => [
      `${idx + 1}.`,
      normalizeAbbreviationDots(param.name),
      { content: param.method, styles: { fontStyle: 'italic' } },
      param.maxLimit,
      param.result,
    ]),
    willDrawPage: (hookData) => {
      if (hookData.pageNumber > 1) {
        drawKopBackground(doc, kopDataUrl);
      }
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 30) + 6;
  y = ensureSpaceOrAddPage(doc, y, 20, topY, kopDataUrl);

  doc.setFont('times', 'normal');
  doc.setFontSize(BODY_FONT_PT);
  doc.text(TEMPLATE_TEXT.kimiaMakanan.noteId, marginL, y);
  doc.setFont('times', 'italic');
  doc.text(TEMPLATE_TEXT.kimiaMakanan.noteEn, marginL, y + 4.9);

  drawSignatureBlock(doc, y + 14, data.signature, marginL, marginR, topY, kopDataUrl, BODY_FONT_PT);
}

export async function generateLhuPdf(payload: AnyLhuPayload): Promise<Uint8Array> {
  const [kopDataUrl, footerDataUrl] = await Promise.all([
    getKopDataUrl(),
    getFooterGratifikasiDataUrl(),
  ]);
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
  } else if (payload.type === 'usap_alat') {
    renderUsapAlat(doc, payload.data, kopDataUrl);
  } else if (payload.type === 'mikro_udara') {
    renderMikroUdara(doc, payload.data, kopDataUrl);
  } else {
    renderKimiaMakanan(doc, payload.data, kopDataUrl);
  }

  // Draw official disclaimer + anti-gratifikasi Kemenkes footer box on EVERY page
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);
    drawOfficialFooter(doc, MARGIN_LEFT, MARGIN_RIGHT, footerDataUrl);
  }

  const arrayBuffer = doc.output('arraybuffer');
  return new Uint8Array(arrayBuffer);
}
