import {
  AlignmentType,
  Document,
  Packer,
  Paragraph,
  Table,
  TableLayoutType,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { TEMPLATE_TEXT } from '../../constants/templates';
import type {
  AirMinumFormData,
  AnyLhuPayload,
  KimiaAirFormData,
  MakananFormData,
  UsapAlatFormData,
} from '../../types/lhu';
import {
  formatIndonesianLongDate,
  formatLetterNumber,
  formatQuotedSampleCell,
  formatResultWithUnit,
  formatShortDateWithTime,
  normalizeAbbreviationDots,
  normalizeDecimalComma,
} from '../../utils/formatters';
import {
  A4_CONTENT_WIDTH_DXA,
  A4_MARGIN_LEFT_DXA,
  A4_MARGIN_RIGHT_DXA,
  A4_PAGE_SIZE,
  GROUP_SHADING,
  HEADER_SHADING,
  THIN_BORDERS,
  createMetadataTable,
  createOfficialFooter,
  createOfficialHeader,
  createReportTitleParagraphs,
  createSignatureTable,
  getFooterGratifikasiBytes,
  getKopImageBytes,
  makeCell,
  multilineParagraphs,
  run,
} from './shared';

const CONTENT_WIDTH = A4_CONTENT_WIDTH_DXA;

function buildAirMinumChildren(data: AirMinumFormData): (Paragraph | Table)[] {
  const takenLine = formatShortDateWithTime(data.diambilTanggalIso, data.diambilJam);
  const examinedLine = formatShortDateWithTime(data.diperiksaTanggalIso, data.diperiksaJam);
  const dateCellLines = [takenLine, examinedLine].filter(Boolean).join('\n');

  const colW = [1890, 1890, 1500, 1500, 2291] as const;

  const resultTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [...colW],
    indent: { size: 0, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: THIN_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: [
          makeCell({
            widthDxa: colW[0],
            rowSpan: 2,
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Titik Pengambilan Sampel', { sizePt: 9.5, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(Sampling point)', { sizePt: 9, italics: true })],
              }),
            ],
          }),
          makeCell({
            widthDxa: colW[1],
            rowSpan: 2,
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Diambil Tgl/Jam', { sizePt: 9.5, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(Taken date/time)', { sizePt: 9, italics: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Diperiksa Tgl/Jam', { sizePt: 9.5, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(Examined date/time)', { sizePt: 9, italics: true })],
              }),
            ],
          }),
          makeCell({
            widthDxa: colW[2] + colW[3],
            columnSpan: 2,
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Hasil Uji CFU/ml Sampel', { sizePt: 9.5, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Test Results CFU/ml Sample', { sizePt: 9, italics: true })],
              }),
            ],
          }),
          makeCell({
            widthDxa: colW[4],
            rowSpan: 2,
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  run('Baku Mutu (', { sizePt: 9, bold: true }),
                  run('Requirements', { sizePt: 9, bold: true, italics: true }),
                  run('):', { sizePt: 9, bold: true }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run(TEMPLATE_TEXT.airMinum.bakuMutuHeader, { sizePt: 8.5 })],
              }),
            ],
          }),
        ],
      }),
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: [
          makeCell({
            widthDxa: colW[2],
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Total Coliform', { sizePt: 9.5, bold: true })],
              }),
            ],
          }),
          makeCell({
            widthDxa: colW[3],
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Escherichia coli', { sizePt: 9.5, bold: true, italics: true })],
              }),
            ],
          }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell({
            widthDxa: colW[0],
            padV: 110,
            children: multilineParagraphs(normalizeAbbreviationDots(data.titikPengambilan), {
              sizePt: 10,
            }),
          }),
          makeCell({
            widthDxa: colW[1],
            padV: 110,
            children: multilineParagraphs(dateCellLines, { sizePt: 9.5 }),
          }),
          makeCell({
            widthDxa: colW[2],
            padV: 110,
            children: multilineParagraphs(formatResultWithUnit(data.totalColiform, 'CFU/ml'), {
              sizePt: 10,
            }),
          }),
          makeCell({
            widthDxa: colW[3],
            padV: 110,
            children: multilineParagraphs(formatResultWithUnit(data.escherichiaColi, 'CFU/ml'), {
              sizePt: 10,
            }),
          }),
          makeCell({
            widthDxa: colW[4],
            padV: 110,
            children: multilineParagraphs(formatResultWithUnit(data.bakuMutu, 'CFU/ml'), {
              sizePt: 10,
            }),
          }),
        ],
      }),
    ],
  });

  const t = TEMPLATE_TEXT.airMinum;
  return [
    ...createReportTitleParagraphs(formatLetterNumber(data.letterNumber, 'upper'), true),
    createMetadataTable(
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
      [3160, 160, CONTENT_WIDTH - 3320],
      10,
    ),
    new Paragraph({
      spacing: { before: 40, after: 80, line: 240 },
      children: [
        run('Hasil uji sebagai berikut (', { sizePt: 10 }),
        run('Results as follow', { sizePt: 10, italics: true }),
        run('):', { sizePt: 10 }),
      ],
    }),
    resultTable,
    new Paragraph({
      spacing: { before: 160, after: 100, line: 240 },
      children: [
        run(t.methodPrefix, { sizePt: 10 }),
        run(t.methodInfoEn, { sizePt: 10, italics: true }),
        run(t.methodMid, { sizePt: 10 }),
        run(t.methodTestEn, { sizePt: 10, italics: true }),
        run(t.methodBodyBeforeItalic, { sizePt: 10 }),
        run(t.methodItalic, { sizePt: 10, italics: true }),
        run(t.methodSuffix, { sizePt: 10 }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 220, line: 240 },
      children: [
        run(t.noteId, { sizePt: 10 }),
        new TextRun({ break: 1 }),
        run(t.noteEn, { sizePt: 10, italics: true }),
      ],
    }),
    createSignatureTable(data.signature, CONTENT_WIDTH, 10),
  ];
}

