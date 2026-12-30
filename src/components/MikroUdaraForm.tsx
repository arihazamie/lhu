import { useEffect } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { Trash2 } from 'lucide-react';
import {
  createDefaultMikroUdaraParameters,
  TEMPLATE_TEXT,
} from '../constants/templates';
import type { MikroUdaraFormData, MikroUdaraParameter } from '../types/lhu';
import {
  buildMikroUdaraConclusion,
  evaluateValueAgainstLimit,
  normalizeDecimalComma,
} from '../utils/formatters';
import {
  LetterNumberSection,
  SignatureSection,
  WILKER_DATALIST_ID,
} from './CommonFieldsSection';

interface MikroUdaraFormProps {
  form: UseFormReturn<MikroUdaraFormData>;
}

function makeParamId(): string {
  return `param-udara-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function MikroUdaraForm({ form }: MikroUdaraFormProps) {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = form;

  const parameters = watch('parameters');
  const kesimpulanManualOverride = watch('kesimpulanManualOverride');
  const autoConclusion = buildMikroUdaraConclusion(parameters);

  useEffect(() => {
    if (!kesimpulanManualOverride) {
      setValue('kesimpulan', autoConclusion.text, { shouldDirty: false });
    }
  }, [autoConclusion.text, kesimpulanManualOverride, setValue]);

  const updateParameters = (next: MikroUdaraParameter[]) => {
    setValue('parameters', next, { shouldValidate: true, shouldDirty: true });
  };

  const handleUpdateParam = (idx: number, patch: Partial<MikroUdaraParameter>) => {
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
        method: 'cfu/m³',
        bakuMutu: '< 700',
        result: '',
        note: '',
      },
    ]);
  };

  const handleDeleteParam = (idx: number) => {
    if (parameters.length <= 1) return;
    updateParameters(parameters.filter((_, i) => i !== idx));
  };

  const handleResetParameters = () => {
    setValue('groupTitle', TEMPLATE_TEXT.mikroUdara.defaultGroupTitle, {
      shouldValidate: true,
      shouldDirty: true,
    });
    updateParameters(createDefaultMikroUdaraParameters());
    setValue('kesimpulanManualOverride', false);
  };

  return (
    <div>
      <LetterNumberSection register={register} errors={errors} />

      <fieldset className="lhu-fieldset">
        <legend className="lhu-legend">Informasi sampling udara</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="lhu-label">Berasal dari / wilker</label>
            <input
              type="text"
              list={WILKER_DATALIST_ID}
              placeholder="Pelabuhan Tanjung Priok"
              {...register('berasalDari')}
              className={`lhu-input ${errors.berasalDari ? 'is-error' : ''}`}
            />
            {errors.berasalDari && <p className="lhu-error">{errors.berasalDari.message}</p>}
          </div>

          <div>
            <label className="lhu-label">Tanggal sampling</label>
            <input
              type="date"
              {...register('tanggalSamplingIso')}
              className={`lhu-input ${errors.tanggalSamplingIso ? 'is-error' : ''}`}
            />
            {errors.tanggalSamplingIso && (
              <p className="lhu-error">{errors.tanggalSamplingIso.message}</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label className="lhu-label">Lokasi sampling</label>
            <input
              type="text"
              placeholder="Masjid Al-Ikhlas PT. Pelindo"
              {...register('lokasiSampling')}
              className={`lhu-input ${errors.lokasiSampling ? 'is-error' : ''}`}
            />
            {errors.lokasiSampling && (
              <p className="lhu-error">{errors.lokasiSampling.message}</p>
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
              onClick={handleResetParameters}
              className="border-0 bg-transparent p-0 font-medium text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
              title="Kembalikan ke parameter bawaan Mikrobiologi Udara"
            >
              Reset default
            </button>
          </span>
        </legend>

        <div className="mb-3">
          <label className="lhu-label">Nama grup parameter</label>
          <input
            type="text"
            {...register('groupTitle')}
            className={`lhu-input ${errors.groupTitle ? 'is-error' : ''}`}
          />
          {errors.groupTitle && <p className="lhu-error">{errors.groupTitle.message}</p>}
        </div>

        <div className="space-y-3">
          {parameters.map((param, idx) => {
            const status = evaluateValueAgainstLimit(param.result, param.bakuMutu);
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
                    <label className="lhu-label">Parameter</label>
                    <input
                      type="text"
                      value={param.name}
                      onChange={(e) => handleUpdateParam(idx, { name: e.target.value })}
                      placeholder="Angka Kuman"
                      className={`lhu-input lhu-input-sm ${rowErr?.name ? 'is-error' : ''}`}
                    />
                    {rowErr?.name && <p className="lhu-error">{rowErr.name.message}</p>}
                  </div>

                  <div>
                    <label className="lhu-label">Metode / satuan</label>
                    <input
                      type="text"
                      value={param.method}
                      onChange={(e) => handleUpdateParam(idx, { method: e.target.value })}
                      placeholder="cfu/m³"
                      className={`lhu-input lhu-input-sm ${rowErr?.method ? 'is-error' : ''}`}
                    />
                    {rowErr?.method && <p className="lhu-error">{rowErr.method.message}</p>}
                  </div>

                  <div>
                    <label className="lhu-label">Baku mutu</label>
                    <input
                      type="text"
                      value={param.bakuMutu}
                      onChange={(e) => handleUpdateParam(idx, { bakuMutu: e.target.value })}
                      placeholder="< 700"
                      className={`lhu-input lhu-input-sm ${rowErr?.bakuMutu ? 'is-error' : ''}`}
                    />
                    {rowErr?.bakuMutu && <p className="lhu-error">{rowErr.bakuMutu.message}</p>}
                  </div>

                  <div>
                    <label className="lhu-label">Hasil</label>
                    <input
                      type="text"
                      value={param.result}
                      onChange={(e) => handleUpdateParam(idx, { result: e.target.value })}
                      onBlur={(e) =>
                        handleUpdateParam(idx, {
                          result: normalizeDecimalComma(e.target.value),
                        })
                      }
                      placeholder="260"
                      className={`lhu-input lhu-input-sm ${rowErr?.result ? 'is-error' : ''}`}
                    />
                    {rowErr?.result && <p className="lhu-error">{rowErr.result.message}</p>}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="lhu-label">
                      Keterangan <em>(opsional)</em>
                    </label>
                    <input
                      type="text"
                      value={param.note}
                      onChange={(e) => handleUpdateParam(idx, { note: e.target.value })}
                      placeholder="Opsional"
                      className="lhu-input lhu-input-sm"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="lhu-fieldset">
        <legend className="lhu-legend">
          <span>Dasar peraturan &amp; kesimpulan</span>
          <button
            type="button"
            onClick={() =>
              setValue(
                'peraturanBakuMutu',
                TEMPLATE_TEXT.mikroUdara.defaultBakuMutuRegulation,
                { shouldValidate: true, shouldDirty: true },
              )
            }
            className="border-0 bg-transparent p-0 text-[12px] font-medium text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
            title="Kembalikan teks peraturan Baku Mutu ke bawaan"
          >
            Reset bawaan
          </button>
        </legend>

        <div className="space-y-3">
          <div>
            <label className="lhu-label">Baku mutu (peraturan)</label>
            <textarea
              rows={2}
              {...register('peraturanBakuMutu')}
              className={`lhu-input min-h-[58px] resize-y ${errors.peraturanBakuMutu ? 'is-error' : ''}`}
            />
            {errors.peraturanBakuMutu && (
              <p className="lhu-error">{errors.peraturanBakuMutu.message}</p>
            )}
          </div>

          <div>
            <div className="mb-[5px] flex items-center justify-between gap-2">
              <label className="text-[12.5px] font-medium text-[var(--mute)]">Kesimpulan</label>
              <button
                type="button"
                onClick={() => {
                  setValue('kesimpulanManualOverride', false);
                  setValue('kesimpulan', autoConclusion.text, { shouldValidate: true });
                }}
                className="border-0 bg-transparent p-0 text-[12px] font-semibold text-[var(--brand)] hover:underline cursor-pointer"
              >
                Buat otomatis
              </button>
            </div>
            <textarea
              rows={2}
              {...register('kesimpulan', {
                onChange: () => setValue('kesimpulanManualOverride', true),
              })}
              className={`lhu-input min-h-[58px] resize-y ${errors.kesimpulan ? 'is-error' : ''}`}
            />
            {errors.kesimpulan && <p className="lhu-error">{errors.kesimpulan.message}</p>}
          </div>
        </div>
      </fieldset>

      <SignatureSection register={register} watch={watch} errors={errors} />
    </div>
  );
}
