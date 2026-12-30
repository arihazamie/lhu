import type { UseFormReturn } from 'react-hook-form';
import { TEMPLATE_TEXT } from '../constants/templates';
import type { AirMinumFormData } from '../types/lhu';
import { evaluateMicrobiologyZero, formatResultWithUnit } from '../utils/formatters';
import {
  LetterNumberSection,
  RegulationFieldsSection,
  SignatureSection,
  WILKER_DATALIST_ID,
} from './CommonFieldsSection';
import { OfficerNameInput } from './OfficerNameInput';

interface AirMinumFormProps {
  form: UseFormReturn<AirMinumFormData>;
  officerHistory: string[];
  onRemoveOfficer: (name: string) => void;
}

export function AirMinumForm({ form, officerHistory, onRemoveOfficer }: AirMinumFormProps) {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = form;

  const coliformStatus = evaluateMicrobiologyZero(watch('totalColiform'));
  const ecoliStatus = evaluateMicrobiologyZero(watch('escherichiaColi'));

  return (
    <div>
      <LetterNumberSection register={register} errors={errors} />

      <fieldset className="lhu-fieldset">
        <legend className="lhu-legend">Informasi sampel</legend>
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
            label="Diambil / dikirim oleh"
            placeholder="Setiana, S.K.M"
            value={watch('petugas')}
            registration={register('petugas')}
            suggestions={officerHistory}
            onSelect={(name) => setValue('petugas', name, { shouldValidate: true, shouldDirty: true })}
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
          <span>Hasil pengujian mikrobiologi (CFU/ml)</span>
        </legend>

        <div className="space-y-3">
          <div>
            <label className="lhu-label">Titik pengambilan sampel</label>
            <textarea
              rows={2}
              placeholder="BBKK Tanjung Priok"
              {...register('titikPengambilan')}
              className={`lhu-input min-h-[64px] resize-y ${errors.titikPengambilan ? 'is-error' : ''}`}
            />
            {errors.titikPengambilan && (
              <p className="lhu-error">{errors.titikPengambilan.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="lhu-label">Diambil, tanggal</label>
              <input
                type="date"
                {...register('diambilTanggalIso')}
                className={`lhu-input ${errors.diambilTanggalIso ? 'is-error' : ''}`}
              />
              {errors.diambilTanggalIso && (
                <p className="lhu-error">{errors.diambilTanggalIso.message}</p>
              )}
            </div>

            <div>
              <label className="lhu-label">
                Diambil, jam <em>(opsional)</em>
              </label>
              <input
                type="text"
                placeholder="09.30"
                {...register('diambilJam')}
                className="lhu-input"
              />
            </div>

            <div>
              <label className="lhu-label">
                Diperiksa, tanggal <em>(opsional)</em>
              </label>
              <input
                type="date"
                {...register('diperiksaTanggalIso')}
                className="lhu-input"
              />
            </div>

            <div>
              <label className="lhu-label">
                Diperiksa, jam <em>(opsional)</em>
              </label>
              <input
                type="text"
                placeholder="13.00"
                {...register('diperiksaJam')}
                className="lhu-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <div className="mb-[5px] flex items-center justify-between gap-1">
                <label className="text-[12.5px] font-medium text-[var(--mute)]">
                  Total coliform
                </label>
                {coliformStatus !== 'neutral' && (
                  <span className={`lhu-badge ${coliformStatus === 'pass' ? 'ok' : 'bad'}`}>
                    {coliformStatus === 'pass' ? 'Sesuai' : 'Melebihi'}
                  </span>
                )}
              </div>
              <input
                type="text"
                placeholder="0 CFU/ml"
                {...register('totalColiform', {
                  onBlur: (e) =>
                    setValue('totalColiform', formatResultWithUnit(e.target.value, 'CFU/ml'), {
                      shouldValidate: true,
                    }),
                })}
                className={`lhu-input ${errors.totalColiform ? 'is-error' : ''}`}
              />
              {errors.totalColiform && (
                <p className="lhu-error">{errors.totalColiform.message}</p>
              )}
            </div>

            <div>
              <div className="mb-[5px] flex items-center justify-between gap-1">
                <label className="text-[12.5px] font-medium text-[var(--mute)]">E. coli</label>
                {ecoliStatus !== 'neutral' && (
                  <span className={`lhu-badge ${ecoliStatus === 'pass' ? 'ok' : 'bad'}`}>
                    {ecoliStatus === 'pass' ? 'Sesuai' : 'Melebihi'}
                  </span>
                )}
              </div>
              <input
                type="text"
                placeholder="0 CFU/ml"
                {...register('escherichiaColi', {
                  onBlur: (e) =>
                    setValue('escherichiaColi', formatResultWithUnit(e.target.value, 'CFU/ml'), {
                      shouldValidate: true,
                    }),
                })}
                className={`lhu-input ${errors.escherichiaColi ? 'is-error' : ''}`}
              />
              {errors.escherichiaColi && (
                <p className="lhu-error">{errors.escherichiaColi.message}</p>
              )}
            </div>

            <div>
              <label className="lhu-label">Baku mutu</label>
              <input
                type="text"
                placeholder="0 CFU/ml"
                {...register('bakuMutu', {
                  onBlur: (e) =>
                    setValue('bakuMutu', formatResultWithUnit(e.target.value, 'CFU/ml'), {
                      shouldValidate: true,
                    }),
                })}
                className={`lhu-input ${errors.bakuMutu ? 'is-error' : ''}`}
              />
              {errors.bakuMutu && <p className="lhu-error">{errors.bakuMutu.message}</p>}
            </div>
          </div>

          <div className="lhu-chips">
            <button
              type="button"
              className="lhu-chip"
              onClick={() => {
                setValue('totalColiform', '0 CFU/ml', { shouldValidate: true });
                setValue('escherichiaColi', '0 CFU/ml', { shouldValidate: true });
              }}
            >
              Isi keduanya 0 CFU/ml
            </button>
            <button
              type="button"
              className="lhu-chip"
              onClick={() => setValue('totalColiform', '0 CFU/ml', { shouldValidate: true })}
            >
              Coliform: 0 CFU/ml
            </button>
            <button
              type="button"
              className="lhu-chip"
              onClick={() => setValue('escherichiaColi', '0 CFU/ml', { shouldValidate: true })}
            >
              E. coli: 0 CFU/ml
            </button>
          </div>
        </div>
      </fieldset>

      <RegulationFieldsSection
        register={register}
        errors={errors}
        onResetDefaults={() => {
          setValue('peraturanBakuMutu', TEMPLATE_TEXT.airMinum.bakuMutuHeader, {
            shouldValidate: true,
            shouldDirty: true,
          });
          setValue('metodePengujian', TEMPLATE_TEXT.airMinum.defaultMetodePengujian, {
            shouldValidate: true,
            shouldDirty: true,
          });
        }}
      />

      <SignatureSection register={register} watch={watch} errors={errors} />
    </div>
  );
}
