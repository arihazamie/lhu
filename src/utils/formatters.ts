import {
  INDONESIAN_MONTHS,
  LETTER_CLASSIFICATION_PREFIX,
  SRIKANDI_PLACEHOLDERS,
  TEMPLATE_TEXT,
} from '../constants/templates';
import type {
  AnyLhuPayload,
  ChemicalGroup,
  ChemicalParameter,
  ComplianceState,
  LetterNumberFields,
  MikroUdaraParameter,
  SignatureFields,
} from '../types/lhu';

export function formatIndonesianLongDate(isoDate: string): string {
  const trimmed = isoDate.trim();
  if (!trimmed) return '';
  const parts = trimmed.split('-');
  if (parts.length !== 3) return trimmed;
  const [year, monthStr, dayStr] = parts;
  const monthIdx = Number(monthStr) - 1;
  if (Number.isNaN(monthIdx) || monthIdx < 0 || monthIdx > 11) return trimmed;
  const day = dayStr.padStart(2, '0');
  return `${day} ${INDONESIAN_MONTHS[monthIdx]} ${year}`;
}

export function formatShortDateWithTime(isoDate: string, timeStr: string): string {
  const trimmedDate = isoDate.trim();
  const normalizedTime = timeStr.trim().replace(':', '.');
  if (!trimmedDate && !normalizedTime) return '';
  if (!trimmedDate) return `/${normalizedTime}`;
  const parts = trimmedDate.split('-');
  if (parts.length !== 3) return `${trimmedDate}/${normalizedTime}`;
  const [year, monthStr, dayStr] = parts;
  const dateOut = `${dayStr.padStart(2, '0')}-${monthStr.padStart(2, '0')}-${year}`;
  return `${dateOut}/${normalizedTime}`;
}

export function formatLetterNumber(letterNumber: LetterNumberFields): string {
  const seq = letterNumber.sequence.trim();
  const middle = seq.length > 0 ? seq : '          ';
  const year = letterNumber.year.trim() || String(new Date().getFullYear());
  return `NOMOR ${LETTER_CLASSIFICATION_PREFIX}${middle}/${year}`;
}

export function formatSignatureDateLine(sig: SignatureFields): string {
  const year = sig.year.trim() || String(new Date().getFullYear());
  if (sig.dateMode === 'full_date') {
    const formatted = formatIndonesianLongDate(sig.dateIso);
    return formatted || `                    ${year}`;
  }
  if (sig.dateMode === 'month_year') {
    const month = sig.month.trim();
    return month ? `          ${month} ${year}` : `                    ${year}`;
  }
  return `                    ${year}`;
}

export function getSignatureLines(sig: SignatureFields): {
  dateLine: string;
  roleLine: string;
  signatureSpace: string;
  nameLine: string;
} {
  const dateLine = formatSignatureDateLine(sig);
  if (sig.mode === 'manual') {
    const role = normalizeAbbreviationDots(sig.manualRole.trim());
    return {
      dateLine,
      roleLine: role ? (role.endsWith(',') ? role : `${role},`) : '',
      signatureSpace: '',
      nameLine: normalizeAbbreviationDots(sig.manualName.trim()),
    };
  }
  return {
    dateLine,
    roleLine: SRIKANDI_PLACEHOLDERS.role,
    signatureSpace: SRIKANDI_PLACEHOLDERS.signature,
    nameLine: SRIKANDI_PLACEHOLDERS.name,
  };
}

export function normalizeDecimalComma(value: string): string {
  const trimmed = value.trim();
  // Replace decimal dot only when surrounded by digits so codes or text stay intact
  return trimmed.replace(/(\d)\.(\d)/g, '$1,$2');
}

// Add trailing dot after standalone Indonesian business/location abbreviations (e.g. RM -> RM., PT -> PT., WR -> WR.)
export function normalizeAbbreviationDots(value: string): string {
  if (!value) return value;
  return value
    .replace(
      /(^|[\s("“'/])(PT|CV|UD|FA|PD|PO|RM|WR)(?=\s|$|[,")”])/gi,
      '$1$2.',
    )
    .replace(
      /(^|[\s("“'/])(KM|KMP|MV|MT|TB|BG|RS|RSU|RSUD|TK|Jl|Jln|Kp|Gg|Ds|Kel|Kec|Kab|No|Dr|dr|Hj|Prof|Ir)(?=\s|$|[,")”])/g,
      '$1$2.',
    );
}

