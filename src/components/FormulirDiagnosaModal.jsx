import { useEffect, useMemo, useRef, useState } from "react";
import Swal from "sweetalert2";
import { PRIMARY_COLORS } from "../config/colors";
import CustomSelect from "./CustomSelect";
import IconButton from "./IconButton";
import {
  fetchIndikators,
  fetchKonselingDiagnosa,
  fetchPegawaiByNip,
  fetchStandarKompetensiMSK,
  savePortalKonselingDiagnosa,
} from "../services/apiService";
import { generateFormulirDiagnosaPdf } from "../utils/diagnosaPdfGenerator";
import {
  KAMUS_INTERVENSI_10_20_70,
  PANDUAN_JPM,
  computeKompetensiStats,
  computePotensiStats,
  createInitialDiagnosaData,
  formatTanggalIndoLong,
  getKategoriFitPotensi,
} from "../utils/diagnosaTemplate";

const TABS = [
  { id: "bagian1", label: "I. Profil & Target" },
  { id: "bagian2", label: "II. Aspek Potensi" },
  { id: "bagian3", label: "III. Gap Kompetensi (JPM)" },
  { id: "bagian4", label: "IV. Digital & RIASEC" },
  { id: "bagian5", label: "V. Triangulasi & IDP 10:20:70" },
  { id: "pengesahan", label: "VI. Pengesahan & TTD" },
];

