import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  createDefaultAirMinum,
  createDefaultChemicalGroups,
  createDefaultFisikaAir,
  createDefaultFisikaGroups,
  createDefaultKimiaAir,
  createDefaultMakanan,
  createDefaultUsapAlat,
} from './constants/templates';
import type {
  AirMinumFormData,
  AnyLhuPayload,
  KimiaAirFormData,
  MakananFormData,
  ReportType,
  UsapAlatFormData,
} from './types/lhu';
import {
  clearDraft,
  loadActiveTab,
  loadDraft,
  saveActiveTab,
  saveDraft,
} from './utils/draftStorage';
import {
  loadOfficerHistory,
  recordOfficerName,
  removeOfficerName,
} from './utils/inputHistory';
import {
  applySharedToAirMinum,
  applySharedToMakanan,
  applySharedToUsapAlat,
  applySharedToWater,
  fetchRemoteSharedConfig,
  getSimpleStructureSignature,
  getWaterStructureSignature,
  loadAppliedTemplateVersions,
  loadLocalSharedConfig,
  mergeWaterGroupsWithTemplate,
  pushRemoteSharedConfig,
  sanitizeWaterGroupsForTemplate,
  saveAppliedTemplateVersions,
  saveLocalSharedConfig,
  type AppliedTemplateVersions,
  type SharedConfigState,
  type SharedTemplatesMap,
} from './utils/sharedConfig';
import { buildSuggestedFilename } from './utils/formatters';
import { saveBinaryFileWeb } from './utils/fileDownload';
import {
  airMinumSchema,
  kimiaAirSchema,
  makananSchema,
  usapAlatSchema,
} from './utils/validation';
import { A4LivePreview } from './components/A4LivePreview';
import { AirMinumForm } from './components/AirMinumForm';
import { WilkerDatalist } from './components/CommonFieldsSection';
import { HeaderBar } from './components/HeaderBar';
import { KimiaAirForm } from './components/KimiaAirForm';
import { MakananForm } from './components/MakananForm';
import { ToastBanner, type ToastMessage } from './components/ToastBanner';
import { UsapAlatForm } from './components/UsapAlatForm';

const THEME_STORAGE_KEY = 'lhu:theme';

function resolveInitialTheme(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage read errors in restricted contexts
  }
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function mergeDistinctHistory(primary: string[], secondary: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of [...primary, ...secondary]) {
    const cleaned = item.trim().replace(/\s+/g, ' ');
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= 50) break;
  }
  return out;
}

