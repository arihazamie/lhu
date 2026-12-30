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
  KimiaMakananFormData,
  MakananFormData,
  MikroUdaraFormData,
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
  splitItalicScientificTerms,
  splitMethodWithEnglishParts,
} from '../../utils/formatters';
import {
  A4_CONTENT_WIDTH_DXA,
  A4_MARGIN_LEFT_DXA,
  A4_MARGIN_RIGHT_DXA,
  A4_PAGE_SIZE,
  BODY_FONT_PT,
  GROUP_SHADING,
  HEADER_SHADING,
  TABLE_FONT_PT,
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

  const colW = [1800, 1800, 1550, 1550, 2371] as const;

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
                children: [run('Titik Pengambilan Sampel', { sizePt: TABLE_FONT_PT, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(Sampling point)', { sizePt: TABLE_FONT_PT, italics: true })],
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
                children: [run('Diambil Tgl/Jam', { sizePt: TABLE_FONT_PT, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(Taken date/time)', { sizePt: TABLE_FONT_PT, italics: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Diperiksa Tgl/Jam', { sizePt: TABLE_FONT_PT, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(Examined date/time)', { sizePt: TABLE_FONT_PT, italics: true })],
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
                children: [run('Hasil Uji CFU/ml Sampel', { sizePt: TABLE_FONT_PT, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Test Results CFU/ml Sample', { sizePt: TABLE_FONT_PT, italics: true })],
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
                  run('Baku Mutu (', { sizePt: TABLE_FONT_PT, bold: true }),
                  run('Requirements', { sizePt: TABLE_FONT_PT, bold: true, italics: true }),
                  run('):', { sizePt: TABLE_FONT_PT, bold: true }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run(data.peraturanBakuMutu, { sizePt: TABLE_FONT_PT })],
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
                children: [run('Total Coliform', { sizePt: TABLE_FONT_PT, bold: true })],
              }),
            ],
          }),
          makeCell({
            widthDxa: colW[3],
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Escherichia coli', { sizePt: TABLE_FONT_PT, bold: true, italics: true })],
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
              sizePt: TABLE_FONT_PT,
            }),
          }),
          makeCell({
            widthDxa: colW[1],
            padV: 110,
            children: multilineParagraphs(dateCellLines, { sizePt: TABLE_FONT_PT }),
          }),
          makeCell({
            widthDxa: colW[2],
            padV: 110,
            children: multilineParagraphs(formatResultWithUnit(data.totalColiform, 'CFU/ml'), {
              sizePt: TABLE_FONT_PT,
            }),
          }),
          makeCell({
            widthDxa: colW[3],
            padV: 110,
            children: multilineParagraphs(formatResultWithUnit(data.escherichiaColi, 'CFU/ml'), {
              sizePt: TABLE_FONT_PT,
            }),
          }),
          makeCell({
            widthDxa: colW[4],
            padV: 110,
            children: multilineParagraphs(formatResultWithUnit(data.bakuMutu, 'CFU/ml'), {
              sizePt: TABLE_FONT_PT,
            }),
          }),
        ],
      }),
    ],
  });

  const t = TEMPLATE_TEXT.airMinum;
  return [
    ...createReportTitleParagraphs(formatLetterNumber(data.letterNumber)),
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
      [3620, 160, CONTENT_WIDTH - 3780],
      BODY_FONT_PT,
    ),
    new Paragraph({
      spacing: { before: 40, after: 80, line: 240 },
      children: [
        run('Hasil uji sebagai berikut (', { sizePt: BODY_FONT_PT }),
        run('Results as follow', { sizePt: BODY_FONT_PT, italics: true }),
        run('):', { sizePt: BODY_FONT_PT }),
      ],
    }),
    resultTable,
    new Paragraph({
      spacing: { before: 160, after: 100, line: 240 },
      children: [
        run(t.methodPrefix, { sizePt: BODY_FONT_PT }),
        run(t.methodInfoEn, { sizePt: BODY_FONT_PT, italics: true }),
        run(t.methodMid, { sizePt: BODY_FONT_PT }),
        run(t.methodTestEn, { sizePt: BODY_FONT_PT, italics: true }),
        run(t.methodClosePrefix, { sizePt: BODY_FONT_PT }),
        ...splitItalicScientificTerms(data.metodePengujian).map((part) =>
          run(part.text, { sizePt: BODY_FONT_PT, italics: part.italics }),
        ),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 220, line: 240 },
      children: [
        run(t.noteId, { sizePt: BODY_FONT_PT }),
        new TextRun({ break: 1 }),
        run(t.noteEn, { sizePt: BODY_FONT_PT, italics: true }),
      ],
    }),
    createSignatureTable(data.signature, CONTENT_WIDTH, BODY_FONT_PT),
  ];
}

