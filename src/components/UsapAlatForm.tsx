import type { UseFormReturn } from 'react-hook-form';
import { TEMPLATE_TEXT, UTENSIL_SUGGESTIONS } from '../constants/templates';
import type { UsapAlatFormData } from '../types/lhu';
import { evaluateMicrobiologyLimit, formatResultWithUnit } from '../utils/formatters';
import {
  LetterNumberSection,
  RegulationFieldsSection,
  SignatureSection,
  WILKER_DATALIST_ID,
} from './CommonFieldsSection';
import { OfficerNameInput } from './OfficerNameInput';

interface UsapAlatFormProps {
  form: UseFormReturn<UsapAlatFormData>;
  officerHistory: string[];
  onRemoveOfficer: (name: string) => void;
}

export function UsapAlatForm({ form, officerHistory, onRemoveOfficer }: UsapAlatFormProps) {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = form;

  const koloniStatus = evaluateMicrobiologyLimit(watch('jumlahKoloni'));

  return (
    <div>
      <LetterNumberSection register={register} errors={errors} />

      <fieldset className="lhu-fieldset">
        <legend className="lhu-legend">Informasi sampel usap alat makan</legend>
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
            label="Petugas"
            placeholder="Nur Ashri M., SKM"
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
        <legend className="lhu-legend">Hasil pengujian usap alat (CFU/cm²)</legend>

        <div className="space-y-3">
          <div>
            <label className="lhu-label">Jenis alat makan</label>
            <input
              type="text"
              placeholder="Sendok"
              {...register('jenisAlat')}
              className={`lhu-input ${errors.jenisAlat ? 'is-error' : ''}`}
            />
            <div className="lhu-chips">
              {UTENSIL_SUGGESTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="lhu-chip"
                  onClick={() => setValue('jenisAlat', item, { shouldValidate: true })}
                >
                  {item}
                </button>
              ))}
            </div>
            {errors.jenisAlat && <p className="lhu-error">{errors.jenisAlat.message}</p>}
          </div>

          <div>
            <label className="lhu-label">Titik pengambilan sampel</label>
            <textarea
              rows={2}
              placeholder="Kantin Ibu Kokom (PT Pelindo Non Peti Kemas)"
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-[5px] flex items-center justify-between gap-1">
                <label className="text-[12.5px] font-medium text-[var(--mute)]">
                  Jumlah koloni/cm²
                </label>
                {koloniStatus !== 'neutral' && (
                  <span className={`lhu-badge ${koloniStatus === 'pass' ? 'ok' : 'bad'}`}>
                    {koloniStatus === 'pass' ? 'Sesuai' : 'Melebihi'}
                  </span>
                )}
              </div>
              <input
                type="text"
                placeholder="<1,1 CFU/cm2"
                {...register('jumlahKoloni', {
                  onBlur: (e) =>
                    setValue('jumlahKoloni', formatResultWithUnit(e.target.value, 'CFU/cm2'), {
                      shouldValidate: true,
                    }),
                })}
                className={`lhu-input ${errors.jumlahKoloni ? 'is-error' : ''}`}
              />
              {errors.jumlahKoloni && (
                <p className="lhu-error">{errors.jumlahKoloni.message}</p>
              )}
            </div>

            <div>
              <label className="lhu-label">Baku mutu</label>
              <input
                type="text"
                {...register('bakuMutu')}
                className={`lhu-input ${errors.bakuMutu ? 'is-error' : ''}`}
              />
              {errors.bakuMutu && <p className="lhu-error">{errors.bakuMutu.message}</p>}
            </div>
          </div>

          <div className="lhu-chips">
            <button
              type="button"
              className="lhu-chip"
              onClick={() => setValue('jumlahKoloni', '<1,1 CFU/cm2', { shouldValidate: true })}
            >
              &lt;1,1 CFU/cm2
            </button>
            <button
              type="button"
              className="lhu-chip"
              onClick={() => setValue('jumlahKoloni', '>300 CFU/cm2', { shouldValidate: true })}
            >
              &gt;300 CFU/cm2
            </button>
          </div>
        </div>
      </fieldset>

      <RegulationFieldsSection
        register={register}
        errors={errors}
        hasEnglishMethod
        onResetDefaults={() => {
          setValue('peraturanBakuMutu', TEMPLATE_TEXT.usapAlat.bakuMutuHeader, {
            shouldValidate: true,
            shouldDirty: true,
          });
          setValue('metodePengujian', TEMPLATE_TEXT.usapAlat.defaultMetodePengujian, {
            shouldValidate: true,
            shouldDirty: true,
          });
          setValue('metodePengujianEn', TEMPLATE_TEXT.usapAlat.defaultMetodePengujianEn, {
            shouldValidate: true,
            shouldDirty: true,
          });
        }}
      />

      <SignatureSection register={register} watch={watch} errors={errors} />
    </div>
  );
}