function buildKimiaAirChildren(data: KimiaAirFormData): (Paragraph | Table)[] {
  const colW = [410, 2180, 880, 1610, 1430, 1250, 1311] as const;

  const tableRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      cantSplit: true,
      children: [
        makeCell({
          widthDxa: colW[0],
          shading: HEADER_SHADING,
          padV: 24,
          padH: 35,
          children: multilineParagraphs('No.', { sizePt: 8, bold: true }),
        }),
        makeCell({
          widthDxa: colW[1],
          shading: HEADER_SHADING,
          padV: 24,
          padH: 45,
          children: multilineParagraphs('Parameter yang diperiksa', { sizePt: 8, bold: true }),
        }),
        makeCell({
          widthDxa: colW[2],
          shading: HEADER_SHADING,
          padV: 24,
          padH: 35,
          children: multilineParagraphs('Satuan', { sizePt: 8, bold: true }),
        }),
        makeCell({
          widthDxa: colW[3],
          shading: HEADER_SHADING,
          padV: 24,
          padH: 40,
          children: multilineParagraphs('Kadar maksimum yang diperbolehkan', {
            sizePt: 8,
            bold: true,
          }),
        }),
        makeCell({
          widthDxa: colW[4],
          shading: HEADER_SHADING,
          padV: 24,
          padH: 40,
          children: multilineParagraphs('Metode Pengujian', { sizePt: 8, bold: true }),
        }),
        makeCell({
          widthDxa: colW[5],
          shading: HEADER_SHADING,
          padV: 24,
          padH: 40,
          children: multilineParagraphs('Hasil Pengujian', { sizePt: 8, bold: true }),
        }),
        makeCell({
          widthDxa: colW[6],
          shading: HEADER_SHADING,
          padV: 24,
          padH: 40,
          children: multilineParagraphs('Keterangan', { sizePt: 8, bold: true }),
        }),
      ],
    }),
  ];

  for (const group of data.groups) {
    if (group.parameters.length === 0) continue;

    tableRows.push(
      new TableRow({
        cantSplit: true,
        children: [
          makeCell({
            widthDxa: colW[0],
            shading: GROUP_SHADING,
            padV: 16,
            padH: 35,
            children: [new Paragraph({ children: [] })],
          }),
          makeCell({
            widthDxa: colW[1],
            shading: GROUP_SHADING,
            padV: 16,
            padH: 45,
            children: [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { before: 0, after: 0 },
                children: [run(group.title, { sizePt: 8.5, bold: true })],
              }),
            ],
          }),
          ...colW.slice(2).map((w) =>
            makeCell({
              widthDxa: w,
              shading: GROUP_SHADING,
              padV: 16,
              padH: 35,
              children: [new Paragraph({ children: [] })],
            }),
          ),
        ],
      }),
    );

    group.parameters.forEach((param, idx) => {
      tableRows.push(
        new TableRow({
          cantSplit: true,
          children: [
            makeCell({
              widthDxa: colW[0],
              padV: 14,
              padH: 30,
              children: multilineParagraphs(`${idx + 1}.`, { sizePt: 8 }),
            }),
            makeCell({
              widthDxa: colW[1],
              padV: 14,
              padH: 45,
              children: multilineParagraphs(normalizeAbbreviationDots(param.name), {
                sizePt: 8.5,
                alignment: AlignmentType.LEFT,
              }),
            }),
            makeCell({
              widthDxa: colW[2],
              padV: 14,
              padH: 30,
              children: multilineParagraphs(param.unit, { sizePt: 8 }),
            }),
            makeCell({
              widthDxa: colW[3],
              padV: 14,
              padH: 35,
              children: multilineParagraphs(param.maxLimit, { sizePt: 8 }),
            }),
            makeCell({
              widthDxa: colW[4],
              padV: 14,
              padH: 35,
              children: multilineParagraphs(param.method, { sizePt: 7.3 }),
            }),
            makeCell({
              widthDxa: colW[5],
              padV: 14,
              padH: 35,
              children: multilineParagraphs(normalizeDecimalComma(param.result), { sizePt: 8 }),
            }),
            makeCell({
              widthDxa: colW[6],
              padV: 14,
              padH: 40,
              children: multilineParagraphs(normalizeAbbreviationDots(param.note), {
                sizePt: 7.3,
                alignment: AlignmentType.LEFT,
              }),
            }),
          ],
        }),
      );
    });
  }

  const resultTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [...colW],
    indent: { size: 0, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: THIN_BORDERS,
    rows: tableRows,
  });

  const t = TEMPLATE_TEXT.kimiaAir;
  return [
    ...createReportTitleParagraphs(formatLetterNumber(data.letterNumber, 'title'), false, true),
    createMetadataTable(
      [
        { label: 'Jenis air', value: normalizeAbbreviationDots(data.jenisAir) },
        { label: 'Berasal dari', value: normalizeAbbreviationDots(data.berasalDari) },
        { label: 'Petugas', value: normalizeAbbreviationDots(data.petugas) },
        {
          label: 'Diambil/diterima tgl.',
          value: formatIndonesianLongDate(data.diambilDiterimaTanggalIso),
        },
        {
          label: 'Lokasi pengambilan',
          value: normalizeAbbreviationDots(data.lokasiPengambilan),
        },
      ],
      [1720, 150, CONTENT_WIDTH - 1870],
      9,
      true,
    ),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 60, after: 50, line: 200 },
      children: [
        run(t.subtitleLine1, { sizePt: 9, bold: true }),
        new TextRun({ break: 1 }),
        run(t.subtitleLine2, { sizePt: 8.5, bold: true }),
        new TextRun({ break: 1 }),
        run(t.subtitleLine3, { sizePt: 8.5, bold: true }),
      ],
    }),
    resultTable,
    new Paragraph({
      spacing: { before: 60, after: 90, line: 200 },
      children: [
        run(t.noteId, { sizePt: 8.7 }),
        new TextRun({ break: 1 }),
        run('Kesimpulan: ', { sizePt: 8.7, bold: true }),
        run(normalizeAbbreviationDots(data.kesimpulan), { sizePt: 8.7 }),
      ],
    }),
    createSignatureTable(data.signature, CONTENT_WIDTH, 9.5, true),
  ];
}

