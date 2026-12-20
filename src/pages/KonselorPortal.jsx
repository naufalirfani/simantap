import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { useAuth } from "../context/AuthContext";
import { PRIMARY_COLORS } from "../config/colors";
import logo from "../assets/logo.png";
import {
  addPortalUnavailableDate,
  answerPortalKonselingQuestions,
  deletePortalCatatanAttachment,
  deletePortalKonselingRekaman,
  deletePortalQuestionAttachment,
  deletePortalUnavailableDate,
  downloadKonselingCatatanAttachment,
  downloadKonselingQuestionAttachment,
  fetchKonselingDiagnosa,
  fetchKonselingRekamanBlobUrl,
  fetchPortalJadwals,
  fetchPortalKonselings,
  fetchPortalUnitPegawais,
  syncPortalJadwals,
  updatePortalKonselingStatus,
  uploadPortalCatatanAttachment,
  uploadPortalKonselingRekaman,
  uploadPortalQuestionAttachment,
} from "../services/apiService";
import FormulirDiagnosaModal from "../components/FormulirDiagnosaModal";
import CustomSelect from "../components/CustomSelect";
import IconButton from "../components/IconButton";
import RoleSwitcher from "../components/RoleSwitcher";
import { generateFormulirDiagnosaPdf } from "../utils/diagnosaPdfGenerator";

const DAYS = [
  { id: 1, name: "Senin" },
  { id: 2, name: "Selasa" },
  { id: 3, name: "Rabu" },
  { id: 4, name: "Kamis" },
  { id: 5, name: "Jumat" },
  { id: 6, name: "Sabtu" },
  { id: 7, name: "Minggu" },
];

