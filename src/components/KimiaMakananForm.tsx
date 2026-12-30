import type { UseFormReturn } from 'react-hook-form';
import { Trash2 } from 'lucide-react';
import {
  createDefaultKimiaMakananParameters,
  TEMPLATE_TEXT,
} from '../constants/templates';
import type { KimiaMakananFormData, KimiaMakananParameter } from '../types/lhu';
import { evaluateValueAgainstLimit } from '../utils/formatters';
import {
  LetterNumberSection,
  SignatureSection,
  WILKER_DATALIST_ID,
} from './CommonFieldsSection';
import { OfficerNameInput } from './OfficerNameInput';

interface KimiaMakananFormProps {
  form: UseFormReturn<KimiaMakananFormData>;
  officerHistory: string[];
  onRemoveOfficer: (name: string) => void;
}

function makeParamId(): string {
  return `param-kmakanan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function KimiaMakananForm({
  form,
  officerHistory,
  onRemoveOfficer,
}: KimiaMakananFormProps) {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = form;

  const parameters = watch('parameters');

  const updateParameters = (next: KimiaMakananParameter[]) => {
    setValue('parameters', next, { shouldValidate: true, shouldDirty: true });
  };

  const handleUpdateParam = (idx: number, patch: Partial<KimiaMakananParameter>) => {
    updateParameters(
      parameters.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    );
  };

  const handleAddParam = () => {
    updateParameters([
      ...parameters,
      {
        id: makeParamId(),
        name: '',
        method: 'Colorimetri With Test Strip',
        maxLimit: 'Negatif/(-)',
        result: '',
      },
    ]);
  };

  const handleDeleteParam = (idx: number) => {
    if (parameters.length <= 1) return;
    updateParameters(parameters.filter((_, i) => i !== idx));
  };

  return (
    <div>
      <LetterNumberSection register={register} errors={errors} />

      <fieldset className="lhu-fieldset">
        <legend className="lhu-legend">Informasi sampel kimia makanan</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="lhu-label">Jenis sampel</label>
            <input
              type="text"
              {...register('jenisSampel')}
              className={`lhu-input ${errors.jenisSampel ? 'is-error' : ''}`}
            />
            {errors.jenisSampel && <p className="lhu-error">{errors.jenisSampel.message}</p>}
          </div>

          <div>
            <label className="lhu-label">Jenis makanan</label>
            <input
              type="text"
              placeholder="Semur Daging"
              {...register('jenisMakanan')}
              className={`lhu-input ${errors.jenisMakanan ? 'is-error' : ''}`}
            />
            {errors.jenisMakanan && <p className="lhu-error">{errors.jenisMakanan.message}</p>}
          </div>

          <div>
            <label className="lhu-label">Berasal dari / wilker</label>
            <input
              type="text"
              list={WILKER_DATALIST_ID}
              placeholder="PT. Cardig Anugrah Sarana Catering"
              {...register('berasalDari')}
              className={`lhu-input ${errors.berasalDari ? 'is-error' : ''}`}
            />
            {errors.berasalDari && <p className="lhu-error">{errors.berasalDari.message}</p>}
          </div>

          <div>
            <label className="lhu-label">Titik pengambilan sampel</label>
            <input
              type="text"
              placeholder="Area Dapur / Catering"
              {...register('titikPengambilan')}
              className={`lhu-input ${errors.titikPengambilan ? 'is-error' : ''}`}
            />
            {errors.titikPengambilan && (
              <p className="lhu-error">{errors.titikPengambilan.message}</p>
            )}
          </div>

          <OfficerNameInput
            label="Diambil / dikirim oleh"
            placeholder="Nur Ashri M."
            value={watch('petugas')}
            registration={register('petugas')}
            suggestions={officerHistory}
            onSelect={(name) =>
              setValue('petugas', name, { shouldValidate: true, shouldDirty: true })
            }
            onRemoveSuggestion={onRemoveOfficer}
            error={errors.petugas?.message}
          />

          <div>
            <label className="lhu-label">Diterima tanggal</label>
            <input
              type="date"
              {...register('diterimaTanggalIso')}
              className={`lhu-input ${errors.diterimaTanggalIso ? 'is-error' : ''}`}
            />
            {errors.diterimaTanggalIso && (
              <p className="lhu-error">{errors.diterimaTanggalIso.message}</p>
            )}
          </div>
        </div>
      </fieldset>

      <fieldset className="lhu-fieldset">
        <legend className="lhu-legend">
          <span>
            Parameter pengujian{' '}
            <span className="font-normal text-[var(--mute)]">({parameters.length})</span>
          </span>
          <span className="flex items-center gap-3 text-[12.5px] font-semibold">
            <button
              type="button"
              onClick={handleAddParam}
              className="border-0 bg-transparent p-0 text-[var(--brand)] hover:underline cursor-pointer"
            >
              + Tambah parameter
            </button>
            <button
              type="button"
              onClick={() => updateParameters(createDefaultKimiaMakananParameters())}
              className="border-0 bg-transparent p-0 font-medium text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
              title="Kembalikan ke parameter bawaan Kimia Makanan"
            >
              Reset default
            </button>
          </span>
        </legend>

        <div className="space-y-3">
          {parameters.map((param, idx) => {
            const status = evaluateValueAgainstLimit(param.result, param.maxLimit);
            const rowErr = errors.parameters?.[idx];

            return (
              <div
                key={param.id}
                className="rounded-[10px] border border-[var(--line)] bg-[var(--bg)]/50 p-3"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[var(--ink)]">
                    Parameter #{idx + 1}
                  </span>
                  <div className="flex items-center gap-2">
                    {status !== 'neutral' && (
                      <span className={`lhu-badge ${status === 'pass' ? 'ok' : 'bad'}`}>
                        {status === 'pass' ? 'Sesuai' : 'Melebihi'}
                      </span>
                    )}
                    {parameters.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteParam(idx)}
                        className="border-0 bg-transparent p-0 text-[var(--mute)] hover:text-[var(--bad-ink)] cursor-pointer"
                        title="Hapus parameter"
                        aria-label={`Hapus parameter ${idx + 1}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="lhu-label">Parameter yang diperiksa</label>
                    <input
                      type="text"
                      value={param.name}
                      onChange={(e) => handleUpdateParam(idx, { name: e.target.value })}
                      placeholder="Formalin"
                      className={`lhu-input lhu-input-sm ${rowErr?.name ? 'is-error' : ''}`}
                    />
                    {rowErr?.name && <p className="lhu-error">{rowErr.name.message}</p>}
                  </div>

                  <div>
                    <label className="lhu-label">Metode pengujian</label>
                    <input
                      type="text"
                      value={param.method}
                      onChange={(e) => handleUpdateParam(idx, { method: e.target.value })}
                      placeholder="Colorimetri With Test Strip"
                      className={`lhu-input lhu-input-sm ${rowErr?.method ? 'is-error' : ''}`}
                    />
                    {rowErr?.method && <p className="lhu-error">{rowErr.method.message}</p>}
                  </div>

                  <div>
                    <label className="lhu-label">Kadar yang diperbolehkan</label>
                    <input
                      type="text"
                      value={param.maxLimit}
                      onChange={(e) => handleUpdateParam(idx, { maxLimit: e.target.value })}
                      placeholder="Negatif/(-)"
                      className={`lhu-input lhu-input-sm ${rowErr?.maxLimit ? 'is-error' : ''}`}
                    />
                    {rowErr?.maxLimit && <p className="lhu-error">{rowErr.maxLimit.message}</p>}
                  </div>

                  <div>
                    <label className="lhu-label">Hasil pengujian</label>
                    <input
                      type="text"
                      value={param.result}
                      onChange={(e) => handleUpdateParam(idx, { result: e.target.value })}
                      placeholder="Negatif/(-)"
                      className={`lhu-input lhu-input-sm ${rowErr?.result ? 'is-error' : ''}`}
                    />
                    {rowErr?.result && <p className="lhu-error">{rowErr.result.message}</p>}
                  </div>
                </div>

                <div className="lhu-chips mt-2">
                  <button
                    type="button"
                    className="lhu-chip"
                    onClick={() => handleUpdateParam(idx, { result: 'Negatif/(-)' })}
                  >
                    Negatif/(-)
                  </button>
                  <button
                    type="button"
                    className="lhu-chip"
                    onClick={() => handleUpdateParam(idx, { result: 'Positif/(+)' })}
                  >
                    Positif/(+)
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="lhu-fieldset">
        <legend className="lhu-legend">
          <span>Dasar peraturan baku mutu</span>
          <button
            type="button"
            onClick={() =>
              setValue(
                'peraturanBakuMutu',
                TEMPLATE_TEXT.kimiaMakanan.defaultPeraturanBakuMutu,
                { shouldValidate: true, shouldDirty: true },
              )
            }
            className="border-0 bg-transparent p-0 text-[12px] font-medium text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
            title="Kembalikan teks peraturan Baku Mutu ke bawaan"
          >
            Reset bawaan
          </button>
        </legend>

        <div>
          <label className="lhu-label">Judul peraturan baku mutu (di atas tabel)</label>
          <textarea
            rows={2}
            {...register('peraturanBakuMutu')}
            className={`lhu-input min-h-[58px] resize-y ${errors.peraturanBakuMutu ? 'is-error' : ''}`}
          />
          {errors.peraturanBakuMutu && (
            <p className="lhu-error">{errors.peraturanBakuMutu.message}</p>
          )}
        </div>
      </fieldset>

      <SignatureSection register={register} watch={watch} errors={errors} />
    </div>
  );
}
