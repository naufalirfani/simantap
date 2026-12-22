import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Swal from "sweetalert2";
import IconButton from "./IconButton";
import { PRIMARY_COLORS } from "../config/colors";
import {
  deleteKonseling,
  downloadKonselingCatatanAttachment,
  downloadKonselingQuestionAttachment,
  fetchKonselingAvailableInfo,
  fetchKonselingDiagnosa,
  fetchKonselingRekamanBlobUrl,
  fetchPegawaiKonselings,
  submitKonseling,
} from "../services/apiService";
import { generateFormulirDiagnosaPdf } from "../utils/diagnosaPdfGenerator";

const STATUS_STYLE = {
  Diajukan:
    "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
  Diterima:
    "bg-blue-50 text-[#3085d6] border border-blue-200 dark:bg-blue-900 dark:text-blue-200 dark:border-blue-800",
  Selesai:
    "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
  Ditolak:
    "bg-red-50 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800",
  Dibatalkan:
    "bg-gray-100 text-gray-600 border border-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:border-gray-600",
};

const formatDateLong = (dateStr) => {
  if (!dateStr) return "-";
  const d = new Date(dateStr + "T00:00:00");
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

const formatDateShort = (dateStr) => {
  if (!dateStr) return "-";
  const d = new Date(dateStr + "T00:00:00");
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

const KonselingPegawaiSection = ({
  pegawaiId,
  canSubmit = true,
  openModalTrigger = 0,
  tutorialOpenModal = false,
  tutorialButtonRef = null,
  tutorialModalRef = null,
}) => {
  const [konselings, setKonselings] = useState([]);
  const [hasActive, setHasActive] = useState(false);
  const [availableInfo, setAvailableInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedKonselorId, setSelectedKonselorId] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [noWa, setNoWa] = useState("");
  const [keperluan, setKeperluan] = useState("");
  const [questions, setQuestions] = useState([""]);
  const [selectedSubIndikatorIds, setSelectedSubIndikatorIds] = useState([]);
  const [subSearch, setSubSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Video preview state
  const [videoUrls, setVideoUrls] = useState({});
  const [loadingVideoId, setLoadingVideoId] = useState(null);
  const [downloadingDiagnosaId, setDownloadingDiagnosaId] = useState(null);

  const loadData = useCallback(async () => {
    if (!pegawaiId) return;
    try {
      setLoading(true);
      const [histRes, availRes] = await Promise.all([
        fetchPegawaiKonselings(pegawaiId),
        fetchKonselingAvailableInfo(pegawaiId),
      ]);
      setKonselings(histRes?.data || []);
      setHasActive(Boolean(histRes?.has_active_konseling));
      setAvailableInfo(availRes?.data || null);
    } catch (err) {
      console.error("Error loading konseling data:", err);
    } finally {
      setLoading(false);
    }
  }, [pegawaiId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const konselorList = useMemo(() => availableInfo?.konselors || [], [availableInfo]);
  const indikatorList = useMemo(() => availableInfo?.indikators || [], [availableInfo]);
  const konselorListRef = useRef([]);
  const lastTriggerRef = useRef(0);

  useEffect(() => {
    konselorListRef.current = konselorList;
  }, [konselorList]);

  const selectedKonselor = useMemo(
    () => konselorList.find((k) => k.id === selectedKonselorId) || null,
    [konselorList, selectedKonselorId]
  );

  const availableDates = useMemo(
    () => selectedKonselor?.available_dates || [],
    [selectedKonselor]
  );

  const availableSlotsForDate = useMemo(() => {
    const found = availableDates.find((d) => d.tanggal === selectedDate);
    return found?.slots || [];
  }, [availableDates, selectedDate]);

  const openModal = useCallback(async () => {
    if (hasActive) {
      Swal.fire({
        icon: "info",
        title: "Konseling Sedang Berjalan",
        text: "Anda hanya dapat mengajukan 1 konseling aktif sampai konseling selesai atau ditolak.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }
    let latestKonselors = konselorListRef.current;
    let defaultNoWa = availableInfo?.default_no_wa || "";
    try {
      const availRes = await fetchKonselingAvailableInfo(pegawaiId);
      if (availRes?.data) {
        setAvailableInfo(availRes.data);
        latestKonselors = availRes.data.konselors || [];
        if (availRes.data.default_no_wa) {
          defaultNoWa = availRes.data.default_no_wa;
        }
      }
    } catch {
      // fallback to cached konselorList
    }
    const firstK = latestKonselors[0] || null;
    setSelectedKonselorId(firstK?.id || "");
    const firstDate = firstK?.available_dates?.[0]?.tanggal || "";
    setSelectedDate(firstDate);
    setSelectedSlot(firstK?.available_dates?.[0]?.slots?.[0] || null);
    setNoWa(defaultNoWa);
    setKeperluan("");
    setQuestions([""]);
    setSelectedSubIndikatorIds([]);
    setSubSearch("");
    setIsModalOpen(true);
  }, [hasActive, pegawaiId, availableInfo?.default_no_wa]);

  useEffect(() => {
    if (
      openModalTrigger > 0 &&
      openModalTrigger !== lastTriggerRef.current &&
      canSubmit
    ) {
      lastTriggerRef.current = openModalTrigger;
      openModal();
    }
  }, [openModalTrigger, canSubmit, openModal]);

  useEffect(() => {
    if (tutorialOpenModal) {
      const firstK = konselorListRef.current[0] || null;
      setSelectedKonselorId(firstK?.id || "");
      const firstDate = firstK?.available_dates?.[0]?.tanggal || "";
      setSelectedDate(firstDate);
      setSelectedSlot(firstK?.available_dates?.[0]?.slots?.[0] || null);
      setIsModalOpen(true);
    } else {
      setIsModalOpen(false);
    }
  }, [tutorialOpenModal]);

  const handleSelectKonselor = (kId) => {
    setSelectedKonselorId(kId);
    const found = konselorList.find((k) => k.id === kId);
    const firstDate = found?.available_dates?.[0]?.tanggal || "";
    setSelectedDate(firstDate);
    setSelectedSlot(found?.available_dates?.[0]?.slots?.[0] || null);
  };

  const handleSelectDate = (dateStr) => {
    setSelectedDate(dateStr);
    const found = availableDates.find((d) => d.tanggal === dateStr);
    setSelectedSlot(found?.slots?.[0] || null);
  };

  const handleAddQuestion = () => {
    setQuestions((prev) => [...prev, ""]);
  };

  const handleUpdateQuestion = (idx, val) => {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? val : q)));
  };

  const handleRemoveQuestion = (idx) => {
    setQuestions((prev) => (prev.length <= 1 ? [""] : prev.filter((_, i) => i !== idx)));
  };

  const toggleSubIndikator = (subId) => {
    setSelectedSubIndikatorIds((prev) =>
      prev.includes(subId) ? prev.filter((id) => id !== subId) : [...prev, subId]
    );
  };

  const toggleIndikatorGroup = (ind) => {
    const ids = (ind.sub_indikators || []).map((s) => s.id);
    if (ids.length === 0) return;
    const allSelected = ids.every((id) => selectedSubIndikatorIds.includes(id));
    setSelectedSubIndikatorIds((prev) =>
      allSelected
        ? prev.filter((id) => !ids.includes(id))
        : Array.from(new Set([...prev, ...ids]))
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedKonselorId || !selectedDate || !selectedSlot) {
      Swal.fire({
        icon: "warning",
        title: "Jadwal Belum Lengkap",
        text: "Pilih konselor, tanggal, dan jam konsultasi yang tersedia.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }

    const cleanWa = noWa.trim();
    const waDigits = cleanWa.replace(/\D/g, "");
    if (!cleanWa || waDigits.length < 8) {
      Swal.fire({
        icon: "warning",
        title: "Nomor WhatsApp Wajib Diisi",
        text: "Harap isi Nomor WhatsApp yang aktif (minimal 8 digit) untuk komunikasi lebih lanjut.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }

    if (!keperluan.trim()) {
      Swal.fire({
        icon: "warning",
        title: "Keperluan Kosong",
        text: "Harap tuliskan keperluan konsultasi Anda.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }

    try {
      setSubmitting(true);
      await submitKonseling({
        pegawai_id: pegawaiId,
        konselor_id: selectedKonselorId,
        tanggal: selectedDate,
        jam_mulai: selectedSlot.jam_mulai,
        jam_selesai: selectedSlot.jam_selesai,
        no_wa: cleanWa,
        keperluan: keperluan.trim(),
        pertanyaan: questions.map((q) => q.trim()).filter(Boolean),
        subindikator_ids: selectedSubIndikatorIds,
      });
      setIsModalOpen(false);
      await loadData();
      Swal.fire({
        icon: "success",
        title: "Pengajuan Terkirim",
        text: "Pengajuan konsultasi Anda telah dikirim ke konselor.",
        timer: 2000,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Mengajukan",
        text: err.message || "Terjadi kesalahan saat mengirim pengajuan.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    const confirm = await Swal.fire({
      icon: "warning",
      title: "Hapus Pengajuan Konsultasi?",
      text: "Pengajuan yang masih berstatus Diajukan ini akan dihapus.",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: PRIMARY_COLORS.red,
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;

    try {
      await deleteKonseling(id, pegawaiId);
      await loadData();
      Swal.fire({
        icon: "success",
        title: "Dihapus",
        text: "Pengajuan konsultasi berhasil dihapus.",
        timer: 1600,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Menghapus",
        text: err.message || "Gagal menghapus pengajuan konsultasi.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    }
  };

  const handleLoadVideo = async (id) => {
    if (videoUrls[id]) return;
    try {
      setLoadingVideoId(id);
      const url = await fetchKonselingRekamanBlobUrl(id);
      setVideoUrls((prev) => ({ ...prev, [id]: url }));
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Memuat Video",
        text: err.message || "Tidak dapat memutar rekaman video.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setLoadingVideoId(null);
    }
  };

  const handleDownloadDiagnosaPdf = async (item) => {
    try {
      setDownloadingDiagnosaId(item.id);
      const res = await fetchKonselingDiagnosa(item.id);
      const payload = res?.data;
      if (!payload?.formulir_diagnosa) {
        Swal.fire({
          icon: "info",
          title: "Belum Tersedia",
          text: "Hasil formulir diagnosa belum tersedia untuk sesi ini.",
          confirmButtonColor: PRIMARY_COLORS.blue,
        });
        return;
      }
      await generateFormulirDiagnosaPdf({
        konseling: payload.konseling || item,
        formulir: payload.formulir_diagnosa,
        ttdDataUrl: payload.ttd_data_url || null,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Mengunduh PDF",
        text: err.message || "Tidak dapat mengunduh PDF hasil diagnosa.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setDownloadingDiagnosaId(null);
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden mb-6">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg md:text-xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
            <i className="fas fa-comments text-[#3085d6] dark:text-blue-300" />
            <span>Konsultasi Manajemen Talenta</span>
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {availableInfo?.unit_kerja
              ? `Unit layanan: ${availableInfo.unit_kerja}`
              : "Ajukan sesi konsultasi dengan konselor unit kerja Anda"}
          </p>
        </div>

        {canSubmit && (
          <div ref={tutorialButtonRef} className="inline-block">
            <IconButton
              onClick={openModal}
              variant="primary"
              size="lg"
              disabled={hasActive || loading}
              title={
                hasActive
                  ? "Anda masih memiliki pengajuan konseling yang aktif"
                  : "Ajukan sesi konsultasi baru"
              }
            >
              <i className="fas fa-calendar-plus mr-2" />
              {hasActive ? "Konseling Sedang Berjalan" : "Ajukan Konsultasi"}
            </IconButton>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="p-6">
        {loading ? (
          <div className="space-y-3">
            <div className="h-20 rounded-lg bg-gray-100 dark:bg-gray-700/40 animate-pulse" />
          </div>
        ) : konselings.length === 0 ? (
          <div className="text-center py-8">
            <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 flex items-center justify-center mx-auto mb-3">
              <i className="fas fa-user-tie text-lg" />
            </div>
            <p className="text-base font-semibold text-gray-800 dark:text-white">
              Belum Ada Riwayat Konsultasi
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-md mx-auto">
              Anda dapat mengajukan konsultasi manajemen talenta sesuai jadwal konselor yang mengampu unit kerja Anda.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {konselings.map((item) => {
              const kPegawai = item.konselor?.pegawai || {};
              const qList = item.pertanyaan || [];

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-gray-200 dark:border-gray-700 p-4 md:p-5 bg-gray-50/50 dark:bg-gray-900/30 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-3 py-1 rounded-full text-sm font-semibold ${
                            STATUS_STYLE[item.status] || STATUS_STYLE.Diajukan
                          }`}
                        >
                          {item.status}
                        </span>
                        <span className="text-sm text-gray-600 dark:text-gray-300">
                          <i className="fas fa-calendar mr-1.5" />
                          {formatDateLong(item.tanggal)} • {item.jam_mulai}–{item.jam_selesai} WIB
                        </span>
                      </div>

                      <div className="mt-2 text-base font-semibold text-gray-900 dark:text-white">
                        Konselor: {kPegawai.name || "-"}
                        {kPegawai.nip ? (
                          <span className="text-sm font-normal text-gray-500 dark:text-gray-400 ml-1.5">
                            ({kPegawai.nip})
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {canSubmit && item.status === "Diajukan" && (
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors cursor-pointer self-start"
                      >
                        <i className="fas fa-trash" />
                        <span>Hapus Pengajuan</span>
                      </button>
                    )}
                  </div>

                  <div className="text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 rounded-lg p-3.5 border border-gray-200/80 dark:border-gray-700">
                    <div className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-1">
                      Keperluan Konsultasi
                    </div>
                    <p className="whitespace-pre-line">{item.keperluan}</p>
                  </div>

                  {Array.isArray(item.subindikator_konsultasi) &&
                    item.subindikator_konsultasi.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-sm font-semibold text-gray-600 dark:text-gray-300">
                          Indikator / Subindikator yang Ditanyakan &amp; Saran Konselor
                        </div>
                        {item.subindikator_konsultasi.map((sub, idx) => (
                          <div
                            key={sub.subindikator_id || idx}
                            className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-3.5 space-y-1.5"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-0.5 rounded-full text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200">
                                {sub.indikator_name || "Indikator"}
                              </span>
                              <span className="text-sm font-semibold text-gray-900 dark:text-white">
                                {sub.subindikator_name}
                              </span>
                            </div>
                            {sub.saran_konselor ? (
                              <div className="text-sm text-gray-700 dark:text-gray-300 pl-3 border-l-2 border-[#3085d6]">
                                <span className="font-semibold text-[#3085d6] dark:text-blue-300">
                                  Saran / Catatan Konselor:{" "}
                                </span>
                                <span className="whitespace-pre-line">{sub.saran_konselor}</span>
                              </div>
                            ) : (
                              <div className="text-sm text-gray-400 italic">
                                Menunggu saran / masukan dari konselor...
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                  {qList.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-sm font-semibold text-gray-600 dark:text-gray-300">
                        Pertanyaan & Jawaban Konselor
                      </div>
                      {qList.map((q, idx) => (
                        <div
                          key={q.id || idx}
                          className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-3.5 space-y-1.5"
                        >
                          <div className="text-sm font-semibold text-gray-900 dark:text-white">
                            {idx + 1}. {q.pertanyaan}
                          </div>
                          {q.jawaban ? (
                            <div className="text-sm text-gray-700 dark:text-gray-300 pl-3 border-l-2 border-[#3085d6]">
                              <span className="font-semibold text-[#3085d6] dark:text-blue-300">
                                Jawaban Konselor:{" "}
                              </span>
                              {q.jawaban}
                            </div>
                          ) : (
                            <div className="text-sm italic text-gray-400">
                              Belum ada jawaban tertulis dari konselor.
                            </div>
                          )}
                          {q.attachment_filename && (
                            <div className="pt-1 flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  downloadKonselingQuestionAttachment(
                                    item.id,
                                    q.id,
                                    q.attachment_filename
                                  )
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer"
                              >
                                <i className="fas fa-paperclip" />
                                <span>Unduh Lampiran: {q.attachment_filename}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {(item.catatan_konselor || item.catatan_attachment_filename) && (
                    <div className="rounded-lg bg-blue-50 dark:bg-blue-900 border border-blue-200 dark:border-blue-800 p-3.5 text-sm text-[#3085d6] dark:text-blue-200 space-y-2">
                      {item.catatan_konselor && (
                        <div>
                          <span className="font-semibold">Catatan Konselor: </span>
                          {item.catatan_konselor}
                        </div>
                      )}
                      {item.catatan_attachment_filename && (
                        <div>
                          <button
                            type="button"
                            onClick={() =>
                              downloadKonselingCatatanAttachment(
                                item.id,
                                item.catatan_attachment_filename
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold bg-white/80 dark:bg-gray-800 text-[#3085d6] dark:text-blue-200 hover:bg-white dark:hover:bg-gray-700 transition-colors cursor-pointer"
                          >
                            <i className="fas fa-paperclip" />
                            <span>Unduh Lampiran Catatan: {item.catatan_attachment_filename}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Rekaman Hasil Konsultasi */}
                  {item.rekaman_type && (
                    <div className="rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-3.5 space-y-2.5">
                      <div className="text-sm font-semibold text-gray-800 dark:text-white flex items-center gap-2">
                        <i className="fas fa-video text-[#3085d6] dark:text-blue-300" />
                        <span>Rekaman Hasil Konsultasi</span>
                      </div>

                      {item.rekaman_type === "link" && item.rekaman_url && (
                        <a
                          href={item.rekaman_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors"
                        >
                          <i className="fas fa-external-link-alt" />
                          <span>Buka Tautan Rekaman</span>
                        </a>
                      )}

                      {item.rekaman_type === "file" && (
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="text-sm text-gray-600 dark:text-gray-300">
                              {item.rekaman_filename || "rekaman-konsultasi.mp4"}
                            </span>
                            {!videoUrls[item.id] && (
                              <button
                                type="button"
                                onClick={() => handleLoadVideo(item.id)}
                                disabled={loadingVideoId === item.id}
                                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {loadingVideoId === item.id ? (
                                  <i className="fas fa-spinner fa-spin" />
                                ) : (
                                  <i className="fas fa-play" />
                                )}
                                <span>Putar Video Rekaman</span>
                              </button>
                            )}
                          </div>

                          {videoUrls[item.id] && (
                            <video
                              controls
                              src={videoUrls[item.id]}
                              className="w-full max-w-xl rounded-lg border border-gray-200 dark:border-gray-700 bg-black"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Hasil Formulir Diagnosa Konsultan */}
                  {item.has_formulir_diagnosa && (
                    <div className="rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-white">
                        <i className="fas fa-file-medical-alt text-[#3085d6] dark:text-blue-300" />
                        <span>Hasil Formulir Diagnosa Konsultan (IDP &amp; Gap Kompetensi)</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDownloadDiagnosaPdf(item)}
                        disabled={downloadingDiagnosaId === item.id}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {downloadingDiagnosaId === item.id ? (
                          <i className="fas fa-spinner fa-spin" />
                        ) : (
                          <i className="fas fa-file-pdf" />
                        )}
                        <span>Unduh Hasil Diagnosa (PDF)</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Ajukan Konsultasi */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
          onClick={() => !submitting && setIsModalOpen(false)}
        >
          <div
            ref={tutorialModalRef}
            className="w-full max-w-3xl bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  Ajukan Konsultasi Talenta
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                  {availableInfo?.unit_kerja || "Pilih jadwal sesuai ketersediaan konselor unit Anda"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !submitting && setIsModalOpen(false)}
                className="p-2 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
              >
                <i className="fas fa-times" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
              {konselorList.length === 0 ? (
                <div className="p-5 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-sm text-amber-800 dark:text-amber-200">
                  Belum ada konselor manajemen talenta yang ditetapkan untuk unit kerja Anda. Silakan hubungi pengelola kepegawaian.
                </div>
              ) : (
                <>
                  {/* 1. Pilih Konselor */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">
                      1. Konselor Unit Anda
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {konselorList.map((k) => {
                        const selected = k.id === selectedKonselorId;
                        return (
                          <button
                            key={k.id}
                            type="button"
                            onClick={() => handleSelectKonselor(k.id)}
                            className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                              selected
                                ? "border-[#3085d6] bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200"
                                : "border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/40"
                            }`}
                          >
                            <div className="text-sm font-semibold text-gray-900 dark:text-white">
                              {k.pegawai?.name}
                            </div>
                            <div className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                              {k.pegawai?.jabatan_name || k.pegawai?.nip}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 2. Pilih Tanggal & Jam */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">
                      2. Pilih Tanggal & Waktu Tersedia
                    </label>

                    {availableDates.length === 0 ? (
                      <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 text-sm text-gray-500 dark:text-gray-400">
                        Konselor belum memiliki jadwal tersedia dalam 14 hari ke depan.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex flex-wrap gap-2">
                          {availableDates.map((d) => {
                            const active = d.tanggal === selectedDate;
                            return (
                              <button
                                key={d.tanggal}
                                type="button"
                                onClick={() => handleSelectDate(d.tanggal)}
                                className={`px-3.5 py-2 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
                                  active
                                    ? "border-[#3085d6] bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200"
                                    : "border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/40"
                                }`}
                              >
                                {formatDateShort(d.tanggal)}
                              </button>
                            );
                          })}
                        </div>

                        {availableSlotsForDate.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {availableSlotsForDate.map((slot) => {
                              const active =
                                selectedSlot?.jam_mulai === slot.jam_mulai &&
                                selectedSlot?.jam_selesai === slot.jam_selesai;
                              return (
                                <button
                                  key={`${slot.jam_mulai}-${slot.jam_selesai}`}
                                  type="button"
                                  onClick={() => setSelectedSlot(slot)}
                                  className={`px-3.5 py-2 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
                                    active
                                      ? "border-teal-600 bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300"
                                      : "border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/40"
                                  }`}
                                >
                                  {slot.jam_mulai} – {slot.jam_selesai}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 3. Nomor WhatsApp */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">
                      3. Nomor WhatsApp Aktif <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <i className="fab fa-whatsapp absolute left-3 top-1/2 -translate-y-1/2 text-emerald-600 dark:text-emerald-400 text-base" />
                      <input
                        type="text"
                        required
                        value={noWa}
                        onChange={(e) => setNoWa(e.target.value)}
                        placeholder="Contoh: 081234567890"
                        className="w-full pl-9 pr-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      Digunakan konselor untuk koordinasi atau komunikasi lanjutan sesi konsultasi.
                    </p>
                  </div>

                  {/* 4. Keperluan */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">
                      4. Keperluan Konsultasi <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={keperluan}
                      onChange={(e) => setKeperluan(e.target.value)}
                      placeholder="Jelaskan topik atau keperluan konsultasi Anda (misal: rencana pengembangan kompetensi, jalur karier, hasil asesmen)..."
                      className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                  </div>

                  {/* 4. Pilih Indikator / Subindikator yang Ingin Ditanyakan */}
                  {indikatorList.length > 0 && (
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200">
                          5. Indikator / Subindikator yang Ingin Ditanyakan (Opsional, Bisa &gt; 1)
                        </label>
                        <span className="text-sm font-semibold text-[#3085d6] dark:text-blue-300">
                          {selectedSubIndikatorIds.length} dipilih
                        </span>
                      </div>

                      <div className="mb-2.5 relative">
                        <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                        <input
                          type="text"
                          value={subSearch}
                          onChange={(e) => setSubSearch(e.target.value)}
                          placeholder="Cari indikator atau subindikator..."
                          className="w-full pl-9 pr-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>

                      <div className="max-h-56 overflow-y-auto rounded-xl border border-gray-200 dark:border-gray-700 divide-y divide-gray-200 dark:divide-gray-700 bg-gray-50/50 dark:bg-gray-900/30">
                        {indikatorList
                          .map((ind) => {
                            const term = subSearch.trim().toLowerCase();
                            const indMatch = ind.indikator.toLowerCase().includes(term);
                            const subs = term && !indMatch
                              ? (ind.sub_indikators || []).filter((s) =>
                                  s.subindikator.toLowerCase().includes(term)
                                )
                              : ind.sub_indikators || [];
                            return { ...ind, filteredSubs: subs };
                          })
                          .filter((ind) => ind.filteredSubs.length > 0)
                          .map((ind) => {
                            const allIds = (ind.sub_indikators || []).map((s) => s.id);
                            const allChecked =
                              allIds.length > 0 &&
                              allIds.every((id) => selectedSubIndikatorIds.includes(id));
                            return (
                              <div key={ind.id} className="p-3 space-y-2">
                                <label className="flex items-center justify-between gap-2 cursor-pointer">
                                  <span className="text-sm font-bold text-gray-800 dark:text-white">
                                    {ind.indikator}
                                  </span>
                                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3085d6] dark:text-blue-300">
                                    <input
                                      type="checkbox"
                                      checked={allChecked}
                                      onChange={() => toggleIndikatorGroup(ind)}
                                      className="rounded text-[#3085d6]"
                                    />
                                    <span>Pilih Semua</span>
                                  </span>
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-1">
                                  {ind.filteredSubs.map((sub) => {
                                    const checked = selectedSubIndikatorIds.includes(sub.id);
                                    return (
                                      <label
                                        key={sub.id}
                                        className={`flex items-start gap-2 p-2 rounded-lg border text-sm cursor-pointer transition-colors ${
                                          checked
                                            ? "border-[#3085d6] bg-blue-50 dark:bg-blue-900/40 text-[#3085d6] dark:text-blue-200 font-medium"
                                            : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/40"
                                        }`}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={() => toggleSubIndikator(sub.id)}
                                          className="mt-0.5 rounded text-[#3085d6]"
                                        />
                                        <span>{sub.subindikator}</span>
                                      </label>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  {/* 5. Pertanyaan */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200">
                        {indikatorList.length > 0 ? "5." : "4."} Pertanyaan untuk Konselor (Opsional)
                      </label>
                      <button
                        type="button"
                        onClick={handleAddQuestion}
                        className="text-sm font-semibold text-[#3085d6] dark:text-blue-300 hover:underline cursor-pointer"
                      >
                        + Tambah Pertanyaan
                      </button>
                    </div>
                    <div className="space-y-2">
                      {questions.map((q, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={q}
                            onChange={(e) => handleUpdateQuestion(idx, e.target.value)}
                            placeholder={`Pertanyaan ${idx + 1}...`}
                            className="flex-1 px-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                          />
                          {questions.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveQuestion(idx)}
                              className="p-2 text-gray-400 hover:text-red-500 cursor-pointer"
                            >
                              <i className="fas fa-times text-sm" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </form>

            <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 flex items-center justify-end gap-3">
              <IconButton
                onClick={() => !submitting && setIsModalOpen(false)}
                variant="default"
                size="lg"
                disabled={submitting}
              >
                Batal
              </IconButton>
              {konselorList.length > 0 && availableDates.length > 0 && (
                <IconButton
                  onClick={handleSubmit}
                  disabled={submitting}
                  variant="primary"
                  size="lg"
                >
                  {submitting && <i className="fas fa-spinner fa-spin mr-2 text-sm" />}
                  <span>Kirim Pengajuan</span>
                </IconButton>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default KonselingPegawaiSection;
