import type { FieldErrors, Path, UseFormRegister, UseFormWatch } from 'react-hook-form';
import {
  INDONESIAN_MONTHS,
  LETTER_CLASSIFICATION_PREFIX,
  WILKER_SUGGESTIONS,
} from '../constants/templates';
import type { BaseReportFields } from '../types/lhu';

export const WILKER_DATALIST_ID = 'lhu-wilker-suggestions';

export function WilkerDatalist() {
  return (
    <datalist id={WILKER_DATALIST_ID}>
      {WILKER_SUGGESTIONS.map((item) => (
        <option key={item} value={item} />
      ))}
    </datalist>
  );
}

interface LetterNumberSectionProps<T extends BaseReportFields> {
  register: UseFormRegister<T>;
  errors: FieldErrors<T>;
}

export function LetterNumberSection<T extends BaseReportFields>({
  register,
  errors,
}: LetterNumberSectionProps<T>) {
  const yearError = (errors.letterNumber as { year?: { message?: string } } | undefined)?.year
    ?.message;

  return (
    <fieldset className="lhu-fieldset">
      <legend className="lhu-legend">Nomor surat</legend>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_104px]">
        <div>
          <label className="lhu-label">
            Nomor urut <em>(opsional)</em>
          </label>
          <div className="lhu-prefix">
            <span className="lhu-prefix-addon">{LETTER_CLASSIFICATION_PREFIX}</span>
            <input
              type="text"
              placeholder="Kosong jika diisi Srikandi"
              {...register('letterNumber.sequence' as Path<T>)}
            />
          </div>
        </div>

        <div>
          <label className="lhu-label">Tahun</label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            {...register('letterNumber.year' as Path<T>)}
            className={`lhu-input ${yearError ? 'is-error' : ''}`}
          />
          {yearError && <p className="lhu-error">{yearError}</p>}
        </div>
      </div>
    </fieldset>
  );
}

interface SignatureSectionProps<T extends BaseReportFields> {
  register: UseFormRegister<T>;
  watch: UseFormWatch<T>;
  errors: FieldErrors<T>;
}

export function SignatureSection<T extends BaseReportFields>({
  register,
  watch,
  errors,
}: SignatureSectionProps<T>) {
  const dateMode = watch('signature.dateMode' as Path<T>) as
    | 'year_only'
    | 'month_year'
    | 'full_date';
  const sigMode = watch('signature.mode' as Path<T>) as 'srikandi' | 'manual';

  const sigErrors = errors.signature as
    | { manualRole?: { message?: string }; manualName?: { message?: string } }
    | undefined;

  return (
    <fieldset className="lhu-fieldset">
      <legend className="lhu-legend">Tanda tangan</legend>

      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="lhu-label">Format tanggal</label>
          <select {...register('signature.dateMode' as Path<T>)} className="lhu-input">
            <option value="year_only">Tahun saja</option>
            <option value="month_year">Bulan &amp; tahun</option>
            <option value="full_date">Tanggal lengkap</option>
          </select>
        </div>

        {dateMode === 'year_only' && (
          <div>
            <label className="lhu-label">Tahun</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              {...register('signature.year' as Path<T>)}
              className="lhu-input"
            />
          </div>
        )}

        {dateMode === 'month_year' && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="lhu-label">Bulan</label>
              <select {...register('signature.month' as Path<T>)} className="lhu-input">
                {INDONESIAN_MONTHS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="lhu-label">Tahun</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                {...register('signature.year' as Path<T>)}
                className="lhu-input"
              />
            </div>
          </div>
        )}

        {dateMode === 'full_date' && (
          <div>
            <label className="lhu-label">Tanggal surat</label>
            <input
              type="date"
              {...register('signature.dateIso' as Path<T>)}
              className="lhu-input"
            />
          </div>
        )}
      </div>

      <div className="lhu-seg" role="radiogroup" aria-label="Mode penandatanganan">
        <label className="lhu-seg-item">
          <input type="radio" value="srikandi" {...register('signature.mode' as Path<T>)} />
          <span>Srikandi / TTE</span>
        </label>
        <label className="lhu-seg-item">
          <input type="radio" value="manual" {...register('signature.mode' as Path<T>)} />
          <span>Manual</span>
        </label>
      </div>

      {sigMode === 'manual' && (
        <div className="mt-3 space-y-3">
          <div>
            <label className="lhu-label">Jabatan</label>
            <input
              type="text"
              placeholder="Kepala BBKK Tanjung Priok"
              {...register('signature.manualRole' as Path<T>)}
              className={`lhu-input ${sigErrors?.manualRole ? 'is-error' : ''}`}
            />
            {sigErrors?.manualRole?.message && (
              <p className="lhu-error">{sigErrors.manualRole.message}</p>
            )}
          </div>
          <div>
            <label className="lhu-label">Nama penandatangan</label>
            <input
              type="text"
              placeholder="Nama penandatangan"
              {...register('signature.manualName' as Path<T>)}
              className={`lhu-input ${sigErrors?.manualName ? 'is-error' : ''}`}
            />
            {sigErrors?.manualName?.message && (
              <p className="lhu-error">{sigErrors.manualName.message}</p>
            )}
          </div>
        </div>
      )}

      <p className="mt-2.5 text-[12.5px] text-[var(--mute)]">
        {sigMode === 'manual'
          ? 'Jabatan dan nama akan dicetak langsung pada dokumen.'
          : 'Nama, jabatan, dan tanda tangan akan diisi otomatis oleh Srikandi.'}
      </p>
    </fieldset>
  );
}