export function App() {
  const initialShared = useMemo(() => loadLocalSharedConfig(), []);
  const initialVersions = useMemo(() => loadAppliedTemplateVersions(), []);

  const [activeType, setActiveType] = useState<ReportType>(() => loadActiveTab('air_minum'));
  const [mobileView, setMobileView] = useState<'form' | 'preview'>('form');
  const [theme, setTheme] = useState<'light' | 'dark'>(resolveInitialTheme);
  const [officerHistory, setOfficerHistory] = useState<string[]>(() =>
    mergeDistinctHistory(initialShared.officerHistory, loadOfficerHistory()),
  );
  const [exporting, setExporting] = useState<'docx' | 'pdf' | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const sharedConfigRef = useRef<SharedConfigState>(initialShared);
  const appliedVersionsRef = useRef<AppliedTemplateVersions>(initialVersions);
  const officerHistoryUpdatedAtRef = useRef<number>(initialShared.officerHistoryUpdatedAt || 0);
  const applyingRemoteRef = useRef(false);

  const initialAirMinum = useMemo(
    () =>
      loadDraft(
        'air_minum',
        applySharedToAirMinum(createDefaultAirMinum(), initialShared),
      ),
    [initialShared],
  );
  const initialKimiaAir = useMemo(
    () =>
      loadDraft(
        'kimia_air',
        applySharedToWater(createDefaultKimiaAir(), 'kimia_air', initialShared),
      ),
    [initialShared],
  );
  const initialFisikaAir = useMemo(
    () =>
      loadDraft(
        'fisika_air',
        applySharedToWater(createDefaultFisikaAir(), 'fisika_air', initialShared),
      ),
    [initialShared],
  );
  const initialMakanan = useMemo(
    () => loadDraft('makanan', applySharedToMakanan(createDefaultMakanan(), initialShared)),
    [initialShared],
  );
  const initialUsapAlat = useMemo(
    () =>
      loadDraft(
        'usap_alat',
        applySharedToUsapAlat(createDefaultUsapAlat(), initialShared),
      ),
    [initialShared],
  );

  const lastTemplateSigsRef = useRef<Record<ReportType, string>>({
    air_minum: getSimpleStructureSignature(initialAirMinum.jenisSampel, initialAirMinum.bakuMutu),
    kimia_air: getWaterStructureSignature(initialKimiaAir.jenisAir, initialKimiaAir.groups),
    fisika_air: getWaterStructureSignature(initialFisikaAir.jenisAir, initialFisikaAir.groups),
    makanan: getSimpleStructureSignature(initialMakanan.jenisSampel, initialMakanan.bakuMutu),
    usap_alat: getSimpleStructureSignature(initialUsapAlat.jenisSampel, initialUsapAlat.bakuMutu),
  });

  const airMinumForm = useForm<AirMinumFormData>({
    resolver: zodResolver(airMinumSchema),
    defaultValues: initialAirMinum,
    mode: 'onBlur',
  });

  const kimiaAirForm = useForm<KimiaAirFormData>({
    resolver: zodResolver(kimiaAirSchema),
    defaultValues: initialKimiaAir,
    mode: 'onBlur',
  });

  const fisikaAirForm = useForm<KimiaAirFormData>({
    resolver: zodResolver(kimiaAirSchema),
    defaultValues: initialFisikaAir,
    mode: 'onBlur',
  });

  const makananForm = useForm<MakananFormData>({
    resolver: zodResolver(makananSchema),
    defaultValues: initialMakanan,
    mode: 'onBlur',
  });

  const usapAlatForm = useForm<UsapAlatFormData>({
    resolver: zodResolver(usapAlatSchema),
    defaultValues: initialUsapAlat,
    mode: 'onBlur',
  });

  const applyRemoteConfig = useCallback(
    (remote: SharedConfigState) => {
      sharedConfigRef.current = remote;
      saveLocalSharedConfig(remote);

      if (remote.officerHistoryUpdatedAt > officerHistoryUpdatedAtRef.current) {
        officerHistoryUpdatedAtRef.current = remote.officerHistoryUpdatedAt;
        setOfficerHistory(remote.officerHistory);
      } else if (
        remote.officerHistory.length > 0 &&
        officerHistoryUpdatedAtRef.current === 0
      ) {
        setOfficerHistory((prev) => mergeDistinctHistory(remote.officerHistory, prev));
      }

      const nextVersions: AppliedTemplateVersions = { ...appliedVersionsRef.current };
      let versionsChanged = false;

      applyingRemoteRef.current = true;
      try {
        const remoteAir = remote.templates.air_minum;
        if (remoteAir && remoteAir.updatedAt > (nextVersions.air_minum ?? 0)) {
          airMinumForm.setValue('jenisSampel', remoteAir.jenisSampel, { shouldDirty: false });
          airMinumForm.setValue('bakuMutu', remoteAir.bakuMutu, { shouldDirty: false });
          lastTemplateSigsRef.current.air_minum = getSimpleStructureSignature(
            remoteAir.jenisSampel,
            remoteAir.bakuMutu,
          );
          saveDraft('air_minum', airMinumForm.getValues());
          nextVersions.air_minum = remoteAir.updatedAt;
          versionsChanged = true;
        }

        const remoteKimia = remote.templates.kimia_air;
        if (remoteKimia && remoteKimia.updatedAt > (nextVersions.kimia_air ?? 0)) {
          const mergedGroups = mergeWaterGroupsWithTemplate(
            remoteKimia.groups,
            kimiaAirForm.getValues('groups'),
          );
          kimiaAirForm.setValue('jenisAir', remoteKimia.jenisAir, { shouldDirty: false });
          kimiaAirForm.setValue('groups', mergedGroups, { shouldDirty: false });
          lastTemplateSigsRef.current.kimia_air = getWaterStructureSignature(
            remoteKimia.jenisAir,
            mergedGroups,
          );
          saveDraft('kimia_air', kimiaAirForm.getValues());
          nextVersions.kimia_air = remoteKimia.updatedAt;
          versionsChanged = true;
        }

        const remoteFisika = remote.templates.fisika_air;
        if (remoteFisika && remoteFisika.updatedAt > (nextVersions.fisika_air ?? 0)) {
          const mergedGroups = mergeWaterGroupsWithTemplate(
            remoteFisika.groups,
            fisikaAirForm.getValues('groups'),
          );
          fisikaAirForm.setValue('jenisAir', remoteFisika.jenisAir, { shouldDirty: false });
          fisikaAirForm.setValue('groups', mergedGroups, { shouldDirty: false });
          lastTemplateSigsRef.current.fisika_air = getWaterStructureSignature(
            remoteFisika.jenisAir,
            mergedGroups,
          );
          saveDraft('fisika_air', fisikaAirForm.getValues());
          nextVersions.fisika_air = remoteFisika.updatedAt;
          versionsChanged = true;
        }

        const remoteMakanan = remote.templates.makanan;
        if (remoteMakanan && remoteMakanan.updatedAt > (nextVersions.makanan ?? 0)) {
          makananForm.setValue('jenisSampel', remoteMakanan.jenisSampel, { shouldDirty: false });
          makananForm.setValue('bakuMutu', remoteMakanan.bakuMutu, { shouldDirty: false });
          lastTemplateSigsRef.current.makanan = getSimpleStructureSignature(
            remoteMakanan.jenisSampel,
            remoteMakanan.bakuMutu,
          );
          saveDraft('makanan', makananForm.getValues());
          nextVersions.makanan = remoteMakanan.updatedAt;
          versionsChanged = true;
        }

        const remoteUsap = remote.templates.usap_alat;
        if (remoteUsap && remoteUsap.updatedAt > (nextVersions.usap_alat ?? 0)) {
          usapAlatForm.setValue('jenisSampel', remoteUsap.jenisSampel, { shouldDirty: false });
          usapAlatForm.setValue('bakuMutu', remoteUsap.bakuMutu, { shouldDirty: false });
          lastTemplateSigsRef.current.usap_alat = getSimpleStructureSignature(
            remoteUsap.jenisSampel,
            remoteUsap.bakuMutu,
          );
          saveDraft('usap_alat', usapAlatForm.getValues());
          nextVersions.usap_alat = remoteUsap.updatedAt;
          versionsChanged = true;
        }
      } finally {
        applyingRemoteRef.current = false;
      }

      if (versionsChanged) {
        appliedVersionsRef.current = nextVersions;
        saveAppliedTemplateVersions(nextVersions);
      }
    },
    [airMinumForm, fisikaAirForm, kimiaAirForm, makananForm, usapAlatForm],
  );

  const syncFromServer = useCallback(async () => {
    const remote = await fetchRemoteSharedConfig();
    if (remote) {
      applyRemoteConfig(remote);
    }
  }, [applyRemoteConfig]);

  useEffect(() => {
    void syncFromServer();

    const handleFocus = () => {
      void syncFromServer();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncFromServer();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncFromServer();
      }
    }, 10000);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(intervalId);
    };
  }, [syncFromServer]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  useEffect(() => {
    saveActiveTab(activeType);
  }, [activeType]);

  useEffect(() => {
    const draftTimers: Partial<Record<ReportType, number>> = {};
    const templateTimers: Partial<Record<ReportType, number>> = {};

    const scheduleDraft = (type: ReportType, getter: () => unknown) => {
      if (draftTimers[type] !== undefined) window.clearTimeout(draftTimers[type]);
      draftTimers[type] = window.setTimeout(() => {
        saveDraft(type, getter());
      }, 250);
    };

    const buildTemplatePatch = (type: ReportType): Partial<SharedTemplatesMap> | null => {
      const now = Date.now();
      if (type === 'air_minum') {
        const vals = airMinumForm.getValues();
        const sig = getSimpleStructureSignature(vals.jenisSampel, vals.bakuMutu);
        if (sig === lastTemplateSigsRef.current.air_minum) return null;
        lastTemplateSigsRef.current.air_minum = sig;
        return {
          air_minum: { jenisSampel: vals.jenisSampel, bakuMutu: vals.bakuMutu, updatedAt: now },
        };
      }
      if (type === 'kimia_air') {
        const vals = kimiaAirForm.getValues();
        const sig = getWaterStructureSignature(vals.jenisAir, vals.groups);
        if (sig === lastTemplateSigsRef.current.kimia_air) return null;
        lastTemplateSigsRef.current.kimia_air = sig;
        return {
          kimia_air: {
            jenisAir: vals.jenisAir,
            groups: sanitizeWaterGroupsForTemplate(vals.groups),
            updatedAt: now,
          },
        };
      }
      if (type === 'fisika_air') {
        const vals = fisikaAirForm.getValues();
        const sig = getWaterStructureSignature(vals.jenisAir, vals.groups);
        if (sig === lastTemplateSigsRef.current.fisika_air) return null;
        lastTemplateSigsRef.current.fisika_air = sig;
        return {
          fisika_air: {
            jenisAir: vals.jenisAir,
            groups: sanitizeWaterGroupsForTemplate(vals.groups),
            updatedAt: now,
          },
        };
      }
      if (type === 'makanan') {
        const vals = makananForm.getValues();
        const sig = getSimpleStructureSignature(vals.jenisSampel, vals.bakuMutu);
        if (sig === lastTemplateSigsRef.current.makanan) return null;
        lastTemplateSigsRef.current.makanan = sig;
        return {
          makanan: { jenisSampel: vals.jenisSampel, bakuMutu: vals.bakuMutu, updatedAt: now },
        };
      }
      const vals = usapAlatForm.getValues();
      const sig = getSimpleStructureSignature(vals.jenisSampel, vals.bakuMutu);
      if (sig === lastTemplateSigsRef.current.usap_alat) return null;
      lastTemplateSigsRef.current.usap_alat = sig;
      return {
        usap_alat: { jenisSampel: vals.jenisSampel, bakuMutu: vals.bakuMutu, updatedAt: now },
      };
    };

    const flushTemplateSync = (type: ReportType, keepalive = false) => {
      if (applyingRemoteRef.current) return;
      const patch = buildTemplatePatch(type);
      if (!patch) return;

      const tplEntry = patch[type];
      const ts = tplEntry?.updatedAt ?? Date.now();
      appliedVersionsRef.current = { ...appliedVersionsRef.current, [type]: ts };
      saveAppliedTemplateVersions(appliedVersionsRef.current);

      const nextShared: SharedConfigState = {
        ...sharedConfigRef.current,
        templates: { ...sharedConfigRef.current.templates, ...patch },
      };
      sharedConfigRef.current = nextShared;
      saveLocalSharedConfig(nextShared);

      void pushRemoteSharedConfig({ templates: patch }, keepalive);
    };

    const scheduleTemplateSync = (type: ReportType) => {
      if (applyingRemoteRef.current) return;
      if (templateTimers[type] !== undefined) window.clearTimeout(templateTimers[type]);
      templateTimers[type] = window.setTimeout(() => {
        flushTemplateSync(type);
      }, 350);
    };

    const onFormChange = (type: ReportType, getter: () => unknown) => {
      scheduleDraft(type, getter);
      scheduleTemplateSync(type);
    };

    const subs = [
      airMinumForm.watch(() => onFormChange('air_minum', () => airMinumForm.getValues())),
      kimiaAirForm.watch(() => onFormChange('kimia_air', () => kimiaAirForm.getValues())),
      fisikaAirForm.watch(() => onFormChange('fisika_air', () => fisikaAirForm.getValues())),
      makananForm.watch(() => onFormChange('makanan', () => makananForm.getValues())),
      usapAlatForm.watch(() => onFormChange('usap_alat', () => usapAlatForm.getValues())),
    ];

    const flushAllDrafts = () => {
      saveDraft('air_minum', airMinumForm.getValues());
      saveDraft('kimia_air', kimiaAirForm.getValues());
      saveDraft('fisika_air', fisikaAirForm.getValues());
      saveDraft('makanan', makananForm.getValues());
      saveDraft('usap_alat', usapAlatForm.getValues());
      (['air_minum', 'kimia_air', 'fisika_air', 'makanan', 'usap_alat'] as const).forEach((t) =>
        flushTemplateSync(t, true),
      );
    };

    window.addEventListener('beforeunload', flushAllDrafts);

    return () => {
      window.removeEventListener('beforeunload', flushAllDrafts);
      subs.forEach((s) => s.unsubscribe());
      Object.values(draftTimers).forEach((id) => {
        if (id !== undefined) window.clearTimeout(id);
      });
      Object.values(templateTimers).forEach((id) => {
        if (id !== undefined) window.clearTimeout(id);
      });
    };
  }, [airMinumForm, fisikaAirForm, kimiaAirForm, makananForm, usapAlatForm]);

  const airMinumValues = airMinumForm.watch();
  const kimiaAirValues = kimiaAirForm.watch();
  const fisikaAirValues = fisikaAirForm.watch();
  const makananValues = makananForm.watch();
  const usapAlatValues = usapAlatForm.watch();

  const currentPayload: AnyLhuPayload =
    activeType === 'air_minum'
      ? { type: 'air_minum', data: airMinumValues }
      : activeType === 'kimia_air'
        ? { type: 'kimia_air', data: kimiaAirValues }
        : activeType === 'fisika_air'
          ? { type: 'fisika_air', data: fisikaAirValues }
          : activeType === 'makanan'
            ? { type: 'makanan', data: makananValues }
            : { type: 'usap_alat', data: usapAlatValues };

  const validateActiveForm = async (): Promise<AnyLhuPayload | null> => {
    if (activeType === 'air_minum') {
      const ok = await airMinumForm.trigger();
      return ok ? { type: 'air_minum', data: airMinumForm.getValues() } : null;
    }
    if (activeType === 'kimia_air') {
      const ok = await kimiaAirForm.trigger();
      return ok ? { type: 'kimia_air', data: kimiaAirForm.getValues() } : null;
    }
    if (activeType === 'fisika_air') {
      const ok = await fisikaAirForm.trigger();
      return ok ? { type: 'fisika_air', data: fisikaAirForm.getValues() } : null;
    }
    if (activeType === 'makanan') {
      const ok = await makananForm.trigger();
      return ok ? { type: 'makanan', data: makananForm.getValues() } : null;
    }
    const ok = await usapAlatForm.trigger();
    return ok ? { type: 'usap_alat', data: usapAlatForm.getValues() } : null;
  };

  const handleReset = () => {
    clearDraft(activeType);
    const shared = sharedConfigRef.current;
    applyingRemoteRef.current = true;
    try {
      if (activeType === 'air_minum') {
        airMinumForm.reset(applySharedToAirMinum(createDefaultAirMinum(), shared));
      } else if (activeType === 'kimia_air') {
        kimiaAirForm.reset(applySharedToWater(createDefaultKimiaAir(), 'kimia_air', shared));
      } else if (activeType === 'fisika_air') {
        fisikaAirForm.reset(applySharedToWater(createDefaultFisikaAir(), 'fisika_air', shared));
      } else if (activeType === 'makanan') {
        makananForm.reset(applySharedToMakanan(createDefaultMakanan(), shared));
      } else {
        usapAlatForm.reset(applySharedToUsapAlat(createDefaultUsapAlat(), shared));
      }
    } finally {
      applyingRemoteRef.current = false;
    }
    setToast({ kind: 'success', text: 'Form berhasil dikosongkan.' });
  };

  const updateOfficerHistory = (nextList: string[]) => {
    const now = Date.now();
    officerHistoryUpdatedAtRef.current = now;
    setOfficerHistory(nextList);

    const nextShared: SharedConfigState = {
      ...sharedConfigRef.current,
      officerHistory: nextList,
      officerHistoryUpdatedAt: now,
    };
    sharedConfigRef.current = nextShared;
    saveLocalSharedConfig(nextShared);

    void pushRemoteSharedConfig({
      officerHistory: nextList,
      officerHistoryUpdatedAt: now,
    });
  };

  const handleExport = async (format: 'docx' | 'pdf') => {
    setToast(null);
    const validPayload = await validateActiveForm();
    if (!validPayload) {
      setMobileView('form');
      setToast({
        kind: 'error',
        text: 'Masih ada field wajib yang belum diisi atau tidak valid. Cek bagian bertanda merah.',
      });
      return;
    }

    // Persist officer name locally and sync across devices
    const nextHistory = recordOfficerName(officerHistory, validPayload.data.petugas);
    updateOfficerHistory(nextHistory);

    setExporting(format);
    try {
      const suggestedName = buildSuggestedFilename(validPayload, format);
      let bytes: Uint8Array;

      if (format === 'docx') {
        const { generateLhuDocx } = await import('./services/docx/generateDocx');
        bytes = await generateLhuDocx(validPayload);
      } else {
        const { generateLhuPdf } = await import('./services/pdf/generatePdf');
        bytes = await generateLhuPdf(validPayload);
      }

      const result = await saveBinaryFileWeb(bytes, suggestedName, format);
      if (result.saved) {
        setToast({
          kind: 'success',
          text: `Berhasil menyimpan file ${format.toUpperCase()}.`,
          fileName: result.fileName,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan file.';
      setToast({ kind: 'error', text: `Gagal menyimpan ${format.toUpperCase()}: ${message}` });
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--ink)] lg:h-screen lg:overflow-hidden">
      <HeaderBar
        activeType={activeType}
        onSelectType={(type) => {
          setActiveType(type);
          setToast(null);
        }}
        onReset={handleReset}
        onExportDocx={() => void handleExport('docx')}
        onExportPdf={() => void handleExport('pdf')}
        exporting={exporting}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      />

      <div className="no-print flex border-b border-[var(--line)] bg-[var(--panel)] px-4 py-2 lg:hidden">
        <div className="grid w-full grid-cols-2 gap-1 rounded-lg bg-[var(--bg)] p-1">
          <button
            type="button"
            onClick={() => setMobileView('form')}
            className={`rounded-md py-1.5 text-[13px] font-semibold transition cursor-pointer ${
              mobileView === 'form'
                ? 'bg-[var(--brand)] text-[var(--brand-ink)]'
                : 'text-[var(--mute)] hover:text-[var(--ink)]'
            }`}
          >
            Formulir
          </button>
          <button
            type="button"
            onClick={() => setMobileView('preview')}
            className={`rounded-md py-1.5 text-[13px] font-semibold transition cursor-pointer ${
              mobileView === 'preview'
                ? 'bg-[var(--brand)] text-[var(--brand-ink)]'
                : 'text-[var(--mute)] hover:text-[var(--ink)]'
            }`}
          >
            Pratinjau A4
          </button>
        </div>
      </div>

      <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(380px,470px)_1fr]">
        <section
          className={`no-print border-[var(--line)] bg-[var(--panel)] px-6 pt-2 pb-10 lg:block lg:overflow-y-auto lg:border-r ${
            mobileView === 'form' ? 'block' : 'hidden'
          }`}
        >
          <WilkerDatalist />
          <form autoComplete="off" onSubmit={(e) => e.preventDefault()}>
            {activeType === 'air_minum' && (
              <AirMinumForm
                form={airMinumForm}
                officerHistory={officerHistory}
                onRemoveOfficer={(name) => updateOfficerHistory(removeOfficerName(officerHistory, name))}
              />
            )}
            {activeType === 'kimia_air' && (
              <KimiaAirForm
                form={kimiaAirForm}
                officerHistory={officerHistory}
                onRemoveOfficer={(name) => updateOfficerHistory(removeOfficerName(officerHistory, name))}
                defaultGroupsFactory={createDefaultChemicalGroups}
                defaultResetTooltip="Kembalikan ke 2 grup / 14 parameter default Permenkes"
              />
            )}
            {activeType === 'fisika_air' && (
              <KimiaAirForm
                form={fisikaAirForm}
                officerHistory={officerHistory}
                onRemoveOfficer={(name) => updateOfficerHistory(removeOfficerName(officerHistory, name))}
                defaultGroupsFactory={createDefaultFisikaGroups}
                defaultResetTooltip="Kembalikan ke 1 grup / 6 parameter default Fisika Air"
              />
            )}
            {activeType === 'makanan' && (
              <MakananForm
                form={makananForm}
                officerHistory={officerHistory}
                onRemoveOfficer={(name) => updateOfficerHistory(removeOfficerName(officerHistory, name))}
              />
            )}
            {activeType === 'usap_alat' && (
              <UsapAlatForm
                form={usapAlatForm}
                officerHistory={officerHistory}
                onRemoveOfficer={(name) => updateOfficerHistory(removeOfficerName(officerHistory, name))}
              />
            )}
          </form>
        </section>

        <section
          className={`min-h-[75vh] lg:block lg:min-h-0 lg:overflow-hidden ${
            mobileView === 'preview' ? 'block' : 'hidden'
          }`}
        >
          <A4LivePreview payload={currentPayload} />
        </section>
      </main>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default App;
