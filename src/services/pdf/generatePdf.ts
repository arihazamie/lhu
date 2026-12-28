import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { RowInput } from 'jspdf-autotable';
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
  normalizeDecimalComma,
} from '../../utils/formatters';

type PdfWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY: number };
};

const A4_W = 210;
const A4_H = 297;
const MARGIN_LEFT = 30; // 3cm official left margin
const MARGIN_RIGHT = 20; // 2cm official right margin
const CONTENT_W = A4_W - MARGIN_LEFT - MARGIN_RIGHT; // 160mm
const CONTENT_CENTER_X = MARGIN_LEFT + CONTENT_W / 2; // 110mm
const KOP_SCALE = 0.9;
const KOP_W = A4_W * KOP_SCALE; // 189mm
const KOP_H = A4_H * KOP_SCALE; // 267.3mm
const KOP_X = (A4_W - KOP_W) / 2; // 10.5mm centered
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

function drawOfficialFooter(doc: jsPDF, marginLeft: number, marginRight: number): void {
  const contentW = A4_W - marginLeft - marginRight;
  const disclaimerY = FOOTER_DISCLAIMER_Y;

  doc.setFont('times', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(89, 89, 89);
  doc.text(OFFICIAL_FOOTER.disclaimerId, marginLeft, disclaimerY);

  doc.setFont('times', 'italic');
  doc.text(OFFICIAL_FOOTER.disclaimerEn, marginLeft, disclaimerY + 3.7);

  // Match exact 3-line official footer wrap inside the 160mm (3cm left / 2cm right) box
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);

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
  const lineH = 4.0;
  const padTop = 4.6;
  const padBottom = 2.4;
  const boxY = disclaimerY + 5.7;
  const boxH = padTop + (lines.length - 1) * lineH + padBottom;

  doc.setDrawColor(102, 102, 102);
  doc.setLineWidth(0.28);
  doc.rect(marginLeft, boxY, contentW, boxH, 'S');

  lines.forEach((line, lineIdx) => {
    let cursorX = marginLeft + padX;
    const baselineY = boxY + padTop + lineIdx * lineH;
    for (const token of line) {
      const w = doc.getTextWidth(token.text);
      if (token.url) {
        doc.setTextColor(51, 102, 238);
        doc.text(token.text, cursorX, baselineY);
        doc.setDrawColor(51, 102, 238);
        doc.setLineWidth(0.2);
        doc.line(cursorX, baselineY + 0.6, cursorX + w, baselineY + 0.6);
        doc.link(cursorX, baselineY - 3, w, 3.8, { url: token.url });
      } else {
        doc.setTextColor(102, 102, 102);
        doc.text(token.text, cursorX, baselineY);
      }
      cursorX += w;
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
  const titleText = withAsterisk
    ? 'LAPORAN HASIL UJI (TEST REPORT)*'
    : 'LAPORAN HASIL UJI (TEST REPORT)';

  const titlePt = compact ? 12.5 : 13.5;
  const numPt = compact ? 10.5 : 11;
  const titleY = y + 4.5;

  doc.setFont('times', 'bold');
  doc.setFontSize(titlePt);
  doc.text(titleText, CONTENT_CENTER_X, titleY, { align: 'center' });

  const titleW = doc.getTextWidth(titleText);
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
  labelWidth: number,
  rows: ReadonlyArray<{ label: string; value: string }>,
  fontSizePt = 10,
  rowGapMm = 1.2,
): number {
  const valueX = marginLeft + labelWidth + 4;
  const maxValW = A4_W - valueX - 20;
  let y = startY;

  doc.setFont('times', 'normal');
  doc.setFontSize(fontSizePt);

  for (const row of rows) {
    doc.text(row.label, marginLeft, y);
    doc.text(':', marginLeft + labelWidth, y);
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
  const oneSpaceW = doc.getTextWidth(' ');
  doc.text(dateLine.trimStart() ? dateLine : '', sigX, y);
  doc.text(roleLine, sigX - oneSpaceW, y + roleStep);

  if (signatureSpace) {
    // Align "${ttd_pengirim}" under the second "a" in "${jabatan_pengirim},"
    const ttdOffset = doc.getTextWidth('${jab');
    doc.text(signatureSpace, sigX + ttdOffset, y + ttdStep);
    doc.text(nameLine, sigX - oneSpaceW, y + nameStep);
  } else {
    doc.text(nameLine, sigX - oneSpaceW, y + manualNameStep);
  }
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

function renderAirMinum(doc: PdfWithAutoTable, data: AirMinumFormData, kopDataUrl: string): void {
  const marginL = MARGIN_LEFT;
  const marginR = MARGIN_RIGHT;
  const topY = 46;

  let y = drawTitleAndNumber(doc, topY, formatLetterNumber(data.letterNumber, 'upper'), true);
  y = drawMetadataRows(
    doc,
    y,
    marginL,
    70,
    [
      { label: 'Jenis Sampel (Sample types)', value: data.jenisSampel },
      { label: 'Berasal dari (Derived from)', value: data.berasalDari },
      { label: 'Diambil/dikirim oleh (Taken/sent by)', value: data.petugas },
      {
        label: 'Diterima tanggal (Received on)',
        value: formatIndonesianLongDate(data.diterimaTanggalIso),
      },
      { label: 'Hasil uji sebagai berikut (Results as follow)', value: '' },
    ],
    10,
  );

  const takenLine = formatShortDateWithTime(data.diambilTanggalIso, data.diambilJam);
  const examinedLine = formatShortDateWithTime(data.diperiksaTanggalIso, data.diperiksaJam);
  const dateCell = [takenLine, examinedLine].filter(Boolean).join('\n');

  autoTable(doc, {
    startY: y,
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
          content: `Baku Mutu (Requirements) :\n${TEMPLATE_TEXT.airMinum.bakuMutuHeader}`,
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
        data.titikPengambilan,
        dateCell,
        formatResultWithUnit(data.totalColiform, 'CFU/ml'),
        formatResultWithUnit(data.escherichiaColi, 'CFU/ml'),
        formatResultWithUnit(data.bakuMutu, 'CFU/ml'),
      ],
    ],
    willDrawPage: (hookData) => {
      if (hookData.pageNumber > 1) {
        drawKopBackground(doc, kopDataUrl);
      }
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 40) + 7;
  const contentW = A4_W - marginL - marginR;
  const methodFull =
    'Keterangan (information): Metode pengujian (methods of testing) SNI ISO 9308-1:2010 tentang deteksi dan penghitungan Coliform dan Escherichia coli.';

  y = ensureSpaceOrAddPage(doc, y, 24, topY, kopDataUrl);
  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  const methodLines = doc.splitTextToSize(methodFull, contentW);
  doc.text(methodLines, marginL, y);
  y += methodLines.length * 4.6 + 3;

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
    40,
    [
      { label: 'Jenis air', value: data.jenisAir },
      { label: 'Berasal dari', value: data.berasalDari },
      { label: 'Petugas', value: data.petugas },
      {
        label: 'Diambil/diterima tgl.',
        value: formatIndonesianLongDate(data.diambilDiterimaTanggalIso),
      },
      { label: 'Lokasi pengambilan', value: data.lokasiPengambilan },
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
        { content: param.name, styles: { halign: 'left', fontSize: 8.3 } },
        param.unit,
        param.maxLimit,
        { content: param.method, styles: { fontSize: 7.2 } },
        normalizeDecimalComma(param.result),
        { content: param.note, styles: { halign: 'left', fontSize: 7.2 } },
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
  const labelKesimpulan = 'Kesimpulan : ';
  doc.text(labelKesimpulan, marginL, y + 4);
  const labelW = doc.getTextWidth(labelKesimpulan);

  doc.setFont('times', 'normal');
  const conclLines = doc.splitTextToSize(data.kesimpulan, contentW - labelW);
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
    60,
    [
      { label: 'Jenis Sampel (Sample types)', value: data.jenisSampel },
      { label: 'Berasal dari (Derived from)', value: data.berasalDari },
      { label: 'Petugas (Officer)', value: data.petugas },
      {
        label: 'Diterima tanggal (Received on)',
        value: formatIndonesianLongDate(data.diterimaTanggalIso),
      },
    ],
    10,
  );

  const sampleCell = formatQuotedSampleCell(data.jenisMakanan, data.titikPengambilan);
  const takenLine = formatShortDateWithTime(data.diambilTanggalIso, data.diambilJam);
  const examinedLine = formatShortDateWithTime(data.diperiksaTanggalIso, data.diperiksaJam);
  const dateCell = [takenLine, examinedLine].filter(Boolean).join('\n');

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
          content: `Baku Mutu (Quality Standard) :\n${TEMPLATE_TEXT.makanan.bakuMutuHeader}`,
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
    willDrawPage: (hookData) => {
      if (hookData.pageNumber > 1) {
        drawKopBackground(doc, kopDataUrl);
      }
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 40) + 7;
  const methodText = sanitizePdfText(
    `${TEMPLATE_TEXT.makanan.methodPrefix}${TEMPLATE_TEXT.makanan.methodTestEn}${TEMPLATE_TEXT.makanan.methodBodyBeforeItalic}${TEMPLATE_TEXT.makanan.methodItalic}${TEMPLATE_TEXT.makanan.methodSuffix}`,
  );

  y = ensureSpaceOrAddPage(doc, y, 28, topY, kopDataUrl);
  doc.setFont('times', 'normal');
  doc.setFontSize(9.8);
  const methodLines = doc.splitTextToSize(methodText, contentW);
  doc.text(methodLines, marginL, y);
  y += methodLines.length * 4.5 + 3;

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
    60,
    [
      { label: 'Jenis Sampel (Sample types)', value: data.jenisSampel },
      { label: 'Berasal dari (Derived from)', value: data.berasalDari },
      { label: 'Petugas (Officer)', value: data.petugas },
      {
        label: 'Diterima tanggal (Received on)',
        value: formatIndonesianLongDate(data.diterimaTanggalIso),
      },
    ],
    10,
  );

  const sampleCell = formatQuotedSampleCell(data.jenisAlat, data.titikPengambilan);
  const takenLine = formatShortDateWithTime(data.diambilTanggalIso, data.diambilJam);
  const examinedLine = formatShortDateWithTime(data.diperiksaTanggalIso, data.diperiksaJam);
  const dateCell = [takenLine, examinedLine].filter(Boolean).join('\n');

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
          content: `Baku Mutu (Quality Standard) :\n${TEMPLATE_TEXT.usapAlat.bakuMutuHeader}`,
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
    willDrawPage: (hookData) => {
      if (hookData.pageNumber > 1) {
        drawKopBackground(doc, kopDataUrl);
      }
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 40) + 7;
  const methodText = `${TEMPLATE_TEXT.usapAlat.methodPrefix}${TEMPLATE_TEXT.usapAlat.methodInfoEn}${TEMPLATE_TEXT.usapAlat.methodMid}${TEMPLATE_TEXT.usapAlat.methodTestEn}${TEMPLATE_TEXT.usapAlat.methodBody}`;

  y = ensureSpaceOrAddPage(doc, y, 24, topY, kopDataUrl);
  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  const methodLines = doc.splitTextToSize(methodText, contentW);
  doc.text(methodLines, marginL, y);
  y += methodLines.length * 4.6 + 3;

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