const STATUS_BADGE = {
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

const formatTanggalIndo = (dateStr) => {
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

const Avatar = ({ src, name, size = "md" }) => {
  const cls =
    size === "sm" ? "w-9 h-9 text-sm" : size === "lg" ? "w-11 h-11 text-sm" : "w-10 h-10 text-sm";
  if (src) {
    const imgSrc =
      src.startsWith("data:") || src.startsWith("http")
        ? src
        : `data:image/jpeg;base64,${src}`;
    return (
      <img
        src={imgSrc}
        alt={name}
        className={`${cls} rounded-full object-cover border border-gray-200 dark:border-gray-700 flex-shrink-0`}
      />
    );
  }
  const initials = String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  return (
    <div
      className={`${cls} rounded-full bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 font-semibold flex items-center justify-center flex-shrink-0`}
    >
      {initials || "?"}
    </div>
  );
};

const KonselorPortal = () => {
  const { user, konselorProfile, logout } = useAuth();
  const navigate = useNavigate();

  const [mainMenu, setMainMenu] = useState("konseling"); // 'konseling' | 'jadwal'

  // Menu 1: Konselings
  const [konselings, setKonselings] = useState([]);
  const [counts, setCounts] = useState({
    all: 0,
    Diajukan: 0,
    Diterima: 0,
    Selesai: 0,
    Ditolak: 0,
    Dibatalkan: 0,
  });
  const [statusFilter, setStatusFilter] = useState("");
  const [searchQ, setSearchQ] = useState("");
  const [loadingKonselings, setLoadingKonselings] = useState(true);
  const [selectedId, setSelectedId] = useState(null);

  // Question answers + subindikator saran + counselor note draft for selected konseling
  const [answerDrafts, setAnswerDrafts] = useState({});
  const [subindikatorDrafts, setSubindikatorDrafts] = useState({});
  const [catatanDraft, setCatatanDraft] = useState("");
  const [savingAnswers, setSavingAnswers] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Rekaman attachment state
  const [rekamanMode, setRekamanMode] = useState("link"); // 'link' | 'file'
  const [rekamanUrlInput, setRekamanUrlInput] = useState("");
  const [rekamanFileInput, setRekamanFileInput] = useState(null);
  const [savingRekaman, setSavingRekaman] = useState(false);

  // Formulir Diagnosa modal state
  const [diagnosaModalOpen, setDiagnosaModalOpen] = useState(false);
  const [downloadingDiagnosa, setDownloadingDiagnosa] = useState(false);
  const [uploadingQuestionId, setUploadingQuestionId] = useState(null);
  const [uploadingCatatanAttachment, setUploadingCatatanAttachment] = useState(false);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState(null);
  const [loadingVideo, setLoadingVideo] = useState(false);

  // Menu 2: Jadwals & Unavailable Dates
  const [weeklySlots, setWeeklySlots] = useState([]);
  const [unavailableDates, setUnavailableDates] = useState([]);
  const [loadingJadwals, setLoadingJadwals] = useState(true);
  const [savingJadwals, setSavingJadwals] = useState(false);

  // Unavailable date form
  const [unavailTanggal, setUnavailTanggal] = useState("");
  const [unavailAllDay, setUnavailAllDay] = useState(true);
  const [unavailStart, setUnavailStart] = useState("09:00");
  const [unavailEnd, setUnavailEnd] = useState("12:00");
  const [unavailAlasan, setUnavailAlasan] = useState("");
  const [savingUnavail, setSavingUnavail] = useState(false);

  // Menu 3: Pegawai Unit
  const [unitPegawais, setUnitPegawais] = useState([]);
  const [unitPegawaiUnits, setUnitPegawaiUnits] = useState([]);
  const [loadingUnitPegawais, setLoadingUnitPegawais] = useState(false);
  const [unitSearchQ, setUnitSearchQ] = useState("");
  const [unitFilterId, setUnitFilterId] = useState("");
  const [unitKotakFilter, setUnitKotakFilter] = useState("");

  useEffect(() => {
    document.title = "Portal Konselor Talenta | SIMANTAP";
  }, []);

  const loadUnitPegawais = useCallback(async () => {
    if (!user?.nip) return;
    try {
      setLoadingUnitPegawais(true);
      const res = await fetchPortalUnitPegawais(user.nip, {
        q: unitSearchQ.trim(),
        unit_id: unitFilterId,
        kotak_talenta: unitKotakFilter,
      });
      setUnitPegawais(res?.data?.pegawais || []);
      setUnitPegawaiUnits(res?.data?.unit_kerjas || []);
    } catch (err) {
      console.error("Failed to fetch unit pegawais:", err);
    } finally {
      setLoadingUnitPegawais(false);
    }
  }, [user?.nip, unitSearchQ, unitFilterId, unitKotakFilter]);

  useEffect(() => {
    if (mainMenu === "pegawai") {
      loadUnitPegawais();
    }
  }, [mainMenu, loadUnitPegawais]);

  const loadKonselings = useCallback(async () => {
    if (!user?.nip) return;
    try {
      setLoadingKonselings(true);
      const res = await fetchPortalKonselings(user.nip, {
        status: statusFilter,
        q: searchQ,
      });
      const list = res?.data || [];
      setKonselings(list);
      if (res?.counts) setCounts(res.counts);
      setSelectedId((prev) => {
        if (prev && list.some((i) => i.id === prev)) return prev;
        return list[0]?.id || null;
      });
    } catch (err) {
      console.error("Error loading konselings:", err);
    } finally {
      setLoadingKonselings(false);
    }
  }, [user?.nip, statusFilter, searchQ]);

  const loadJadwals = useCallback(async () => {
    if (!user?.nip) return;
    try {
      setLoadingJadwals(true);
      const res = await fetchPortalJadwals(user.nip);
      setWeeklySlots(res?.data?.jadwals || []);
      setUnavailableDates(res?.data?.unavailable_dates || []);
    } catch (err) {
      console.error("Error loading jadwals:", err);
    } finally {
      setLoadingJadwals(false);
    }
  }, [user?.nip]);

  useEffect(() => {
    loadKonselings();
  }, [loadKonselings]);

  useEffect(() => {
    loadJadwals();
  }, [loadJadwals]);

  const selectedKonseling = useMemo(
    () => konselings.find((k) => k.id === selectedId) || null,
    [konselings, selectedId]
  );

  // Sync drafts when selectedKonseling changes
  useEffect(() => {
    if (!selectedKonseling) {
      setAnswerDrafts({});
      setSubindikatorDrafts({});
      setCatatanDraft("");
      setRekamanUrlInput("");
      setRekamanFileInput(null);
      setVideoPreviewUrl(null);
      return;
    }
    const drafts = {};
    (selectedKonseling.pertanyaan || []).forEach((q) => {
      drafts[q.id] = q.jawaban || "";
    });
    setAnswerDrafts(drafts);
    const subDrafts = {};
    (selectedKonseling.subindikator_konsultasi || []).forEach((s) => {
      subDrafts[s.subindikator_id] = s.saran_konselor || "";
    });
    setSubindikatorDrafts(subDrafts);
    setCatatanDraft(selectedKonseling.catatan_konselor || "");
    setRekamanMode(selectedKonseling.rekaman_type === "file" ? "file" : "link");
    setRekamanUrlInput(selectedKonseling.rekaman_url || "");
    setRekamanFileInput(null);
    setVideoPreviewUrl(null);
  }, [selectedKonseling]);

  const handleStatusChange = async (targetStatus) => {
    if (!selectedKonseling) return;

    if (targetStatus === "Ditolak" && !catatanDraft.trim()) {
      Swal.fire({
        icon: "warning",
        title: "Alasan Penolakan Diperlukan",
        text: "Harap isi catatan konselor terlebih dahulu sebelum menolak pengajuan.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }

    const confirmTextMap = {
      Diterima: "Terima pengajuan konseling ini?",
      Ditolak: "Tolak pengajuan konseling ini?",
      Dibatalkan: "Batalkan sesi konseling ini?",
      Selesai: "Tandai sesi konseling ini sebagai Selesai?",
    };

    const confirm = await Swal.fire({
      icon: "question",
      title: `Ubah Status ke ${targetStatus}`,
      text: confirmTextMap[targetStatus] || "Lanjutkan?",
      showCancelButton: true,
      confirmButtonText: "Ya, Lanjutkan",
      cancelButtonText: "Batal",
      confirmButtonColor:
        targetStatus === "Ditolak" || targetStatus === "Dibatalkan"
          ? PRIMARY_COLORS.red
          : PRIMARY_COLORS.blue,
      reverseButtons: true,
    });

    if (!confirm.isConfirmed) return;

    try {
      setUpdatingStatus(true);
      await updatePortalKonselingStatus(user.nip, selectedKonseling.id, {
        status: targetStatus,
        catatan_konselor: catatanDraft.trim() || null,
      });
      await loadKonselings();
      Swal.fire({
        icon: "success",
        title: "Berhasil",
        text: `Status konseling diubah menjadi ${targetStatus}.`,
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal",
        text: err.message || "Gagal memperbarui status konseling.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSaveAnswers = async () => {
    if (!selectedKonseling) return;
    try {
      setSavingAnswers(true);
      const answers = (selectedKonseling.pertanyaan || []).map((q) => ({
        id: q.id,
        jawaban: answerDrafts[q.id] || "",
      }));
      const subindikator_answers = (selectedKonseling.subindikator_konsultasi || []).map(
        (s) => ({
          subindikator_id: s.subindikator_id,
          saran_konselor: subindikatorDrafts[s.subindikator_id] || "",
        })
      );
      await answerPortalKonselingQuestions(user.nip, selectedKonseling.id, {
        answers,
        subindikator_answers,
        catatan_konselor: catatanDraft.trim() || null,
      });
      await loadKonselings();
      Swal.fire({
        icon: "success",
        title: "Tersimpan",
        text: "Jawaban pertanyaan dan catatan berhasil disimpan.",
        timer: 1600,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal",
        text: err.message || "Gagal menyimpan jawaban.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setSavingAnswers(false);
    }
  };

  const handleUploadQuestionAttachment = async (questionId, file) => {
    if (!selectedKonseling || !file) return;
    if (file.size > 10 * 1024 * 1024) {
      Swal.fire({
        icon: "warning",
        title: "Ukuran Terlalu Besar",
        text: "Ukuran maksimal file lampiran adalah 10 MB.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }
    try {
      setUploadingQuestionId(questionId);
      await uploadPortalQuestionAttachment(user.nip, selectedKonseling.id, questionId, file);
      await loadKonselings();
      Swal.fire({
        icon: "success",
        title: "Lampiran Diunggah",
        text: "Lampiran jawaban berhasil disimpan.",
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Mengunggah",
        text: err.message || "Gagal mengunggah lampiran jawaban.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setUploadingQuestionId(null);
    }
  };

  const handleUploadCatatanAttachment = async (file) => {
    if (!selectedKonseling || !file) return;
    if (file.size > 10 * 1024 * 1024) {
      Swal.fire({
        icon: "warning",
        title: "Ukuran Terlalu Besar",
        text: "Ukuran maksimal file lampiran adalah 10 MB.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }
    try {
      setUploadingCatatanAttachment(true);
      await uploadPortalCatatanAttachment(user.nip, selectedKonseling.id, file);
      await loadKonselings();
      Swal.fire({
        icon: "success",
        title: "Lampiran Diunggah",
        text: "Lampiran catatan konselor berhasil disimpan.",
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Mengunggah",
        text: err.message || "Gagal mengunggah lampiran catatan konselor.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setUploadingCatatanAttachment(false);
    }
  };

  const handleDeleteCatatanAttachment = async () => {
    if (!selectedKonseling) return;
    const confirm = await Swal.fire({
      icon: "warning",
      title: "Hapus Lampiran Catatan?",
      text: "File lampiran pada catatan konselor ini akan dihapus.",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: PRIMARY_COLORS.red,
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;

    try {
      setUploadingCatatanAttachment(true);
      await deletePortalCatatanAttachment(user.nip, selectedKonseling.id);
      await loadKonselings();
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Menghapus",
        text: err.message || "Gagal menghapus lampiran catatan konselor.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setUploadingCatatanAttachment(false);
    }
  };

  const handleDeleteQuestionAttachment = async (questionId) => {
    if (!selectedKonseling) return;
    const confirm = await Swal.fire({
      icon: "warning",
      title: "Hapus Lampiran Jawaban?",
      text: "File lampiran pada pertanyaan ini akan dihapus.",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: PRIMARY_COLORS.red,
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;

    try {
      setUploadingQuestionId(questionId);
      await deletePortalQuestionAttachment(user.nip, selectedKonseling.id, questionId);
      await loadKonselings();
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Menghapus",
        text: err.message || "Gagal menghapus lampiran jawaban.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setUploadingQuestionId(null);
    }
  };

  const handleSaveRekaman = async () => {
    if (!selectedKonseling) return;
    if (rekamanMode === "link" && !rekamanUrlInput.trim()) {
      Swal.fire({
        icon: "warning",
        title: "Tautan Kosong",
        text: "Masukkan URL tautan rekaman konsultasi terlebih dahulu.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }
    if (rekamanMode === "file" && !rekamanFileInput) {
      Swal.fire({
        icon: "warning",
        title: "File Video Belum Dipilih",
        text: "Pilih file video (.mp4, .webm, .mov, .mkv, .avi) terlebih dahulu.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }

    try {
      setSavingRekaman(true);
      await uploadPortalKonselingRekaman(user.nip, selectedKonseling.id, {
        rekaman_type: rekamanMode,
        rekaman_url: rekamanUrlInput.trim(),
        rekaman_file: rekamanFileInput,
      });
      setRekamanFileInput(null);
      setVideoPreviewUrl(null);
      await loadKonselings();
      Swal.fire({
        icon: "success",
        title: "Rekaman Tersimpan",
        text: "Rekaman hasil konsultasi berhasil dilampirkan.",
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Mengunggah Rekaman",
        text: err.message || "Terjadi kesalahan saat melampirkan rekaman.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setSavingRekaman(false);
    }
  };

  const handleDownloadDiagnosaPdf = async (item) => {
    if (!item?.id) return;
    try {
      setDownloadingDiagnosa(true);
      const res = await fetchKonselingDiagnosa(item.id);
      const payload = res?.data;
      if (!payload?.formulir_diagnosa) {
        Swal.fire({
          icon: "info",
          title: "Belum Ada Formulir Diagnosa",
          text: "Silakan isi dan simpan formulir diagnosa terlebih dahulu.",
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
        text: err.message || "Terjadi kesalahan saat membuat PDF diagnosa.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setDownloadingDiagnosa(false);
    }
  };

  const handleDeleteRekaman = async () => {
    if (!selectedKonseling) return;
    const confirm = await Swal.fire({
      icon: "warning",
      title: "Hapus Lampiran Rekaman?",
      text: "Lampiran rekaman konsultasi ini akan dihapus.",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: PRIMARY_COLORS.red,
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;

    try {
      setSavingRekaman(true);
      await deletePortalKonselingRekaman(user.nip, selectedKonseling.id);
      setRekamanUrlInput("");
      setRekamanFileInput(null);
      setVideoPreviewUrl(null);
      await loadKonselings();
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal",
        text: err.message || "Gagal menghapus lampiran rekaman.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setSavingRekaman(false);
    }
  };

  const handleLoadVideoPreview = async () => {
    if (!selectedKonseling) return;
    try {
      setLoadingVideo(true);
      const url = await fetchKonselingRekamanBlobUrl(selectedKonseling.id);
      setVideoPreviewUrl(url);
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Memuat Video",
        text: err.message || "Tidak dapat memutar file video.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setLoadingVideo(false);
    }
  };

  // Weekly schedule helpers
  const addDaySlot = (hari) => {
    setWeeklySlots((prev) => [
      ...prev,
      {
        _tempId: `${hari}-${Date.now()}-${Math.random()}`,
        hari,
        jam_mulai: "09:00",
        jam_selesai: "12:00",
        is_active: true,
      },
    ]);
  };

  const updateDaySlot = (index, field, value) => {
    setWeeklySlots((prev) =>
      prev.map((slot, idx) => (idx === index ? { ...slot, [field]: value } : slot))
    );
  };

  const removeDaySlot = (index) => {
    setWeeklySlots((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSaveJadwals = async () => {
    try {
      setSavingJadwals(true);
      const payload = weeklySlots.map((s) => ({
        hari: Number(s.hari),
        jam_mulai: s.jam_mulai,
        jam_selesai: s.jam_selesai,
        is_active: s.is_active !== false,
      }));
      const res = await syncPortalJadwals(user.nip, payload);
      setWeeklySlots(res?.data || []);
      Swal.fire({
        icon: "success",
        title: "Jadwal Disimpan",
        text: "Jadwal ketersediaan mingguan Anda telah diperbarui.",
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Menyimpan Jadwal",
        text: err.message || "Periksa kembali jam mulai dan jam selesai.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setSavingJadwals(false);
    }
  };

  const handleAddUnavailable = async (e) => {
    e.preventDefault();
    if (!unavailTanggal) return;
    try {
      setSavingUnavail(true);
      await addPortalUnavailableDate(user.nip, {
        tanggal: unavailTanggal,
        is_all_day: unavailAllDay,
        jam_mulai: unavailAllDay ? null : unavailStart,
        jam_selesai: unavailAllDay ? null : unavailEnd,
        alasan: unavailAlasan.trim() || null,
      });
      setUnavailTanggal("");
      setUnavailAlasan("");
      await loadJadwals();
      Swal.fire({
        icon: "success",
        title: "Ditambahkan",
        text: "Tanggal/waktu tidak tersedia berhasil dicatat.",
        timer: 1600,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal",
        text: err.message || "Gagal menambahkan tanggal tidak tersedia.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setSavingUnavail(false);
    }
  };

  const handleDeleteUnavailable = async (id) => {
    try {
      await deletePortalUnavailableDate(user.nip, id);
      await loadJadwals();
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal",
        text: err.message || "Gagal menghapus data.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    }
  };

  const unitKerjas = konselorProfile?.unit_kerjas || [];

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
      {/* Top Bar */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src={logo} alt="SIMANTAP" className="w-10 h-10 object-contain" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg md:text-xl font-bold text-gray-900 dark:text-white">
                  Portal Konselor Talenta
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200">
                  Mode Konselor
                </span>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {user?.nama || user?.name} • NIP {user?.nip}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <RoleSwitcher />
            <IconButton
              onClick={logout}
              variant="danger"
              size="lg"
            >
              <i className="fas fa-right-from-bracket mr-2" />
              <span>Keluar</span>
            </IconButton>
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto p-4 md:p-6 lg:p-8 space-y-6">
        {/* Unit Kerja Binaan Strip */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-gray-600 dark:text-gray-300">
              Unit Kerja yang Anda Ampu ({unitKerjas.length})
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {unitKerjas.map((u) => (
                <span
                  key={u.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-sm font-medium bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200"
                >
                  <i
                    className={`fas ${
                      u.kategori === "eselon_2" ? "fa-building" : "fa-map-marker-alt"
                    } text-sm`}
                  />
                  <span>{u.unit_kerja}</span>
                </span>
              ))}
            </div>
          </div>

          {/* 2 Main Menus */}
          <div className="inline-flex p-1 rounded-xl bg-gray-100 dark:bg-gray-900/60 self-start md:self-center flex-shrink-0">
            <button
              type="button"
              onClick={() => setMainMenu("konseling")}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer flex items-center gap-2 ${
                mainMenu === "konseling"
                  ? "bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-xs"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              <i className="fas fa-comments text-sm" />
              <span>Pengajuan & Proses Konseling</span>
              {counts.Diajukan > 0 && (
                <span className="px-2 py-0.5 text-sm rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 font-bold">
                  {counts.Diajukan}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setMainMenu("jadwal")}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer flex items-center gap-2 ${
                mainMenu === "jadwal"
                  ? "bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-xs"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              <i className="fas fa-calendar-alt text-sm" />
              <span>Jadwal Konseling</span>
            </button>
            <button
              type="button"
              onClick={() => setMainMenu("pegawai")}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer flex items-center gap-2 ${
                mainMenu === "pegawai"
                  ? "bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-xs"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              <i className="fas fa-users text-sm" />
              <span>Pegawai Unit</span>
            </button>
          </div>
        </div>

        {/* MENU 1: APPROVAL & PROSES KONSELING */}
        {mainMenu === "konseling" ? (
          <div className="space-y-4">
            {/* Filter Strip */}
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: "", label: `Semua (${counts.all})` },
                  { key: "Diajukan", label: `Diajukan (${counts.Diajukan})` },
                  { key: "Diterima", label: `Diterima (${counts.Diterima})` },
                  { key: "Selesai", label: `Selesai (${counts.Selesai})` },
                  { key: "Ditolak", label: `Ditolak (${counts.Ditolak})` },
                  { key: "Dibatalkan", label: `Dibatalkan (${counts.Dibatalkan})` },
                ].map((f) => (
                  <button
                    key={f.key || "all"}
                    type="button"
                    onClick={() => setStatusFilter(f.key)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                      statusFilter === f.key
                        ? "bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200"
                        : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                <input
                  type="text"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Cari nama pegawai, NIP, atau keperluan..."
                  className="w-full lg:w-72 pl-9 pr-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            {/* Master-Detail Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left List */}
              <div className="lg:col-span-5 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                {loadingKonselings ? (
                  <div className="p-6 space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-20 rounded-lg bg-gray-100 dark:bg-gray-700/40 animate-pulse"
                      />
                    ))}
                  </div>
                ) : konselings.length === 0 ? (
                  <div className="p-10 text-center">
                    <i className="fas fa-inbox text-2xl text-gray-300 dark:text-gray-600 mb-2" />
                    <p className="text-base font-medium text-gray-700 dark:text-gray-300">
                      Belum ada pengajuan konseling
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      Pengajuan dari pegawai di unit binaan Anda akan muncul di sini.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100 dark:divide-gray-700 max-h-[720px] overflow-y-auto">
                    {konselings.map((item) => {
                      const p = item.pegawai || {};
                      const isSelected = item.id === selectedId;
                      const qCount = (item.pertanyaan || []).length;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedId(item.id)}
                          className={`w-full text-left p-4 transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-blue-50/70 dark:bg-blue-900/30 border-l-4 border-[#3085d6]"
                              : "hover:bg-gray-50 dark:hover:bg-gray-700/30"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Avatar src={p.avatar} name={p.name} size="sm" />
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                                  {p.name || "-"}
                                </div>
                                <div className="text-sm text-gray-500 dark:text-gray-400 font-mono">
                                  {p.nip}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-sm font-semibold flex-shrink-0 ${
                                STATUS_BADGE[item.status] || STATUS_BADGE.Diajukan
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>

                          <p className="mt-2 text-sm text-gray-700 dark:text-gray-300 line-clamp-2">
                            {item.keperluan}
                          </p>

                          <div className="mt-2.5 flex flex-wrap items-center gap-3 text-sm text-gray-500 dark:text-gray-400">
                            <span>
                              <i className="fas fa-calendar mr-1.5" />
                              {formatTanggalIndo(item.tanggal)}
                            </span>
                            <span>
                              <i className="fas fa-clock mr-1.5" />
                              {item.jam_mulai} - {item.jam_selesai}
                            </span>
                            {qCount > 0 && (
                              <span className="text-[#3085d6] dark:text-blue-300 font-medium">
                                <i className="fas fa-question-circle mr-1.5" />
                                {qCount} pertanyaan
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right Detail Panel */}
              <div className="lg:col-span-7 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 md:p-6">
                {!selectedKonseling ? (
                  <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center text-gray-500 dark:text-gray-400">
                    <i className="fas fa-comment-dots text-3xl mb-3 opacity-40" />
                    <p className="text-sm font-medium">
                      Pilih pengajuan konseling di sebelah kiri untuk melihat detail & menindaklanjuti.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Employee & Status Header */}
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-4 border-b border-gray-200 dark:border-gray-700">
                      <div className="flex items-start gap-3">
                        <Avatar
                          src={selectedKonseling.pegawai?.avatar}
                          name={selectedKonseling.pegawai?.name}
                          size="lg"
                        />
                        <div>
                          <h3 className="text-base font-bold text-gray-900 dark:text-white">
                            {selectedKonseling.pegawai?.name}
                          </h3>
                          <p className="text-sm text-gray-500 dark:text-gray-400 font-mono">
                            NIP {selectedKonseling.pegawai?.nip}
                          </p>
                          <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                            {selectedKonseling.pegawai?.jabatan_name} • {selectedKonseling.unit_kerja}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 self-start">
                        {(selectedKonseling.status === "Diajukan" ||
                          selectedKonseling.status === "Diterima") &&
                          selectedKonseling.pegawai?.nip && (
                            <button
                              type="button"
                              onClick={() =>
                                navigate(
                                  `/detail-pegawai/${selectedKonseling.pegawai.nip}`
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer"
                            >
                              <i className="fas fa-id-card" />
                              <span>Lihat Detail Pegawai</span>
                            </button>
                          )}
                        <span
                          className={`px-3 py-1 rounded-full text-sm font-semibold ${
                            STATUS_BADGE[selectedKonseling.status] || STATUS_BADGE.Diajukan
                          }`}
                        >
                          {selectedKonseling.status}
                        </span>
                      </div>
                    </div>

                    {/* Schedule & Keperluan */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
                        <div className="text-sm font-semibold text-gray-500 dark:text-gray-400">
                          Tanggal Konseling
                        </div>
                        <div className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">
                          {formatTanggalIndo(selectedKonseling.tanggal)}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
                        <div className="text-sm font-semibold text-gray-500 dark:text-gray-400">
                          Waktu Sesi
                        </div>
                        <div className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">
                          {selectedKonseling.jam_mulai} – {selectedKonseling.jam_selesai} WIB
                        </div>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1.5">
                        Keperluan Konsultasi
                      </h4>
                      <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 text-sm text-gray-800 dark:text-gray-200 whitespace-pre-line">
                        {selectedKonseling.keperluan}
                      </div>
                    </div>

                    {/* Subindikator yang Ditanyakan & Saran Konselor */}
                    {Array.isArray(selectedKonseling.subindikator_konsultasi) &&
                      selectedKonseling.subindikator_konsultasi.length > 0 && (
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="text-sm font-semibold text-gray-600 dark:text-gray-300">
                              Indikator / Subindikator yang Ditanyakan ({selectedKonseling.subindikator_konsultasi.length})
                            </h4>
                          </div>
                          <div className="space-y-3">
                            {selectedKonseling.subindikator_konsultasi.map((sub, idx) => (
                              <div
                                key={sub.subindikator_id || idx}
                                className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-900/40 space-y-2.5"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="px-2.5 py-0.5 rounded-full text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200">
                                    {sub.indikator_name || "Indikator"}
                                  </span>
                                  <span className="text-sm font-semibold text-gray-900 dark:text-white">
                                    {sub.subindikator_name}
                                  </span>
                                </div>
                                <textarea
                                  rows={2}
                                  value={subindikatorDrafts[sub.subindikator_id] ?? ""}
                                  onChange={(e) =>
                                    setSubindikatorDrafts((prev) => ({
                                      ...prev,
                                      [sub.subindikator_id]: e.target.value,
                                    }))
                                  }
                                  placeholder={`Tulis saran, masukan, atau catatan untuk subindikator ${sub.subindikator_name}...`}
                                  className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                    {/* Questions & Answers */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-sm font-semibold text-gray-600 dark:text-gray-300">
                          Pertanyaan Pegawai ({(selectedKonseling.pertanyaan || []).length})
                        </h4>
                      </div>

                      {(selectedKonseling.pertanyaan || []).length === 0 ? (
                        <p className="text-sm text-gray-500 dark:text-gray-400 italic">
                          Pegawai tidak mencantumkan pertanyaan tertulis.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {(selectedKonseling.pertanyaan || []).map((q, idx) => (
                            <div
                              key={q.id}
                              className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-900/40 space-y-2.5"
                            >
                              <div className="text-sm font-semibold text-gray-900 dark:text-white">
                                {idx + 1}. {q.pertanyaan}
                              </div>
                              <textarea
                                rows={2}
                                value={answerDrafts[q.id] ?? ""}
                                onChange={(e) =>
                                  setAnswerDrafts((prev) => ({
                                    ...prev,
                                    [q.id]: e.target.value,
                                  }))
                                }
                                placeholder="Tulis jawaban konselor untuk pertanyaan ini..."
                                className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                              />
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                {q.attachment_filename ? (
                                  <div className="flex flex-wrap items-center gap-2 text-sm">
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 font-medium">
                                      <i className="fas fa-paperclip" />
                                      <span className="max-w-[220px] truncate">{q.attachment_filename}</span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        downloadKonselingQuestionAttachment(
                                          selectedKonseling.id,
                                          q.id,
                                          q.attachment_filename
                                        )
                                      }
                                      className="text-sm font-semibold text-[#3085d6] hover:underline cursor-pointer"
                                    >
                                      Unduh
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteQuestionAttachment(q.id)}
                                      disabled={uploadingQuestionId === q.id}
                                      className="text-sm font-semibold text-red-600 hover:underline cursor-pointer"
                                    >
                                      Hapus
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-sm text-gray-400">
                                    Belum ada lampiran (opsional, maks. 10 MB)
                                  </span>
                                )}

                                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer">
                                  {uploadingQuestionId === q.id ? (
                                    <i className="fas fa-spinner fa-spin" />
                                  ) : (
                                    <i className="fas fa-upload" />
                                  )}
                                  <span>
                                    {q.attachment_filename ? "Ganti Lampiran" : "Upload Lampiran"}
                                  </span>
                                  <input
                                    type="file"
                                    accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.zip"
                                    disabled={uploadingQuestionId === q.id}
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) handleUploadQuestionAttachment(q.id, f);
                                      e.target.value = "";
                                    }}
                                    className="hidden"
                                  />
                                </label>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Counselor Notes */}
                    <div>
                      <label className="block text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1.5">
                        Catatan / Ringkasan Konselor
                      </label>
                      <textarea
                        rows={3}
                        value={catatanDraft}
                        onChange={(e) => setCatatanDraft(e.target.value)}
                        placeholder="Catatan hasil konseling, lokasi/tautan meeting, atau alasan penolakan/pembatalan..."
                        className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                      />
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        {selectedKonseling.catatan_attachment_filename ? (
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 font-medium">
                              <i className="fas fa-paperclip" />
                              <span className="max-w-[260px] truncate">
                                {selectedKonseling.catatan_attachment_filename}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                downloadKonselingCatatanAttachment(
                                  selectedKonseling.id,
                                  selectedKonseling.catatan_attachment_filename
                                )
                              }
                              className="text-sm font-semibold text-[#3085d6] hover:underline cursor-pointer"
                            >
                              Unduh
                            </button>
                            <button
                              type="button"
                              onClick={handleDeleteCatatanAttachment}
                              disabled={uploadingCatatanAttachment}
                              className="text-sm font-semibold text-red-600 hover:underline cursor-pointer"
                            >
                              Hapus
                            </button>
                          </div>
                        ) : (
                          <span className="text-sm text-gray-400">
                            Belum ada lampiran catatan (opsional, maks. 10 MB)
                          </span>
                        )}

                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer">
                          {uploadingCatatanAttachment ? (
                            <i className="fas fa-spinner fa-spin" />
                          ) : (
                            <i className="fas fa-upload" />
                          )}
                          <span>
                            {selectedKonseling.catatan_attachment_filename
                              ? "Ganti Lampiran"
                              : "Upload Lampiran"}
                          </span>
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.zip"
                            disabled={uploadingCatatanAttachment}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleUploadCatatanAttachment(f);
                              e.target.value = "";
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Lampiran Rekaman Konsultasi */}
                    <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-900/40 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-semibold text-gray-800 dark:text-white flex items-center gap-2">
                          <i className="fas fa-video text-[#3085d6] dark:text-blue-300" />
                          <span>Rekaman Hasil Konsultasi (Link / Video)</span>
                        </h4>

                        {selectedKonseling.rekaman_type && (
                          <button
                            type="button"
                            onClick={handleDeleteRekaman}
                            disabled={savingRekaman}
                            className="text-sm font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                          >
                            Hapus Lampiran
                          </button>
                        )}
                      </div>

                      {selectedKonseling.rekaman_type === "link" && selectedKonseling.rekaman_url && (
                        <div className="p-3 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 flex flex-wrap items-center justify-between gap-2">
                          <a
                            href={selectedKonseling.rekaman_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-medium text-[#3085d6] dark:text-blue-300 hover:underline break-all"
                          >
                            <i className="fas fa-external-link-alt mr-1.5" />
                            {selectedKonseling.rekaman_url}
                          </a>
                        </div>
                      )}

                      {selectedKonseling.rekaman_type === "file" && (
                        <div className="p-3 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
                              <i className="fas fa-file-video mr-1.5 text-[#3085d6] dark:text-blue-300" />
                              {selectedKonseling.rekaman_filename || "rekaman.mp4"}
                            </span>
                            {!videoPreviewUrl && (
                              <button
                                type="button"
                                onClick={handleLoadVideoPreview}
                                disabled={loadingVideo}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 cursor-pointer"
                              >
                                {loadingVideo ? (
                                  <i className="fas fa-spinner fa-spin" />
                                ) : (
                                  <i className="fas fa-play" />
                                )}
                                <span>Putar Video</span>
                              </button>
                            )}
                          </div>
                          {videoPreviewUrl && (
                            <video
                              controls
                              src={videoPreviewUrl}
                              className="w-full max-w-lg rounded-lg border border-gray-200 dark:border-gray-700 bg-black"
                            />
                          )}
                        </div>
                      )}

                      <div className="inline-flex p-1 rounded-lg bg-gray-200/70 dark:bg-gray-800">
                        <button
                          type="button"
                          onClick={() => setRekamanMode("link")}
                          className={`px-3 py-1.5 rounded-md text-sm font-semibold cursor-pointer ${
                            rekamanMode === "link"
                              ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-xs"
                              : "text-gray-600 dark:text-gray-400"
                          }`}
                        >
                          Tautan Video (Link)
                        </button>
                        <button
                          type="button"
                          onClick={() => setRekamanMode("file")}
                          className={`px-3 py-1.5 rounded-md text-sm font-semibold cursor-pointer ${
                            rekamanMode === "file"
                              ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-xs"
                              : "text-gray-600 dark:text-gray-400"
                          }`}
                        >
                          Upload Video
                        </button>
                      </div>

                      {rekamanMode === "link" ? (
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="url"
                            value={rekamanUrlInput}
                            onChange={(e) => setRekamanUrlInput(e.target.value)}
                            placeholder="https://drive.google.com/... atau tautan rekaman Zoom"
                            className="flex-1 px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={handleSaveRekaman}
                            disabled={savingRekaman}
                            className="px-4 py-2 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 cursor-pointer disabled:opacity-50"
                          >
                            {savingRekaman ? "Menyimpan..." : "Simpan Tautan"}
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <input
                            type="file"
                            accept="video/mp4,video/webm,video/quicktime,video/x-matroska,video/x-msvideo,.mp4,.webm,.mov,.mkv,.avi"
                            onChange={(e) => setRekamanFileInput(e.target.files?.[0] || null)}
                            className="flex-1 text-sm text-gray-700 dark:text-gray-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-[#3085d6] dark:file:bg-blue-900 dark:file:text-blue-200 hover:file:bg-blue-100"
                          />
                          <button
                            type="button"
                            onClick={handleSaveRekaman}
                            disabled={savingRekaman}
                            className="px-4 py-2 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 cursor-pointer disabled:opacity-50"
                          >
                            {savingRekaman ? "Mengunggah..." : "Unggah Video"}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Formulir Diagnosa & Pengesahan */}
                    {(selectedKonseling.status === "Diterima" ||
                      selectedKonseling.status === "Selesai") && (
                      <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/30 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <i className="fas fa-file-medical-alt text-[#3085d6] dark:text-blue-300" />
                            <span className="font-semibold text-gray-900 dark:text-white">
                              Formulir Diagnosa Awal &amp; Pengesahan
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-sm font-semibold ${
                                selectedKonseling.has_formulir_diagnosa
                                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                                  : "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
                              }`}
                            >
                              {selectedKonseling.has_formulir_diagnosa
                                ? "Sudah Diisi"
                                : "Belum Diisi"}
                            </span>
                          </div>
                          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                            Input pemetaan potensi, gap kompetensi JPM, draf IDP 10:20:70, serta tanda tangan pengesahan konselor.
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setDiagnosaModalOpen(true)}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer"
                          >
                            <i className="fas fa-edit" />
                            <span>
                              {selectedKonseling.has_formulir_diagnosa
                                ? "Edit Formulir Diagnosa"
                                : "Isi Formulir Diagnosa"}
                            </span>
                          </button>

                          {selectedKonseling.has_formulir_diagnosa && (
                            <button
                              type="button"
                              onClick={() => handleDownloadDiagnosaPdf(selectedKonseling)}
                              disabled={downloadingDiagnosa}
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {downloadingDiagnosa ? (
                                <i className="fas fa-spinner fa-spin" />
                              ) : (
                                <i className="fas fa-file-pdf" />
                              )}
                              <span>Unduh PDF</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="pt-4 border-t border-gray-200 dark:border-gray-700 flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={handleSaveAnswers}
                        disabled={savingAnswers || updatingStatus}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {savingAnswers && <i className="fas fa-spinner fa-spin text-sm" />}
                        <span>Simpan Jawaban & Catatan</span>
                      </button>

                      <div className="flex flex-wrap items-center gap-2">
                        {selectedKonseling.status === "Diajukan" && (
                          <>
                            <IconButton
                              onClick={() => handleStatusChange("Ditolak")}
                              disabled={updatingStatus}
                              variant="danger"
                              size="lg"
                            >
                              Tolak
                            </IconButton>
                            <IconButton
                              onClick={() => handleStatusChange("Diterima")}
                              disabled={updatingStatus}
                              variant="primary"
                              size="lg"
                            >
                              Terima Pengajuan
                            </IconButton>
                          </>
                        )}

                        {selectedKonseling.status === "Diterima" && (
                          <>
                            <IconButton
                              onClick={() => handleStatusChange("Dibatalkan")}
                              disabled={updatingStatus}
                              variant="default"
                              size="lg"
                            >
                              Batalkan
                            </IconButton>
                            <IconButton
                              onClick={() => handleStatusChange("Selesai")}
                              disabled={updatingStatus}
                              variant="success"
                              size="lg"
                            >
                              Tandai Selesai
                            </IconButton>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : mainMenu === "jadwal" ? (
          /* MENU 2: JADWAL KONSELING */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Weekly Recurring Availability */}
            <div className="lg:col-span-7 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 md:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-gray-200 dark:border-gray-700">
                <div>
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    Jadwal Ketersediaan Mingguan
                  </h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                    Atur hari dan rentang jam Anda tersedia untuk sesi konsultasi (otomatis dibagi per 1 jam).
                  </p>
                </div>
                <IconButton
                  onClick={handleSaveJadwals}
                  disabled={savingJadwals || loadingJadwals}
                  variant="primary"
                  size="lg"
                  className="flex-shrink-0"
                >
                  {savingJadwals && <i className="fas fa-spinner fa-spin mr-2 text-sm" />}
                  <span>Simpan Jadwal</span>
                </IconButton>
              </div>

              {loadingJadwals ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
                      className="h-14 rounded-lg bg-gray-100 dark:bg-gray-700/40 animate-pulse"
                    />
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {DAYS.map((day) => {
                    const daySlots = weeklySlots
                      .map((slot, index) => ({ ...slot, _index: index }))
                      .filter((slot) => Number(slot.hari) === day.id);

                    return (
                      <div
                        key={day.id}
                        className="p-3.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-900/30"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-gray-900 dark:text-white w-20">
                              {day.name}
                            </span>
                            {daySlots.length === 0 && (
                              <span className="text-sm text-gray-400">
                                Tidak ada jadwal
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => addDaySlot(day.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer"
                          >
                            <i className="fas fa-plus text-sm" />
                            <span>Tambah Jam</span>
                          </button>
                        </div>

                        {daySlots.length > 0 && (
                          <div className="mt-3 space-y-2">
                            {daySlots.map((slot) => (
                              <div
                                key={slot.id || slot._tempId}
                                className="flex flex-wrap items-center gap-2"
                              >
                                <input
                                  type="time"
                                  value={slot.jam_mulai}
                                  onChange={(e) =>
                                    updateDaySlot(slot._index, "jam_mulai", e.target.value)
                                  }
                                  className="px-2.5 py-1.5 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                                />
                                <span className="text-sm text-gray-500">s/d</span>
                                <input
                                  type="time"
                                  value={slot.jam_selesai}
                                  onChange={(e) =>
                                    updateDaySlot(slot._index, "jam_selesai", e.target.value)
                                  }
                                  className="px-2.5 py-1.5 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                                />
                                <label className="inline-flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-300 ml-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={slot.is_active !== false}
                                    onChange={(e) =>
                                      updateDaySlot(
                                        slot._index,
                                        "is_active",
                                        e.target.checked
                                      )
                                    }
                                    className="rounded text-teal-600 focus:ring-teal-500"
                                  />
                                  <span>Aktif</span>
                                </label>
                                <button
                                  type="button"
                                  onClick={() => removeDaySlot(slot._index)}
                                  className="ml-auto p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 cursor-pointer"
                                  title="Hapus sesi"
                                >
                                  <i className="fas fa-trash text-sm" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right: Specific Unavailable Dates */}
            <div className="lg:col-span-5 space-y-5">
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 md:p-6">
                <h2 className="text-base font-bold text-gray-900 dark:text-white">
                  Tanggal / Waktu Tidak Tersedia
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5 mb-4">
                  Tandai tanggal atau jam tertentu saat Anda berhalangan (cuti, dinas luar, rapat).
                </p>

                <form onSubmit={handleAddUnavailable} className="space-y-3.5">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Tanggal
                    </label>
                    <input
                      type="date"
                      required
                      min={new Date().toISOString().split("T")[0]}
                      value={unavailTanggal}
                      onChange={(e) => setUnavailTanggal(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                    />
                  </div>

                  <label className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={unavailAllDay}
                      onChange={(e) => setUnavailAllDay(e.target.checked)}
                      className="rounded text-teal-600 focus:ring-teal-500"
                    />
                    <span>Tidak tersedia seharian penuh</span>
                  </label>

                  {!unavailAllDay && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">
                          Dari Jam
                        </label>
                        <input
                          type="time"
                          required
                          value={unavailStart}
                          onChange={(e) => setUnavailStart(e.target.value)}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">
                          Sampai Jam
                        </label>
                        <input
                          type="time"
                          required
                          value={unavailEnd}
                          onChange={(e) => setUnavailEnd(e.target.value)}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Keterangan (Opsional)
                    </label>
                    <input
                      type="text"
                      value={unavailAlasan}
                      onChange={(e) => setUnavailAlasan(e.target.value)}
                      maxLength={255}
                      placeholder="Contoh: Dinas Luar / Rapat Pimpinan"
                      className="w-full px-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingUnavail}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {savingUnavail && <i className="fas fa-spinner fa-spin text-sm" />}
                    <span>Tambah Pengecualian</span>
                  </button>
                </form>

                {/* List of upcoming unavailable dates */}
                <div className="mt-5 pt-4 border-t border-gray-200 dark:border-gray-700">
                  <h3 className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-2.5">
                    Daftar Pengecualian Mendatang ({unavailableDates.length})
                  </h3>
                  {unavailableDates.length === 0 ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      Belum ada tanggal pengecualian yang ditambahkan.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {unavailableDates.map((u) => (
                        <div
                          key={u.id}
                          className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40 flex items-start justify-between gap-2"
                        >
                          <div>
                            <div className="text-sm font-semibold text-gray-900 dark:text-white">
                              {formatTanggalIndo(u.tanggal)}
                            </div>
                            <div className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                              {u.is_all_day
                                ? "Seharian penuh"
                                : `${u.jam_mulai} – ${u.jam_selesai} WIB`}
                              {u.alasan ? ` • ${u.alasan}` : ""}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteUnavailable(u.id)}
                            className="p-1.5 rounded text-gray-400 hover:text-red-600 cursor-pointer"
                            title="Hapus"
                          >
                            <i className="fas fa-times text-sm" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* MENU 3: DAFTAR PEGAWAI UNIT */
          <div className="space-y-4">
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 md:p-5 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    Pegawai di Bawah Unit Pengampuan
                  </h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                    Anda dapat melihat profil dan detail penilaian pegawai pada unit kerja yang Anda ampu tanpa menunggu pengajuan konseling.
                  </p>
                </div>
                <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 self-start lg:self-center">
                  <i className="fas fa-users" />
                  <span>{unitPegawais.length} Pegawai</span>
                </span>
              </div>

              {/* Filter Bar */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-5 relative">
                  <i className="fas fa-search text-gray-400 text-sm absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={unitSearchQ}
                    onChange={(e) => setUnitSearchQ(e.target.value)}
                    placeholder="Cari nama, NIP, jabatan, atau unit..."
                    className="w-full pl-9 pr-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div className="md:col-span-4">
                  <CustomSelect
                    value={unitFilterId}
                    onChange={(val) => setUnitFilterId(val)}
                    options={[
                      { value: "", label: "Semua Unit Pengampuan" },
                      ...unitPegawaiUnits.map((u) => ({
                        value: u.peta_jabatan_id,
                        label: u.unit_kerja,
                      })),
                    ]}
                    placeholder="Semua Unit Pengampuan"
                  />
                </div>
                <div className="md:col-span-3">
                  <CustomSelect
                    value={unitKotakFilter}
                    onChange={(val) => setUnitKotakFilter(val)}
                    options={[
                      { value: "", label: "Semua Kotak Talenta" },
                      ...[9, 8, 7, 6, 5, 4, 3, 2, 1].map((k) => ({
                        value: String(k),
                        label: `Kotak ${k}`,
                      })),
                    ]}
                    placeholder="Semua Kotak Talenta"
                  />
                </div>
              </div>
            </div>

            {loadingUnitPegawais ? (
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-10 text-center text-sm text-gray-500 dark:text-gray-400">
                <i className="fas fa-spinner fa-spin mr-2" /> Memuat daftar pegawai unit...
              </div>
            ) : unitPegawais.length === 0 ? (
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-10 text-center text-sm text-gray-500 dark:text-gray-400">
                Tidak ada pegawai yang ditemukan pada filter ini.
              </div>
            ) : (
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 text-sm font-semibold text-gray-600 dark:text-gray-300">
                        <th className="py-3.5 px-4">Pegawai</th>
                        <th className="py-3.5 px-4">Jabatan &amp; Unit Organisasi</th>
                        <th className="py-3.5 px-4">Unit Pengampuan</th>
                        <th className="py-3.5 px-4 text-center">Kotak Talenta</th>
                        <th className="py-3.5 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700 text-sm">
                      {unitPegawais.map((p) => {
                        const kotak = p.penilaian?.kotak_talenta;
                        return (
                          <tr
                            key={p.id || p.nip}
                            className="hover:bg-gray-50/80 dark:hover:bg-gray-700/30 transition-colors"
                          >
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3">
                                <Avatar src={p.avatar} name={p.name} size="md" />
                                <div className="min-w-0">
                                  <div className="font-semibold text-gray-900 dark:text-white truncate">
                                    {p.name}
                                  </div>
                                  <div className="text-sm text-gray-500 dark:text-gray-400 font-mono">
                                    {p.nip}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-medium text-gray-900 dark:text-white">
                                {p.jabatan_name || "-"}
                              </div>
                              <div className="text-sm text-gray-500 dark:text-gray-400">
                                {p.unit_organisasi_name || "-"}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              {p.assigned_unit ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-sm font-medium bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200">
                                  {p.assigned_unit}
                                </span>
                              ) : (
                                <span className="text-gray-400">-</span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              {kotak ? (
                                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200">
                                  Kotak {kotak}
                                </span>
                              ) : (
                                <span className="text-gray-400">-</span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => navigate(`/detail-pegawai/${p.nip}`)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer"
                              >
                                <i className="fas fa-id-card" />
                                <span>Lihat Detail</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <FormulirDiagnosaModal
        isOpen={diagnosaModalOpen}
        konseling={selectedKonseling}
        konselorPegawai={konselorProfile?.pegawai || user}
        userNip={user?.nip}
        onClose={() => setDiagnosaModalOpen(false)}
        onSaved={() => {
          loadKonselings();
        }}
      />
    </div>
  );
};

export default KonselorPortal;