function buildKimiaAirChildren(data: KimiaAirFormData): (Paragraph | Table)[] {
  const colW = [560, 2040, 960, 1580, 1420, 1220, 1291] as const;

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
          children: multilineParagraphs('No.', { sizePt: TABLE_FONT_PT, bold: true }),
        }),
        makeCell({
          widthDxa: colW[1],
          shading: HEADER_SHADING,
          padV: 24,
          padH: 45,
          children: multilineParagraphs('Parameter yang diperiksa', {
            sizePt: TABLE_FONT_PT,
            bold: true,
          }),
        }),
        makeCell({
          widthDxa: colW[2],
          shading: HEADER_SHADING,
          padV: 24,
          padH: 35,
          children: multilineParagraphs('Satuan', { sizePt: TABLE_FONT_PT, bold: true }),
        }),
        makeCell({
          widthDxa: colW[3],
          shading: HEADER_SHADING,
          padV: 24,
          padH: 40,
          children: multilineParagraphs('Kadar maksimum yang diperbolehkan', {
            sizePt: TABLE_FONT_PT,
            bold: true,
          }),
        }),
        makeCell({
          widthDxa: colW[4],
          shading: HEADER_SHADING,
          padV: 24,
          padH: 40,
          children: multilineParagraphs('Metode Pengujian', { sizePt: TABLE_FONT_PT, bold: true }),
        }),
        makeCell({
          widthDxa: colW[5],
          shading: HEADER_SHADING,
          padV: 24,
          padH: 40,
          children: multilineParagraphs('Hasil Pengujian', { sizePt: TABLE_FONT_PT, bold: true }),
        }),
        makeCell({
          widthDxa: colW[6],
          shading: HEADER_SHADING,
          padV: 24,
          padH: 40,
          children: multilineParagraphs('Keterangan', { sizePt: TABLE_FONT_PT, bold: true }),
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
                children: [run(group.title, { sizePt: TABLE_FONT_PT, bold: true })],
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
              children: multilineParagraphs(`${idx + 1}.`, { sizePt: TABLE_FONT_PT }),
            }),
            makeCell({
              widthDxa: colW[1],
              padV: 14,
              padH: 45,
              children: multilineParagraphs(normalizeAbbreviationDots(param.name), {
                sizePt: TABLE_FONT_PT,
                alignment: AlignmentType.LEFT,
              }),
            }),
            makeCell({
              widthDxa: colW[2],
              padV: 14,
              padH: 30,
              children: multilineParagraphs(param.unit, { sizePt: TABLE_FONT_PT }),
            }),
            makeCell({
              widthDxa: colW[3],
              padV: 14,
              padH: 35,
              children: multilineParagraphs(param.maxLimit, { sizePt: TABLE_FONT_PT }),
            }),
            makeCell({
              widthDxa: colW[4],
              padV: 14,
              padH: 35,
              children: multilineParagraphs(param.method, { sizePt: TABLE_FONT_PT }),
            }),
            makeCell({
              widthDxa: colW[5],
              padV: 14,
              padH: 35,
              children: multilineParagraphs(normalizeDecimalComma(param.result), {
                sizePt: TABLE_FONT_PT,
              }),
            }),
            makeCell({
              widthDxa: colW[6],
              padV: 14,
              padH: 40,
              children: multilineParagraphs(normalizeAbbreviationDots(param.note), {
                sizePt: TABLE_FONT_PT,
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
    ...createReportTitleParagraphs(formatLetterNumber(data.letterNumber)),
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
      [2160, 160, CONTENT_WIDTH - 2320],
      BODY_FONT_PT,
    ),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 100, after: 80, line: 240 },
      children: [
        run(t.subtitleLine1, { sizePt: BODY_FONT_PT, bold: true }),
        ...data.peraturanSubjudul.split(/\r?\n/).flatMap((line) => [
          new TextRun({ break: 1 }),
          run(line, { sizePt: BODY_FONT_PT, bold: true }),
        ]),
      ],
    }),
    resultTable,
    new Paragraph({
      spacing: { before: 100, after: 140, line: 240 },
      children: [
        run(t.noteId, { sizePt: BODY_FONT_PT }),
        new TextRun({ break: 1 }),
        run('Kesimpulan: ', { sizePt: BODY_FONT_PT, bold: true }),
        run(normalizeAbbreviationDots(data.kesimpulan), { sizePt: BODY_FONT_PT }),
      ],
    }),
    createSignatureTable(data.signature, CONTENT_WIDTH, BODY_FONT_PT),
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

  const colW = [1850, 1800, 1550, 1550, 2321] as const;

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
                children: [run('Jenis Makanan &', { sizePt: TABLE_FONT_PT, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Titik Pengambilan Sampel', { sizePt: TABLE_FONT_PT, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(Sampling point)', { sizePt: TABLE_FONT_PT, italics: true })],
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
                children: [run('Diambil Tgl/Jam', { sizePt: TABLE_FONT_PT, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(Taken date/time)', { sizePt: TABLE_FONT_PT, italics: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Diperiksa Tgl/Jam', { sizePt: TABLE_FONT_PT, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(Examined date/time)', { sizePt: TABLE_FONT_PT, italics: true })],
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
                children: [run('Hasil Uji CFU/gram Sampel', { sizePt: TABLE_FONT_PT, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Test Results CFU/gram Sample', { sizePt: TABLE_FONT_PT, italics: true })],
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
                  run('Baku Mutu (', { sizePt: TABLE_FONT_PT, bold: true }),
                  run('Quality Standard', { sizePt: TABLE_FONT_PT, bold: true, italics: true }),
                  run('):', { sizePt: TABLE_FONT_PT, bold: true }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run(data.peraturanBakuMutu, { sizePt: TABLE_FONT_PT })],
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
                children: [run('Total Coliform', { sizePt: TABLE_FONT_PT, bold: true })],
              }),
            ],
          }),
          makeCell({
            widthDxa: colW[3],
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Escherichia coli', { sizePt: TABLE_FONT_PT, bold: true, italics: true })],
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
            children: multilineParagraphs(sampleCell, { sizePt: TABLE_FONT_PT }),
          }),
          makeCell({
            widthDxa: colW[1],
            padV: 110,
            children: multilineParagraphs(dateCellLines, { sizePt: TABLE_FONT_PT }),
          }),
          makeCell({
            widthDxa: colW[2],
            padV: 110,
            children: multilineParagraphs(formatResultWithUnit(data.totalColiform, 'CFU/gr'), {
              sizePt: TABLE_FONT_PT,
            }),
          }),
          makeCell({
            widthDxa: colW[3],
            padV: 110,
            children: multilineParagraphs(formatResultWithUnit(data.escherichiaColi, 'CFU/gr'), {
              sizePt: TABLE_FONT_PT,
            }),
          }),
          makeCell({
            widthDxa: colW[4],
            padV: 110,
            children: multilineParagraphs(data.bakuMutu, { sizePt: TABLE_FONT_PT }),
          }),
        ],
      }),
    ],
  });

  const t = TEMPLATE_TEXT.makanan;
  return [
    ...createReportTitleParagraphs(formatLetterNumber(data.letterNumber)),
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
      [3060, 160, CONTENT_WIDTH - 3220],
      BODY_FONT_PT,
    ),
    new Paragraph({ spacing: { before: 120, after: 0 }, children: [] }),
    resultTable,
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      spacing: { before: 160, after: 100, line: 240 },
      children: (() => {
        const { primaryText, englishText } = splitMethodWithEnglishParts(
          data.metodePengujian,
          data.metodePengujianEn,
        );
        const runs: TextRun[] = [
          run(t.methodPrefix, { sizePt: BODY_FONT_PT }),
          run(t.methodTestEn, { sizePt: BODY_FONT_PT, italics: true }),
          run(t.methodClosePrefix, { sizePt: BODY_FONT_PT }),
          run(primaryText, { sizePt: BODY_FONT_PT }),
        ];
        if (englishText) {
          runs.push(run(englishText, { sizePt: BODY_FONT_PT, italics: true }));
        }
        return runs;
      })(),
    }),
    new Paragraph({
      spacing: { before: 0, after: 220, line: 240 },
      children: [
        run(t.noteId, { sizePt: BODY_FONT_PT }),
        new TextRun({ break: 1 }),
        run(t.noteEn, { sizePt: BODY_FONT_PT, italics: true }),
      ],
    }),
    createSignatureTable(data.signature, CONTENT_WIDTH, BODY_FONT_PT),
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
                children: [run('Jenis Sampel &', { sizePt: TABLE_FONT_PT, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Titik Pengambilan Sampel', { sizePt: TABLE_FONT_PT, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(Sampling point)', { sizePt: TABLE_FONT_PT, italics: true })],
              }),
            ],
          }),
          makeCell({
            widthDxa: colW[1],
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Diambil Tgl/Jam', { sizePt: TABLE_FONT_PT, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(Taken date/time)', { sizePt: TABLE_FONT_PT, italics: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Diperiksa Tgl/Jam', { sizePt: TABLE_FONT_PT, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(Examined date/time)', { sizePt: TABLE_FONT_PT, italics: true })],
              }),
            ],
          }),
          makeCell({
            widthDxa: colW[2],
            shading: HEADER_SHADING,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Jumlah Koloni/cm²', { sizePt: TABLE_FONT_PT, bold: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('Total Colony/cm²', { sizePt: TABLE_FONT_PT, italics: true })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run('(CFU/cm²)', { sizePt: TABLE_FONT_PT, bold: true })],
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
                  run('Baku Mutu (', { sizePt: TABLE_FONT_PT, bold: true }),
                  run('Quality Standard', { sizePt: TABLE_FONT_PT, bold: true, italics: true }),
                  run('):', { sizePt: TABLE_FONT_PT, bold: true }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run(data.peraturanBakuMutu, { sizePt: TABLE_FONT_PT })],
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
            children: multilineParagraphs(sampleCell, { sizePt: TABLE_FONT_PT }),
          }),
          makeCell({
            widthDxa: colW[1],
            padV: 110,
            children: multilineParagraphs(dateCellLines, { sizePt: TABLE_FONT_PT }),
          }),
          makeCell({
            widthDxa: colW[2],
            padV: 110,
            children: multilineParagraphs(formatResultWithUnit(data.jumlahKoloni, 'CFU/cm2'), {
              sizePt: TABLE_FONT_PT,
            }),
          }),
          makeCell({
            widthDxa: colW[3],
            padV: 110,
            children: multilineParagraphs(data.bakuMutu, { sizePt: TABLE_FONT_PT }),
          }),
        ],
      }),
    ],
  });

  const t = TEMPLATE_TEXT.usapAlat;
  return [
    ...createReportTitleParagraphs(formatLetterNumber(data.letterNumber)),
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
      [3060, 160, CONTENT_WIDTH - 3220],
      BODY_FONT_PT,
    ),
    new Paragraph({ spacing: { before: 120, after: 0 }, children: [] }),
    resultTable,
    new Paragraph({
      spacing: { before: 160, after: 100, line: 240 },
      children: (() => {
        const { primaryText, englishText } = splitMethodWithEnglishParts(
          data.metodePengujian,
          data.metodePengujianEn,
        );
        const runs: TextRun[] = [
          run(t.methodPrefix, { sizePt: BODY_FONT_PT }),
          run(t.methodInfoEn, { sizePt: BODY_FONT_PT, italics: true }),
          run(t.methodMid, { sizePt: BODY_FONT_PT }),
          run(t.methodTestEn, { sizePt: BODY_FONT_PT, italics: true }),
          run(t.methodClosePrefix, { sizePt: BODY_FONT_PT }),
          run(primaryText, { sizePt: BODY_FONT_PT }),
        ];
        if (englishText) {
          runs.push(run(englishText, { sizePt: BODY_FONT_PT, italics: true }));
        }
        return runs;
      })(),
    }),
    new Paragraph({
      spacing: { before: 0, after: 220, line: 240 },
      children: [
        run(t.noteId, { sizePt: BODY_FONT_PT }),
        new TextRun({ break: 1 }),
        run(t.noteEn, { sizePt: BODY_FONT_PT, italics: true }),
      ],
    }),
    createSignatureTable(data.signature, CONTENT_WIDTH, BODY_FONT_PT),
  ];
}

