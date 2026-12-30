import { useEffect, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { ChevronDown, Trash2 } from 'lucide-react';
import { createDefaultChemicalGroups, TEMPLATE_TEXT } from '../constants/templates';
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
import { OfficerNameInput } from './OfficerNameInput';

interface KimiaAirFormProps {
  form: UseFormReturn<KimiaAirFormData>;
  officerHistory: string[];
  onRemoveOfficer: (name: string) => void;
  defaultGroupsFactory?: () => ChemicalGroup[];
  defaultResetTooltip?: string;
}

function makeUid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function formatLimitHint(param: ChemicalParameter): string {
  const limit = param.maxLimit.trim();
  const unit = param.unit.trim();
  const showUnit = unit && unit !== '-' && unit !== '--' && !limit.includes(unit);
  if (limit && showUnit) return `${limit} ${unit}`;
  if (limit) return limit;
  return showUnit ? unit : '';
}

export function KimiaAirForm({
  form,
  officerHistory,
  onRemoveOfficer,
  defaultGroupsFactory = createDefaultChemicalGroups,
  defaultResetTooltip = 'Kembalikan ke daftar parameter default Permenkes',
}: KimiaAirFormProps) {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = form;

  const groups = watch('groups');
  const kesimpulanManualOverride = watch('kesimpulanManualOverride');

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [editingGroups, setEditingGroups] = useState<Record<string, boolean>>({});

  const autoConclusion = buildAutoConclusion(groups);

  useEffect(() => {
    if (!kesimpulanManualOverride) {
      setValue('kesimpulan', autoConclusion.text, { shouldDirty: false });
    }
  }, [autoConclusion.text, kesimpulanManualOverride, setValue]);

  const updateGroups = (next: ChemicalGroup[]) => {
    setValue('groups', next, { shouldValidate: true, shouldDirty: true });
  };

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const toggleEditGroup = (groupId: string) => {
    setEditingGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const handleAddGroup = () => {
    const groupId = makeUid('grp');
    const newGroup: ChemicalGroup = {
      id: groupId,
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
    setOpenGroups((prev) => ({ ...prev, [groupId]: true }));
    setEditingGroups((prev) => ({ ...prev, [groupId]: true }));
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
    const targetGroup = groups[groupIdx];
    if (!targetGroup) return;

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
    setOpenGroups((prev) => ({ ...prev, [targetGroup.id]: true }));
    setEditingGroups((prev) => ({ ...prev, [targetGroup.id]: true }));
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
    const defaults = defaultGroupsFactory();
    updateGroups(defaults);
    setValue('kesimpulanManualOverride', false);
    setOpenGroups({});
    setEditingGroups({});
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

          <OfficerNameInput
            label="Petugas"
            placeholder="M. Amnurokhim M., SKM"
            value={watch('petugas')}
            registration={register('petugas')}
            suggestions={officerHistory}
            onSelect={(name) => setValue('petugas', name, { shouldValidate: true, shouldDirty: true })}
            onRemoveSuggestion={onRemoveOfficer}
            error={errors.petugas?.message}
          />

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

          <div className="sm:col-span-2">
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
        </div>
      </fieldset>

      <fieldset className="lhu-fieldset">
        <legend className="lhu-legend">
          <span>Dasar peraturan</span>
          <button
            type="button"
            onClick={() =>
              setValue('peraturanSubjudul', TEMPLATE_TEXT.kimiaAir.defaultPeraturanSubjudul, {
                shouldValidate: true,
                shouldDirty: true,
              })
            }
            className="border-0 bg-transparent p-0 text-[12px] font-medium text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
            title="Kembalikan teks dasar peraturan ke bawaan"
          >
            Reset bawaan
          </button>
        </legend>
        <div>
          <label className="lhu-label">Subjudul daftar persyaratan kualitas air</label>
          <textarea
            rows={2}
            {...register('peraturanSubjudul')}
            className={`lhu-input min-h-[58px] resize-y ${errors.peraturanSubjudul ? 'is-error' : ''}`}
          />
          {errors.peraturanSubjudul && (
            <p className="lhu-error">{errors.peraturanSubjudul.message}</p>
          )}
        </div>
      </fieldset>

      <fieldset className="lhu-fieldset">
        <legend className="lhu-legend">
          <span>
            Parameter pengujian{' '}
            <span className="font-normal text-[var(--mute)]">({totalParamCount})</span>
          </span>
          <span className="flex items-center gap-3 text-[12.5px] font-semibold">
            <button
              type="button"
              onClick={handleAddGroup}
              className="border-0 bg-transparent p-0 text-[var(--brand)] hover:underline cursor-pointer"
            >
              + Grup
            </button>
            <button
              type="button"
              onClick={handleResetParameters}
              className="border-0 bg-transparent p-0 font-medium text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
              title={defaultResetTooltip}
            >
              Reset default
            </button>
          </span>
        </legend>

        {typeof errors.groups?.message === 'string' && (
          <p className="mb-3 rounded-lg bg-[var(--bad-bg)] px-3 py-2 text-xs text-[var(--bad-ink)]">
            {errors.groups.message}
          </p>
        )}

        <div className="space-y-2.5">
          {groups.map((group, groupIdx) => {
            const groupErrors = errors.groups?.[groupIdx];
            const hasAnyGroupError = Boolean(
              groupErrors?.title ||
                (Array.isArray(groupErrors?.parameters) &&
                  groupErrors.parameters.some((p) => p?.name || p?.result)),
            );
            const hasNameError = Boolean(
              groupErrors?.title ||
                (Array.isArray(groupErrors?.parameters) &&
                  groupErrors.parameters.some((p) => p?.name)),
            );

            const isOpen = Boolean(openGroups[group.id] || hasAnyGroupError);
            const isEditing = Boolean(editingGroups[group.id] || hasNameError);

            const filledCount = group.parameters.filter((p) => p.result.trim().length > 0).length;
            const failedCount = group.parameters.filter(
              (p) => evaluateChemicalParameter(p) === 'fail',
            ).length;

            return (
              <div
                key={group.id}
                className="overflow-hidden rounded-[10px] border border-[var(--line)] bg-[var(--panel)]"
              >
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-3 bg-[var(--bg)] px-3.5 py-2.5 text-left transition hover:bg-[var(--bg)]/80 cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <span className="text-[14px] font-semibold text-[var(--ink)]">
                      {group.title || 'Grup tanpa nama'}
                    </span>
                    <span className="ml-2 text-[12px] text-[var(--mute)]">
                      {filledCount}/{group.parameters.length} terisi
                    </span>
                    {failedCount > 0 && (
                      <span className="ml-2 text-[12px] font-semibold text-[var(--bad-ink)]">
                        · {failedCount} melebihi
                      </span>
                    )}
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[var(--mute)] transition-transform duration-150 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="border-t border-[var(--line)] p-3.5">
                    {!isEditing ? (
                      <>
                        {group.parameters.length === 0 ? (
                          <p className="py-2 text-xs text-[var(--mute)]">
                            Belum ada parameter di grup ini.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {group.parameters.map((param, paramIdx) => {
                              const state = evaluateChemicalParameter(param);
                              const paramErr = groupErrors?.parameters?.[paramIdx];
                              const hint = formatLimitHint(param);

                              return (
                                <div key={param.id}>
                                  <div className="mb-1 flex items-baseline justify-between gap-1.5">
                                    <label className="truncate text-[12.5px] font-medium text-[var(--ink)]">
                                      {paramIdx + 1}. {param.name || 'Parameter baru'}
                                    </label>
                                    {state !== 'neutral' && (
                                      <span
                                        className={`shrink-0 text-[11px] font-semibold ${
                                          state === 'pass'
                                            ? 'text-[var(--ok-ink)]'
                                            : 'text-[var(--bad-ink)]'
                                        }`}
                                      >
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
                                      placeholder={hint ? `Maks. ${hint}` : 'Isi hasil'}
                                      className={`lhu-input lhu-input-sm ${
                                        paramErr?.result || state === 'fail' ? 'is-error' : ''
                                      }`}
                                    />
                                  )}

                                  {hint && !paramErr?.result && (
                                    <p className="mt-1 text-[11px] text-[var(--mute)]">
                                      Baku mutu: {hint}
                                    </p>
                                  )}
                                  {paramErr?.result?.message && (
                                    <p className="lhu-error">{paramErr.result.message}</p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <div className="mt-3.5 flex items-center justify-between border-t border-[var(--line)] pt-2.5 text-[12px]">
                          <button
                            type="button"
                            onClick={() => handleAddParameter(groupIdx)}
                            className="border-0 bg-transparent p-0 font-semibold text-[var(--brand)] hover:underline cursor-pointer"
                          >
                            + Tambah parameter
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleEditGroup(group.id)}
                            className="border-0 bg-transparent p-0 font-medium text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
                          >
                            Edit daftar parameter
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-end gap-2">
                          <div className="flex-1">
                            <label className="lhu-label">Nama grup</label>
                            <input
                              type="text"
                              value={group.title}
                              onChange={(e) => handleRenameGroup(groupIdx, e.target.value)}
                              placeholder="Nama grup"
                              className="lhu-input lhu-input-sm"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteGroup(groupIdx)}
                            className="lhu-btn py-1.5 text-[12px] text-[var(--bad-ink)]"
                            title="Hapus grup ini"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Hapus grup
                          </button>
                        </div>

                        <div className="divide-y divide-[var(--line)] rounded-lg border border-[var(--line)] bg-[var(--bg)]/50">
                          {group.parameters.map((param, paramIdx) => {
                            const paramErr = groupErrors?.parameters?.[paramIdx];
                            return (
                              <div key={param.id} className="space-y-2 p-2.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[12px] font-semibold text-[var(--mute)]">
                                    Parameter #{paramIdx + 1}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteParameter(groupIdx, paramIdx)}
                                    className="border-0 bg-transparent p-0 text-[12px] font-medium text-[var(--bad-ink)] hover:underline cursor-pointer"
                                  >
                                    Hapus
                                  </button>
                                </div>

                                <div>
                                  <label className="lhu-label">Nama parameter</label>
                                  <input
                                    type="text"
                                    value={param.name}
                                    onChange={(e) =>
                                      handleUpdateParameter(groupIdx, paramIdx, {
                                        name: e.target.value,
                                      })
                                    }
                                    placeholder="Nama parameter"
                                    className={`lhu-input lhu-input-sm ${
                                      paramErr?.name ? 'is-error' : ''
                                    }`}
                                  />
                                  {paramErr?.name?.message && (
                                    <p className="lhu-error">{paramErr.name.message}</p>
                                  )}
                                </div>

                                <div className="grid grid-cols-2 gap-2">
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
                          })}
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <button
                            type="button"
                            onClick={() => handleAddParameter(groupIdx)}
                            className="border-0 bg-transparent p-0 text-[12.5px] font-semibold text-[var(--brand)] hover:underline cursor-pointer"
                          >
                            + Tambah parameter
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleEditGroup(group.id)}
                            className="lhu-btn lhu-btn-primary py-1.5 text-[12.5px]"
                          >
                            Selesai
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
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
            rows={2}
            {...register('kesimpulan', {
              onChange: () => setValue('kesimpulanManualOverride', true),
            })}
            className={`lhu-input min-h-[64px] resize-y ${errors.kesimpulan ? 'is-error' : ''}`}
          />
          {errors.kesimpulan && <p className="lhu-error">{errors.kesimpulan.message}</p>}
        </div>
      </fieldset>

      <SignatureSection register={register} watch={watch} errors={errors} />
    </div>
  );
}
