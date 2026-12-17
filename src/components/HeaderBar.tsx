import { FileDown, FileText, Moon, RotateCcw, Sun } from 'lucide-react';
import { REPORT_TABS } from '../constants/templates';
import type { ReportType } from '../types/lhu';

interface HeaderBarProps {
  activeType: ReportType;
  onSelectType: (type: ReportType) => void;
  onReset: () => void;
  onExportDocx: () => void;
  onExportPdf: () => void;
  exporting: 'docx' | 'pdf' | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export function HeaderBar({
  activeType,
  onSelectType,
  onReset,
  onExportDocx,
  onExportPdf,
  exporting,
  theme,
  onToggleTheme,
}: HeaderBarProps) {
  return (
    <header className="no-print flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-[var(--line)] bg-[var(--panel)] px-5 py-3.5">
      <div className="mr-2 flex flex-col leading-tight">
        <h1 className="text-[17px] font-bold tracking-[-0.01em] text-[var(--ink)]">
          Laporan Hasil Uji
        </h1>
        <span className="text-[12.5px] text-[var(--mute)]">BBKK Tanjung Priok</span>
      </div>

      <nav
        role="tablist"
        aria-label="Jenis sampel"
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
      >
        {REPORT_TABS.map((tab) => {
          const isActive = tab.id === activeType;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectType(tab.id)}
              title={tab.shortDesc}
              className="lhu-nav-tab"
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggleTheme}
          className="lhu-icon-btn"
          aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          title={theme === 'dark' ? 'Mode terang' : 'Mode gelap'}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={onReset}
          disabled={exporting !== null}
          className="lhu-btn"
          title="Kosongkan dan kembalikan form aktif ke nilai awal"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Kosongkan
        </button>

        <button
          type="button"
          onClick={onExportDocx}
          disabled={exporting !== null}
          className="lhu-btn"
        >
          <FileText className="h-3.5 w-3.5" />
          {exporting === 'docx' ? 'Menyimpan...' : 'Simpan DOCX'}
        </button>

        <button
          type="button"
          onClick={onExportPdf}
          disabled={exporting !== null}
          className="lhu-btn lhu-btn-primary"
        >
          <FileDown className="h-3.5 w-3.5" />
          {exporting === 'pdf' ? 'Menyimpan...' : 'Simpan PDF'}
        </button>
      </div>
    </header>
  );
}
