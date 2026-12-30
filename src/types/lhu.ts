export type ReportType =
  | 'air_minum'
  | 'kimia_air'
  | 'fisika_air'
  | 'makanan'
  | 'usap_alat'
  | 'mikro_udara'
  | 'kimia_makanan';

export type SignatureDateMode = 'year_only' | 'month_year' | 'full_date';

export type SignatureMode = 'srikandi' | 'manual';

export interface LetterNumberFields {
  sequence: string;
  year: string;
}

export interface SignatureFields {
  dateMode: SignatureDateMode;
  dateIso: string;
  month: string;
  year: string;
  mode: SignatureMode;
  manualRole: string;
  manualName: string;
}

export interface BaseReportFields {
  letterNumber: LetterNumberFields;
  signature: SignatureFields;
}

export interface AirMinumFormData extends BaseReportFields {
  jenisSampel: string;
  berasalDari: string;
  petugas: string;
  diterimaTanggalIso: string;
  titikPengambilan: string;
  diambilTanggalIso: string;
  diambilJam: string;
  diperiksaTanggalIso: string;
  diperiksaJam: string;
  totalColiform: string;
  escherichiaColi: string;
  bakuMutu: string;
  peraturanBakuMutu: string;
  metodePengujian: string;
}

export type ValidationRuleKind =
  | 'exact_text'
  | 'max'
  | 'lt'
  | 'range'
  | 'temp_delta'
  | 'none';

export interface ParameterValidationRule {
  kind: ValidationRuleKind;
  expectedText?: string;
  min?: number;
  max?: number;
}

export interface ChemicalParameter {
  id: string;
  name: string;
  unit: string;
  maxLimit: string;
  method: string;
  result: string;
  note: string;
  validationRule?: ParameterValidationRule;
  inputType?: 'text' | 'select_bau' | 'select_rasa';
}

export interface ChemicalGroup {
  id: string;
  title: string;
  parameters: ChemicalParameter[];
}

export interface KimiaAirFormData extends BaseReportFields {
  jenisAir: string;
  berasalDari: string;
  petugas: string;
  diambilDiterimaTanggalIso: string;
  lokasiPengambilan: string;
  peraturanSubjudul: string;
  groups: ChemicalGroup[];
  kesimpulan: string;
  kesimpulanManualOverride: boolean;
}

export interface MakananFormData extends BaseReportFields {
  jenisSampel: string;
  berasalDari: string;
  petugas: string;
  diterimaTanggalIso: string;
  jenisMakanan: string;
  titikPengambilan: string;
  diambilTanggalIso: string;
  diambilJam: string;
  diperiksaTanggalIso: string;
  diperiksaJam: string;
  totalColiform: string;
  escherichiaColi: string;
  bakuMutu: string;
  peraturanBakuMutu: string;
  metodePengujian: string;
  metodePengujianEn: string;
}

export interface UsapAlatFormData extends BaseReportFields {
  jenisSampel: string;
  berasalDari: string;
  petugas: string;
  diterimaTanggalIso: string;
  jenisAlat: string;
  titikPengambilan: string;
  diambilTanggalIso: string;
  diambilJam: string;
  diperiksaTanggalIso: string;
  diperiksaJam: string;
  jumlahKoloni: string;
  bakuMutu: string;
  peraturanBakuMutu: string;
  metodePengujian: string;
  metodePengujianEn: string;
}

export interface MikroUdaraParameter {
  id: string;
  name: string;
  method: string;
  bakuMutu: string;
  result: string;
  note: string;
}

export interface MikroUdaraFormData extends BaseReportFields {
  berasalDari: string;
  lokasiSampling: string;
  tanggalSamplingIso: string;
  groupTitle: string;
  parameters: MikroUdaraParameter[];
  peraturanBakuMutu: string;
  kesimpulan: string;
  kesimpulanManualOverride: boolean;
}

export interface KimiaMakananParameter {
  id: string;
  name: string;
  method: string;
  maxLimit: string;
  result: string;
}

export interface KimiaMakananFormData extends BaseReportFields {
  jenisSampel: string;
  jenisMakanan: string;
  berasalDari: string;
  titikPengambilan: string;
  petugas: string;
  diterimaTanggalIso: string;
  peraturanBakuMutu: string;
  parameters: KimiaMakananParameter[];
}

export type ComplianceState = 'pass' | 'fail' | 'neutral';

export type AnyLhuPayload =
  | { type: 'air_minum'; data: AirMinumFormData }
  | { type: 'kimia_air'; data: KimiaAirFormData }
  | { type: 'fisika_air'; data: KimiaAirFormData }
  | { type: 'makanan'; data: MakananFormData }
  | { type: 'usap_alat'; data: UsapAlatFormData }
  | { type: 'mikro_udara'; data: MikroUdaraFormData }
  | { type: 'kimia_makanan'; data: KimiaMakananFormData };
