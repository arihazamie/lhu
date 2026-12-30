import type {
  AirMinumFormData,
  ChemicalGroup,
  KimiaAirFormData,
  KimiaMakananFormData,
  KimiaMakananParameter,
  MakananFormData,
  MikroUdaraFormData,
  MikroUdaraParameter,
  ReportType,
  SignatureFields,
  UsapAlatFormData,
} from '../types/lhu';

export const LETTER_CLASSIFICATION_PREFIX = 'SR.05.03/C.IX.5/';

export const SRIKANDI_PLACEHOLDERS = {
  role: '${jabatan_pengirim},',
  signature: '${ttd_pengirim}',
  name: '${nama_pengirim}',
} as const;

export const OFFICIAL_FOOTER = {
  disclaimerId:
    '*Dilarang menggandakan sebagian isi hasil uji kecuali sepenuhnya tanpa izin tertulis dari Laboratorium.',
  disclaimerEn:
    '*The Test Report shall not be reproduced except in full, without written approval of the laboratory.',
} as const;

export const REPORT_TABS: ReadonlyArray<{
  id: ReportType;
  label: string;
  shortDesc: string;
}> = [
    {
      id: 'air_minum',
      label: 'Air Minum',
      shortDesc: 'Mikrobiologi Air Minum (SNI ISO 9308-1:2010)',
    },
    {
      id: 'kimia_air',
      label: 'Kimia Air',
      shortDesc: 'Fisika & Kimia Anorganik Air (Permenkes No. 2/2023)',
    },
    {
      id: 'fisika_air',
      label: 'Fisika Air',
      shortDesc: 'Fisika Air Lapangan (Permenkes No. 2/2023)',
    },
    {
      id: 'makanan',
      label: 'Makanan',
      shortDesc: 'Mikrobiologi Makanan (ISO 16649-2:2001)',
    },
    {
      id: 'kimia_makanan',
      label: 'Kimia Makanan',
      shortDesc: 'Kimia Makanan (Formalin / Strip Test)',
    },
    {
      id: 'usap_alat',
      label: 'Usap Alat',
      shortDesc: 'Usap Alat Makan (SNI ISO 18593:2018)',
    },
    {
      id: 'mikro_udara',
      label: 'Mikro Udara',
      shortDesc: 'Mikrobiologi Udara (Permenkes No. 2/2023)',
    },
  ];

export const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const UTENSIL_SUGGESTIONS = [
  'Sendok',
  'Piring',
  'Gelas',
  'Garpu',
  'Mangkok',
] as const;

export const WILKER_SUGGESTIONS = [
  'BBKK Tanjung Priok',
  'Wilker Pelabuhan Marunda',
  'Wilker Pelabuhan Kali Baru',
  'Wilker Pelabuhan Sunda Kelapa dan Pantai Marina Ancol',
  'Wilker Pelabuhan Samudra Nizam Zachman',
  'Wilker Pelabuhan Muara Angke dan Pantai Mutiara',
] as const;