export function parseIndonesianNumber(value: string): number | null {
  const cleaned = value.trim().replace(',', '.');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function formatResultWithUnit(rawValue: string, unitSuffix: string): string {
  const normalized = normalizeDecimalComma(rawValue);
  if (!normalized) return '';
  if (normalized.toLowerCase().includes(unitSuffix.toLowerCase())) {
    return normalized;
  }
  return `${normalized} ${unitSuffix}`;
}

export function formatQuotedSampleCell(sampleName: string, location: string): string {
  const name = sampleName.trim();
  const loc = location.trim();
  const quotedName = name ? `“${name.replace(/^[“"]|[”"]$/g, '')}”` : '';
  if (quotedName && loc) return `${quotedName}\n${loc}`;
  return quotedName || loc;
}

function extractFirstNumber(value: string): number | null {
  const match = value.replace(',', '.').match(/-?\d+(\.\d+)?/);
  if (!match) return null;
  const num = parseFloat(match[0]);
  return Number.isFinite(num) ? num : null;
}

export function evaluateValueAgainstLimit(
  rawValue: string,
  limitText: string,
): ComplianceState {
  const raw = rawValue.trim();
  const limit = limitText.trim();
  if (!raw || !limit) return 'neutral';

  if (/suhu\s*udara/i.test(limit)) {
    return 'neutral';
  }

  const numeric = extractFirstNumber(raw);
  const rangeMatch = limit.match(/^(\d+[.,]?\d*)\s*[-–]\s*(\d+[.,]?\d*)$/);
  if (rangeMatch) {
    if (numeric === null) return 'neutral';
    const min = extractFirstNumber(rangeMatch[1]);
    const max = extractFirstNumber(rangeMatch[2]);
    if (min === null || max === null) return 'neutral';
    return numeric >= min && numeric <= max ? 'pass' : 'fail';
  }

  if (/^[<≤]/.test(limit)) {
    const bound = extractFirstNumber(limit);
    if (numeric === null || bound === null) return 'neutral';
    return limit.startsWith('<') ? (numeric < bound ? 'pass' : 'fail') : numeric <= bound ? 'pass' : 'fail';
  }

  if (/^[\d.,]+$/.test(limit)) {
    const bound = extractFirstNumber(limit);
    if (numeric === null || bound === null) return 'neutral';
    return numeric <= bound ? 'pass' : 'fail';
  }

  return raw.toLowerCase() === limit.toLowerCase() ? 'pass' : 'fail';
}

export function evaluateChemicalParameter(param: ChemicalParameter): ComplianceState {
  const raw = param.result.trim();
  if (!raw) return 'neutral';

  const limit = param.maxLimit.trim();
  // Dynamically parse maxLimit so custom or edited parameters remain validated
  if (limit) {
    return evaluateValueAgainstLimit(raw, limit);
  }

  const numeric = extractFirstNumber(raw);

  const rule = param.validationRule;
  if (!rule || rule.kind === 'none' || rule.kind === 'temp_delta') return 'neutral';

  if (rule.kind === 'exact_text') {
    if (!rule.expectedText) return 'neutral';
    return raw.toLowerCase() === rule.expectedText.toLowerCase() ? 'pass' : 'fail';
  }

  if (numeric === null) return 'neutral';

  if (rule.kind === 'max' && rule.max !== undefined) {
    return numeric <= rule.max ? 'pass' : 'fail';
  }
  if (rule.kind === 'lt' && rule.max !== undefined) {
    return numeric < rule.max ? 'pass' : 'fail';
  }
  if (rule.kind === 'range' && rule.min !== undefined && rule.max !== undefined) {
    return numeric >= rule.min && numeric <= rule.max ? 'pass' : 'fail';
  }

  return 'neutral';
}

export function buildAutoConclusion(groups: ChemicalGroup[]): {
  text: string;
  failedNames: string[];
} {
  const failedNames: string[] = [];
  for (const group of groups) {
    for (const param of group.parameters) {
      if (evaluateChemicalParameter(param) === 'fail') {
        failedNames.push(param.name);
      }
    }
  }
  if (failedNames.length === 0) {
    return {
      text: TEMPLATE_TEXT.kimiaAir.defaultConclusionPass,
      failedNames,
    };
  }
  return {
    text: `Parameter ${failedNames.join(', ')} tidak memenuhi syarat yang diperbolehkan`,
    failedNames,
  };
}

export function buildMikroUdaraConclusion(parameters: MikroUdaraParameter[]): {
  text: string;
  hasFailure: boolean;
} {
  const hasFailure = parameters.some(
    (param) => evaluateValueAgainstLimit(param.result, param.bakuMutu) === 'fail',
  );
  return {
    text: hasFailure
      ? TEMPLATE_TEXT.mikroUdara.defaultConclusionFail
      : TEMPLATE_TEXT.mikroUdara.defaultConclusionPass,
    hasFailure,
  };
}

export function evaluateMicrobiologyZero(value: string): ComplianceState {
  const trimmed = value.trim();
  if (!trimmed) return 'neutral';
  const firstToken = trimmed.split(/\s+/)[0];
  const numeric = parseIndonesianNumber(firstToken);
  if (numeric !== null) return numeric === 0 ? 'pass' : 'fail';
  return 'neutral';
}

export function evaluateMicrobiologyLimit(value: string, threshold = 1.1): ComplianceState {
  const trimmed = value.trim().replace(/\s+/g, ' ');
  if (!trimmed) return 'neutral';
  if (trimmed.startsWith('<')) {
    const afterLt = parseIndonesianNumber(trimmed.slice(1).split(' ')[0]);
    if (afterLt !== null) return afterLt <= threshold ? 'pass' : 'fail';
  }
  if (trimmed.startsWith('>')) return 'fail';
  const firstToken = trimmed.split(' ')[0];
  const numeric = parseIndonesianNumber(firstToken);
  if (numeric !== null) return numeric < threshold ? 'pass' : 'fail';
  return 'neutral';
}

function sanitizeFileSegment(raw: string): string {
  return raw
    .trim()
    .replace(/[<>:"/\\|?*]+/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 60);
}

export function buildSuggestedFilename(
  payload: AnyLhuPayload,
  ext: 'docx' | 'pdf',
): string {
  const labelMap: Record<AnyLhuPayload['type'], string> = {
    air_minum: 'LHU_Air_Minum',
    kimia_air: 'LHU_Kimia_Air',
    fisika_air: 'LHU_Fisika_Air',
    makanan: 'LHU_Makanan',
    usap_alat: 'LHU_Usap_Alat',
    mikro_udara: 'LHU_Mikro_Udara',
    kimia_makanan: 'LHU_Kimia_Makanan',
  };

  let monthLabel = '';
  let sampleOrLocation = '';
  const year = payload.data.letterNumber.year.trim() || String(new Date().getFullYear());

  if (payload.type === 'air_minum') {
    const dateLong = formatIndonesianLongDate(payload.data.diterimaTanggalIso);
    monthLabel = dateLong.split(' ')[1] ?? '';
    sampleOrLocation = payload.data.titikPengambilan;
  } else if (payload.type === 'kimia_air' || payload.type === 'fisika_air') {
    const dateLong = formatIndonesianLongDate(payload.data.diambilDiterimaTanggalIso);
    monthLabel = dateLong.split(' ')[1] ?? '';
    sampleOrLocation = payload.data.lokasiPengambilan;
  } else if (payload.type === 'makanan') {
    const dateLong = formatIndonesianLongDate(payload.data.diterimaTanggalIso);
    monthLabel = dateLong.split(' ')[1] ?? '';
    const firstLoc = payload.data.titikPengambilan.split('\n')[0]?.trim() ?? '';
    sampleOrLocation =
      payload.data.jenisMakanan.trim() && firstLoc
        ? `${payload.data.jenisMakanan.trim()}_${firstLoc}`
        : firstLoc || payload.data.jenisMakanan;
  } else if (payload.type === 'usap_alat') {
    const dateLong = formatIndonesianLongDate(payload.data.diterimaTanggalIso);
    monthLabel = dateLong.split(' ')[1] ?? '';
    const firstLoc = payload.data.titikPengambilan.split('\n')[0]?.trim() ?? '';
    sampleOrLocation =
      payload.data.jenisAlat.trim() && firstLoc
        ? `${payload.data.jenisAlat.trim()}_${firstLoc}`
        : firstLoc || payload.data.jenisAlat;
  } else if (payload.type === 'kimia_makanan') {
    const dateLong = formatIndonesianLongDate(payload.data.diterimaTanggalIso);
    monthLabel = dateLong.split(' ')[1] ?? '';
    const loc = payload.data.titikPengambilan.trim();
    sampleOrLocation =
      payload.data.jenisMakanan.trim() && loc
        ? `${payload.data.jenisMakanan.trim()}_${loc}`
        : loc || payload.data.jenisMakanan;
  } else {
    const dateLong = formatIndonesianLongDate(payload.data.tanggalSamplingIso);
    monthLabel = dateLong.split(' ')[1] ?? '';
    sampleOrLocation = payload.data.lokasiSampling;
  }

  const wilkerSegment = sanitizeFileSegment(payload.data.berasalDari);
  const locationSegment = sanitizeFileSegment(sampleOrLocation);
  const includeLocation =
    Boolean(locationSegment) && locationSegment.toLowerCase() !== wilkerSegment.toLowerCase();

  const segments = [
    labelMap[payload.type],
    sanitizeFileSegment(monthLabel),
    year,
    wilkerSegment,
    includeLocation ? locationSegment : '',
  ].filter(Boolean);

  return `${segments.join('_')}.${ext}`;
}

export function splitItalicScientificTerms(
  text: string,
): Array<{ text: string; italics?: boolean }> {
  // Keep Latin binomial species names italicized even when regulation method text is customized
  const parts = text.split(/(Escherichia coli|E\. coli)/gi);
  return parts
    .filter((part) => part.length > 0)
    .map((part) =>
      /^(Escherichia coli|E\. coli)$/i.test(part)
        ? { text: part, italics: true }
        : { text: part },
    );
}

export function splitMethodWithEnglishParts(
  primary: string,
  englishTitle: string,
): { primaryText: string; englishText: string } {
  const cleanPrimary = primary.trim();
  const cleanEnglish = englishTitle.trim();
  if (!cleanEnglish) {
    return { primaryText: cleanPrimary, englishText: '' };
  }
  return {
    primaryText: cleanPrimary ? `${cleanPrimary} ` : '',
    englishText: cleanEnglish,
  };
}
