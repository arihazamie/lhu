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
  UsapAlatFormData,
} from '../types/lhu';

const SHARED_CONFIG_KEY = 'lhu:shared-config:v1';
const APPLIED_VERSIONS_KEY = 'lhu:shared-versions:v1';
const API_ENDPOINT = '/api/shared-config';

export interface SimpleTemplateDefaults {
  jenisSampel: string;
  bakuMutu: string;
  peraturanBakuMutu?: string;
  metodePengujian?: string;
  metodePengujianEn?: string;
  updatedAt: number;
}

export interface WaterTemplateDefaults {
  jenisAir: string;
  peraturanSubjudul?: string;
  groups: ChemicalGroup[];
  updatedAt: number;
}

export interface MikroUdaraTemplateDefaults {
  groupTitle: string;
  parameters: MikroUdaraParameter[];
  peraturanBakuMutu: string;
  updatedAt: number;
}

export interface KimiaMakananTemplateDefaults {
  jenisSampel: string;
  parameters: KimiaMakananParameter[];
  peraturanBakuMutu: string;
  updatedAt: number;
}

export interface SharedTemplatesMap {
  air_minum?: SimpleTemplateDefaults;
  kimia_air?: WaterTemplateDefaults;
  fisika_air?: WaterTemplateDefaults;
  makanan?: SimpleTemplateDefaults;
  usap_alat?: SimpleTemplateDefaults;
  mikro_udara?: MikroUdaraTemplateDefaults;
  kimia_makanan?: KimiaMakananTemplateDefaults;
}

export interface SharedConfigState {
  templates: SharedTemplatesMap;
  officerHistory: string[];
  officerHistoryUpdatedAt: number;
}

export type AppliedTemplateVersions = Partial<Record<ReportType, number>>;

export function sanitizeWaterGroupsForTemplate(groups: ChemicalGroup[]): ChemicalGroup[] {
  return groups.map((group) => ({
    ...group,
    parameters: group.parameters.map((param) => ({
      ...param,
      // Keep dropdown default states; clear sample measurements so shared defaults stay clean
      result:
        param.inputType === 'select_bau'
          ? 'Tidak berbau'
          : param.inputType === 'select_rasa'
            ? 'Tidak berasa'
            : '',
    })),
  }));
}

export function mergeWaterGroupsWithTemplate(
  templateGroups: ChemicalGroup[],
  currentGroups: ChemicalGroup[],
): ChemicalGroup[] {
  const existingResults = new Map<string, string>();
  for (const g of currentGroups) {
    for (const p of g.parameters) {
      if (p.result.trim().length > 0) {
        existingResults.set(p.id, p.result);
      }
    }
  }

  return templateGroups.map((group) => ({
    ...group,
    parameters: group.parameters.map((param) => {
      const preserved = existingResults.get(param.id);
      return preserved !== undefined ? { ...param, result: preserved } : { ...param };
    }),
  }));
}

export function getWaterStructureSignature(
  jenisAir: string,
  peraturanSubjudul: string,
  groups: ChemicalGroup[],
): string {
  return JSON.stringify({
    jenisAir,
    peraturanSubjudul,
    groups: groups.map((g) => ({
      id: g.id,
      title: g.title,
      parameters: g.parameters.map((p) => ({
        id: p.id,
        name: p.name,
        unit: p.unit,
        maxLimit: p.maxLimit,
        method: p.method,
        note: p.note,
        inputType: p.inputType ?? 'text',
      })),
    })),
  });
}

export function sanitizeMikroUdaraParameters(
  params: MikroUdaraParameter[],
): MikroUdaraParameter[] {
  return params.map((param) => ({ ...param, result: '' }));
}

export function mergeMikroUdaraParameters(
  templateParams: MikroUdaraParameter[],
  currentParams: MikroUdaraParameter[],
): MikroUdaraParameter[] {
  const existingResults = new Map<string, string>();
  for (const p of currentParams) {
    if (p.result.trim().length > 0) {
      existingResults.set(p.id, p.result);
    }
  }
  return templateParams.map((param) => {
    const preserved = existingResults.get(param.id);
    return preserved !== undefined ? { ...param, result: preserved } : { ...param };
  });
}