export const TEMPLATE_TEXT = {
  airMinum: {
    bakuMutuHeader:
      'PERMENKES Nomor 2 tahun 2023 Tentang Pelaksanaan PP Nomor 66 Tahun 2014 Tentang Kesehatan Lingkungan',
    methodPrefix: 'Keterangan (',
    methodInfoEn: 'information',
    methodMid: '): Metode pengujian (',
    methodTestEn: 'methods of testing',
    methodClosePrefix: ') ',
    defaultMetodePengujian:
      'SNI ISO 9308-1:2010 tentang deteksi dan penghitungan Coliform dan Escherichia coli.',
    noteId: 'Hasil pemeriksaan sesuai dengan sampel yang diambil/diterima',
    noteEn:
      '(The results of the examination in accordance with the samples taken/received)',
  },
  kimiaAir: {
    subtitleLine1: 'LAPORAN HASIL PENGUJIAN',
    defaultPeraturanSubjudul:
      'Daftar Persyaratan Kualitas Air Permenkes Nomor 2 Tahun 2023 Tentang Pelaksanaan\nPP Nomor 66 Tahun 2014 Tentang Kesehatan Lingkungan',
    noteId: 'Hasil pemeriksaan sesuai dengan sampel yang diterima/diambil.',
    defaultConclusionPass:
      'Parameter yang diperiksa memenuhi syarat yang diperbolehkan',
  },
  makanan: {
    bakuMutuHeader:
      'Permenkes No.02 Tahun 2023 Tentang Peraturan Pelaksanaan Peraturan Pemerintah Nomor 66 Tahun 2014 Tentang Kesehatan Lingkungan',
    methodPrefix: 'Metode pengujian (',
    methodTestEn: 'methods of testing',
    methodClosePrefix: ') ',
    defaultMetodePengujian: 'ISO 16649-2: 2001',
    defaultMetodePengujianEn:
      'Microbiology of food and animal feeding stuffs – Horizontal method for the enumeration of β-glucuronidase positive Escherichia coli – Part 2: Colony-count technique at 44°C using 5-bromo-4-chloro-3-indolyl-β-D-glucuronide',
    noteId: 'Hasil pemeriksaan sesuai dengan sampel yang diambil dan diterima',
    noteEn:
      '(The results of the examination in accordance with the samples taken/received)',
  },
  usapAlat: {
    bakuMutuHeader:
      'Permenkes No.14 Tahun 2021 Tentang Standar Kegiatan Usaha dan Produk Pada Penyelenggaraan Perizinan Berusaha Berbasis Risiko Sektor Kesehatan',
    methodPrefix: 'Keterangan (',
    methodInfoEn: 'information',
    methodMid: '): Metode pengujian (',
    methodTestEn: 'methods of testing',
    methodClosePrefix: ') ',
    defaultMetodePengujian: 'SNI ISO 18593:2018,',
    defaultMetodePengujianEn:
      'Microbiology of the food chain – Horizontal methods for surface sampling',
    noteId: 'Hasil pemeriksaan sesuai dengan sampel yang diambil/diterima',
    noteEn:
      '(The results of the examination in accordance with the samples taken/received)',
  },
  mikroUdara: {
    defaultGroupTitle: 'Mikrobiologi',
    defaultBakuMutuRegulation:
      'Permenkes RI Nomor 2 tahun 2023 Tentang Pelaksanaan PP Nomor 66 Tahun 2014 Tentang Kesehatan Lingkungan',
    notePrefix: 'Hasil pemeriksaan sesuai dengan sampel yang diambil/diukur (',
    noteEn: 'The Results of examination in accordance with the samples taken/ measured',
    noteSuffix: ').',
    defaultConclusionPass:
      'Parameter yang diperiksa memenuhi baku mutu yang dipersyaratkan',
    defaultConclusionFail:
      'Parameter yang diperiksa tidak memenuhi baku mutu yang dipersyaratkan',
  },
  kimiaMakanan: {
    defaultPeraturanBakuMutu:
      'Permenkes Nomor 02 Tahun 2023 Tentang Peraturan\nPelaksanaan Peraturan Pemerintah Nomor 66 Tahun 2014 Tentang Kesehatan Lingkungan',
    noteId: 'Hasil pemeriksaan sesuai dengan sampel yang diambil / diterima',
    noteEn:
      '(The results of the examination in accordance with the samples taken / received)',
  },
} as const;

