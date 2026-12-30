import { z } from 'zod';

const letterNumberSchema = z.object({
  sequence: z.string(),
  year: z
    .string()
    .trim()
    .regex(/^\d{4}$/, 'Tahun surat harus 4 digit angka'),
});

const signatureSchema = z
  .object({
    dateMode: z.enum(['year_only', 'month_year', 'full_date']),
    dateIso: z.string(),
    month: z.string(),
    year: z.string().trim().min(4, 'Tahun wajib 4 digit'),
    mode: z.enum(['srikandi', 'manual']),
    manualRole: z.string(),
    manualName: z.string(),
  })
  .superRefine((val, ctx) => {
    if (val.mode === 'manual') {
      if (!val.manualRole.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['manualRole'],
          message: 'Jabatan penandatangan wajib diisi pada mode manual',
        });
      }
      if (!val.manualName.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['manualName'],
          message: 'Nama penandatangan wajib diisi pada mode manual',
        });
      }
    }
  });

export const airMinumSchema = z.object({
  letterNumber: letterNumberSchema,
  signature: signatureSchema,
  jenisSampel: z.string().trim().min(1, 'Jenis sampel wajib diisi'),
  berasalDari: z.string().trim().min(1, 'Asal/Wilker wajib diisi'),
  petugas: z.string().trim().min(1, 'Nama petugas wajib diisi'),
  diterimaTanggalIso: z.string().trim().min(1, 'Tanggal diterima wajib diisi'),
  titikPengambilan: z.string().trim().min(1, 'Titik pengambilan sampel wajib diisi'),
  diambilTanggalIso: z.string().trim().min(1, 'Tanggal diambil wajib diisi'),
  diambilJam: z.string(),
  diperiksaTanggalIso: z.string(),
  diperiksaJam: z.string(),
  totalColiform: z.string().trim().min(1, 'Hasil Total Coliform wajib diisi'),
  escherichiaColi: z.string().trim().min(1, 'Hasil Escherichia coli wajib diisi'),
  bakuMutu: z.string().trim().min(1, 'Baku mutu wajib diisi'),
  peraturanBakuMutu: z.string().trim().min(1, 'Dasar peraturan baku mutu wajib diisi'),
  metodePengujian: z.string().trim().min(1, 'Metode pengujian wajib diisi'),
});

const chemicalParameterSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1, 'Nama parameter wajib diisi'),
  unit: z.string(),
  maxLimit: z.string(),
  method: z.string(),
  result: z.string().trim().min(1, 'Hasil pengujian wajib diisi'),
  note: z.string(),
  inputType: z.enum(['text', 'select_bau', 'select_rasa']).optional(),
  validationRule: z
    .object({
      kind: z.enum(['exact_text', 'max', 'lt', 'range', 'temp_delta', 'none']),
      expectedText: z.string().optional(),
      min: z.number().optional(),
      max: z.number().optional(),
    })
    .optional(),
});

const chemicalGroupSchema = z.object({
  id: z.string(),
  title: z.string().trim().min(1, 'Nama grup wajib diisi'),
  parameters: z.array(chemicalParameterSchema),
});

export const kimiaAirSchema = z.object({
  letterNumber: letterNumberSchema,
  signature: signatureSchema,
  jenisAir: z.string().trim().min(1, 'Jenis air wajib diisi'),
  berasalDari: z.string().trim().min(1, 'Asal/Wilker wajib diisi'),
  petugas: z.string().trim().min(1, 'Nama petugas wajib diisi'),
  diambilDiterimaTanggalIso: z.string().trim().min(1, 'Tanggal diambil/diterima wajib diisi'),
  lokasiPengambilan: z.string().trim().min(1, 'Lokasi pengambilan wajib diisi'),
  peraturanSubjudul: z.string().trim().min(1, 'Subjudul dasar peraturan wajib diisi'),
  groups: z
    .array(chemicalGroupSchema)
    .refine(
      (groups) => groups.some((g) => g.parameters.length > 0),
      'Minimal harus ada 1 parameter pengujian',
    ),
  kesimpulan: z.string().trim().min(1, 'Kesimpulan wajib diisi'),
  kesimpulanManualOverride: z.boolean(),
});

