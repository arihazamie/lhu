import {
  AlignmentType,
  Document,
  Packer,
  Paragraph,
  Table,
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
  normalizeDecimalComma,
} from '../../utils/formatters';
import {
  A4_PAGE_SIZE,
  GROUP_SHADING,
  HEADER_SHADING,
  THIN_BORDERS,
  createMetadataTable,
  createOfficialFooter,
  createOfficialHeader,
  createReportTitleParagraphs,
  createSignatureTable,
  getKopImageBytes,
  makeCell,
  multilineParagraphs,
  run,
} from './shared';

const MICRO_CONTENT_WIDTH = 9355; // 11906 - 1417(left) - 1134(right)
const KIMIA_CONTENT_WIDTH = 9752; // 11906 - 1134(left) - 1020(right)

function buildAirMinumChildren(data: AirMinumFormData): (Paragraph | Table)[] {
  const takenLine = formatShortDateWithTime(data.diambilTanggalIso, data.diambilJam);
  const examinedLine = formatShortDateWithTime(data.diperiksaTanggalIso, data.diperiksaJam);
  const dateCellLines = [takenLine, examinedLine].filter(Boolean).join('\n');

  const colW = [1950, 1950, 1550, 1550, 2355] as const;

  const resultTable = new Table({
    width: { size: MICRO_CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [...colW],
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
                  run(') :', { sizePt: 9, bold: true }),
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
            children: multilineParagraphs(data.titikPengambilan, { sizePt: 10 }),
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
        { label: 'Jenis Sampel', italicPart: 'Sample types', value: data.jenisSampel },
        { label: 'Berasal dari', italicPart: 'Derived from', value: data.berasalDari },
        {
          label: 'Diambil/dikirim oleh',
          italicPart: 'Taken/sent by',
          value: data.petugas,
        },
        {
          label: 'Diterima tanggal',
          italicPart: 'Received on',
          value: formatIndonesianLongDate(data.diterimaTanggalIso),
        },
        { label: 'Hasil uji sebagai berikut', italicPart: 'Results as follow', value: '' },
      ],
      [4200, 300, MICRO_CONTENT_WIDTH - 4500],
      10,
    ),
    new Paragraph({ spacing: { before: 100, after: 0 }, children: [] }),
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
    createSignatureTable(data.signature, MICRO_CONTENT_WIDTH, 10),
  ];
}

function buildKimiaAirChildren(data: KimiaAirFormData): (Paragraph | Table)[] {
  const colW = [420, 2360, 960, 1740, 1520, 1340, 1412] as const;

  const tableRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      cantSplit: true,
      children: [
        makeCell({
          widthDxa: colW[0],
          shading: HEADER_SHADING,
          padV: 45,
          padH: 40,
          children: multilineParagraphs('No.', { sizePt: 8.5, bold: true }),
        }),
        makeCell({
          widthDxa: colW[1],
          shading: HEADER_SHADING,
          padV: 45,
          padH: 55,
          children: multilineParagraphs('Parameter yang diperiksa', { sizePt: 8.5, bold: true }),
        }),
        makeCell({
          widthDxa: colW[2],
          shading: HEADER_SHADING,
          padV: 45,
          padH: 40,
          children: multilineParagraphs('Satuan', { sizePt: 8.5, bold: true }),
        }),
        makeCell({
          widthDxa: colW[3],
          shading: HEADER_SHADING,
          padV: 45,
          padH: 45,
          children: multilineParagraphs('Kadar maksimum yang diperbolehkan', {
            sizePt: 8.5,
            bold: true,
          }),
        }),
        makeCell({
          widthDxa: colW[4],
          shading: HEADER_SHADING,
          padV: 45,
          padH: 45,
          children: multilineParagraphs('Metode Pengujian', { sizePt: 8.5, bold: true }),
        }),
        makeCell({
          widthDxa: colW[5],
          shading: HEADER_SHADING,
          padV: 45,
          padH: 45,
          children: multilineParagraphs('Hasil Pengujian', { sizePt: 8.5, bold: true }),
        }),
        makeCell({
          widthDxa: colW[6],
          shading: HEADER_SHADING,
          padV: 45,
          padH: 45,
          children: multilineParagraphs('Keterangan', { sizePt: 8.5, bold: true }),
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
            padV: 30,
            padH: 40,
            children: [new Paragraph({ children: [] })],
          }),
          makeCell({
            widthDxa: colW[1],
            shading: GROUP_SHADING,
            padV: 30,
            padH: 55,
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
              padV: 30,
              padH: 40,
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
              padV: 28,
              padH: 35,
              children: multilineParagraphs(`${idx + 1}.`, { sizePt: 8.5 }),
            }),
            makeCell({
              widthDxa: colW[1],
              padV: 28,
              padH: 55,
              children: multilineParagraphs(param.name, {
                sizePt: 8.5,
                alignment: AlignmentType.LEFT,
              }),
            }),
            makeCell({
              widthDxa: colW[2],
              padV: 28,
              padH: 35,
              children: multilineParagraphs(param.unit, { sizePt: 8.5 }),
            }),
            makeCell({
              widthDxa: colW[3],
              padV: 28,
              padH: 40,
              children: multilineParagraphs(param.maxLimit, { sizePt: 8.5 }),
            }),
            makeCell({
              widthDxa: colW[4],
              padV: 28,
              padH: 40,
              children: multilineParagraphs(param.method, { sizePt: 8 }),
            }),
            makeCell({
              widthDxa: colW[5],
              padV: 28,
              padH: 40,
              children: multilineParagraphs(normalizeDecimalComma(param.result), { sizePt: 8.5 }),
            }),
            makeCell({
              widthDxa: colW[6],
              padV: 28,
              padH: 45,
              children: multilineParagraphs(param.note, {
                sizePt: 8,
                alignment: AlignmentType.LEFT,
              }),
            }),
          ],
        }),
      );
    });
  }

  const resultTable = new Table({
    width: { size: KIMIA_CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [...colW],
    borders: THIN_BORDERS,
    rows: tableRows,
  });

  const t = TEMPLATE_TEXT.kimiaAir;
  return [
    ...createReportTitleParagraphs(formatLetterNumber(data.letterNumber, 'title'), false),
    createMetadataTable(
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
      [2600, 260, KIMIA_CONTENT_WIDTH - 2860],
      9.5,
    ),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 100, after: 80, line: 220 },
      children: [
        run(t.subtitleLine1, { sizePt: 10, bold: true }),
        new TextRun({ break: 1 }),
        run(t.subtitleLine2, { sizePt: 9, bold: true }),
        new TextRun({ break: 1 }),
        run(t.subtitleLine3, { sizePt: 9, bold: true }),
      ],
    }),
    resultTable,
    new Paragraph({
      spacing: { before: 90, after: 140, line: 220 },
      children: [
        run(t.noteId, { sizePt: 9 }),
        new TextRun({ break: 1 }),
        run('Kesimpulan : ', { sizePt: 9, bold: true }),
        run(data.kesimpulan, { sizePt: 9 }),
      ],
    }),
    createSignatureTable(data.signature, KIMIA_CONTENT_WIDTH, 9.5),
  ];
}