export function getCurrentYear(): string {
  return String(new Date().getFullYear());
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthName(): string {
  return INDONESIAN_MONTHS[new Date().getMonth()];
}

export function createDefaultSignature(): SignatureFields {
  const year = getCurrentYear();
  return {
    dateMode: 'year_only',
    dateIso: getTodayIso(),
    month: getCurrentMonthName(),
    year,
    mode: 'srikandi',
    manualRole: '',
    manualName: '',
  };
}

export function createDefaultChemicalGroups(): ChemicalGroup[] {
  return [
    {
      id: 'grp-fisika',
      title: 'Fisika',
      parameters: [
        {
          id: 'param-bau',
          name: 'Bau',
          unit: '--',
          maxLimit: 'Tidak berbau',
          method: 'Organoleptik',
          result: 'Tidak berbau',
          note: '',
          inputType: 'select_bau',
          validationRule: { kind: 'exact_text', expectedText: 'Tidak berbau' },
        },
        {
          id: 'param-rasa',
          name: 'Rasa',
          unit: '--',
          maxLimit: 'Tidak berasa',
          method: 'Organoleptik',
          result: 'Tidak berasa',
          note: '',
          inputType: 'select_rasa',
          validationRule: { kind: 'exact_text', expectedText: 'Tidak berasa' },
        },
        {
          id: 'param-suhu',
          name: 'Suhu',
          unit: '°C',
          maxLimit: 'suhu udara ±3,0 °C',
          method: 'SNI-06-6989.23-2005',
          result: '',
          note: '',
          validationRule: { kind: 'temp_delta', max: 3.0 },
        },
        {
          id: 'param-warna',
          name: 'Warna',
          unit: 'Skala TCU',
          maxLimit: '10',
          method: 'USEPA Method 8025\nDOC316.53.01037',
          result: '',
          note: '',
          validationRule: { kind: 'max', max: 10 },
        },
        {
          id: 'param-tds',
          name: 'Total zat padat terlarut (TDS)',
          unit: 'mg/L',
          maxLimit: '< 300',
          method: 'SNI-06-2413-1991 butir 3.7',
          result: '',
          note: '',
          validationRule: { kind: 'lt', max: 300 },
        },
      ],
    },
    {
      id: 'grp-kimia-anorganik',
      title: 'Kimia Anorganik',
      parameters: [
        {
          id: 'param-fe',
          name: 'Besi (Fe)',
          unit: 'mg/L',
          maxLimit: '0,2',
          method: 'USEPA Method 8008\nDOC316.53.01053',
          result: '',
          note: '',
          validationRule: { kind: 'max', max: 0.2 },
        },
        {
          id: 'param-cr6',
          name: 'Kromium Valensi 6 (terlarut)',
          unit: 'mg/L',
          maxLimit: '0,01',
          method: 'SNI-06-6989.17-2004',
          result: '',
          note: '',
          validationRule: { kind: 'max', max: 0.01 },
        },
        {
          id: 'param-no3',
          name: 'Nitrat, sebagai N (NO3)',
          unit: 'mg/L',
          maxLimit: '20',
          method: 'USEPA Method 8039\nDOC316.53.01066',
          result: '',
          note: '',
          validationRule: { kind: 'max', max: 20 },
        },
        {
          id: 'param-no2',
          name: 'Nitrit, sebagai N (NO2)',
          unit: 'mg/L',
          maxLimit: '3,0',
          method: 'USEPA Method 8153\nDOC316.53.01075',
          result: '',
          note: '',
          validationRule: { kind: 'max', max: 3.0 },
        },
        {
          id: 'param-ph',
          name: 'pH',
          unit: '-',
          maxLimit: '6,5-8,5',
          method: 'SNI-06-6989.11-2004',
          result: '',
          note: 'Merupakan batas minimum dan maksimum',
          validationRule: { kind: 'range', min: 6.5, max: 8.5 },
        },
        {
          id: 'param-al',
          name: 'Aluminium (Al)',
          unit: 'mg/L',
          maxLimit: '0,2',
          method: 'USEPA Method 8051\nDOC316.53.01135',
          result: '',
          note: '',
          validationRule: { kind: 'max', max: 0.2 },
        },
        {
          id: 'param-cd',
          name: 'Cadmium (Cd)',
          unit: 'mg/L',
          maxLimit: '0,003',
          method: 'USEPA Method 8027\nDOC316.53.01040',
          result: '',
          note: '',
          validationRule: { kind: 'max', max: 0.003 },
        },
        {
          id: 'param-mn',
          name: 'Mangan (Mn)',
          unit: 'mg/L',
          maxLimit: '0,1',
          method: 'USEPA Method 8034\nDOC316.53.01058',
          result: '',
          note: '',
          validationRule: { kind: 'max', max: 0.1 },
        },
        {
          id: 'param-klor',
          name: 'Sisa Klor',
          unit: 'mg/L',
          maxLimit: '0,2-0,5',
          method: 'SNI 06-6989.11-2004',
          result: '',
          note: 'Merupakan batas minimum dan maksimum',
          validationRule: { kind: 'range', min: 0.2, max: 0.5 },
        },
      ],
    },
  ];
}

export function createDefaultFisikaGroups(): ChemicalGroup[] {
  return [
    {
      id: 'grp-fisika-air',
      title: 'Fisika',
      parameters: [
        {
          id: 'param-fisika-bau',
          name: 'Bau',
          unit: '--',
          maxLimit: 'Tidak berbau',
          method: 'Organoleptik',
          result: 'Tidak berbau',
          note: '',
          inputType: 'select_bau',
          validationRule: { kind: 'exact_text', expectedText: 'Tidak berbau' },
        },
        {
          id: 'param-fisika-rasa',
          name: 'Rasa',
          unit: '--',
          maxLimit: 'Tidak berasa',
          method: 'Organoleptik',
          result: 'Tidak berasa',
          note: '',
          inputType: 'select_rasa',
          validationRule: { kind: 'exact_text', expectedText: 'Tidak berasa' },
        },
        {
          id: 'param-fisika-suhu',
          name: 'Suhu',
          unit: '°C',
          maxLimit: 'suhu udara ±3,0 °C',
          method: 'SNI-06-6989.23-2005',
          result: '',
          note: '',
          validationRule: { kind: 'temp_delta', max: 3.0 },
        },
        {
          id: 'param-fisika-tds',
          name: 'Total zat padat terlarut (TDS)',
          unit: 'mg/L',
          maxLimit: '< 300',
          method: 'SNI-06-2413-1991 butir 3.7',
          result: '',
          note: '',
          validationRule: { kind: 'lt', max: 300 },
        },
        {
          id: 'param-fisika-ph',
          name: 'pH',
          unit: '-',
          maxLimit: '6,5-8,5',
          method: 'SNI-06-6989.11-2004',
          result: '',
          note: 'Merupakan batas minimum dan maksimum',
          validationRule: { kind: 'range', min: 6.5, max: 8.5 },
        },
        {
          id: 'param-fisika-klor',
          name: 'Sisa Klor',
          unit: 'mg/L',
          maxLimit: '0,2-0,5',
          method: 'SNI 06-6989.11-2004',
          result: '',
          note: 'Merupakan batas minimum dan maksimum',
          validationRule: { kind: 'range', min: 0.2, max: 0.5 },
        },
      ],
    },
  ];
}

export function createDefaultAirMinum(): AirMinumFormData {
  const year = getCurrentYear();
  return {
    letterNumber: { sequence: '', year },
    signature: createDefaultSignature(),
    jenisSampel: 'Air Minum',
    berasalDari: '',
    petugas: '',
    diterimaTanggalIso: getTodayIso(),
    titikPengambilan: '',
    diambilTanggalIso: getTodayIso(),
    diambilJam: '',
    diperiksaTanggalIso: '',
    diperiksaJam: '',
    totalColiform: '',
    escherichiaColi: '',
    bakuMutu: '0 CFU/ml',
    peraturanBakuMutu: TEMPLATE_TEXT.airMinum.bakuMutuHeader,
    metodePengujian: TEMPLATE_TEXT.airMinum.defaultMetodePengujian,
  };
}

export function createDefaultKimiaAir(): KimiaAirFormData {
  const year = getCurrentYear();
  return {
    letterNumber: { sequence: '', year },
    signature: createDefaultSignature(),
    jenisAir: 'Air Minum',
    berasalDari: '',
    petugas: '',
    diambilDiterimaTanggalIso: getTodayIso(),
    lokasiPengambilan: '',
    peraturanSubjudul: TEMPLATE_TEXT.kimiaAir.defaultPeraturanSubjudul,
    groups: createDefaultChemicalGroups(),
    kesimpulan: TEMPLATE_TEXT.kimiaAir.defaultConclusionPass,
    kesimpulanManualOverride: false,
  };
}

export function createDefaultFisikaAir(): KimiaAirFormData {
  const year = getCurrentYear();
  return {
    letterNumber: { sequence: '', year },
    signature: createDefaultSignature(),
    jenisAir: 'Air Minum',
    berasalDari: '',
    petugas: '',
    diambilDiterimaTanggalIso: getTodayIso(),
    lokasiPengambilan: '',
    peraturanSubjudul: TEMPLATE_TEXT.kimiaAir.defaultPeraturanSubjudul,
    groups: createDefaultFisikaGroups(),
    kesimpulan: TEMPLATE_TEXT.kimiaAir.defaultConclusionPass,
    kesimpulanManualOverride: false,
  };
}

export function createDefaultMakanan(): MakananFormData {
  const year = getCurrentYear();
  return {
    letterNumber: { sequence: '', year },
    signature: createDefaultSignature(),
    jenisSampel: 'Makanan',
    berasalDari: '',
    petugas: '',
    diterimaTanggalIso: getTodayIso(),
    jenisMakanan: '',
    titikPengambilan: '',
    diambilTanggalIso: getTodayIso(),
    diambilJam: '',
    diperiksaTanggalIso: '',
    diperiksaJam: '',
    totalColiform: '',
    escherichiaColi: '',
    bakuMutu: '<1,1 CFU/gr',
    peraturanBakuMutu: TEMPLATE_TEXT.makanan.bakuMutuHeader,
    metodePengujian: TEMPLATE_TEXT.makanan.defaultMetodePengujian,
    metodePengujianEn: TEMPLATE_TEXT.makanan.defaultMetodePengujianEn,
  };
}

export function createDefaultUsapAlat(): UsapAlatFormData {
  const year = getCurrentYear();
  return {
    letterNumber: { sequence: '', year },
    signature: createDefaultSignature(),
    jenisSampel: 'Usap Alat Makan',
    berasalDari: '',
    petugas: '',
    diterimaTanggalIso: getTodayIso(),
    jenisAlat: '',
    titikPengambilan: '',
    diambilTanggalIso: getTodayIso(),
    diambilJam: '',
    diperiksaTanggalIso: '',
    diperiksaJam: '',
    jumlahKoloni: '',
    bakuMutu: '<1,1 CFU/cm2',
    peraturanBakuMutu: TEMPLATE_TEXT.usapAlat.bakuMutuHeader,
    metodePengujian: TEMPLATE_TEXT.usapAlat.defaultMetodePengujian,
    metodePengujianEn: TEMPLATE_TEXT.usapAlat.defaultMetodePengujianEn,
  };
}

export function createDefaultMikroUdaraParameters(): MikroUdaraParameter[] {
  return [
    {
      id: 'param-udara-kuman',
      name: 'Angka Kuman',
      method: 'cfu/m³',
      bakuMutu: '< 700',
      result: '',
      note: '',
    },
  ];
}

export function createDefaultMikroUdara(): MikroUdaraFormData {
  const year = getCurrentYear();
  return {
    letterNumber: { sequence: '', year },
    signature: createDefaultSignature(),
    berasalDari: '',
    lokasiSampling: '',
    tanggalSamplingIso: getTodayIso(),
    groupTitle: TEMPLATE_TEXT.mikroUdara.defaultGroupTitle,
    parameters: createDefaultMikroUdaraParameters(),
    peraturanBakuMutu: TEMPLATE_TEXT.mikroUdara.defaultBakuMutuRegulation,
    kesimpulan: TEMPLATE_TEXT.mikroUdara.defaultConclusionPass,
    kesimpulanManualOverride: false,
  };
}

export function createDefaultKimiaMakananParameters(): KimiaMakananParameter[] {
  return [
    {
      id: 'param-kimia-makanan-formalin',
      name: 'Formalin',
      method: 'Colorimetri With Test Strip',
      maxLimit: 'Negatif/(-)',
      result: '',
    },
  ];
}

export function createDefaultKimiaMakanan(): KimiaMakananFormData {
  const year = getCurrentYear();
  return {
    letterNumber: { sequence: '', year },
    signature: createDefaultSignature(),
    jenisSampel: 'Makanan',
    jenisMakanan: '',
    berasalDari: '',
    titikPengambilan: '',
    petugas: '',
    diterimaTanggalIso: getTodayIso(),
    peraturanBakuMutu: TEMPLATE_TEXT.kimiaMakanan.defaultPeraturanBakuMutu,
    parameters: createDefaultKimiaMakananParameters(),
  };
}
