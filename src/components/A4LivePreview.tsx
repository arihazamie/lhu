import { useEffect, useRef, useState } from 'react';
import { Maximize2, Minus, Plus, Printer } from 'lucide-react';
import footerGratifikasiUrl from '../assets/footer-gratifikasi.png';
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
  normalizeAbbreviationDots,
  normalizeDecimalComma,
  splitItalicScientificTerms,
  splitMethodWithEnglishParts,
} from '../utils/formatters';

interface A4LivePreviewProps {
  payload: AnyLhuPayload;
}

// Physical A4 dimensions at CSS 96 DPI (1 inch = 25.4mm) for zoom wrapper scaling
const MM_TO_PX = 96 / 25.4;
const PAGE_WIDTH_PX = 210 * MM_TO_PX;
const PAGE_MIN_HEIGHT_PX = 297 * MM_TO_PX;
const MIN_ZOOM = 0.4;
const MAX_ZOOM = 1.2;
const ZOOM_STEP = 0.08;

function SignatureBlockPreview({ sig }: { sig: SignatureFields }) {
  const { dateLine, roleLine, signatureSpace, nameLine } = getSignatureLines(sig);
  return (
    <div className="mt-5 flex justify-end">
      <div className="w-[46%] text-left text-[11pt] leading-[1.35]">
        <div className="whitespace-pre">{dateLine}</div>
        <div className="-ml-[2.8pt]">{roleLine || '\u00A0'}</div>
        {signatureSpace ? (
          <div className="my-[48px] pl-[24pt] font-normal">{signatureSpace}</div>
        ) : (
          <div className="h-11" />
        )}
        <div className="-ml-[2.8pt] font-bold">{nameLine || '\u00A0'}</div>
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
  const [paperSize, setPaperSize] = useState({
    width: PAGE_WIDTH_PX,
    height: PAGE_MIN_HEIGHT_PX,
  });
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const paperRef = useRef<HTMLElement | null>(null);

  const letterNumberText = formatLetterNumber(payload.data.letterNumber);

  // Keep scaled wrapper dimensions synced with exact 210mm x 297mm sheet layout
  useEffect(() => {
    const el = paperRef.current;
    if (!el) return;

    const syncDimensions = () => {
      if (el.offsetWidth > 0 && el.offsetHeight > 0) {
        setPaperSize({ width: el.offsetWidth, height: el.offsetHeight });
      }
    };

    syncDimensions();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(syncDimensions);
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
    const computed = Number((availableWidth / paperSize.width).toFixed(2));
    setZoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, computed)));
  };

  const estimatedPages = Math.max(1, Math.ceil((paperSize.height - 24) / PAGE_MIN_HEIGHT_PX));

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
            width: `${Math.round(paperSize.width * zoom)}px`,
            height: `${Math.ceil(paperSize.height * zoom)}px`,
          }}
        >
          <article
            ref={paperRef}
            className="a4-preview-font print-paper relative flex flex-col justify-between bg-white text-black"
            style={{
              width: '210mm',
              minHeight: '297mm',
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
              boxShadow: '0 1px 3px rgba(0,0,0,0.12), 0 12px 32px rgba(0,0,0,0.10)',
              backgroundImage: `url(${kopUrl})`,
              backgroundSize: '177.32mm 250.78mm',
              backgroundRepeat: 'no-repeat',
              backgroundPosition: '21.69mm 0mm',
              paddingTop: '46mm',
              paddingLeft: '3cm',
              paddingRight: '2cm',
              paddingBottom: '22mm',
            }}
          >
            <div>
              {/* Title & Letter Number */}
              <div className="mt-[10px] text-center">
                <div className="text-[12pt] font-bold">
                  LAPORAN HASIL UJI (<span className="italic">TEST REPORT</span>)*
                </div>
                <div className="mt-0.5 mb-[12px] whitespace-pre text-[12pt]">
                  {letterNumberText}
                </div>
              </div>

              {/* Body per template */}
              {payload.type === 'air_minum' && (
                <div className="mt-3 text-[11pt]">
                  <table className="w-full border-collapse leading-[1.35]">
                    <tbody>
                      <tr>
                        <td className="w-[40%] py-0.5">
                          Jenis Sampel (<span className="italic">Sample types</span>)
                        </td>
                        <td className="w-2.5 text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.jenisSampel)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Berasal dari (<span className="italic">Derived from</span>)
                        </td>
                        <td className="text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.berasalDari)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Diambil/dikirim oleh (<span className="italic">Taken/sent by</span>)
                        </td>
                        <td className="text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.petugas)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Diterima tanggal (<span className="italic">Received on</span>)
                        </td>
                        <td className="text-left">:</td>
                        <td>{formatIndonesianLongDate(payload.data.diterimaTanggalIso)}</td>
                      </tr>
                      <tr>
                        <td colSpan={3} className="py-0.5">
                          Hasil uji sebagai berikut (<span className="italic">Results as follow</span>):
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <table className="mt-3 w-full border-collapse border border-black text-center text-[10pt]">
                    <thead>
                      <tr className="bg-[#f2f4f7]">
                        <th rowSpan={2} className="w-[20%] border border-black p-1.5 font-bold">
                          Titik Pengambilan Sampel
                          <div className="font-normal italic">(Sampling point)</div>
                        </th>
                        <th rowSpan={2} className="w-[20%] border border-black p-1.5 font-bold">
                          Diambil Tgl/Jam
                          <div className="font-normal italic">(Taken date/time)</div>
                          Diperiksa Tgl/Jam
                          <div className="font-normal italic">(Examined date/time)</div>
                        </th>
                        <th colSpan={2} className="w-[34%] border border-black p-1.5 font-bold">
                          Hasil Uji CFU/ml Sampel
                          <div className="font-normal italic">Test Results CFU/ml Sample</div>
                        </th>
                        <th
                          rowSpan={2}
                          className="w-[26%] border border-black p-1.5 font-normal"
                        >
                          <div className="font-bold">
                            Baku Mutu (<span className="italic">Requirements</span>):
                          </div>
                          {payload.data.peraturanBakuMutu}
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
                          <MultilineText text={normalizeAbbreviationDots(payload.data.titikPengambilan)} />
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

                  <p className="mt-3 text-[11pt] leading-[1.35]">
                    {TEMPLATE_TEXT.airMinum.methodPrefix}
                    <span className="italic">{TEMPLATE_TEXT.airMinum.methodInfoEn}</span>
                    {TEMPLATE_TEXT.airMinum.methodMid}
                    <span className="italic">{TEMPLATE_TEXT.airMinum.methodTestEn}</span>
                    {TEMPLATE_TEXT.airMinum.methodClosePrefix}
                    {splitItalicScientificTerms(payload.data.metodePengujian).map((part, idx) =>
                      part.italics ? (
                        <span key={idx} className="italic">
                          {part.text}
                        </span>
                      ) : (
                        <span key={idx}>{part.text}</span>
                      ),
                    )}
                  </p>
                  <p className="mt-2 text-[11pt] leading-[1.35]">
                    {TEMPLATE_TEXT.airMinum.noteId}
                    <br />
                    <span className="italic">{TEMPLATE_TEXT.airMinum.noteEn}</span>
                  </p>
                  <SignatureBlockPreview sig={payload.data.signature} />
                </div>
              )}

              {(payload.type === 'kimia_air' || payload.type === 'fisika_air') && (
                <div className="mt-3 text-[11pt]">
                  <table className="w-full border-collapse leading-[1.3]">
                    <tbody>
                      <tr>
                        <td className="w-[24%] py-0.5">Jenis air</td>
                        <td className="w-2.5 text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.jenisAir)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">Berasal dari</td>
                        <td className="text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.berasalDari)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">Petugas</td>
                        <td className="text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.petugas)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">Diambil/diterima tgl.</td>
                        <td className="text-left">:</td>
                        <td>
                          {formatIndonesianLongDate(payload.data.diambilDiterimaTanggalIso)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5">Lokasi pengambilan</td>
                        <td className="text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.lokasiPengambilan)}</td>
                      </tr>
                    </tbody>
                  </table>

                  <div className="mt-2.5 text-center text-[11pt] font-bold leading-[1.25]">
                    <div>{TEMPLATE_TEXT.kimiaAir.subtitleLine1}</div>
                    {payload.data.peraturanSubjudul.split(/\r?\n/).map((line, idx) => (
                      <div key={idx}>{line}</div>
                    ))}
                  </div>

                  <table className="mt-2 w-full border-collapse border border-black text-[10pt] leading-[1.2]">
                    <thead>
                      <tr className="bg-[#f2f4f7] text-center font-bold">
                        <th className="w-[7%] border border-black px-1 py-1">No.</th>
                        <th className="w-[22%] border border-black px-1 py-1">
                          Parameter yang diperiksa
                        </th>
                        <th className="w-[11%] border border-black px-1 py-1">Satuan</th>
                        <th className="w-[18%] border border-black px-1 py-1">
                          Kadar maksimum yang diperbolehkan
                        </th>
                        <th className="w-[16%] border border-black px-1 py-1">Metode Pengujian</th>
                        <th className="w-[13%] border border-black px-1 py-1">Hasil Pengujian</th>
                        <th className="w-[13%] border border-black px-1 py-1">Keterangan</th>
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

                  <div className="mt-2.5 text-[11pt] leading-[1.3]">
                    <div>{TEMPLATE_TEXT.kimiaAir.noteId}</div>
                    <div>
                      <span className="font-bold">Kesimpulan: </span>
                      {normalizeAbbreviationDots(payload.data.kesimpulan)}
                    </div>
                  </div>
                  <SignatureBlockPreview sig={payload.data.signature} />
                </div>
              )}

              {payload.type === 'makanan' && (
                <div className="mt-3 text-[11pt]">
                  <table className="w-full border-collapse leading-[1.35]">
                    <tbody>
                      <tr>
                        <td className="w-[34%] py-0.5">
                          Jenis Sampel (<span className="italic">Sample types</span>)
                        </td>
                        <td className="w-2.5 text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.jenisSampel)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Berasal dari (<span className="italic">Derived from</span>)
                        </td>
                        <td className="text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.berasalDari)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Petugas (<span className="italic">Officer</span>)
                        </td>
                        <td className="text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.petugas)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Diterima tanggal (<span className="italic">Received on</span>)
                        </td>
                        <td className="text-left">:</td>
                        <td>{formatIndonesianLongDate(payload.data.diterimaTanggalIso)}</td>
                      </tr>
                    </tbody>
                  </table>

                  <table className="mt-3 w-full border-collapse border border-black text-center text-[10pt]">
                    <thead>
                      <tr className="bg-[#f2f4f7]">
                        <th rowSpan={2} className="w-[20%] border border-black p-1.5 font-bold">
                          Jenis Makanan &amp;
                          <br />
                          Titik Pengambilan Sampel
                          <div className="font-normal italic">(Sampling point)</div>
                        </th>
                        <th rowSpan={2} className="w-[20%] border border-black p-1.5 font-bold">
                          Diambil Tgl/Jam
                          <div className="font-normal italic">(Taken date/time)</div>
                          Diperiksa Tgl/Jam
                          <div className="font-normal italic">(Examined date/time)</div>
                        </th>
                        <th colSpan={2} className="w-[34%] border border-black p-1.5 font-bold">
                          Hasil Uji CFU/gram Sampel
                          <div className="font-normal italic">Test Results CFU/gram Sample</div>
                        </th>
                        <th
                          rowSpan={2}
                          className="w-[26%] border border-black p-1.5 font-normal"
                        >
                          <div className="font-bold">
                            Baku Mutu (<span className="italic">Quality Standard</span>):
                          </div>
                          {payload.data.peraturanBakuMutu}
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
                              normalizeAbbreviationDots(payload.data.jenisMakanan),
                              normalizeAbbreviationDots(payload.data.titikPengambilan),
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

                  <p className="mt-3 text-justify text-[11pt] leading-[1.35]">
                    {TEMPLATE_TEXT.makanan.methodPrefix}
                    <span className="italic">{TEMPLATE_TEXT.makanan.methodTestEn}</span>
                    {TEMPLATE_TEXT.makanan.methodClosePrefix}
                    {(() => {
                      const { primaryText, englishText } = splitMethodWithEnglishParts(
                        payload.data.metodePengujian,
                        payload.data.metodePengujianEn,
                      );
                      return (
                        <>
                          {primaryText}
                          {englishText && <span className="italic">{englishText}</span>}
                        </>
                      );
                    })()}
                  </p>
                  <p className="mt-2 text-[11pt] leading-[1.35]">
                    {TEMPLATE_TEXT.makanan.noteId}
                    <br />
                    <span className="italic">{TEMPLATE_TEXT.makanan.noteEn}</span>
                  </p>
                  <SignatureBlockPreview sig={payload.data.signature} />
                </div>
              )}

              {payload.type === 'usap_alat' && (
                <div className="mt-3 text-[11pt]">
                  <table className="w-full border-collapse leading-[1.35]">
                    <tbody>
                      <tr>
                        <td className="w-[34%] py-0.5">
                          Jenis Sampel (<span className="italic">Sample types</span>)
                        </td>
                        <td className="w-2.5 text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.jenisSampel)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Berasal dari (<span className="italic">Derived from</span>)
                        </td>
                        <td className="text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.berasalDari)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Petugas (<span className="italic">Officer</span>)
                        </td>
                        <td className="text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.petugas)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Diterima tanggal (<span className="italic">Received on</span>)
                        </td>
                        <td className="text-left">:</td>
                        <td>{formatIndonesianLongDate(payload.data.diterimaTanggalIso)}</td>
                      </tr>
                    </tbody>
                  </table>

                  <table className="mt-3 w-full border-collapse border border-black text-center text-[10pt]">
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
                        <th className="w-[27%] border border-black p-1.5 font-normal">
                          <div className="font-bold">
                            Baku Mutu (<span className="italic">Quality Standard</span>):
                          </div>
                          {payload.data.peraturanBakuMutu}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-black p-2.5">
                          <MultilineText
                            text={formatQuotedSampleCell(
                              normalizeAbbreviationDots(payload.data.jenisAlat),
                              normalizeAbbreviationDots(payload.data.titikPengambilan),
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

                  <p className="mt-3 text-[11pt] leading-[1.35]">
                    {TEMPLATE_TEXT.usapAlat.methodPrefix}
                    <span className="italic">{TEMPLATE_TEXT.usapAlat.methodInfoEn}</span>
                    {TEMPLATE_TEXT.usapAlat.methodMid}
                    <span className="italic">{TEMPLATE_TEXT.usapAlat.methodTestEn}</span>
                    {TEMPLATE_TEXT.usapAlat.methodClosePrefix}
                    {(() => {
                      const { primaryText, englishText } = splitMethodWithEnglishParts(
                        payload.data.metodePengujian,
                        payload.data.metodePengujianEn,
                      );
                      return (
                        <>
                          {primaryText}
                          {englishText && <span className="italic">{englishText}</span>}
                        </>
                      );
                    })()}
                  </p>
                  <p className="mt-2 text-[11pt] leading-[1.35]">
                    {TEMPLATE_TEXT.usapAlat.noteId}
                    <br />
                    <span className="italic">{TEMPLATE_TEXT.usapAlat.noteEn}</span>
                  </p>
                  <SignatureBlockPreview sig={payload.data.signature} />
                </div>
              )}

              {payload.type === 'mikro_udara' && (
                <div className="mt-3 text-[11pt]">
                  <table className="w-full border-collapse leading-[1.35]">
                    <tbody>
                      <tr>
                        <td className="w-[40%] py-0.5">
                          Berasal dari (<span className="italic">Derived from</span>)
                        </td>
                        <td className="w-2.5 text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.berasalDari)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Lokasi Sampling (<span className="italic">Sampling location</span>)
                        </td>
                        <td className="text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.lokasiSampling)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Tanggal Sampling (<span className="italic">Date of Sampling</span>)
                        </td>
                        <td className="text-left">:</td>
                        <td>{formatIndonesianLongDate(payload.data.tanggalSamplingIso)}</td>
                      </tr>
                      <tr>
                        <td colSpan={3} className="py-0.5">
                          Hasil uji sebagai berikut (<span className="italic">Results as follow</span>):
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <table className="mt-3 w-full border-collapse border border-black text-[10pt] leading-[1.25]">
                    <thead>
                      <tr className="bg-[#f2f4f7] text-center font-bold">
                        <th className="w-[6%] border border-black px-1 py-1.5">No.</th>
                        <th className="w-[26%] border border-black px-1.5 py-1.5">Parameter</th>
                        <th className="w-[15%] border border-black px-1 py-1.5">Metode</th>
                        <th className="w-[15%] border border-black px-1 py-1.5">Baku Mutu</th>
                        <th className="w-[18%] border border-black px-1 py-1.5">
                          Hasil (<span className="italic">Results</span>)
                        </th>
                        <th className="w-[20%] border border-black px-1.5 py-1.5">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-black px-1 py-1.5" />
                        <td className="border border-black px-1.5 py-1.5 font-bold">
                          {payload.data.groupTitle}
                        </td>
                        <td className="border border-black px-1 py-1.5" />
                        <td className="border border-black px-1 py-1.5" />
                        <td className="border border-black px-1 py-1.5" />
                        <td className="border border-black px-1.5 py-1.5" />
                      </tr>
                      {payload.data.parameters.map((param, idx) => (
                        <tr key={param.id}>
                          <td className="border border-black px-1 py-1.5 text-center">{idx + 1}</td>
                          <td className="border border-black px-1.5 py-1.5">
                            {normalizeAbbreviationDots(param.name)}
                          </td>
                          <td className="border border-black px-1 py-1.5 text-center">
                            {param.method}
                          </td>
                          <td className="border border-black px-1 py-1.5 text-center">
                            {param.bakuMutu}
                          </td>
                          <td className="border border-black px-1 py-1.5 text-center">
                            {normalizeDecimalComma(param.result)}
                          </td>
                          <td className="border border-black px-1.5 py-1.5">
                            {normalizeAbbreviationDots(param.note)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <p className="mt-3 text-[11pt] leading-[1.35]">
                    {TEMPLATE_TEXT.mikroUdara.notePrefix}
                    <span className="italic">{TEMPLATE_TEXT.mikroUdara.noteEn}</span>
                    {TEMPLATE_TEXT.mikroUdara.noteSuffix}
                  </p>
                  <p className="mt-1 text-[11pt] leading-[1.35]">
                    Baku Mutu: {payload.data.peraturanBakuMutu}
                  </p>
                  <div className="mt-2 border border-black px-2 py-1 text-[11pt] leading-[1.35]">
                    Kesimpulan: {normalizeAbbreviationDots(payload.data.kesimpulan)}
                  </div>
                  <SignatureBlockPreview sig={payload.data.signature} />
                </div>
              )}

              {payload.type === 'kimia_makanan' && (
                <div className="mt-3 text-[11pt]">
                  <table className="w-full border-collapse leading-[1.35]">
                    <tbody>
                      <tr>
                        <td className="w-[44%] py-0.5">
                          Jenis Sampel (<span className="italic">Sample types</span>)
                        </td>
                        <td className="w-2.5 text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.jenisSampel)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Jenis Makanan (<span className="italic">Food types</span>)
                        </td>
                        <td className="text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.jenisMakanan)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Berasal dari (<span className="italic">Derived from</span>)
                        </td>
                        <td className="text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.berasalDari)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Titik pengambilan sampel (<span className="italic">Sampling point</span>)
                        </td>
                        <td className="text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.titikPengambilan)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Diambil/dikirim oleh (<span className="italic">Taken/sent by</span>)
                        </td>
                        <td className="text-left">:</td>
                        <td>{normalizeAbbreviationDots(payload.data.petugas)}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          Diterima tanggal (<span className="italic">Received on</span>)
                        </td>
                        <td className="text-left">:</td>
                        <td>{formatIndonesianLongDate(payload.data.diterimaTanggalIso)}</td>
                      </tr>
                      <tr>
                        <td colSpan={3} className="py-0.5">
                          Hasil uji sebagai berikut (<span className="italic">Results as follow</span>):
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <div className="mt-2.5 text-center text-[11pt] font-bold leading-[1.25]">
                    {payload.data.peraturanBakuMutu.split(/\r?\n/).map((line, idx) =>
                      idx === 0 ? (
                        <div key={idx}>
                          Baku Mutu (<span className="italic">Requirements</span>): {line}
                        </div>
                      ) : (
                        <div key={idx}>{line}</div>
                      ),
                    )}
                  </div>

                  <table className="mt-1.5 w-full border-collapse border border-black text-center text-[10pt] leading-[1.25]">
                    <thead>
                      <tr className="bg-[#f2f4f7] font-bold">
                        <th className="w-[7%] border border-black px-1 py-1.5">No.</th>
                        <th className="w-[24%] border border-black px-1.5 py-1.5">
                          Parameter yang diperiksa
                        </th>
                        <th className="w-[24%] border border-black px-1.5 py-1.5">
                          Metode Pengujian
                        </th>
                        <th className="w-[23%] border border-black px-1.5 py-1.5">
                          Kadar yang Diperbolehkan
                        </th>
                        <th className="w-[22%] border border-black px-1.5 py-1.5">
                          Hasil Pengujian
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {payload.data.parameters.map((param, idx) => (
                        <tr key={param.id}>
                          <td className="border border-black px-1 py-1.5">{idx + 1}.</td>
                          <td className="border border-black px-1.5 py-1.5">
                            {normalizeAbbreviationDots(param.name)}
                          </td>
                          <td className="border border-black px-1.5 py-1.5 italic">
                            {param.method}
                          </td>
                          <td className="border border-black px-1.5 py-1.5">{param.maxLimit}</td>
                          <td className="border border-black px-1.5 py-1.5">{param.result}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <p className="mt-2.5 text-[11pt] leading-[1.35]">
                    {TEMPLATE_TEXT.kimiaMakanan.noteId}
                    <br />
                    <span className="italic">{TEMPLATE_TEXT.kimiaMakanan.noteEn}</span>
                  </p>
                  <SignatureBlockPreview sig={payload.data.signature} />
                </div>
              )}
            </div>

            {/* Official Footer (Disclaimer + Anti-Gratifikasi Box) */}
            <div className="mt-5 pt-1">
              <div className="text-[8pt] leading-[1.25] text-[#595959]">
                <div>{OFFICIAL_FOOTER.disclaimerId}</div>
                <div className="italic">{OFFICIAL_FOOTER.disclaimerEn}</div>
              </div>
              <img
                src={footerGratifikasiUrl}
                alt="Informasi layanan pengaduan dan verifikasi tanda tangan elektronik Kementerian Kesehatan"
                className="mt-1 block h-auto w-full"
              />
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
        <td className="border border-black px-1 py-[2px]" />
        <td className="border border-black px-1.5 py-[2px] font-bold">
          {group.title}
        </td>
        <td className="border border-black px-1 py-[2px]" />
        <td className="border border-black px-1 py-[2px]" />
        <td className="border border-black px-1 py-[2px]" />
        <td className="border border-black px-1 py-[2px]" />
        <td className="border border-black px-1 py-[2px]" />
      </tr>
      {group.parameters.map((param, idx) => (
        <tr key={param.id}>
          <td className="border border-black px-1 py-[2px] text-center">{idx + 1}.</td>
          <td className="border border-black px-1.5 py-[2px]">
            {normalizeAbbreviationDots(param.name)}
          </td>
          <td className="border border-black px-1 py-[2px] text-center">{param.unit}</td>
          <td className="border border-black px-1 py-[2px] text-center">{param.maxLimit}</td>
          <td className="border border-black px-1 py-[2px] text-center">
            <MultilineText text={param.method} />
          </td>
          <td className="border border-black px-1 py-[2px] text-center">
            {normalizeDecimalComma(param.result)}
          </td>
          <td className="border border-black px-1.5 py-[2px]">
            {normalizeAbbreviationDots(param.note)}
          </td>
        </tr>
      ))}
    </>
  );
}