interface RegulationFieldsBase extends BaseReportFields {
  peraturanBakuMutu: string;
  metodePengujian: string;
  metodePengujianEn?: string;
}

interface RegulationFieldsSectionProps<T extends RegulationFieldsBase> {
  register: UseFormRegister<T>;
  errors: FieldErrors<T>;
  hasEnglishMethod?: boolean;
  onResetDefaults: () => void;
}

export function RegulationFieldsSection<T extends RegulationFieldsBase>({
  register,
  errors,
  hasEnglishMethod = false,
  onResetDefaults,
}: RegulationFieldsSectionProps<T>) {
  const regError = (errors.peraturanBakuMutu as { message?: string } | undefined)?.message;
  const methodError = (errors.metodePengujian as { message?: string } | undefined)?.message;

  return (
    <fieldset className="lhu-fieldset">
      <legend className="lhu-legend">
        <span>Standar &amp; metode pengujian</span>
        <button
          type="button"
          onClick={onResetDefaults}
          className="border-0 bg-transparent p-0 text-[12px] font-medium text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
          title="Kembalikan teks peraturan dan metode ke bawaan"
        >
          Reset bawaan
        </button>
      </legend>

      <div className="space-y-3">
        <div>
          <label className="lhu-label">Dasar peraturan baku mutu</label>
          <textarea
            rows={2}
            {...register('peraturanBakuMutu' as Path<T>)}
            className={`lhu-input min-h-[58px] resize-y ${regError ? 'is-error' : ''}`}
          />
          {regError && <p className="lhu-error">{regError}</p>}
        </div>

        <div>
          <label className="lhu-label">Metode pengujian</label>
          <textarea
            rows={2}
            {...register('metodePengujian' as Path<T>)}
            className={`lhu-input min-h-[54px] resize-y ${methodError ? 'is-error' : ''}`}
          />
          {methodError && <p className="lhu-error">{methodError}</p>}
        </div>

        {hasEnglishMethod && (
          <div>
            <label className="lhu-label">
              Judul metode bahasa Inggris <em>(miring, opsional)</em>
            </label>
            <textarea
              rows={2}
              {...register('metodePengujianEn' as Path<T>)}
              className="lhu-input min-h-[54px] resize-y"
            />
          </div>
        )}
      </div>
    </fieldset>
  );
}