export function getMikroUdaraStructureSignature(
  groupTitle: string,
  peraturanBakuMutu: string,
  parameters: MikroUdaraParameter[],
): string {
  return JSON.stringify({
    groupTitle,
    peraturanBakuMutu,
    parameters: parameters.map((p) => ({
      id: p.id,
      name: p.name,
      method: p.method,
      bakuMutu: p.bakuMutu,
      note: p.note,
    })),
  });
}

export function sanitizeKimiaMakananParameters(
  params: KimiaMakananParameter[],
): KimiaMakananParameter[] {
  return params.map((param) => ({ ...param, result: '' }));
}

export function mergeKimiaMakananParameters(
  templateParams: KimiaMakananParameter[],
  currentParams: KimiaMakananParameter[],
): KimiaMakananParameter[] {
  const existingResults = new Map<string, string>();
  for (const p of currentParams) {
    if (p.result.trim().length > 0) {
      existingResults.set(p.id, p.result);
    }
  }
  return templateParams.map((param) => {
    const preserved = existingResults.get(param.id);
    return preserved !== undefined ? { ...param, result: preserved } : { ...param };
  });
}

export function getKimiaMakananStructureSignature(
  jenisSampel: string,
  peraturanBakuMutu: string,
  parameters: KimiaMakananParameter[],
): string {
  return JSON.stringify({
    jenisSampel,
    peraturanBakuMutu,
    parameters: parameters.map((p) => ({
      id: p.id,
      name: p.name,
      method: p.method,
      maxLimit: p.maxLimit,
    })),
  });
}

export function getSimpleStructureSignature(fields: {
  jenisSampel: string;
  bakuMutu: string;
  peraturanBakuMutu: string;
  metodePengujian: string;
  metodePengujianEn?: string;
}): string {
  return JSON.stringify({
    jenisSampel: fields.jenisSampel,
    bakuMutu: fields.bakuMutu,
    peraturanBakuMutu: fields.peraturanBakuMutu,
    metodePengujian: fields.metodePengujian,
    metodePengujianEn: fields.metodePengujianEn ?? '',
  });
}

export function loadLocalSharedConfig(): SharedConfigState {
  try {
    const raw = window.localStorage.getItem(SHARED_CONFIG_KEY);
    if (!raw) return { templates: {}, officerHistory: [], officerHistoryUpdatedAt: 0 };
    const parsed = JSON.parse(raw) as Partial<SharedConfigState>;
    return {
      templates:
        parsed.templates && typeof parsed.templates === 'object' ? parsed.templates : {},
      officerHistory: Array.isArray(parsed.officerHistory) ? parsed.officerHistory : [],
      officerHistoryUpdatedAt:
        typeof parsed.officerHistoryUpdatedAt === 'number'
          ? parsed.officerHistoryUpdatedAt
          : 0,
    };
  } catch {
    return { templates: {}, officerHistory: [], officerHistoryUpdatedAt: 0 };
  }
}