function buildMikroUdaraChildren(data: MikroUdaraFormData): (Paragraph | Table)[] {
  const colW = [560, 2360, 1360, 1360, 1650, 1781] as const;

  const tableRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      cantSplit: true,
      children: [
        makeCell({
          widthDxa: colW[0],
          shading: HEADER_SHADING,
          children: multilineParagraphs('No.', { sizePt: TABLE_FONT_PT, bold: true }),
        }),
        makeCell({
          widthDxa: colW[1],
          shading: HEADER_SHADING,
          children: multilineParagraphs('Parameter', { sizePt: TABLE_FONT_PT, bold: true }),
        }),
        makeCell({
          widthDxa: colW[2],
          shading: HEADER_SHADING,
          children: multilineParagraphs('Metode', { sizePt: TABLE_FONT_PT, bold: true }),
        }),
        makeCell({
          widthDxa: colW[3],
          shading: HEADER_SHADING,
          children: multilineParagraphs('Baku Mutu', { sizePt: TABLE_FONT_PT, bold: true }),
        }),
        makeCell({
          widthDxa: colW[4],
          shading: HEADER_SHADING,
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                run('Hasil (', { sizePt: TABLE_FONT_PT, bold: true }),
                run('Results', { sizePt: TABLE_FONT_PT, bold: true, italics: true }),
                run(')', { sizePt: TABLE_FONT_PT, bold: true }),
              ],
            }),
          ],
        }),
        makeCell({
          widthDxa: colW[5],
          shading: HEADER_SHADING,
          children: multilineParagraphs('Keterangan', { sizePt: TABLE_FONT_PT, bold: true }),
        }),
      ],
    }),
    new TableRow({
      cantSplit: true,
      children: [
        makeCell({
          widthDxa: colW[0],
          padV: 70,
          children: [new Paragraph({ children: [] })],
        }),
        makeCell({
          widthDxa: colW[1],
          padV: 70,
          children: [
            new Paragraph({
              alignment: AlignmentType.LEFT,
              children: [run(data.groupTitle, { sizePt: TABLE_FONT_PT, bold: true })],
            }),
          ],
        }),
        ...colW.slice(2).map((w) =>
          makeCell({
            widthDxa: w,
            padV: 70,
            children: [new Paragraph({ children: [] })],
          }),
        ),
      ],
    }),
    ...data.parameters.map(
      (param, idx) =>
        new TableRow({
          cantSplit: true,
          children: [
            makeCell({
              widthDxa: colW[0],
              padV: 75,
              children: multilineParagraphs(String(idx + 1), { sizePt: TABLE_FONT_PT }),
            }),
            makeCell({
              widthDxa: colW[1],
              padV: 75,
              children: multilineParagraphs(normalizeAbbreviationDots(param.name), {
                sizePt: TABLE_FONT_PT,
                alignment: AlignmentType.LEFT,
              }),
            }),
            makeCell({
              widthDxa: colW[2],
              padV: 75,
              children: multilineParagraphs(param.method, { sizePt: TABLE_FONT_PT }),
            }),
            makeCell({
              widthDxa: colW[3],
              padV: 75,
              children: multilineParagraphs(param.bakuMutu, { sizePt: TABLE_FONT_PT }),
            }),
            makeCell({
              widthDxa: colW[4],
              padV: 75,
              children: multilineParagraphs(normalizeDecimalComma(param.result), {
                sizePt: TABLE_FONT_PT,
              }),
            }),
            makeCell({
              widthDxa: colW[5],
              padV: 75,
              children: multilineParagraphs(normalizeAbbreviationDots(param.note), {
                sizePt: TABLE_FONT_PT,
                alignment: AlignmentType.LEFT,
              }),
            }),
          ],
        }),
    ),
  ];

  const resultTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [...colW],
    indent: { size: 0, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: THIN_BORDERS,
    rows: tableRows,
  });

  const conclusionTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [CONTENT_WIDTH],
    indent: { size: 0, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: THIN_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          makeCell({
            widthDxa: CONTENT_WIDTH,
            padV: 45,
            padH: 90,
            children: [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { before: 0, after: 0, line: 240 },
                children: [
                  run(`Kesimpulan: ${normalizeAbbreviationDots(data.kesimpulan)}`, {
                    sizePt: BODY_FONT_PT,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const t = TEMPLATE_TEXT.mikroUdara;
  return [
    ...createReportTitleParagraphs(formatLetterNumber(data.letterNumber)),
    createMetadataTable(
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
      [3620, 160, CONTENT_WIDTH - 3780],
      BODY_FONT_PT,
    ),
    new Paragraph({
      spacing: { before: 40, after: 80, line: 240 },
      children: [
        run('Hasil uji sebagai berikut (', { sizePt: BODY_FONT_PT }),
        run('Results as follow', { sizePt: BODY_FONT_PT, italics: true }),
        run('):', { sizePt: BODY_FONT_PT }),
      ],
    }),
    resultTable,
    new Paragraph({
      spacing: { before: 140, after: 40, line: 240 },
      children: [
        run(t.notePrefix, { sizePt: BODY_FONT_PT }),
        run(t.noteEn, { sizePt: BODY_FONT_PT, italics: true }),
        run(t.noteSuffix, { sizePt: BODY_FONT_PT }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 90, line: 240 },
      children: [run(`Baku Mutu: ${data.peraturanBakuMutu}`, { sizePt: BODY_FONT_PT })],
    }),
    conclusionTable,
    new Paragraph({ spacing: { before: 180, after: 0 }, children: [] }),
    createSignatureTable(data.signature, CONTENT_WIDTH, BODY_FONT_PT),
  ];
}

function buildKimiaMakananChildren(data: KimiaMakananFormData): (Paragraph | Table)[] {
  const colW = [620, 2180, 2180, 2090, 2001] as const;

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
            children: multilineParagraphs('No.', { sizePt: TABLE_FONT_PT, bold: true }),
          }),
          makeCell({
            widthDxa: colW[1],
            shading: HEADER_SHADING,
            children: multilineParagraphs('Parameter yang diperiksa', {
              sizePt: TABLE_FONT_PT,
              bold: true,
            }),
          }),
          makeCell({
            widthDxa: colW[2],
            shading: HEADER_SHADING,
            children: multilineParagraphs('Metode Pengujian', {
              sizePt: TABLE_FONT_PT,
              bold: true,
            }),
          }),
          makeCell({
            widthDxa: colW[3],
            shading: HEADER_SHADING,
            children: multilineParagraphs('Kadar yang Diperbolehkan', {
              sizePt: TABLE_FONT_PT,
              bold: true,
            }),
          }),
          makeCell({
            widthDxa: colW[4],
            shading: HEADER_SHADING,
            children: multilineParagraphs('Hasil Pengujian', {
              sizePt: TABLE_FONT_PT,
              bold: true,
            }),
          }),
        ],
      }),
      ...data.parameters.map(
        (param, idx) =>
          new TableRow({
            cantSplit: true,
            children: [
              makeCell({
                widthDxa: colW[0],
                padV: 75,
                children: multilineParagraphs(`${idx + 1}.`, { sizePt: TABLE_FONT_PT }),
              }),
              makeCell({
                widthDxa: colW[1],
                padV: 75,
                children: multilineParagraphs(normalizeAbbreviationDots(param.name), {
                  sizePt: TABLE_FONT_PT,
                }),
              }),
              makeCell({
                widthDxa: colW[2],
                padV: 75,
                children: multilineParagraphs(param.method, {
                  sizePt: TABLE_FONT_PT,
                  italics: true,
                }),
              }),
              makeCell({
                widthDxa: colW[3],
                padV: 75,
                children: multilineParagraphs(param.maxLimit, { sizePt: TABLE_FONT_PT }),
              }),
              makeCell({
                widthDxa: colW[4],
                padV: 75,
                children: multilineParagraphs(param.result, { sizePt: TABLE_FONT_PT }),
              }),
            ],
          }),
      ),
    ],
  });

  const regLines = data.peraturanBakuMutu.split(/\r?\n/);
  const regRuns: (TextRun)[] = [
    run('Baku Mutu (', { sizePt: BODY_FONT_PT, bold: true }),
    run('Requirements', { sizePt: BODY_FONT_PT, bold: true, italics: true }),
    run(`): ${regLines[0] ?? ''}`, { sizePt: BODY_FONT_PT, bold: true }),
  ];
  for (const extraLine of regLines.slice(1)) {
    regRuns.push(new TextRun({ break: 1 }));
    regRuns.push(run(extraLine, { sizePt: BODY_FONT_PT, bold: true }));
  }

  const t = TEMPLATE_TEXT.kimiaMakanan;
  return [
    ...createReportTitleParagraphs(formatLetterNumber(data.letterNumber)),
    createMetadataTable(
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
      [3940, 160, CONTENT_WIDTH - 4100],
      BODY_FONT_PT,
    ),
    new Paragraph({
      spacing: { before: 40, after: 100, line: 240 },
      children: [
        run('Hasil uji sebagai berikut (', { sizePt: BODY_FONT_PT }),
        run('Results as follow', { sizePt: BODY_FONT_PT, italics: true }),
        run('):', { sizePt: BODY_FONT_PT }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 20, after: 80, line: 240 },
      children: regRuns,
    }),
    resultTable,
    new Paragraph({
      spacing: { before: 120, after: 200, line: 240 },
      children: [
        run(t.noteId, { sizePt: BODY_FONT_PT }),
        new TextRun({ break: 1 }),
        run(t.noteEn, { sizePt: BODY_FONT_PT, italics: true }),
      ],
    }),
    createSignatureTable(data.signature, CONTENT_WIDTH, BODY_FONT_PT),
  ];
}

export async function generateLhuDocx(payload: AnyLhuPayload): Promise<Uint8Array> {
  const [kopBytes, footerBytes] = await Promise.all([
    getKopImageBytes(),
    getFooterGratifikasiBytes(),
  ]);

  let children: (Paragraph | Table)[];
  if (payload.type === 'air_minum') {
    children = buildAirMinumChildren(payload.data);
  } else if (payload.type === 'kimia_air' || payload.type === 'fisika_air') {
    children = buildKimiaAirChildren(payload.data);
  } else if (payload.type === 'makanan') {
    children = buildMakananChildren(payload.data);
  } else if (payload.type === 'usap_alat') {
    children = buildUsapAlatChildren(payload.data);
  } else if (payload.type === 'mikro_udara') {
    children = buildMikroUdaraChildren(payload.data);
  } else {
    children = buildKimiaMakananChildren(payload.data);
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
              top: 2608, // ~46mm, clears letterhead cleanly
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
