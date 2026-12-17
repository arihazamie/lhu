import { useEffect } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { FolderPlus, Plus, RotateCcw, X } from 'lucide-react';
import { createDefaultChemicalGroups } from '../constants/templates';
import type { ChemicalGroup, ChemicalParameter, KimiaAirFormData } from '../types/lhu';
import {
  buildAutoConclusion,
  evaluateChemicalParameter,
  normalizeDecimalComma,
} from '../utils/formatters';
import {
  LetterNumberSection,
  SignatureSection,
  WILKER_DATALIST_ID,
} from './CommonFieldsSection';

interface KimiaAirFormProps {
  form: UseFormReturn<KimiaAirFormData>;
}

function makeUid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function KimiaAirForm({ form }: KimiaAirFormProps) {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = form;

  const groups = watch('groups');
  const ambientTempC = watch('ambientTempC');
  const kesimpulanManualOverride = watch('kesimpulanManualOverride');

  const autoConclusion = buildAutoConclusion(groups, ambientTempC);

  useEffect(() => {
    if (!kesimpulanManualOverride) {
      setValue('kesimpulan', autoConclusion.text, { shouldDirty: false });
    }
  }, [autoConclusion.text, kesimpulanManualOverride, setValue]);

  const updateGroups = (next: ChemicalGroup[]) => {
    setValue('groups', next, { shouldValidate: true, shouldDirty: true });
  };

  const handleAddGroup = () => {
    const newGroup: ChemicalGroup = {
      id: makeUid('grp'),
      title: 'Grup baru',
      parameters: [
        {
          id: makeUid('param'),
          name: '',
          unit: 'mg/L',
          maxLimit: '',
          method: '',
          result: '',
          note: '',
        },
      ],
    };
    updateGroups([...groups, newGroup]);
  };

  const handleRenameGroup = (groupIdx: number, title: string) => {
    const next = groups.map((g, i) => (i === groupIdx ? { ...g, title } : g));
    updateGroups(next);
  };

  const handleDeleteGroup = (groupIdx: number) => {
    const next = groups.filter((_, i) => i !== groupIdx);
    updateGroups(next);
  };

  const handleAddParameter = (groupIdx: number) => {
    const newParam: ChemicalParameter = {
      id: makeUid('param'),
      name: '',
      unit: 'mg/L',
      maxLimit: '',
      method: '',
      result: '',
      note: '',
    };
    const next = groups.map((g, i) =>
      i === groupIdx ? { ...g, parameters: [...g.parameters, newParam] } : g,
    );
    updateGroups(next);
  };

  const handleUpdateParameter = (
    groupIdx: number,
    paramIdx: number,
    patch: Partial<ChemicalParameter>,
  ) => {
    const next = groups.map((g, gi) =>
      gi !== groupIdx
        ? g
        : {
            ...g,
            parameters: g.parameters.map((p, pi) => (pi === paramIdx ? { ...p, ...patch } : p)),
          },
    );
    updateGroups(next);
  };

  const handleDeleteParameter = (groupIdx: number, paramIdx: number) => {
    const next = groups.map((g, gi) =>
      gi !== groupIdx
        ? g
        : { ...g, parameters: g.parameters.filter((_, pi) => pi !== paramIdx) },
    );
    updateGroups(next);
  };

  const handleResetParameters = () => {
    updateGroups(createDefaultChemicalGroups());
    setValue('kesimpulanManualOverride', false);
  };

  const totalParamCount = groups.reduce((acc, g) => acc + g.parameters.length, 0);

  return (
    <div>
      <LetterNumberSection register={register} errors={errors} />

      <fieldset className="lhu-fieldset">
        <legend className="lhu-legend">Informasi sampel air</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="lhu-label">Jenis air</label>
            <input
              type="text"
              placeholder="Air Minum"
              {...register('jenisAir')}
              className={`lhu-input ${errors.jenisAir ? 'is-error' : ''}`}
            />
            {errors.jenisAir && <p className="lhu-error">{errors.jenisAir.message}</p>}
          </div>

          <div>
            <label className="lhu-label">Berasal dari / wilker</label>
            <input
              type="text"
              list={WILKER_DATALIST_ID}
              placeholder="Pilih atau ketik"
              {...register('berasalDari')}
              className={`lhu-input ${errors.berasalDari ? 'is-error' : ''}`}
            />
            {errors.berasalDari && <p className="lhu-error">{errors.berasalDari.message}</p>}
          </div>

          <div>
            <label className="lhu-label">Petugas</label>
            <input
              type="text"
              placeholder="M. Amnurokhim M., SKM"
              {...register('petugas')}
              className={`lhu-input ${errors.petugas ? 'is-error' : ''}`}
            />
            {errors.petugas && <p className="lhu-error">{errors.petugas.message}</p>}
          </div>

          <div>
            <label className="lhu-label">Diambil / diterima tanggal</label>
            <input
              type="date"
              {...register('diambilDiterimaTanggalIso')}
              className={`lhu-input ${errors.diambilDiterimaTanggalIso ? 'is-error' : ''}`}
            />
            {errors.diambilDiterimaTanggalIso && (
              <p className="lhu-error">{errors.diambilDiterimaTanggalIso.message}</p>
            )}
          </div>

          <div>
            <label className="lhu-label">Lokasi pengambilan</label>
            <input
              type="text"
              placeholder="Hidran 1 / Hidran Air"
              {...register('lokasiPengambilan')}
              className={`lhu-input ${errors.lokasiPengambilan ? 'is-error' : ''}`}
            />
            {errors.lokasiPengambilan && (
              <p className="lhu-error">{errors.lokasiPengambilan.message}</p>
            )}
          </div>

          <div>
            <label
              className="lhu-label"
              title="Opsional: pembanding otomatis untuk parameter Suhu (±3,0 °C)"
            >
              Suhu udara (°C) <em>(pembanding)</em>
            </label>
            <input
              type="text"
              inputMode="decimal"
              placeholder="28"
              {...register('ambientTempC')}
              className="lhu-input"
            />
          </div>
        </div>
      </fieldset>

      <fieldset className="lhu-fieldset">
        <legend className="lhu-legend">
          <span>
            Parameter pengujian{' '}
            <span className="font-normal text-[var(--mute)]">({totalParamCount})</span>
          </span>
        </legend>

        <div className="mb-3.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleAddGroup}
            className="lhu-btn lhu-btn-soft py-1.5 text-[12.5px]"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            Tambah grup
          </button>
          <button
            type="button"
            onClick={handleResetParameters}
            className="lhu-btn py-1.5 text-[12.5px]"
            title="Kembalikan ke 2 grup / 14 parameter default Permenkes"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Kembalikan default
          </button>
        </div>

        {typeof errors.groups?.message === 'string' && (
          <p className="mb-3 rounded-lg bg-[var(--bad-bg)] px-3 py-2 text-xs text-[var(--bad-ink)]">
            {errors.groups.message}
          </p>
        )}

        <div className="space-y-3.5">
          {groups.map((group, groupIdx) => (
            <div
              key={group.id}
              className="overflow-hidden rounded-[10px] border border-[var(--line)] bg-[var(--panel)]"
            >
              <div className="flex items-center gap-2 border-b border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5">
                <input
                  type="text"
                  aria-label="Nama grup"
                  value={group.title}
                  onChange={(e) => handleRenameGroup(groupIdx, e.target.value)}
                  placeholder="Nama grup parameter"
                  className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 text-[13.5px] font-semibold text-[var(--ink)] outline-none hover:border-[var(--line)] focus:border-[var(--brand)] focus:bg-[var(--field)]"
                />
                <button
                  type="button"
                  onClick={() => handleAddParameter(groupIdx)}
                  className="lhu-btn lhu-btn-soft shrink-0 px-2.5 py-1 text-[12px]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Parameter
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteGroup(groupIdx)}
                  aria-label="Hapus grup"
                  title="Hapus grup ini"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--mute)] transition hover:bg-[var(--bad-bg)] hover:text-[var(--bad-ink)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="divide-y divide-[var(--line)]">
                {group.parameters.length === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-[var(--mute)]">
                    Belum ada parameter. Klik &ldquo;+ Parameter&rdquo; atau hapus grup ini.
                  </p>
                ) : (
                  group.parameters.map((param, paramIdx) => {
                    const state = evaluateChemicalParameter(param, ambientTempC);
                    const paramErr = errors.groups?.[groupIdx]?.parameters?.[paramIdx];

                    return (
                      <div key={param.id} className="space-y-2.5 p-3">
                        <div className="flex items-end gap-2">
                          <span className="w-5 shrink-0 pb-2 text-[12.5px] font-medium text-[var(--mute)]">
                            {paramIdx + 1}.
                          </span>
                          <div className="min-w-0 flex-1">
                            <label className="lhu-label">Parameter</label>
                            <input
                              type="text"
                              value={param.name}
                              onChange={(e) =>
                                handleUpdateParameter(groupIdx, paramIdx, {
                                  name: e.target.value,
                                })
                              }
                              placeholder="Nama parameter"
                              className={`lhu-input lhu-input-sm ${paramErr?.name ? 'is-error' : ''}`}
                            />
                            {paramErr?.name?.message && (
                              <p className="lhu-error">{paramErr.name.message}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteParameter(groupIdx, paramIdx)}
                            aria-label="Hapus parameter"
                            title="Hapus parameter"
                            className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg text-[var(--mute)] transition hover:bg-[var(--bad-bg)] hover:text-[var(--bad-ink)] cursor-pointer"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <div>
                            <label className="lhu-label">Satuan</label>
                            <input
                              type="text"
                              value={param.unit}
                              onChange={(e) =>
                                handleUpdateParameter(groupIdx, paramIdx, {
                                  unit: e.target.value,
                                })
                              }
                              className="lhu-input lhu-input-sm"
                            />
                          </div>

                          <div>
                            <label className="lhu-label">Kadar maks.</label>
                            <input
                              type="text"
                              value={param.maxLimit}
                              onChange={(e) =>
                                handleUpdateParameter(groupIdx, paramIdx, {
                                  maxLimit: e.target.value,
                                })
                              }
                              className="lhu-input lhu-input-sm"
                            />
                          </div>

                          <div>
                            <div className="mb-[5px] flex items-center justify-between gap-1">
                              <label className="text-[12.5px] font-medium text-[var(--mute)]">
                                Hasil uji
                              </label>
                              {state !== 'neutral' && (
                                <span className={`lhu-badge ${state === 'pass' ? 'ok' : 'bad'}`}>
                                  {state === 'pass' ? 'Sesuai' : 'Melebihi'}
                                </span>
                              )}
                            </div>

                            {param.inputType === 'select_bau' ? (
                              <select
                                value={param.result}
                                onChange={(e) =>
                                  handleUpdateParameter(groupIdx, paramIdx, {
                                    result: e.target.value,
                                  })
                                }
                                className="lhu-input lhu-input-sm"
                              >
                                <option value="Tidak berbau">Tidak berbau</option>
                                <option value="Berbau">Berbau</option>
                              </select>
                            ) : param.inputType === 'select_rasa' ? (
                              <select
                                value={param.result}
                                onChange={(e) =>
                                  handleUpdateParameter(groupIdx, paramIdx, {
                                    result: e.target.value,
                                  })
                                }
                                className="lhu-input lhu-input-sm"
                              >
                                <option value="Tidak berasa">Tidak berasa</option>
                                <option value="Berasa">Berasa</option>
                              </select>
                            ) : (
                              <input
                                type="text"
                                value={param.result}
                                onChange={(e) =>
                                  handleUpdateParameter(groupIdx, paramIdx, {
                                    result: e.target.value,
                                  })
                                }
                                onBlur={(e) =>
                                  handleUpdateParameter(groupIdx, paramIdx, {
                                    result: normalizeDecimalComma(e.target.value),
                                  })
                                }
                                placeholder="Isi hasil"
                                className={`lhu-input lhu-input-sm ${
                                  paramErr?.result || state === 'fail' ? 'is-error' : ''
                                }`}
                              />
                            )}
                            {paramErr?.result?.message && (
                              <p className="lhu-error">{paramErr.result.message}</p>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div>
                            <label className="lhu-label">Metode pengujian</label>
                            <input
                              type="text"
                              value={param.method.replace(/\n/g, ' / ')}
                              onChange={(e) =>
                                handleUpdateParameter(groupIdx, paramIdx, {
                                  method: e.target.value.replace(/\s*\/\s*/g, '\n'),
                                })
                              }
                              placeholder="SNI-06-6989.11-2004"
                              className="lhu-input lhu-input-sm"
                            />
                          </div>

                          <div>
                            <label className="lhu-label">
                              Keterangan <em>(opsional)</em>
                            </label>
                            <input
                              type="text"
                              value={param.note}
                              onChange={(e) =>
                                handleUpdateParameter(groupIdx, paramIdx, {
                                  note: e.target.value,
                                })
                              }
                              placeholder="Opsional"
                              className="lhu-input lhu-input-sm"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4">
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
            rows={3}
            {...register('kesimpulan', {
              onChange: () => setValue('kesimpulanManualOverride', true),
            })}
            className={`lhu-input min-h-[72px] resize-y ${errors.kesimpulan ? 'is-error' : ''}`}
          />
          {errors.kesimpulan && <p className="lhu-error">{errors.kesimpulan.message}</p>}
        </div>
      </fieldset>

      <SignatureSection register={register} watch={watch} errors={errors} />
    </div>
  );
}
