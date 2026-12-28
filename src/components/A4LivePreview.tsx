import { useEffect, useRef, useState } from 'react';
import { Maximize2, Minus, Plus, Printer } from 'lucide-react';
import kopUrl from '../assets/kop-bbkk.png';
import { OFFICIAL_FOOTER, TEMPLATE_TEXT } from '../constants/templates';
import type { AnyLhuPayload, SignatureFields } from '../types/lhu';
import {
  formatIndonesianLongDate,
  formatLetterNumber,
  formatQuotedSampleCell,
  formatResultWithUnit,
  formatShortDateWithTime,
  getSignatureLines,
  normalizeDecimalComma,
} from '../utils/formatters';

interface A4LivePreviewProps {
  payload: AnyLhuPayload;
}

// A4 at 96 DPI: 794px x 1123px
const PAGE_WIDTH = 794;
const PAGE_MIN_HEIGHT = 1123;
const MIN_ZOOM = 0.4;
const MAX_ZOOM = 1.2;
const ZOOM_STEP = 0.08;

function SignatureBlockPreview({
  sig,
  compact = false,
}: {
  sig: SignatureFields;
  compact?: boolean;
}) {
  const { dateLine, roleLine, signatureSpace, nameLine } = getSignatureLines(sig);
  return (
    <div className={compact ? 'mt-3 flex justify-end' : 'mt-6 flex justify-end'}>
      <div
        className={`w-[46%] text-left leading-[1.3] ${compact ? 'text-[9.5pt]' : 'text-[10pt] leading-[1.35]'}`}
      >
        <div className="whitespace-pre">{dateLine}</div>
        <div className="-ml-[3pt]">{roleLine || '\u00A0'}</div>
        {signatureSpace ? (
          <div
            className={
              compact
                ? 'my-[43px] pl-[20pt] font-normal'
                : 'my-[56px] pl-[22pt] font-normal'
            }
          >
            {signatureSpace}
          </div>
        ) : (
          <div className={compact ? 'h-9' : 'h-12'} />
        )}
        <div className="-ml-[3pt]">{nameLine || '\u00A0'}</div>
      </div>
    </div>
  );
}

function MultilineText({ text, fallback = '' }: { text: string; fallback?: string }) {
  const content = text.trim() ? text : fallback;
  return (
    <>
      {content.split('\n').map((line, i) => (
        <span key={i}>
          {i > 0 && <br />}
          {line}
        </span>
      ))}
    </>
  );
}