const FormulirDiagnosaModal = ({
  isOpen,
  konseling,
  konselorPegawai,
  userNip,
  onClose,
  onSaved,
}) => {
  const [activeTab, setActiveTab] = useState("bagian1");
  const [showGuide, setShowGuide] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const [formData, setFormData] = useState(() =>
    createInitialDiagnosaData(konseling, konselorPegawai)
  );
  const [ttdDataUrl, setTtdDataUrl] = useState(null);
  const [ttdDirty, setTtdDirty] = useState(false);
  const [clearTtdFlag, setClearTtdFlag] = useState(false);

  // Signature drawing state
  const [ttdMode, setTtdMode] = useState("draw"); // 'draw' | 'upload'
  const [penColor, setPenColor] = useState("#0f172a");
  const canvasRef = useRef(null);
  const isDrawingRef = useRef(false);

  // Dragging signature position in preview box
  const previewBoxRef = useRef(null);
  const dragStateRef = useRef(null);

  useEffect(() => {
    if (!isOpen || !konseling?.id) return;
    let active = true;
    setActiveTab("bagian1");
    setTtdDirty(false);
    setClearTtdFlag(false);

    const load = async () => {
      try {
        setLoading(true);
        const targetNip = konseling?.pegawai?.nip;
        const [diagnosaRes, pegawaiDetail, indikatorsList] = await Promise.all([
          fetchKonselingDiagnosa(konseling.id).catch(() => null),
          targetNip ? fetchPegawaiByNip(targetNip).catch(() => null) : Promise.resolve(null),
          fetchIndikators().catch(() => []),
        ]);
        if (!active) return;

        let standarMSK = null;
        if (pegawaiDetail?.jenis_jabatan_id) {
          standarMSK = await fetchStandarKompetensiMSK(pegawaiDetail.jenis_jabatan_id).catch(() => null);
        }
        if (!active) return;

        const payload = diagnosaRes?.data;
        const mergedKonseling = payload?.konseling || konseling;

        // Build Potensi & MSK snapshot using exact same logic as DetailPegawai.jsx
        let computedAsesmen = payload?.pegawai_asesmen || null;
        if (pegawaiDetail && Array.isArray(indikatorsList) && indikatorsList.length > 0) {
          const riwayatList = Array.isArray(pegawaiDetail.riwayat_asesmen)
            ? [...pegawaiDetail.riwayat_asesmen].sort((a, b) => {
                const da = a?.created_at ? new Date(a.created_at).getTime() : 0;
                const db = b?.created_at ? new Date(b.created_at).getTime() : 0;
                return db - da;
              })
            : [];
          const latestRiwayat = riwayatList[0] || null;

          const getSubVal = (subId) => {
            const stored =
              latestRiwayat?.data_asesmen?.[subId] ??
              pegawaiDetail?.penilaian?.[subId];
            if (stored === undefined || stored === null) return 0;
            if (typeof stored === "object") {
              const v = stored.nilai ?? stored.hasil ?? 0;
              return Number(v) || 0;
            }
            return Number(stored) || 0;
          };

          const getStandar = (subId) => {
            if (!standarMSK) return 5;
            if (Array.isArray(standarMSK)) {
              const found = standarMSK.find(
                (s) => String(s.subindikator_id) === String(subId)
              );
              return Number(found?.standar) || 5;
            }
            if (typeof standarMSK === "object") {
              return Number(standarMSK[subId] ?? standarMSK[String(subId)] ?? 5) || 5;
            }
            return 5;
          };

          const potensiInd = indikatorsList.find((it) =>
            String(it.indikator || it.penilaian || "").toLowerCase().includes("potensi talenta")
          );
          const potensiSubs = Array.isArray(potensiInd?.sub_indikators)
            ? potensiInd.sub_indikators.filter((s) => s.isactive)
            : [];

          const mskInd = indikatorsList.find((it) => {
            const n = String(it.indikator || it.penilaian || "").toLowerCase();
            return n.includes("kompetensi manajerial") || n.includes("sosial kultural") || n.includes("msk");
          });
          const mskSubs = Array.isArray(mskInd?.sub_indikators)
            ? mskInd.sub_indikators.filter((s) => s.isactive)
            : [];

          const POTENSI_SUB_IDS = [
            "d9e24abb-4df6-4c7e-92c1-6cb8088ada00",
            "3333b92a-e86f-41c0-b1e4-4700e77e9fa7",
            "4f0c4231-e86e-4b16-b151-ac11b13eca59",
            "35fb0dc8-2d7d-41d3-9085-9abf58134462",
            "ca73aeef-52da-407f-9a0b-177aacd8f584",
            "60f009e0-79dd-4a23-ab66-4af5bc5ea899",
            "4bb1d68c-d382-4b08-aad9-f527a0dc86ab",
            "6a9957cf-cbed-4e71-984d-4d81c6b7a3b0",
          ];
          const MSK_SUB_IDS = [
            "6f538801-0329-4b42-85a9-3ba076772128",
            "cc1527c1-c0a5-438c-a512-179c81ff9aaf",
            "39cce353-d016-408b-9242-09385c4df564",
            "23f8c574-3dc7-41c8-987a-f313c3c1d220",
            "51020d3b-aa2f-436d-a15c-0aa8493c9323",
            "51d8719d-d1e3-4cab-bf55-010df05a5ce8",
            "43669625-7af6-4680-a28b-89a5ca12e8a9",
            "09079d11-3c14-4b43-93c2-4d2f659fe7cd",
            "fc8e5a7e-a50b-4c3f-b92e-e9d0c867339f",
          ];

          const potensiMapped = POTENSI_SUB_IDS.map((sid, idx) => {
            const sub = potensiSubs.find((s) => String(s.id) === sid);
            return {
              no: idx + 1,
              skor: sub ? getSubVal(sub.id) : getSubVal(sid),
            };
          });

          const mskMapped = MSK_SUB_IDS.map((sid, idx) => {
            const sub = mskSubs.find((s) => String(s.id) === sid);
            const targetId = sub ? sub.id : sid;
            return {
              no: idx + 1,
              standar_level: getStandar(targetId),
              capaian_aktual: getSubVal(targetId),
            };
          });

          computedAsesmen = {
            ...(computedAsesmen || {}),
            potensi: potensiMapped,
            kompetensi: mskMapped,
          };
        }

        const init = createInitialDiagnosaData(
          mergedKonseling,
          konselorPegawai,
          computedAsesmen
        );
        setFormData(init);
        setTtdMode(init.pengesahan?.ttd_type === "upload" ? "upload" : "draw");
        setTtdDataUrl(payload?.ttd_data_url || null);
      } catch (err) {
        if (!active) return;
        setFormData(createInitialDiagnosaData(konseling, konselorPegawai));
        setTtdDataUrl(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [isOpen, konseling, konselorPegawai]);

  const potensiStats = useMemo(
    () => computePotensiStats(formData.bagian2),
    [formData.bagian2]
  );
  const kompetensiStats = useMemo(
    () => computeKompetensiStats(formData.bagian3),
    [formData.bagian3]
  );

  if (!isOpen || !konseling) return null;

  const updateBagian1 = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      bagian1: { ...prev.bagian1, [field]: value },
    }));
  };

  const updateBagian2Row = (idx, field, value) => {
    setFormData((prev) => {
      const next = [...prev.bagian2];
      next[idx] = { ...next[idx], [field]: value };
      return { ...prev, bagian2: next };
    });
  };

  const updateBagian3Row = (idx, field, value) => {
    setFormData((prev) => {
      const next = [...prev.bagian3];
      next[idx] = { ...next[idx], [field]: value };
      return { ...prev, bagian3: next };
    });
  };

  const updateBagian4 = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      bagian4: { ...prev.bagian4, [field]: value },
    }));
  };

  const updateBagian5 = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      bagian5: { ...prev.bagian5, [field]: value },
    }));
  };

  const updatePengesahan = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      pengesahan: { ...prev.pengesahan, [field]: value },
    }));
  };

  const updateTtdPos = (patch) => {
    setFormData((prev) => ({
      ...prev,
      pengesahan: {
        ...prev.pengesahan,
        ttd_position: {
          ...(prev.pengesahan?.ttd_position || { x: 0, y: 0, scale: 100 }),
          ...patch,
        },
      },
    }));
  };

  // Canvas drawing handlers
  const getCanvasPoint = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDownCanvas = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext("2d");
    const pt = getCanvasPoint(e);
    ctx.strokeStyle = penColor;
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    isDrawingRef.current = true;
  };

  const handlePointerMoveCanvas = (e) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const pt = getCanvasPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handlePointerUpCanvas = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    setTtdDataUrl(url);
    setTtdDirty(true);
    setClearTtdFlag(false);
    updatePengesahan("ttd_type", "draw");
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setTtdDataUrl(null);
    setTtdDirty(false);
    setClearTtdFlag(true);
  };

  const handleUploadSignature = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/jpg", "image/webp"].includes(file.type)) {
      Swal.fire({
        icon: "warning",
        title: "Format Tidak Didukung",
        text: "Gunakan gambar tanda tangan berformat PNG, JPG, atau WEBP.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      Swal.fire({
        icon: "warning",
        title: "Ukuran Terlalu Besar",
        text: "Ukuran maksimal gambar tanda tangan adalah 2 MB.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setTtdDataUrl(reader.result);
      setTtdDirty(true);
      setClearTtdFlag(false);
      updatePengesahan("ttd_type", "upload");
    };
    reader.readAsDataURL(file);
  };

  // Drag signature inside preview box
  const handleSigDragStart = (e) => {
    if (!ttdDataUrl) return;
    e.preventDefault();
    const box = previewBoxRef.current;
    if (!box) return;
    const pos = formData.pengesahan?.ttd_position || { x: 0, y: 0, scale: 100 };
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: Number(pos.x) || 0,
      origY: Number(pos.y) || 0,
      boxW: box.clientWidth || 260,
      boxH: box.clientHeight || 96,
    };

    const onMove = (ev) => {
      if (!dragStateRef.current) return;
      const dxPct = ((ev.clientX - dragStateRef.current.startX) / dragStateRef.current.boxW) * 100;
      const dyPct = ((ev.clientY - dragStateRef.current.startY) / dragStateRef.current.boxH) * 100;
      const nextX = Math.max(-40, Math.min(40, Math.round(dragStateRef.current.origX + dxPct)));
      const nextY = Math.max(-40, Math.min(40, Math.round(dragStateRef.current.origY + dyPct)));
      updateTtdPos({ x: nextX, y: nextY });
    };

    const onUp = () => {
      dragStateRef.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const payload = {
        formulir_diagnosa: formData,
        ...(ttdDirty && ttdDataUrl ? { ttd_data_url: ttdDataUrl } : {}),
        ...(clearTtdFlag ? { clear_ttd: true } : {}),
      };
      const res = await savePortalKonselingDiagnosa(userNip, konseling.id, payload);
      setTtdDirty(false);
      setClearTtdFlag(false);
      if (res?.ttd_data_url !== undefined) {
        setTtdDataUrl(res.ttd_data_url);
      }
      if (onSaved) onSaved(res?.data);
      Swal.fire({
        icon: "success",
        title: "Formulir Diagnosa Disimpan",
        text: "Data diagnosa dan pengesahan tanda tangan telah tersimpan.",
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Menyimpan",
        text: err.message || "Terjadi kesalahan saat menyimpan formulir diagnosa.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      setExportingPdf(true);
      await generateFormulirDiagnosaPdf({
        konseling,
        formulir: formData,
        ttdDataUrl,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Membuat PDF",
        text: err.message || "Tidak dapat mengunduh PDF formulir diagnosa.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const currentTabIdx = TABS.findIndex((t) => t.id === activeTab);
  const sigPos = formData.pengesahan?.ttd_position || { x: 0, y: 0, scale: 100 };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-[2px]"
      onClick={() => !saving && onClose()}
    >
      <div
        className="w-full max-w-6xl bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 bg-gradient-to-r from-[#1F4E78] to-[#3B5998] text-white flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold tracking-tight">
              Formulir Diagnosa Awal Konsultan SDMA
            </h3>
            <p className="text-sm text-blue-100 mt-0.5">
              {konseling.pegawai?.name} (NIP {konseling.pegawai?.nip}) •{" "}
              {konseling.unit_kerja || konseling.pegawai?.unit_organisasi_name || "-"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                showGuide
                  ? "bg-white text-[#1F4E78]"
                  : "bg-white/15 hover:bg-white/25 text-white border border-white/25"
              }`}
            >
              <i className="fas fa-book-open" />
              <span>Panduan & Kamus 10:20:70</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={exportingPdf || loading}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold bg-blue-50 text-[#3085d6] hover:bg-blue-100 transition-colors cursor-pointer disabled:opacity-50"
            >
              {exportingPdf ? (
                <i className="fas fa-spinner fa-spin" />
              ) : (
                <i className="fas fa-file-pdf" />
              )}
              <span>Unduh PDF</span>
            </button>
            <button
              type="button"
              onClick={() => !saving && onClose()}
              className="p-2 rounded-lg text-blue-100 hover:text-white hover:bg-white/15 cursor-pointer"
              title="Tutup"
            >
              <i className="fas fa-times text-base" />
            </button>
          </div>
        </div>

        {/* Section Tabs + Live KPI Bar */}
        <div className="px-6 py-3 border-b border-gray-200 dark:border-gray-700 bg-gray-50/80 dark:bg-gray-900/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 border border-blue-200 dark:border-blue-700"
                      : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="px-2.5 py-1 rounded-full font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200">
              Potensi: {potensiStats.total}/{potensiStats.maks} ({potensiStats.indeks.split(" ")[0]})
            </span>
            <span className="px-2.5 py-1 rounded-full font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300">
              JPM: {kompetensiStats.totalJpm.toFixed(1)}%
            </span>
          </div>
        </div>

        {/* Main Content + Optional Reference Drawer */}
        <div className="flex-1 overflow-hidden flex">
          <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm">
            {loading ? (
              <div className="space-y-3 py-8">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-14 rounded-xl bg-gray-100 dark:bg-gray-700/40 animate-pulse"
                  />
                ))}
              </div>
            ) : (
              <>
                {/* BAGIAN I */}
                {activeTab === "bagian1" && (
                  <div className="space-y-4">
                    <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 text-sm text-[#1F4E78] dark:text-blue-200">
                      <strong>Bagian I:</strong> Profil Demografi dan Target Jabatan Pegawai (data pegawai terisi otomatis dan dapat disesuaikan).
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          Nama Lengkap Pegawai
                        </label>
                        <input
                          type="text"
                          value={formData.bagian1.nama_pegawai}
                          onChange={(e) => updateBagian1("nama_pegawai", e.target.value)}
                          className="w-full px-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          Standar Level Kompetensi Target
                        </label>
                        <input
                          type="text"
                          value={formData.bagian1.standar_level_target}
                          onChange={(e) => updateBagian1("standar_level_target", e.target.value)}
                          placeholder="Contoh: Level 3 (Analis SDM Aparatur Ahli Muda)"
                          className="w-full px-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          NIP / Golongan Ruang
                        </label>
                        <input
                          type="text"
                          value={formData.bagian1.nip_golongan}
                          onChange={(e) => updateBagian1("nip_golongan", e.target.value)}
                          className="w-full px-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                            Asal Instrumen Asesmen
                          </label>
                          <CustomSelect
                            value={formData.bagian1.asal_instrumen}
                            onChange={(val) => updateBagian1("asal_instrumen", val)}
                            options={[
                              { value: "BKN", label: "BKN" },
                              { value: "BKD/Konsultan", label: "BKD / Konsultan" },
                            ]}
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                            Tanggal Asesmen
                          </label>
                          <input
                            type="date"
                            value={formData.bagian1.tanggal_asesmen}
                            onChange={(e) => updateBagian1("tanggal_asesmen", e.target.value)}
                            className="w-full px-3.5 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          Jabatan Saat Ini / Jenjang
                        </label>
                        <input
                          type="text"
                          value={formData.bagian1.jabatan_saat_ini}
                          onChange={(e) => updateBagian1("jabatan_saat_ini", e.target.value)}
                          className="w-full px-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          Periode Pelaksanaan IDP
                        </label>
                        <input
                          type="text"
                          value={formData.bagian1.periode_idp}
                          onChange={(e) => updateBagian1("periode_idp", e.target.value)}
                          placeholder="Contoh: April - Desember 2026 (Siklus 1 Tahun)"
                          className="w-full px-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          Unit Kerja (Biro / Bagian)
                        </label>
                        <input
                          type="text"
                          value={formData.bagian1.unit_kerja}
                          onChange={(e) => updateBagian1("unit_kerja", e.target.value)}
                          className="w-full px-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          Status Keselarasan Talenta
                        </label>
                        <CustomSelect
                          value={formData.bagian1.status_keselarasan}
                          onChange={(val) => updateBagian1("status_keselarasan", val)}
                          options={[
                            { value: "Selaras (Fit)", label: "Selaras (Fit)" },
                            { value: "Perlu Penyesuaian", label: "Perlu Penyesuaian" },
                          ]}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* BAGIAN II */}
                {activeTab === "bagian2" && (
                  <div className="space-y-4">
                    <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 flex flex-wrap items-center justify-between gap-2 text-sm text-[#1F4E78] dark:text-blue-200">
                      <span>
                        <strong>Bagian II:</strong> Diagnosa Aspek Potensi &amp; Person-Job Fit. Nilai skor bersifat <strong>readonly</strong> (diambil otomatis dari penilaian pegawai).
                      </span>
                      <span className="font-semibold">
                        Kriteria: &ge;32 Tight Fit | 24–31 Moderate Fit | &lt;24 Low Fit
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-[#1F4E78] text-white">
                            <th className="py-2.5 px-3 w-12 text-center">No</th>
                            <th className="py-2.5 px-3 min-w-[210px]">Atribut Potensi Psikologis</th>
                            <th className="py-2.5 px-3 w-28 text-center">Skor (1-5)</th>
                            <th className="py-2.5 px-3 w-32 text-center">Kategori Fit</th>
                            <th className="py-2.5 px-3 min-w-[260px]">
                              Catatan Klinis Asesor (Observable Latent Behavior)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                          {formData.bagian2.map((row, idx) => {
                            const kat = getKategoriFitPotensi(row.skor);
                            return (
                              <tr
                                key={row.no}
                                className="odd:bg-gray-50/60 dark:odd:bg-gray-900/30"
                              >
                                <td className="py-2.5 px-3 text-center font-semibold">{row.no}</td>
                                <td className="py-2.5 px-3 font-medium text-gray-900 dark:text-white">
                                  {row.atribut}
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <span
                                    title="Diambil otomatis dari penilaian pegawai (readonly)"
                                    className="inline-flex items-center justify-center w-14 py-1 text-sm font-bold rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-700 select-none"
                                  >
                                    {row.skor ?? 0}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <span
                                    className={`inline-flex px-2.5 py-0.5 rounded-full text-sm font-semibold ${
                                      kat === "Tinggi"
                                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                                        : kat === "Menengah"
                                        ? "bg-blue-50 text-[#3085d6] dark:bg-blue-900 dark:text-blue-200"
                                        : "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300"
                                    }`}
                                  >
                                    {kat}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3">
                                  <input
                                    type="text"
                                    value={row.catatan_klinis || ""}
                                    onChange={(e) =>
                                      updateBagian2Row(idx, "catatan_klinis", e.target.value)
                                    }
                                    placeholder="Observasi perilaku klinis..."
                                    className="w-full px-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                                  />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot>
                          <tr className="bg-[#D9E1F2] dark:bg-blue-900/40 font-bold text-gray-900 dark:text-white">
                            <td colSpan={2} className="py-2.5 px-3">
                              Total Skor Potensi &amp; Indeks Fit
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              {potensiStats.total} / {potensiStats.maks}
                            </td>
                            <td colSpan={2} className="py-2.5 px-3">
                              {potensiStats.indeks}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )}

                {/* BAGIAN III */}
                {activeTab === "bagian3" && (
                  <div className="space-y-4">
                    <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 text-sm text-[#1F4E78] dark:text-blue-200">
                      <strong>Bagian III:</strong> Matriks Identifikasi Gap Kompetensi dan Analisis JPM (PermenPANRB 38/2017). Standar dan Capaian bersifat <strong>readonly</strong> (otomatis dari standar jabatan &amp; penilaian pegawai).
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-[#1F4E78] text-white">
                            <th className="py-2.5 px-3 w-10 text-center">No</th>
                            <th className="py-2.5 px-3 min-w-[180px]">Domain Kompetensi</th>
                            <th className="py-2.5 px-3 w-24 text-center">Standar</th>
                            <th className="py-2.5 px-3 w-24 text-center">Capaian</th>
                            <th className="py-2.5 px-3 w-20 text-center">Gap</th>
                            <th className="py-2.5 px-3 w-24 text-center">JPM (%)</th>
                            <th className="py-2.5 px-3 w-28 text-center">Kategori</th>
                            <th className="py-2.5 px-3 min-w-[220px]">Bukti Perilaku Kritis</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                          {kompetensiStats.rows.map((row, idx) => (
                            <tr
                              key={row.no}
                              className="odd:bg-gray-50/60 dark:odd:bg-gray-900/30"
                            >
                              <td className="py-2.5 px-3 text-center font-semibold">{row.no}</td>
                              <td className="py-2.5 px-3 font-medium text-gray-900 dark:text-white">
                                {row.domain}
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <span
                                  title="Diambil otomatis dari standar kompetensi jabatan (readonly)"
                                  className="inline-flex items-center justify-center w-14 py-1 text-sm font-bold rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-700 select-none"
                                >
                                  {row.standar_level}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <span
                                  title="Diambil otomatis dari penilaian pegawai (readonly)"
                                  className="inline-flex items-center justify-center w-14 py-1 text-sm font-bold rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-700 select-none"
                                >
                                  {row.capaian_aktual}
                                </span>
                              </td>
                              <td
                                className={`py-2.5 px-3 text-center font-bold ${
                                  row.selisih_gap < 0
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-emerald-600 dark:text-emerald-400"
                                }`}
                              >
                                {row.selisih_gap}
                              </td>
                              <td className="py-2.5 px-3 text-center font-semibold">
                                {row.jpm_persen.toFixed(1)}%
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <span
                                  className={`inline-flex px-2.5 py-0.5 rounded-full text-sm font-semibold ${
                                    row.kategori_jpm === "Optimal"
                                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                                      : row.kategori_jpm === "Cukup"
                                      ? "bg-blue-50 text-[#3085d6] dark:bg-blue-900 dark:text-blue-200"
                                      : "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300"
                                  }`}
                                >
                                  {row.kategori_jpm}
                                </span>
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  type="text"
                                  value={row.bukti_perilaku || ""}
                                  onChange={(e) =>
                                    updateBagian3Row(idx, "bukti_perilaku", e.target.value)
                                  }
                                  placeholder="Bukti perilaku dari laporan..."
                                  className="w-full px-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-[#D9E1F2] dark:bg-blue-900/40 font-bold text-gray-900 dark:text-white">
                            <td colSpan={2} className="py-2.5 px-3">
                              Akumulasi Total &amp; Nilai JPM Jabatan
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              {kompetensiStats.totalStandar}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              {kompetensiStats.totalCapaian}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              {kompetensiStats.totalGap}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              {kompetensiStats.totalJpm.toFixed(1)}%
                            </td>
                            <td colSpan={2} className="py-2.5 px-3">
                              {kompetensiStats.kategori}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )}

                {/* BAGIAN IV */}
                {activeTab === "bagian4" && (
                  <div className="space-y-4">
                    <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 text-sm text-[#1F4E78] dark:text-blue-200">
                      <strong>Bagian IV:</strong> Diagnosa Literasi Digital dan Tripatha Karier (RIASEC / ECR).
                    </div>
                    <div className="space-y-4">
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          1. Capaian JPM Literasi Digital &amp; Gap Skills
                        </label>
                        <textarea
                          rows={3}
                          value={formData.bagian4.jpm_literasi_digital}
                          onChange={(e) =>
                            updateBagian4("jpm_literasi_digital", e.target.value)
                          }
                          placeholder="Tuliskan capaian JPM literasi digital, penguasaan tools/sistem, serta gap keahlian digital..."
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          2. Kode Minat Tripatha Karier (RIASEC)
                        </label>
                        <input
                          type="text"
                          value={formData.bagian4.kode_riasec}
                          onChange={(e) => updateBagian4("kode_riasec", e.target.value)}
                          placeholder="Contoh: S-I-C (Social - Investigative - Conventional)"
                          className="w-full px-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          3. Analisis Keselarasan Vokasional
                        </label>
                        <textarea
                          rows={4}
                          value={formData.bagian4.analisis_vokasional}
                          onChange={(e) =>
                            updateBagian4("analisis_vokasional", e.target.value)
                          }
                          placeholder="Uraikan keselarasan minat vokasional pegawai terhadap tuntutan jabatan saat ini maupun proyeksi karier..."
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* BAGIAN V */}
                {activeTab === "bagian5" && (
                  <div className="space-y-4">
                    <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 text-sm text-[#1F4E78] dark:text-blue-200">
                      <strong>Bagian V:</strong> Triangulasi Diagnostik dan Draf Hipotesis Intervensi (Model 10:20:70). Buka{" "}
                      <button
                        type="button"
                        onClick={() => setShowGuide(true)}
                        className="underline font-semibold cursor-pointer"
                      >
                        Panduan &amp; Kamus 10:20:70
                      </button>{" "}
                      untuk melihat referensi kegiatan Setjen DPD RI.
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          1. Kekuatan Utama (Core Strengths)
                        </label>
                        <textarea
                          rows={3}
                          value={formData.bagian5.kekuatan_utama}
                          onChange={(e) => updateBagian5("kekuatan_utama", e.target.value)}
                          placeholder="Kompetensi & potensi unggulan pegawai..."
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          2. Area Gap Kompetensi Prioritas
                        </label>
                        <textarea
                          rows={3}
                          value={formData.bagian5.area_gap_prioritas}
                          onChange={(e) => updateBagian5("area_gap_prioritas", e.target.value)}
                          placeholder="Domain yang memiliki selisih gap atau prioritas pengembangan..."
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                        3. Triangulasi Akar Masalah (Root Cause)
                      </label>
                      <textarea
                        rows={3}
                        value={formData.bagian5.akar_masalah}
                        onChange={(e) => updateBagian5("akar_masalah", e.target.value)}
                        placeholder="Sintesis keterkaitan antara aspek potensi, gap kompetensi, dan konteks pekerjaan..."
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                      />
                    </div>

                    <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-900/30 space-y-4">
                      <div className="font-bold text-gray-900 dark:text-white">
                        4. Draf Rekomendasi Intervensi Model 10:20:70 (Rencana Pengembangan Individu / IDP)
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          a. Pilar 70% (Experiential Learning / Assignment)
                        </label>
                        <textarea
                          rows={3}
                          value={formData.bagian5.pilar_70}
                          onChange={(e) => updateBagian5("pilar_70", e.target.value)}
                          placeholder="Contoh: Penugasan sebagai koordinator tim penyusunan kajian/SOP, proyek lintas biro..."
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          b. Pilar 20% (Social Learning / Mentoring &amp; Coaching)
                        </label>
                        <textarea
                          rows={3}
                          value={formData.bagian5.pilar_20}
                          onChange={(e) => updateBagian5("pilar_20", e.target.value)}
                          placeholder="Contoh: Executive mentoring dengan Kepala Biro/Bagian, coaching berkala..."
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          c. Pilar 10% (Formal Learning / Training &amp; Workshop)
                        </label>
                        <textarea
                          rows={3}
                          value={formData.bagian5.pilar_10}
                          onChange={(e) => updateBagian5("pilar_10", e.target.value)}
                          placeholder="Contoh: Bimtek PermenPANRB 38/2017, sertifikasi kompetensi, MOOC..."
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* PENGESAHAN & TTD */}
                {activeTab === "pengesahan" && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          Tempat Penandatanganan
                        </label>
                        <input
                          type="text"
                          value={formData.pengesahan.tempat}
                          onChange={(e) => updatePengesahan("tempat", e.target.value)}
                          className="w-full px-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          Tanggal Pengesahan
                        </label>
                        <input
                          type="date"
                          value={formData.pengesahan.tanggal}
                          onChange={(e) => updatePengesahan("tanggal", e.target.value)}
                          className="w-full px-3.5 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          Peran Penandatangan
                        </label>
                        <input
                          type="text"
                          value={formData.pengesahan.jabatan_penandatangan}
                          onChange={(e) =>
                            updatePengesahan("jabatan_penandatangan", e.target.value)
                          }
                          className="w-full px-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          Nama Konselor / Asesor
                        </label>
                        <input
                          type="text"
                          value={formData.pengesahan.nama_penandatangan}
                          onChange={(e) =>
                            updatePengesahan("nama_penandatangan", e.target.value)
                          }
                          className="w-full px-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          NIP Konselor / Asesor
                        </label>
                        <input
                          type="text"
                          value={formData.pengesahan.nip_penandatangan}
                          onChange={(e) =>
                            updatePengesahan("nip_penandatangan", e.target.value)
                          }
                          className="w-full px-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                          Jabatan Fungsional
                        </label>
                        <input
                          type="text"
                          value={formData.pengesahan.jabatan_fungsional}
                          onChange={(e) =>
                            updatePengesahan("jabatan_fungsional", e.target.value)
                          }
                          className="w-full px-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                      {/* Input Tanda Tangan */}
                      <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-900/30 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-gray-900 dark:text-white">
                            Pembubuhan Tanda Tangan
                          </span>
                          <div className="inline-flex rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden bg-white dark:bg-gray-800">
                            <button
                              type="button"
                              onClick={() => setTtdMode("draw")}
                              className={`px-3 py-1 text-sm font-semibold cursor-pointer ${
                                ttdMode === "draw"
                                  ? "bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200"
                                  : "text-gray-600 dark:text-gray-300"
                              }`}
                            >
                              Gambar Langsung
                            </button>
                            <button
                              type="button"
                              onClick={() => setTtdMode("upload")}
                              className={`px-3 py-1 text-sm font-semibold cursor-pointer ${
                                ttdMode === "upload"
                                  ? "bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200"
                                  : "text-gray-600 dark:text-gray-300"
                              }`}
                            >
                              Upload Gambar
                            </button>
                          </div>
                        </div>

                        {ttdMode === "draw" ? (
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between text-sm">
                              <div className="flex items-center gap-2">
                                <span className="text-gray-600 dark:text-gray-300">Tinta:</span>
                                {[
                                  { color: "#0f172a", label: "Hitam" },
                                  { color: "#1e3a8a", label: "Biru" },
                                ].map((c) => (
                                  <button
                                    key={c.color}
                                    type="button"
                                    onClick={() => setPenColor(c.color)}
                                    className={`px-2.5 py-0.5 rounded-md text-sm font-medium border cursor-pointer ${
                                      penColor === c.color
                                        ? "border-[#3085d6] bg-blue-50 text-[#3085d6]"
                                        : "border-gray-300 text-gray-600 dark:text-gray-300"
                                    }`}
                                  >
                                    {c.label}
                                  </button>
                                ))}
                              </div>
                              <button
                                type="button"
                                onClick={handleClearCanvas}
                                className="text-sm font-semibold text-red-600 hover:underline cursor-pointer"
                              >
                                Bersihkan
                              </button>
                            </div>
                            <canvas
                              ref={canvasRef}
                              width={460}
                              height={170}
                              onPointerDown={handlePointerDownCanvas}
                              onPointerMove={handlePointerMoveCanvas}
                              onPointerUp={handlePointerUpCanvas}
                              onPointerLeave={handlePointerUpCanvas}
                              className="w-full h-44 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-600 bg-white touch-none cursor-crosshair"
                            />
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                              Goreskan tanda tangan langsung di kotak putih di atas.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <label className="flex flex-col items-center justify-center h-44 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 cursor-pointer hover:border-[#3085d6] transition-colors p-4 text-center">
                              <i className="fas fa-cloud-upload-alt text-2xl text-[#3085d6] mb-2" />
                              <span className="font-semibold text-gray-700 dark:text-gray-200">
                                Pilih File Gambar Tanda Tangan
                              </span>
                              <span className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                Format PNG (disarankan transparan), JPG, atau WEBP (maks. 2 MB)
                              </span>
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                onChange={handleUploadSignature}
                                className="hidden"
                              />
                            </label>
                          </div>
                        )}
                      </div>

                      {/* Preview & Atur Posisi */}
                      <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-900/30 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-gray-900 dark:text-white">
                            Atur Posisi &amp; Ukuran pada Dokumen
                          </span>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => updateTtdPos({ x: 0, y: 0, scale: 100 })}
                              className="text-sm font-semibold text-[#3085d6] hover:underline cursor-pointer"
                            >
                              Reset Posisi
                            </button>
                            {ttdDataUrl && (
                              <button
                                type="button"
                                onClick={handleClearCanvas}
                                className="text-sm font-semibold text-red-600 hover:underline cursor-pointer"
                              >
                                Hapus TTD
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Interactive Signature Sheet Preview */}
                        <div className="p-4 rounded-xl bg-white border border-gray-200 text-gray-800 shadow-xs">
                          <div className="text-sm">
                            {formData.pengesahan.tempat || "Jakarta"},{" "}
                            {formatTanggalIndoLong(formData.pengesahan.tanggal)}
                          </div>
                          <div className="text-sm">
                            {formData.pengesahan.jabatan_penandatangan ||
                              "Analis SDM Aparatur / Asesor SDM"}
                            ,
                          </div>

                          <div
                            ref={previewBoxRef}
                            className="relative my-2 h-24 w-full rounded-lg border border-dashed border-blue-300 bg-blue-50/20 overflow-hidden select-none"
                          >
                            {ttdDataUrl ? (
                              <img
                                src={ttdDataUrl}
                                alt="Tanda tangan konselor"
                                onPointerDown={handleSigDragStart}
                                draggable={false}
                                style={{
                                  position: "absolute",
                                  left: `calc(50% + ${sigPos.x || 0}%)`,
                                  top: `calc(50% + ${sigPos.y || 0}%)`,
                                  transform: `translate(-50%, -50%) scale(${
                                    (sigPos.scale || 100) / 100
                                  })`,
                                  maxHeight: "82px",
                                  maxWidth: "180px",
                                  cursor: "grab",
                                }}
                              />
                            ) : (
                              <div className="h-full flex items-center justify-center text-sm text-gray-400">
                                Belum ada tanda tangan
                              </div>
                            )}
                          </div>

                          <div className="text-sm font-bold">
                            ( {formData.pengesahan.nama_penandatangan || "..."} )
                          </div>
                          <div className="text-sm text-gray-600">
                            NIP. {formData.pengesahan.nip_penandatangan || "..."}
                          </div>
                          <div className="text-sm text-gray-600">
                            Jabatan: {formData.pengesahan.jabatan_fungsional || "..."}
                          </div>
                        </div>

                        {/* Fine-tune sliders */}
                        <div className="grid grid-cols-3 gap-3 text-sm">
                          <div>
                            <label className="block font-medium text-gray-600 dark:text-gray-300 mb-1">
                              Horizontal ({sigPos.x || 0}%)
                            </label>
                            <input
                              type="range"
                              min={-40}
                              max={40}
                              value={sigPos.x || 0}
                              onChange={(e) => updateTtdPos({ x: Number(e.target.value) })}
                              className="w-full accent-[#3085d6]"
                            />
                          </div>
                          <div>
                            <label className="block font-medium text-gray-600 dark:text-gray-300 mb-1">
                              Vertikal ({sigPos.y || 0}%)
                            </label>
                            <input
                              type="range"
                              min={-40}
                              max={40}
                              value={sigPos.y || 0}
                              onChange={(e) => updateTtdPos({ y: Number(e.target.value) })}
                              className="w-full accent-[#3085d6]"
                            />
                          </div>
                          <div>
                            <label className="block font-medium text-gray-600 dark:text-gray-300 mb-1">
                              Ukuran ({sigPos.scale || 100}%)
                            </label>
                            <input
                              type="range"
                              min={50}
                              max={150}
                              value={sigPos.scale || 100}
                              onChange={(e) => updateTtdPos({ scale: Number(e.target.value) })}
                              className="w-full accent-[#3085d6]"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Slide-in Panduan & Kamus Intervensi Panel */}
          {showGuide && (
            <div className="w-full md:w-[400px] border-l border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/60 overflow-y-auto p-5 space-y-5 text-sm">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-gray-900 dark:text-white">
                  Panduan JPM &amp; Kamus 10:20:70
                </h4>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                >
                  <i className="fas fa-times" />
                </button>
              </div>

              <div className="space-y-2.5">
                <div className="font-semibold text-[#1F4E78] dark:text-blue-300">
                  1. Panduan JPM (PermenPANRB 38/2017)
                </div>
                {PANDUAN_JPM.map((p) => (
                  <div
                    key={p.kategori}
                    className="p-3 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-gray-900 dark:text-white">
                        {p.rentang}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-sm font-semibold border ${p.badgeClass}`}>
                        {p.kategori}
                      </span>
                    </div>
                    <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                      {p.definisi}
                    </p>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5">
                <div className="font-semibold text-[#1F4E78] dark:text-blue-300">
                  2. Kamus Intervensi Model 10:20:70 (Setjen DPD RI)
                </div>
                {KAMUS_INTERVENSI_10_20_70.map((k) => (
                  <div
                    key={k.proporsi}
                    className="p-3 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-gray-900 dark:text-white">{k.pilar}</span>
                      <span className="px-2 py-0.5 rounded-full text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200">
                        {k.proporsi}
                      </span>
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-gray-600 dark:text-gray-300">
                      {k.kegiatan.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                    <div className="pt-1 border-t border-gray-100 dark:border-gray-700 text-gray-500 dark:text-gray-400">
                      <strong>Eviden:</strong> {k.output}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentTabIdx <= 0}
              onClick={() => setActiveTab(TABS[currentTabIdx - 1].id)}
              className="px-3.5 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 cursor-pointer"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={currentTabIdx >= TABS.length - 1}
              onClick={() => setActiveTab(TABS[currentTabIdx + 1].id)}
              className="px-3.5 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 cursor-pointer"
            >
              Berikutnya
            </button>
          </div>

          <div className="flex items-center gap-3">
            <IconButton
              onClick={() => !saving && onClose()}
              variant="default"
              size="lg"
              disabled={saving}
            >
              Tutup
            </IconButton>
            <IconButton
              onClick={handleSave}
              disabled={saving || loading}
              variant="blue"
              size="lg"
            >
              {saving && <i className="fas fa-spinner fa-spin mr-2" />}
              <span>Simpan Formulir Diagnosa</span>
            </IconButton>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FormulirDiagnosaModal;