function buildMakananChildren(data: MakananFormData): (Paragraph | Table)[] {
  const sampleCell = formatQuotedSampleCell(
    normalizeAbbreviationDots(data.jenisMakanan),
    normalizeAbbreviationDots(data.titikPengambilan),
  );
  const takenLine = formatShortDateWithTime(data.diambilTanggalIso, data.diambilJam);
  const examinedLine = formatShortDateWithTime(data.diperiksaTanggalIso, data.diperiksaJam);
  const dateCellLines = [takenLine, examinedLine].filter(Boolean).join('\n');

  const colW = [1890, 1890, 1500, 1500, 2291] as const;

  const resultTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [...colW],
    indent: { size: 0, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: THIN_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: [
          makeCell({
            widthDxa: colW[0],
            rowSpan: 2,
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Jenis Makanan &', { sizePt: 9.5, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Titik Pengambilan Sampel', { sizePt: 9.5, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(Sampling point)', { sizePt: 9, italics: true })],
              }),
            ],
          }),
          makeCell({
            widthDxa: colW[1],
            rowSpan: 2,
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Diambil Tgl/Jam', { sizePt: 9.5, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(Taken date/time)', { sizePt: 9, italics: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Diperiksa Tgl/Jam', { sizePt: 9.5, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(Examined date/time)', { sizePt: 9, italics: true })],
              }),
            ],
          }),
          makeCell({
            widthDxa: colW[2] + colW[3],
            columnSpan: 2,
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Hasil Uji CFU/gram Sampel', { sizePt: 9.5, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Test Results CFU/gram Sample', { sizePt: 9, italics: true })],
              }),
            ],
          }),
          makeCell({
            widthDxa: colW[4],
            rowSpan: 2,
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  run('Baku Mutu (', { sizePt: 9, bold: true }),
                  run('Quality Standard', { sizePt: 9, bold: true, italics: true }),
                  run('):', { sizePt: 9, bold: true }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run(TEMPLATE_TEXT.makanan.bakuMutuHeader, { sizePt: 8.5 })],
              }),
            ],
          }),
        ],
      }),
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: [
          makeCell({
            widthDxa: colW[2],
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Total Coliform', { sizePt: 9.5, bold: true })],
              }),
            ],
          }),
          makeCell({
            widthDxa: colW[3],
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Escherichia coli', { sizePt: 9.5, bold: true, italics: true })],
              }),
            ],
          }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell({
            widthDxa: colW[0],
            padV: 110,
            children: multilineParagraphs(sampleCell, { sizePt: 10 }),
          }),
          makeCell({
            widthDxa: colW[1],
            padV: 110,
            children: multilineParagraphs(dateCellLines, { sizePt: 9.5 }),
          }),
          makeCell({
            widthDxa: colW[2],
            padV: 110,
            children: multilineParagraphs(formatResultWithUnit(data.totalColiform, 'CFU/gr'), {
              sizePt: 10,
            }),
          }),
          makeCell({
            widthDxa: colW[3],
            padV: 110,
            children: multilineParagraphs(formatResultWithUnit(data.escherichiaColi, 'CFU/gr'), {
              sizePt: 10,
            }),
          }),
          makeCell({
            widthDxa: colW[4],
            padV: 110,
            children: multilineParagraphs(data.bakuMutu, { sizePt: 10 }),
          }),
        ],
      }),
    ],
  });

  const t = TEMPLATE_TEXT.makanan;
  return [
    ...createReportTitleParagraphs(formatLetterNumber(data.letterNumber, 'upper'), true),
    createMetadataTable(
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
      [2720, 160, CONTENT_WIDTH - 2880],
      10,
    ),
    new Paragraph({ spacing: { before: 120, after: 0 }, children: [] }),
    resultTable,
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      spacing: { before: 160, after: 100, line: 240 },
      children: [
        run(t.methodPrefix, { sizePt: 10 }),
        run(t.methodTestEn, { sizePt: 10, italics: true }),
        run(t.methodBodyBeforeItalic, { sizePt: 10 }),
        run(t.methodEnglishTitle, { sizePt: 10, italics: true }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 220, line: 240 },
      children: [
        run(t.noteId, { sizePt: 10 }),
        new TextRun({ break: 1 }),
        run(t.noteEn, { sizePt: 10, italics: true }),
      ],
    }),
    createSignatureTable(data.signature, CONTENT_WIDTH, 10),
  ];
}