export function saveLocalSharedConfig(config: SharedConfigState): void {
  try {
    window.localStorage.setItem(SHARED_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function loadAppliedTemplateVersions(): AppliedTemplateVersions {
  try {
    const raw = window.localStorage.getItem(APPLIED_VERSIONS_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as AppliedTemplateVersions;
    }
  } catch {
    // Ignore corrupt version cache
  }
  return {};
}

export function saveAppliedTemplateVersions(versions: AppliedTemplateVersions): void {
  try {
    window.localStorage.setItem(APPLIED_VERSIONS_KEY, JSON.stringify(versions));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function applySharedToAirMinum(
  base: AirMinumFormData,
  shared: SharedConfigState,
): AirMinumFormData {
  const tpl = shared.templates.air_minum;
  if (!tpl) return base;
  return {
    ...base,
    jenisSampel: tpl.jenisSampel,
    bakuMutu: tpl.bakuMutu,
    peraturanBakuMutu: tpl.peraturanBakuMutu ?? base.peraturanBakuMutu,
    metodePengujian: tpl.metodePengujian ?? base.metodePengujian,
  };
}

export function applySharedToMakanan(
  base: MakananFormData,
  shared: SharedConfigState,
): MakananFormData {
  const tpl = shared.templates.makanan;
  if (!tpl) return base;
  return {
    ...base,
    jenisSampel: tpl.jenisSampel,
    bakuMutu: tpl.bakuMutu,
    peraturanBakuMutu: tpl.peraturanBakuMutu ?? base.peraturanBakuMutu,
    metodePengujian: tpl.metodePengujian ?? base.metodePengujian,
    metodePengujianEn: tpl.metodePengujianEn ?? base.metodePengujianEn,
  };
}

export function applySharedToUsapAlat(
  base: UsapAlatFormData,
  shared: SharedConfigState,
): UsapAlatFormData {
  const tpl = shared.templates.usap_alat;
  if (!tpl) return base;
  return {
    ...base,
    jenisSampel: tpl.jenisSampel,
    bakuMutu: tpl.bakuMutu,
    peraturanBakuMutu: tpl.peraturanBakuMutu ?? base.peraturanBakuMutu,
    metodePengujian: tpl.metodePengujian ?? base.metodePengujian,
    metodePengujianEn: tpl.metodePengujianEn ?? base.metodePengujianEn,
  };
}

export function applySharedToWater(
  base: KimiaAirFormData,
  type: 'kimia_air' | 'fisika_air',
  shared: SharedConfigState,
): KimiaAirFormData {
  const tpl = shared.templates[type];
  if (!tpl || !Array.isArray(tpl.groups)) return base;
  return {
    ...base,
    jenisAir: tpl.jenisAir,
    peraturanSubjudul: tpl.peraturanSubjudul ?? base.peraturanSubjudul,
    groups: sanitizeWaterGroupsForTemplate(tpl.groups),
  };
}

export function applySharedToMikroUdara(
  base: MikroUdaraFormData,
  shared: SharedConfigState,
): MikroUdaraFormData {
  const tpl = shared.templates.mikro_udara;
  if (!tpl || !Array.isArray(tpl.parameters)) return base;
  return {
    ...base,
    groupTitle: tpl.groupTitle ?? base.groupTitle,
    parameters: sanitizeMikroUdaraParameters(tpl.parameters),
    peraturanBakuMutu: tpl.peraturanBakuMutu ?? base.peraturanBakuMutu,
  };
}

export function applySharedToKimiaMakanan(
  base: KimiaMakananFormData,
  shared: SharedConfigState,
): KimiaMakananFormData {
  const tpl = shared.templates.kimia_makanan;
  if (!tpl || !Array.isArray(tpl.parameters)) return base;
  return {
    ...base,
    jenisSampel: tpl.jenisSampel ?? base.jenisSampel,
    parameters: sanitizeKimiaMakananParameters(tpl.parameters),
    peraturanBakuMutu: tpl.peraturanBakuMutu ?? base.peraturanBakuMutu,
  };
}

function isJsonResponse(res: Response): boolean {
  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json');
}

export async function fetchRemoteSharedConfig(): Promise<SharedConfigState | null> {
  try {
    const res = await fetch(API_ENDPOINT, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok || !isJsonResponse(res)) return null;
    const data = (await res.json()) as Partial<SharedConfigState>;
    const normalized: SharedConfigState = {
      templates:
        data.templates && typeof data.templates === 'object' ? data.templates : {},
      officerHistory: Array.isArray(data.officerHistory) ? data.officerHistory : [],
      officerHistoryUpdatedAt:
        typeof data.officerHistoryUpdatedAt === 'number'
          ? data.officerHistoryUpdatedAt
          : 0,
    };
    saveLocalSharedConfig(normalized);
    return normalized;
  } catch {
    return null;
  }
}

export async function pushRemoteSharedConfig(
  patch: Partial<SharedConfigState>,
  keepalive = false,
): Promise<SharedConfigState | null> {
  try {
    const res = await fetch(API_ENDPOINT, {
      method: 'PUT',
      keepalive,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(patch),
    });
    if (!res.ok || !isJsonResponse(res)) return null;
    const saved = (await res.json()) as Partial<SharedConfigState>;
    const normalized: SharedConfigState = {
      templates:
        saved.templates && typeof saved.templates === 'object' ? saved.templates : {},
      officerHistory: Array.isArray(saved.officerHistory) ? saved.officerHistory : [],
      officerHistoryUpdatedAt:
        typeof saved.officerHistoryUpdatedAt === 'number'
          ? saved.officerHistoryUpdatedAt
          : 0,
    };
    saveLocalSharedConfig(normalized);
    return normalized;
  } catch {
    return null;
  }
}