function buildMakananChildren(data: MakananFormData): (Paragraph | Table)[] {
  const sampleCell = formatQuotedSampleCell(data.jenisMakanan, data.titikPengambilan);
  const takenLine = formatShortDateWithTime(data.diambilTanggalIso, data.diambilJam);
  const examinedLine = formatShortDateWithTime(data.diperiksaTanggalIso, data.diperiksaJam);
  const dateCellLines = [takenLine, examinedLine].filter(Boolean).join('\n');

  const colW = [1950, 1950, 1550, 1550, 2355] as const;

  const resultTable = new Table({
    width: { size: MICRO_CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [...colW],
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
                  run(') :', { sizePt: 9, bold: true }),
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
        { label: 'Jenis Sampel', italicPart: 'Sample types', value: data.jenisSampel },
        { label: 'Berasal dari', italicPart: 'Derived from', value: data.berasalDari },
        { label: 'Petugas', italicPart: 'Officer', value: data.petugas },
        {
          label: 'Diterima tanggal',
          italicPart: 'Received on',
          value: formatIndonesianLongDate(data.diterimaTanggalIso),
        },
      ],
      [3800, 300, MICRO_CONTENT_WIDTH - 4100],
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
    createSignatureTable(data.signature, MICRO_CONTENT_WIDTH, 10),
  ];
}

function buildUsapAlatChildren(data: UsapAlatFormData): (Paragraph | Table)[] {
  const sampleCell = formatQuotedSampleCell(data.jenisAlat, data.titikPengambilan);
  const takenLine = formatShortDateWithTime(data.diambilTanggalIso, data.diambilJam);
  const examinedLine = formatShortDateWithTime(data.diperiksaTanggalIso, data.diperiksaJam);
  const dateCellLines = [takenLine, examinedLine].filter(Boolean).join('\n');

  const colW = [2339, 2339, 2339, 2338] as const;

  const resultTable = new Table({
    width: { size: MICRO_CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [...colW],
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
                  run(') :', { sizePt: 9, bold: true }),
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
        { label: 'Jenis Sampel', italicPart: 'Sample types', value: data.jenisSampel },
        { label: 'Berasal dari', italicPart: 'Derived from', value: data.berasalDari },
        { label: 'Petugas', italicPart: 'Officer', value: data.petugas },
        {
          label: 'Diterima tanggal',
          italicPart: 'Received on',
          value: formatIndonesianLongDate(data.diterimaTanggalIso),
        },
      ],
      [3800, 300, MICRO_CONTENT_WIDTH - 4100],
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
        run(t.methodBody, { sizePt: 10 }),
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
    createSignatureTable(data.signature, MICRO_CONTENT_WIDTH, 10),
  ];
}

export async function generateLhuDocx(payload: AnyLhuPayload): Promise<Uint8Array> {
  const kopBytes = await getKopImageBytes();
  const isKimia = payload.type === 'kimia_air';

  let children: (Paragraph | Table)[];
  if (payload.type === 'air_minum') {
    children = buildAirMinumChildren(payload.data);
  } else if (payload.type === 'kimia_air') {
    children = buildKimiaAirChildren(payload.data);
  } else if (payload.type === 'makanan') {
    children = buildMakananChildren(payload.data);
  } else {
    children = buildUsapAlatChildren(payload.data);
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: A4_PAGE_SIZE,
            margin: isKimia
              ? {
                  top: 2495, // ~44mm, clears 90% scaled letterhead cleanly
                  bottom: 3855, // ~68mm, clears elevated footer + 10-line Srikandi slot
                  left: 1134,
                  right: 1020,
                  header: 0,
                  footer: 2495, // ~44mm (~10 enters) reserved below footer for Srikandi
                }
              : {
                  top: 2608, // ~46mm, clears 90% scaled letterhead cleanly
                  bottom: 3855, // ~68mm, clears elevated footer + 10-line Srikandi slot
                  left: 1417,
                  right: 1134,
                  header: 0,
                  footer: 2495, // ~44mm (~10 enters) reserved below footer for Srikandi
                },
          },
        },
        headers: {
          default: createOfficialHeader(kopBytes),
        },
        footers: {
          default: createOfficialFooter(),
        },
        children,
      },
    ],
  });

  const arrayBuffer = await Packer.toArrayBuffer(doc);
  return new Uint8Array(arrayBuffer);
}