function buildUsapAlatChildren(data: UsapAlatFormData): (Paragraph | Table)[] {
  const sampleCell = formatQuotedSampleCell(
    normalizeAbbreviationDots(data.jenisAlat),
    normalizeAbbreviationDots(data.titikPengambilan),
  );
  const takenLine = formatShortDateWithTime(data.diambilTanggalIso, data.diambilJam);
  const examinedLine = formatShortDateWithTime(data.diperiksaTanggalIso, data.diperiksaJam);
  const dateCellLines = [takenLine, examinedLine].filter(Boolean).join('\n');

  const colW = [2268, 2268, 2268, 2267] as const;

  const resultTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [...colW],
    indent: { size: 0, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: THIN_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: [
          makeCell({
            widthDxa: colW[0],
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Jenis Sampel &', { sizePt: 9.5, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Titik Pengambilan Sampel', { sizePt: 9.5, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(Sampling point)', { sizePt: 9, italics: true })],
              }),
            ],
          }),
          makeCell({
            widthDxa: colW[1],
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Diambil Tgl/Jam', { sizePt: 9.5, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(Taken date/time)', { sizePt: 9, italics: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Diperiksa Tgl/Jam', { sizePt: 9.5, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(Examined date/time)', { sizePt: 9, italics: true })],
              }),
            ],
          }),
          makeCell({
            widthDxa: colW[2],
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Jumlah Koloni/cm²', { sizePt: 9.5, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Total Colony/cm²', { sizePt: 9, italics: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(CFU/cm²)', { sizePt: 9, bold: true })],
              }),
            ],
          }),
          makeCell({
            widthDxa: colW[3],
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  run('Baku Mutu (', { sizePt: 9, bold: true }),
                  run('Quality Standard', { sizePt: 9, bold: true, italics: true }),
                  run('):', { sizePt: 9, bold: true }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run(TEMPLATE_TEXT.usapAlat.bakuMutuHeader, { sizePt: 8.5 })],
              }),
            ],
          }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell({
            widthDxa: colW[0],
            padV: 110,
            children: multilineParagraphs(sampleCell, { sizePt: 10 }),
          }),
          makeCell({
            widthDxa: colW[1],
            padV: 110,
            children: multilineParagraphs(dateCellLines, { sizePt: 9.5 }),
          }),
          makeCell({
            widthDxa: colW[2],
            padV: 110,
            children: multilineParagraphs(formatResultWithUnit(data.jumlahKoloni, 'CFU/cm2'), {
              sizePt: 10,
            }),
          }),
          makeCell({
            widthDxa: colW[3],
            padV: 110,
            children: multilineParagraphs(data.bakuMutu, { sizePt: 10 }),
          }),
        ],
      }),
    ],
  });

  const t = TEMPLATE_TEXT.usapAlat;
  return [
    ...createReportTitleParagraphs(formatLetterNumber(data.letterNumber, 'upper'), true),
    createMetadataTable(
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
      [2720, 160, CONTENT_WIDTH - 2880],
      10,
    ),
    new Paragraph({ spacing: { before: 120, after: 0 }, children: [] }),
    resultTable,
    new Paragraph({
      spacing: { before: 160, after: 100, line: 240 },
      children: [
        run(t.methodPrefix, { sizePt: 10 }),
        run(t.methodInfoEn, { sizePt: 10, italics: true }),
        run(t.methodMid, { sizePt: 10 }),
        run(t.methodTestEn, { sizePt: 10, italics: true }),
        run(t.methodBodyPrefix, { sizePt: 10 }),
        run(t.methodEnglishTitle, { sizePt: 10, italics: true }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 220, line: 240 },
      children: [
        run(t.noteId, { sizePt: 10 }),
        new TextRun({ break: 1 }),
        run(t.noteEn, { sizePt: 10, italics: true }),
      ],
    }),
    createSignatureTable(data.signature, CONTENT_WIDTH, 10),
  ];
}

