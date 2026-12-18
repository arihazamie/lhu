import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  createDefaultAirMinum,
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

export function App() {
  const [activeType, setActiveType] = useState<ReportType>(() => loadActiveTab('air_minum'));
  const [mobileView, setMobileView] = useState<'form' | 'preview'>('form');
  const [theme, setTheme] = useState<'light' | 'dark'>(resolveInitialTheme);
  const [officerHistory, setOfficerHistory] = useState<string[]>(loadOfficerHistory);
  const [exporting, setExporting] = useState<'docx' | 'pdf' | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const initialAirMinum = useMemo(() => loadDraft('air_minum', createDefaultAirMinum()), []);
  const initialKimiaAir = useMemo(() => loadDraft('kimia_air', createDefaultKimiaAir()), []);
  const initialMakanan = useMemo(() => loadDraft('makanan', createDefaultMakanan()), []);
  const initialUsapAlat = useMemo(() => loadDraft('usap_alat', createDefaultUsapAlat()), []);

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
    const timers: Partial<Record<ReportType, number>> = {};
    const schedule = (type: ReportType, getter: () => unknown) => {
      if (timers[type] !== undefined) window.clearTimeout(timers[type]);
      timers[type] = window.setTimeout(() => {
        saveDraft(type, getter());
      }, 250);
    };

    const subs = [
      airMinumForm.watch(() => schedule('air_minum', () => airMinumForm.getValues())),
      kimiaAirForm.watch(() => schedule('kimia_air', () => kimiaAirForm.getValues())),
      makananForm.watch(() => schedule('makanan', () => makananForm.getValues())),
      usapAlatForm.watch(() => schedule('usap_alat', () => usapAlatForm.getValues())),
    ];

    const flushAllDrafts = () => {
      saveDraft('air_minum', airMinumForm.getValues());
      saveDraft('kimia_air', kimiaAirForm.getValues());
      saveDraft('makanan', makananForm.getValues());
      saveDraft('usap_alat', usapAlatForm.getValues());
    };

    window.addEventListener('beforeunload', flushAllDrafts);

    return () => {
      window.removeEventListener('beforeunload', flushAllDrafts);
      subs.forEach((s) => s.unsubscribe());
      Object.values(timers).forEach((id) => {
        if (id !== undefined) window.clearTimeout(id);
      });
    };
  }, [airMinumForm, kimiaAirForm, makananForm, usapAlatForm]);

  const airMinumValues = airMinumForm.watch();
  const kimiaAirValues = kimiaAirForm.watch();
  const makananValues = makananForm.watch();
  const usapAlatValues = usapAlatForm.watch();

  const currentPayload: AnyLhuPayload =
    activeType === 'air_minum'
      ? { type: 'air_minum', data: airMinumValues }
      : activeType === 'kimia_air'
        ? { type: 'kimia_air', data: kimiaAirValues }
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
    if (activeType === 'makanan') {
      const ok = await makananForm.trigger();
      return ok ? { type: 'makanan', data: makananForm.getValues() } : null;
    }
    const ok = await usapAlatForm.trigger();
    return ok ? { type: 'usap_alat', data: usapAlatForm.getValues() } : null;
  };

  const handleReset = () => {
    clearDraft(activeType);
    if (activeType === 'air_minum') {
      airMinumForm.reset(createDefaultAirMinum());
    } else if (activeType === 'kimia_air') {
      kimiaAirForm.reset(createDefaultKimiaAir());
    } else if (activeType === 'makanan') {
      makananForm.reset(createDefaultMakanan());
    } else {
      usapAlatForm.reset(createDefaultUsapAlat());
    }
    setToast({ kind: 'success', text: 'Form berhasil dikosongkan.' });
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

    // Persist officer name as soon as a valid export is initiated
    setOfficerHistory((prev) => recordOfficerName(prev, validPayload.data.petugas));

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
                onRemoveOfficer={(name) => setOfficerHistory((prev) => removeOfficerName(prev, name))}
              />
            )}
            {activeType === 'kimia_air' && (
              <KimiaAirForm
                form={kimiaAirForm}
                officerHistory={officerHistory}
                onRemoveOfficer={(name) => setOfficerHistory((prev) => removeOfficerName(prev, name))}
              />
            )}
            {activeType === 'makanan' && (
              <MakananForm
                form={makananForm}
                officerHistory={officerHistory}
                onRemoveOfficer={(name) => setOfficerHistory((prev) => removeOfficerName(prev, name))}
              />
            )}
            {activeType === 'usap_alat' && (
              <UsapAlatForm
                form={usapAlatForm}
                officerHistory={officerHistory}
                onRemoveOfficer={(name) => setOfficerHistory((prev) => removeOfficerName(prev, name))}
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