export function A4LivePreview({ payload }: A4LivePreviewProps) {
  const [zoom, setZoom] = useState(0.72);
  const [paperHeight, setPaperHeight] = useState(PAGE_MIN_HEIGHT);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const paperRef = useRef<HTMLElement | null>(null);

  const isKimia = payload.type === 'kimia_air' || payload.type === 'fisika_air';
  const letterNumberText = formatLetterNumber(
    payload.data.letterNumber,
    isKimia ? 'title' : 'upper',
  );

  // Keep scaled wrapper height synced when Kimia Air grows beyond 1 page
  useEffect(() => {
    const el = paperRef.current;
    if (!el) return;

    const syncHeight = () => {
      const measured = el.offsetHeight;
      if (measured > 0) setPaperHeight(measured);
    };

    syncHeight();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(syncHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, [payload]);

  const adjustZoom = (delta: number) => {
    setZoom((prev) => {
      const next = Number((prev + delta).toFixed(2));
      return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next));
    });
  };

  const fitToWidth = () => {
    const container = scrollRef.current;
    if (!container) return;
    const availableWidth = Math.max(320, container.clientWidth - 48);
    const computed = Number((availableWidth / PAGE_WIDTH).toFixed(2));
    setZoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, computed)));
  };

  const estimatedPages = Math.max(1, Math.ceil((paperHeight - 24) / PAGE_MIN_HEIGHT));

  return (
    <div className="print-stage flex h-full flex-col bg-[var(--desk)]">
      <div className="no-print flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-[13px] text-[var(--mute)]">
        <div className="flex items-center gap-2">
          <span>Pratinjau langsung · kertas A4</span>
          {estimatedPages > 1 && (
            <span className="rounded-full bg-[var(--panel)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--ink)] border border-[var(--line)]">
              ~{estimatedPages} halaman
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => adjustZoom(-ZOOM_STEP)}
            disabled={zoom <= MIN_ZOOM}
            className="lhu-icon-btn h-[30px] w-[30px]"
            aria-label="Perkecil pratinjau"
            title="Perkecil"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <output className="min-w-[44px] text-center text-[13px] font-semibold text-[var(--ink)]">
            {Math.round(zoom * 100)}%
          </output>
          <button
            type="button"
            onClick={() => adjustZoom(ZOOM_STEP)}
            disabled={zoom >= MAX_ZOOM}
            className="lhu-icon-btn h-[30px] w-[30px]"
            aria-label="Perbesar pratinjau"
            title="Perbesar"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={fitToWidth}
            className="lhu-icon-btn h-[30px] w-[30px]"
            aria-label="Sesuaikan lebar layar"
            title="Sesuaikan lebar"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="lhu-icon-btn h-[30px] w-[30px]"
            aria-label="Cetak pratinjau"
            title="Cetak (Ctrl+P)"
          >
            <Printer className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="print-scroll flex-1 overflow-auto px-6 pt-1 pb-12">
        <div
          className="print-sheet-wrap mx-auto"
          style={{
            width: `${Math.round(PAGE_WIDTH * zoom)}px`,
            height: `${Math.ceil(paperHeight * zoom)}px`,
          }}
        >
          <article
            ref={paperRef}
            className="a4-preview-font print-paper relative flex flex-col justify-between bg-white text-black"
            style={{
              width: `${PAGE_WIDTH}px`,
              minHeight: `${PAGE_MIN_HEIGHT}px`,
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
              boxShadow: '0 1px 3px rgba(0,0,0,0.12), 0 12px 32px rgba(0,0,0,0.10)',
              backgroundImage: `url(${kopUrl})`,
              backgroundSize: `${Math.round(PAGE_WIDTH * 0.9)}px ${Math.round(PAGE_MIN_HEIGHT * 0.9)}px`,
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'top center',
              paddingTop: isKimia ? '162px' : '173px',
              paddingLeft: '113px', // 3cm official left margin
              paddingRight: '76px', // 2cm official right margin
              paddingBottom: '84px',
            }}
          >
            <div>
              {/* Title & Letter Number */}
              <div className="mt-[16px] text-center">
                <div
                  className={`font-bold underline decoration-1 underline-offset-2 ${
                    isKimia ? 'text-[12.5pt]' : 'text-[13.5pt]'
                  }`}
                >
                  LAPORAN HASIL UJI (<span className="italic">TEST REPORT</span>)
                  {!isKimia && '*'}
                </div>
                <div
                  className={`mt-0.5 mb-[16px] whitespace-pre ${
                    isKimia ? 'text-[10.5pt]' : 'text-[11pt]'
                  }`}
                >
                  {letterNumberText}
                </div>
              </div>

              {/* Body per template */}
              {payload.type === 'air_minum' && (
                <div className="mt-4 text-[10pt]">
                  <table className="w-full border-collapse leading-[1.35]">
                    <tbody>
                      <tr>
                        <td className="w-[45%] py-0.5">
                          Jenis Sampel (<span className="italic">Sample types</span>)
                        </td>
                        <td className="w-4 text-center">:</td>
                        <td>{payload.data.jenisSampel}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Berasal dari (<span className="italic">Derived from</span>)
                        </td>
                        <td className="text-center">:</td>
                        <td>{payload.data.berasalDari}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Diambil/dikirim oleh (<span className="italic">Taken/sent by</span>)
                        </td>
                        <td className="text-center">:</td>
                        <td>{payload.data.petugas}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Diterima tanggal (<span className="italic">Received on</span>)
                        </td>
                        <td className="text-center">:</td>
                        <td>{formatIndonesianLongDate(payload.data.diterimaTanggalIso)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Hasil uji sebagai berikut (
                          <span className="italic">Results as follow</span>)
                        </td>
                        <td className="text-center">:</td>
                        <td />
                      </tr>
                    </tbody>
                  </table>

                  <table className="mt-3 w-full border-collapse border border-black text-center text-[9.5pt]">
                    <thead>
                      <tr className="bg-[#f2f4f7]">
                        <th rowSpan={2} className="w-[21%] border border-black p-1.5 font-bold">
                          Titik Pengambilan Sampel
                          <div className="font-normal italic">(Sampling point)</div>
                        </th>
                        <th rowSpan={2} className="w-[21%] border border-black p-1.5 font-bold">
                          Diambil Tgl/Jam
                          <div className="font-normal italic">(Taken date/time)</div>
                          Diperiksa Tgl/Jam
                          <div className="font-normal italic">(Examined date/time)</div>
                        </th>
                        <th colSpan={2} className="w-[33%] border border-black p-1.5 font-bold">
                          Hasil Uji CFU/ml Sampel
                          <div className="font-normal italic">Test Results CFU/ml Sample</div>
                        </th>
                        <th
                          rowSpan={2}
                          className="w-[25%] border border-black p-1.5 text-[8.5pt] font-normal"
                        >
                          <div className="font-bold">
                            Baku Mutu (<span className="italic">Requirements</span>) :
                          </div>
                          {TEMPLATE_TEXT.airMinum.bakuMutuHeader}
                        </th>
                      </tr>
                      <tr className="bg-[#f2f4f7]">
                        <th className="border border-black p-1 font-bold">Total Coliform</th>
                        <th className="border border-black p-1 font-bold italic">
                          Escherichia coli
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-black p-2.5">
                          <MultilineText text={payload.data.titikPengambilan} />
                        </td>
                        <td className="border border-black p-2.5">
                          <MultilineText
                            text={[
                              formatShortDateWithTime(
                                payload.data.diambilTanggalIso,
                                payload.data.diambilJam,
                              ),
                              formatShortDateWithTime(
                                payload.data.diperiksaTanggalIso,
                                payload.data.diperiksaJam,
                              ),
                            ]
                              .filter(Boolean)
                              .join('\n')}
                          />
                        </td>
                        <td className="border border-black p-2.5">
                          {formatResultWithUnit(payload.data.totalColiform, 'CFU/ml')}
                        </td>
                        <td className="border border-black p-2.5">
                          {formatResultWithUnit(payload.data.escherichiaColi, 'CFU/ml')}
                        </td>
                        <td className="border border-black p-2.5">
                          {formatResultWithUnit(payload.data.bakuMutu, 'CFU/ml')}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <p className="mt-3 text-[10pt] leading-[1.35]">
                    {TEMPLATE_TEXT.airMinum.methodPrefix}
                    <span className="italic">{TEMPLATE_TEXT.airMinum.methodInfoEn}</span>
                    {TEMPLATE_TEXT.airMinum.methodMid}
                    <span className="italic">{TEMPLATE_TEXT.airMinum.methodTestEn}</span>
                    {TEMPLATE_TEXT.airMinum.methodBodyBeforeItalic}
                    <span className="italic">{TEMPLATE_TEXT.airMinum.methodItalic}</span>
                    {TEMPLATE_TEXT.airMinum.methodSuffix}
                  </p>
                  <p className="mt-2 text-[10pt] leading-[1.35]">
                    {TEMPLATE_TEXT.airMinum.noteId}
                    <br />
                    <span className="italic">{TEMPLATE_TEXT.airMinum.noteEn}</span>
                  </p>
                  <SignatureBlockPreview sig={payload.data.signature} />
                </div>
              )}

              {(payload.type === 'kimia_air' || payload.type === 'fisika_air') && (
                <div className="mt-1.5 text-[9pt]">
                  <table className="w-full border-collapse leading-[1.18]">
                    <tbody>
                      <tr>
                        <td className="w-[27%] py-[0.5px]">Jenis air</td>
                        <td className="w-4 text-center">:</td>
                        <td>{payload.data.jenisAir}</td>
                      </tr>
                      <tr>
                        <td className="py-[0.5px]">Berasal dari</td>
                        <td className="text-center">:</td>
                        <td>{payload.data.berasalDari}</td>
                      </tr>
                      <tr>
                        <td className="py-[0.5px]">Petugas</td>
                        <td className="text-center">:</td>
                        <td>{payload.data.petugas}</td>
                      </tr>
                      <tr>
                        <td className="py-[0.5px]">Diambil/diterima tgl.</td>
                        <td className="text-center">:</td>
                        <td>
                          {formatIndonesianLongDate(payload.data.diambilDiterimaTanggalIso)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[0.5px]">Lokasi pengambilan</td>
                        <td className="text-center">:</td>
                        <td>{payload.data.lokasiPengambilan}</td>
                      </tr>
                    </tbody>
                  </table>

                  <div className="mt-1.5 text-center font-bold leading-[1.18]">
                    <div className="text-[9pt]">{TEMPLATE_TEXT.kimiaAir.subtitleLine1}</div>
                    <div className="text-[8.5pt]">{TEMPLATE_TEXT.kimiaAir.subtitleLine2}</div>
                    <div className="text-[8.5pt]">{TEMPLATE_TEXT.kimiaAir.subtitleLine3}</div>
                  </div>

                  <table className="mt-1 w-full border-collapse border border-black text-[7.9pt] leading-[1.14]">
                    <thead>
                      <tr className="bg-[#f2f4f7] text-center font-bold">
                        <th className="w-[5%] border border-black px-1 py-0.5">No.</th>
                        <th className="w-[24%] border border-black px-1 py-0.5">
                          Parameter yang diperiksa
                        </th>
                        <th className="w-[10%] border border-black px-1 py-0.5">Satuan</th>
                        <th className="w-[18%] border border-black px-1 py-0.5">
                          Kadar maksimum yang diperbolehkan
                        </th>
                        <th className="w-[16%] border border-black px-1 py-0.5">Metode Pengujian</th>
                        <th className="w-[13%] border border-black px-1 py-0.5">Hasil Pengujian</th>
                        <th className="w-[14%] border border-black px-1 py-0.5">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payload.data.groups
                        .filter((g) => g.parameters.length > 0)
                        .map((group) => (
                          <FragmentGroupPreview key={group.id} group={group} />
                        ))}
                    </tbody>
                  </table>

                  <div className="mt-1.5 text-[8.7pt] leading-[1.2]">
                    <div>{TEMPLATE_TEXT.kimiaAir.noteId}</div>
                    <div>
                      <span className="font-bold">Kesimpulan : </span>
                      {payload.data.kesimpulan}
                    </div>
                  </div>
                  <SignatureBlockPreview sig={payload.data.signature} compact />
                </div>
              )}

              {payload.type === 'makanan' && (
                <div className="mt-4 text-[10pt]">
                  <table className="w-full border-collapse leading-[1.35]">
                    <tbody>
                      <tr>
                        <td className="w-[41%] py-0.5">
                          Jenis Sampel (<span className="italic">Sample types</span>)
                        </td>
                        <td className="w-4 text-center">:</td>
                        <td>{payload.data.jenisSampel}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Berasal dari (<span className="italic">Derived from</span>)
                        </td>
                        <td className="text-center">:</td>
                        <td>{payload.data.berasalDari}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Petugas (<span className="italic">Officer</span>)
                        </td>
                        <td className="text-center">:</td>
                        <td>{payload.data.petugas}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Diterima tanggal (<span className="italic">Received on</span>)
                        </td>
                        <td className="text-center">:</td>
                        <td>{formatIndonesianLongDate(payload.data.diterimaTanggalIso)}</td>
                      </tr>
                    </tbody>
                  </table>

                  <table className="mt-3 w-full border-collapse border border-black text-center text-[9.5pt]">
                    <thead>
                      <tr className="bg-[#f2f4f7]">
                        <th rowSpan={2} className="w-[21%] border border-black p-1.5 font-bold">
                          Jenis Makanan &amp;
                          <br />
                          Titik Pengambilan Sampel
                          <div className="font-normal italic">(Sampling point)</div>
                        </th>
                        <th rowSpan={2} className="w-[21%] border border-black p-1.5 font-bold">
                          Diambil Tgl/Jam
                          <div className="font-normal italic">(Taken date/time)</div>
                          Diperiksa Tgl/Jam
                          <div className="font-normal italic">(Examined date/time)</div>
                        </th>
                        <th colSpan={2} className="w-[33%] border border-black p-1.5 font-bold">
                          Hasil Uji CFU/gram Sampel
                          <div className="font-normal italic">Test Results CFU/gram Sample</div>
                        </th>
                        <th
                          rowSpan={2}
                          className="w-[25%] border border-black p-1.5 text-[8.5pt] font-normal"
                        >
                          <div className="font-bold">
                            Baku Mutu (<span className="italic">Quality Standard</span>) :
                          </div>
                          {TEMPLATE_TEXT.makanan.bakuMutuHeader}
                        </th>
                      </tr>
                      <tr className="bg-[#f2f4f7]">
                        <th className="border border-black p-1 font-bold">Total Coliform</th>
                        <th className="border border-black p-1 font-bold italic">
                          Escherichia coli
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-black p-2.5">
                          <MultilineText
                            text={formatQuotedSampleCell(
                              payload.data.jenisMakanan,
                              payload.data.titikPengambilan,
                            )}
                          />
                        </td>
                        <td className="border border-black p-2.5">
                          <MultilineText
                            text={[
                              formatShortDateWithTime(
                                payload.data.diambilTanggalIso,
                                payload.data.diambilJam,
                              ),
                              formatShortDateWithTime(
                                payload.data.diperiksaTanggalIso,
                                payload.data.diperiksaJam,
                              ),
                            ]
                              .filter(Boolean)
                              .join('\n')}
                          />
                        </td>
                        <td className="border border-black p-2.5">
                          {formatResultWithUnit(payload.data.totalColiform, 'CFU/gr')}
                        </td>
                        <td className="border border-black p-2.5">
                          {formatResultWithUnit(payload.data.escherichiaColi, 'CFU/gr')}
                        </td>
                        <td className="border border-black p-2.5">{payload.data.bakuMutu}</td>
                      </tr>
                    </tbody>
                  </table>

                  <p className="mt-3 text-justify text-[10pt] leading-[1.35]">
                    {TEMPLATE_TEXT.makanan.methodPrefix}
                    <span className="italic">{TEMPLATE_TEXT.makanan.methodTestEn}</span>
                    {TEMPLATE_TEXT.makanan.methodBodyBeforeItalic}
                    <span className="italic">{TEMPLATE_TEXT.makanan.methodItalic}</span>
                    {TEMPLATE_TEXT.makanan.methodSuffix}
                  </p>
                  <p className="mt-2 text-[10pt] leading-[1.35]">
                    {TEMPLATE_TEXT.makanan.noteId}
                    <br />
                    <span className="italic">{TEMPLATE_TEXT.makanan.noteEn}</span>
                  </p>
                  <SignatureBlockPreview sig={payload.data.signature} />
                </div>
              )}

              {payload.type === 'usap_alat' && (
                <div className="mt-4 text-[10pt]">
                  <table className="w-full border-collapse leading-[1.35]">
                    <tbody>
                      <tr>
                        <td className="w-[41%] py-0.5">
                          Jenis Sampel (<span className="italic">Sample types</span>)
                        </td>
                        <td className="w-4 text-center">:</td>
                        <td>{payload.data.jenisSampel}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Berasal dari (<span className="italic">Derived from</span>)
                        </td>
                        <td className="text-center">:</td>
                        <td>{payload.data.berasalDari}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Petugas (<span className="italic">Officer</span>)
                        </td>
                        <td className="text-center">:</td>
                        <td>{payload.data.petugas}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Diterima tanggal (<span className="italic">Received on</span>)
                        </td>
                        <td className="text-center">:</td>
                        <td>{formatIndonesianLongDate(payload.data.diterimaTanggalIso)}</td>
                      </tr>
                    </tbody>
                  </table>

                  <table className="mt-3 w-full border-collapse border border-black text-center text-[9.5pt]">
                    <thead>
                      <tr className="bg-[#f2f4f7]">
                        <th className="w-[25%] border border-black p-1.5 font-bold">
                          Jenis Sampel &amp;
                          <br />
                          Titik Pengambilan Sampel
                          <div className="font-normal italic">(Sampling point)</div>
                        </th>
                        <th className="w-[24%] border border-black p-1.5 font-bold">
                          Diambil Tgl/Jam
                          <div className="font-normal italic">(Taken date/time)</div>
                          Diperiksa Tgl/Jam
                          <div className="font-normal italic">(Examined date/time)</div>
                        </th>
                        <th className="w-[24%] border border-black p-1.5 font-bold">
                          Jumlah Koloni/cm²
                          <div className="font-normal italic">Total Colony/cm²</div>
                          (CFU/cm²)
                        </th>
                        <th className="w-[27%] border border-black p-1.5 text-[8.5pt] font-normal">
                          <div className="font-bold">
                            Baku Mutu (<span className="italic">Quality Standard</span>) :
                          </div>
                          {TEMPLATE_TEXT.usapAlat.bakuMutuHeader}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-black p-2.5">
                          <MultilineText
                            text={formatQuotedSampleCell(
                              payload.data.jenisAlat,
                              payload.data.titikPengambilan,
                            )}
                          />
                        </td>
                        <td className="border border-black p-2.5">
                          <MultilineText
                            text={[
                              formatShortDateWithTime(
                                payload.data.diambilTanggalIso,
                                payload.data.diambilJam,
                              ),
                              formatShortDateWithTime(
                                payload.data.diperiksaTanggalIso,
                                payload.data.diperiksaJam,
                              ),
                            ]
                              .filter(Boolean)
                              .join('\n')}
                          />
                        </td>
                        <td className="border border-black p-2.5">
                          {formatResultWithUnit(payload.data.jumlahKoloni, 'CFU/cm2')}
                        </td>
                        <td className="border border-black p-2.5">{payload.data.bakuMutu}</td>
                      </tr>
                    </tbody>
                  </table>

                  <p className="mt-3 text-[10pt] leading-[1.35]">
                    {TEMPLATE_TEXT.usapAlat.methodPrefix}
                    <span className="italic">{TEMPLATE_TEXT.usapAlat.methodInfoEn}</span>
                    {TEMPLATE_TEXT.usapAlat.methodMid}
                    <span className="italic">{TEMPLATE_TEXT.usapAlat.methodTestEn}</span>
                    {TEMPLATE_TEXT.usapAlat.methodBody}
                  </p>
                  <p className="mt-2 text-[10pt] leading-[1.35]">
                    {TEMPLATE_TEXT.usapAlat.noteId}
                    <br />
                    <span className="italic">{TEMPLATE_TEXT.usapAlat.noteEn}</span>
                  </p>
                  <SignatureBlockPreview sig={payload.data.signature} />
                </div>
              )}
            </div>

            {/* Official Footer (Disclaimer + Anti-Gratifikasi Box) */}
            <div className={isKimia ? 'mt-4 pt-1' : 'mt-6 pt-2'}>
              <div className="text-[8.5pt] leading-[1.25] text-[#595959]">
                <div>{OFFICIAL_FOOTER.disclaimerId}</div>
                <div className="italic">{OFFICIAL_FOOTER.disclaimerEn}</div>
              </div>
              <div className="mt-1 border border-[#666666] px-[8px] py-[5px] text-left font-['Arial',Helvetica,sans-serif] text-[8.1pt] leading-[1.35] text-[#666666]">
                <div>
                  Kementerian Kesehatan tidak menerima suap dan/atau gratifikasi dalam bentuk
                  apapun. Jika terdapat potensi suap
                </div>
                <div>
                  atau gratifikasi silakan laporkan melalui HALO KEMENKES 1500567 dan{' '}
                  <a
                    href={OFFICIAL_FOOTER.wbsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#3366ee] underline"
                  >
                    {OFFICIAL_FOOTER.wbsUrl}
                  </a>
                  . Untuk verifikasi
                </div>
                <div>
                  keaslian tanda tangan elektronik, silakan unggah dokumen pada laman{' '}
                  <a
                    href={OFFICIAL_FOOTER.tteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#3366ee] underline"
                  >
                    {OFFICIAL_FOOTER.tteUrl}
                  </a>
                  {OFFICIAL_FOOTER.antiGratifikasiSuffix}
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}

function FragmentGroupPreview({
  group,
}: {
  group: {
    id: string;
    title: string;
    parameters: Array<{
      id: string;
      name: string;
      unit: string;
      maxLimit: string;
      method: string;
      result: string;
      note: string;
    }>;
  };
}) {
  return (
    <>
      <tr className="bg-[#fafafa]">
        <td className="border border-black px-1 py-[1.5px]" />
        <td className="border border-black px-1.5 py-[1.5px] text-[8.4pt] font-bold">
          {group.title}
        </td>
        <td className="border border-black px-1 py-[1.5px]" />
        <td className="border border-black px-1 py-[1.5px]" />
        <td className="border border-black px-1 py-[1.5px]" />
        <td className="border border-black px-1 py-[1.5px]" />
        <td className="border border-black px-1 py-[1.5px]" />
      </tr>
      {group.parameters.map((param, idx) => (
        <tr key={param.id}>
          <td className="border border-black px-1 py-[1.5px] text-center">{idx + 1}.</td>
          <td className="border border-black px-1.5 py-[1.5px] text-[8.4pt]">{param.name}</td>
          <td className="border border-black px-1 py-[1.5px] text-center">{param.unit}</td>
          <td className="border border-black px-1 py-[1.5px] text-center">{param.maxLimit}</td>
          <td className="border border-black px-1 py-[1.5px] text-center text-[7.3pt]">
            <MultilineText text={param.method} />
          </td>
          <td className="border border-black px-1 py-[1.5px] text-center">
            {normalizeDecimalComma(param.result)}
          </td>
          <td className="border border-black px-1 py-[1.5px] text-[7.3pt]">{param.note}</td>
        </tr>
      ))}
    </>
  );
}