export const makananSchema = z.object({
  letterNumber: letterNumberSchema,
  signature: signatureSchema,
  jenisSampel: z.string().trim().min(1, 'Jenis sampel wajib diisi'),
  berasalDari: z.string().trim().min(1, 'Asal/Wilker wajib diisi'),
  petugas: z.string().trim().min(1, 'Nama petugas wajib diisi'),
  diterimaTanggalIso: z.string().trim().min(1, 'Tanggal diterima wajib diisi'),
  jenisMakanan: z.string().trim().min(1, 'Jenis makanan wajib diisi'),
  titikPengambilan: z.string().trim().min(1, 'Titik pengambilan sampel wajib diisi'),
  diambilTanggalIso: z.string().trim().min(1, 'Tanggal diambil wajib diisi'),
  diambilJam: z.string(),
  diperiksaTanggalIso: z.string(),
  diperiksaJam: z.string(),
  totalColiform: z.string().trim().min(1, 'Hasil Total Coliform wajib diisi'),
  escherichiaColi: z.string().trim().min(1, 'Hasil Escherichia coli wajib diisi'),
  bakuMutu: z.string().trim().min(1, 'Baku mutu wajib diisi'),
  peraturanBakuMutu: z.string().trim().min(1, 'Dasar peraturan baku mutu wajib diisi'),
  metodePengujian: z.string().trim().min(1, 'Metode pengujian wajib diisi'),
  metodePengujianEn: z.string(),
});

export const usapAlatSchema = z.object({
  letterNumber: letterNumberSchema,
  signature: signatureSchema,
  jenisSampel: z.string().trim().min(1, 'Jenis sampel wajib diisi'),
  berasalDari: z.string().trim().min(1, 'Asal/Wilker wajib diisi'),
  petugas: z.string().trim().min(1, 'Nama petugas wajib diisi'),
  diterimaTanggalIso: z.string().trim().min(1, 'Tanggal diterima wajib diisi'),
  jenisAlat: z.string().trim().min(1, 'Jenis alat makan wajib diisi'),
  titikPengambilan: z.string().trim().min(1, 'Titik pengambilan sampel wajib diisi'),
  diambilTanggalIso: z.string().trim().min(1, 'Tanggal diambil wajib diisi'),
  diambilJam: z.string(),
  diperiksaTanggalIso: z.string(),
  diperiksaJam: z.string(),
  jumlahKoloni: z.string().trim().min(1, 'Jumlah koloni wajib diisi'),
  bakuMutu: z.string().trim().min(1, 'Baku mutu wajib diisi'),
  peraturanBakuMutu: z.string().trim().min(1, 'Dasar peraturan baku mutu wajib diisi'),
  metodePengujian: z.string().trim().min(1, 'Metode pengujian wajib diisi'),
  metodePengujianEn: z.string(),
});

const mikroUdaraParameterSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1, 'Nama parameter wajib diisi'),
  method: z.string().trim().min(1, 'Metode / satuan wajib diisi'),
  bakuMutu: z.string().trim().min(1, 'Baku mutu wajib diisi'),
  result: z.string().trim().min(1, 'Hasil pengujian wajib diisi'),
  note: z.string(),
});

export const mikroUdaraSchema = z.object({
  letterNumber: letterNumberSchema,
  signature: signatureSchema,
  berasalDari: z.string().trim().min(1, 'Asal/Wilker wajib diisi'),
  lokasiSampling: z.string().trim().min(1, 'Lokasi sampling wajib diisi'),
  tanggalSamplingIso: z.string().trim().min(1, 'Tanggal sampling wajib diisi'),
  groupTitle: z.string().trim().min(1, 'Nama grup wajib diisi'),
  parameters: z
    .array(mikroUdaraParameterSchema)
    .min(1, 'Minimal harus ada 1 parameter pengujian'),
  peraturanBakuMutu: z.string().trim().min(1, 'Dasar peraturan baku mutu wajib diisi'),
  kesimpulan: z.string().trim().min(1, 'Kesimpulan wajib diisi'),
  kesimpulanManualOverride: z.boolean(),
});

const kimiaMakananParameterSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1, 'Nama parameter wajib diisi'),
  method: z.string().trim().min(1, 'Metode pengujian wajib diisi'),
  maxLimit: z.string().trim().min(1, 'Kadar yang diperbolehkan wajib diisi'),
  result: z.string().trim().min(1, 'Hasil pengujian wajib diisi'),
});

export const kimiaMakananSchema = z.object({
  letterNumber: letterNumberSchema,
  signature: signatureSchema,
  jenisSampel: z.string().trim().min(1, 'Jenis sampel wajib diisi'),
  jenisMakanan: z.string().trim().min(1, 'Jenis makanan wajib diisi'),
  berasalDari: z.string().trim().min(1, 'Asal/Wilker wajib diisi'),
  titikPengambilan: z.string().trim().min(1, 'Titik pengambilan sampel wajib diisi'),
  petugas: z.string().trim().min(1, 'Nama petugas wajib diisi'),
  diterimaTanggalIso: z.string().trim().min(1, 'Tanggal diterima wajib diisi'),
  peraturanBakuMutu: z.string().trim().min(1, 'Dasar peraturan baku mutu wajib diisi'),
  parameters: z
    .array(kimiaMakananParameterSchema)
    .min(1, 'Minimal harus ada 1 parameter pengujian'),
});