export async function generateLhuDocx(payload: AnyLhuPayload): Promise<Uint8Array> {
  const [kopBytes, footerBytes] = await Promise.all([
    getKopImageBytes(),
    getFooterGratifikasiBytes(),
  ]);
  const isKimia = payload.type === 'kimia_air' || payload.type === 'fisika_air';

  let children: (Paragraph | Table)[];
  if (payload.type === 'air_minum') {
    children = buildAirMinumChildren(payload.data);
  } else if (payload.type === 'kimia_air' || payload.type === 'fisika_air') {
    children = buildKimiaAirChildren(payload.data);
  } else if (payload.type === 'makanan') {
    children = buildMakananChildren(payload.data);
  } else {
    children = buildUsapAlatChildren(payload.data);
  }

  const doc = new Document({
    // Word 2013+ layout prevents outer table borders from hanging outside the 3cm/2cm page margins
    compatibility: {
      version: 15,
    },
    sections: [
      {
        properties: {
          page: {
            size: A4_PAGE_SIZE,
            margin: {
              top: isKimia ? 2438 : 2608, // ~43mm / ~46mm, clears letterhead cleanly
              bottom: 2950, // ~52mm, clears disclaimer + notice box + ~22mm bottom margin
              left: A4_MARGIN_LEFT_DXA, // 1701 dxa = exact 3.00cm left margin
              right: A4_MARGIN_RIGHT_DXA, // 1134 dxa = exact 2.00cm right margin
              header: 0,
              footer: 1247, // ~22mm below footer box on every page
            },
          },
        },
        headers: {
          default: createOfficialHeader(kopBytes),
        },
        footers: {
          default: createOfficialFooter(footerBytes),
        },
        children,
      },
    ],
  });

  const arrayBuffer = await Packer.toArrayBuffer(doc);
  return new Uint8Array(arrayBuffer);
}
