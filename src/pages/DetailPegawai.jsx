import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSettings } from "../context/SettingsContext";
import { useAuth } from "../context/AuthContext";
import { useParams, useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { PRIMARY_COLORS } from "../config/colors";
import Breadcrumb from "../components/Breadcrumb";
import DetailPegawaiTutorial from "../components/DetailPegawaiTutorial";
import IconButton from "../components/IconButton";
import RoleSwitcher from "../components/RoleSwitcher";
import KotakCutoffBanner from "../components/KotakCutoffBanner";
import SearchableSelect from "../components/SearchableSelect";
import CustomSelect from "../components/CustomSelect";
import PengajuanPenilaianModal from "../components/PengajuanPenilaianModal";
import PengajuanPenilaianHistory from "../components/PengajuanPenilaianHistory";
import KonselingPegawaiSection from "../components/KonselingPegawaiSection";
import PegawaiKotakLogSection from "../components/PegawaiKotakLogSection";
import DetailPegawaiAssistant from "../components/DetailPegawaiAssistant";
import {
  fetchPegawaiByNip,
  fetchIndikators,
  fetchStandarKompetensiMSK,
  fetchInstrumens,
  syncPenilaian,
  fetchSyncPenilaianStatus,
  downloadLampiranAsesmenById,
  checkPortalPegawaiAccess,
  fetchPengajuanPenilaianList,
} from "../services/apiService";
import {
  loadKotakConfig,
  computeQuadrantDynamic,
} from "../services/kotakConfigService";
import {
  Chart as ChartJS,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
} from "chart.js";
import { Doughnut, Radar, Scatter } from "react-chartjs-2";
// Use Poppins as default font for charts
ChartJS.register(
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
);
ChartJS.defaults.font.family =
  'Poppins, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial';

import { pollSyncProgress } from "../utils/syncUtils";

const DetailPegawai = () => {
  const { nip } = useParams();
  const navigate = useNavigate();
  const { t } = useSettings();
  const { user, logout, isKonselor, hasPenempatanAccess, activeRole, selectActiveRole } = useAuth();
  const tutorialStorageKey = "detail-pegawai-pengajuan-tutorial-ignored";
  const isAdmin = user?.role === "Super Admin" || user?.role === "Admin";
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadingCompetency, setLoadingCompetency] = useState(true);
  const [loadingIndicators, setLoadingIndicators] = useState(true);
  const [pegawaiData, setPegawaiData] = useState(null);
  const [standarMSK, setStandarMSK] = useState(null);
  const [indikators, setIndikators] = useState([]);
  const [instrumens, setInstrumens] = useState([]);
  const [isMobile, setIsMobile] = useState(false);
  const [showPersonalModal, setShowPersonalModal] = useState(false);
  const [showEmploymentModal, setShowEmploymentModal] = useState(false);
  const [openKonsultasiTrigger, setOpenKonsultasiTrigger] = useState(0);
  const [counselorAccessChecked, setCounselorAccessChecked] = useState(false);
  const [selectedRiwayatAsesmenId, setSelectedRiwayatAsesmenId] = useState("");
  const [downloadingLampiranId, setDownloadingLampiranId] = useState("");
  const [isSyncingPenilaian, setIsSyncingPenilaian] = useState(false);
  const [showPengajuanPotensialModal, setShowPengajuanPotensialModal] =
    useState(false);
  const [sertifikasiPrefill, setSertifikasiPrefill] = useState(null);
  const [pengajuanSertifikasiList, setPengajuanSertifikasiList] = useState([]);
  const [showPengajuanKinerjaModal, setShowPengajuanKinerjaModal] =
    useState(false);
  const [showInstrumenModal, setShowInstrumenModal] = useState(false);
  const [selectedInstrumenIndicator, setSelectedInstrumenIndicator] =
    useState(null);
  const [pengajuanRefreshTrigger, setPengajuanRefreshTrigger] = useState(0);
  const [showTutorial, setShowTutorial] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [tutorialMode, setTutorialMode] = useState("penilaian"); // 'penilaian' | 'konsultasi'
  const pengajuanButtonRef = useRef(null);
  const pengajuanModalRef = useRef(null);
  const pengajuanHistoryRef = useRef(null);
  const syncButtonRef = useRef(null);
  const profilSectionRef = useRef(null);
  const kompetensiSectionRef = useRef(null);
  const konselingSectionRef = useRef(null);
  const konsultasiButtonRef = useRef(null);
  const konsultasiModalRef = useRef(null);
  const riwayatSectionRef = useRef(null);

  const handleAssistantScrollToSection = (sectionKey) => {
    const refMap = {
      profil: profilSectionRef,
      sync: syncButtonRef,
      kompetensi: kompetensiSectionRef,
      pengajuan: pengajuanButtonRef,
      konseling: konselingSectionRef,
      riwayat: riwayatSectionRef,
    };
    const targetRef = refMap[sectionKey];
    if (sectionKey === "riwayat") {
      setActiveRiwayatTab("kotak_talenta");
    }
    targetRef?.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  // Load pengajuan sertifikasi status for RiwayatSertifikasiPanel badges
  useEffect(() => {
    const loadPengajuanSertifikasi = async () => {
      if (!pegawaiData?.id) {
        setPengajuanSertifikasiList([]);
        return;
      }
      try {
        const res = await fetchPengajuanPenilaianList({
          pegawai_id: pegawaiData.id,
          with_pagination: false,
        });
        const list = Array.isArray(res?.data) ? res.data : [];
        setPengajuanSertifikasiList(list);
      } catch (err) {
        console.error("Failed to load pengajuan sertifikasi list:", err);
      }
    };
    loadPengajuanSertifikasi();
  }, [pegawaiData?.id, pengajuanRefreshTrigger]);

  const tutorialSteps = useMemo(
    () => [
      {
        title: "Mulai dari pengajuan penilaian",
        description: (
          <>
            Klik tombol <strong>Ajukan Penilaian</strong> pada bagian Potensial
            atau Kinerja untuk membuka form pengajuan.
          </>
        ),
        note: "Dapat mengajukan penilaian Penugasan Dalam Jabatan Nondefinitif, Penugasan dalam Tim Kerja, Penghargaan atas Capaian Kinerja, dan Sertifikasi (Diklat Kepemimpinan/Keahlian/Penjenjangan). Khusus Sertifikasi harus diajukan secara mandiri.",
        targetRef: pengajuanButtonRef,
      },
      {
        title: "Isi form lalu kirim pengajuan",
        description: (
          <>
            Lengkapi data <strong>subindikator</strong>,{" "}
            <strong>instrumen</strong>, <strong>tanggal SK</strong>,{" "}
            <strong>masa berlaku</strong>, dan <strong>bukti dukung</strong>,
            lalu klik <strong>Ajukan Penilaian</strong> agar statusnya tercatat.
          </>
        ),
        note: "Setelah submit, data pengajuan akan muncul di riwayat pengajuan penilaian dan menunggu proses validasi oleh admin.",
        targetRef: pengajuanModalRef,
      },
      {
        title: "Pantau progress di riwayat pengajuan",
        description: (
          <>
            Periksa bagian <strong>Riwayat Pengajuan Penilaian</strong> untuk
            melihat status Diajukan, Diterima, atau Ditolak.
          </>
        ),
        note: "Anda dapat melihat detail setiap pengajuan dan statusnya di sini.",
        targetRef: pengajuanHistoryRef,
      },
      {
        title: "Sinkronkan data setelah pengajuan diterima",
        description: (
          <>
            Jika pengajuan sudah diterima, klik{" "}
            <strong>Sinkronisasi Data</strong> agar nilai talenta Anda
            diperbarui.
          </>
        ),
        note: "Sinkronisasi data akan memperbarui nilai talenta Anda dengan informasi terbaru dari pengajuan yang telah diterima.",
        targetRef: syncButtonRef,
      },
    ],
    [],
  );

  // Track mobile viewport for responsive chart sizing
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(typeof window !== "undefined" && window.innerWidth < 1024);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Calculate masa kerja from tglSkCpns
  const calculateMasaKerja = (tglSkCpns) => {
    if (!tglSkCpns) return "-";

    // Parse date from format DD-MM-YYYY
    const [day, month, year] = tglSkCpns.split("-");
    const startDate = new Date(year, month - 1, day);
    const currentDate = new Date();

    let years = currentDate.getFullYear() - startDate.getFullYear();
    let months = currentDate.getMonth() - startDate.getMonth();

    if (months < 0) {
      years--;
      months += 12;
    }

    return `${years} tahun ${months} bulan`;
  };

  // Calculate age from tglLahir
  const calculateAge = (tglLahir) => {
    if (!tglLahir) return "-";

    const [day, month, year] = tglLahir.split("-");
    const birthDate = new Date(year, month - 1, day);
    const currentDate = new Date();

    let age = currentDate.getFullYear() - birthDate.getFullYear();
    const monthDiff = currentDate.getMonth() - birthDate.getMonth();

    if (
      monthDiff < 0 ||
      (monthDiff === 0 && currentDate.getDate() < birthDate.getDate())
    ) {
      age--;
    }

    return `${age} tahun`;
  };

  // Calculate Satyalancana Karya Satya awards based on masa kerja
  const calculateSatyalancana = (tglSkCpns) => {
    if (!tglSkCpns) return [];

    const [day, month, year] = tglSkCpns.split("-");
    const startDate = new Date(year, month - 1, day);
    const currentDate = new Date();

    let years = currentDate.getFullYear() - startDate.getFullYear();
    const monthDiff = currentDate.getMonth() - startDate.getMonth();

    if (
      monthDiff < 0 ||
      (monthDiff === 0 && currentDate.getDate() < startDate.getDate())
    ) {
      years--;
    }

    const awards = [];
    if (years >= 30) {
      awards.push({ name: "Satyalancana Karya Satya XXX", years: 30 });
    }
    if (years >= 20) {
      awards.push({ name: "Satyalancana Karya Satya XX", years: 20 });
    }
    if (years >= 10) {
      awards.push({ name: "Satyalancana Karya Satya X", years: 10 });
    }

    return awards;
  };

  const isOwnProfile = Boolean(user?.nip && nip && String(user.nip) === String(nip));
  const isCounselorViewingClient = Boolean(!isAdmin && activeRole === "konselor" && isKonselor && !isOwnProfile);
  const isPenempatanViewingCandidate = Boolean(!isAdmin && activeRole === "penempatan" && hasPenempatanAccess && !isOwnProfile);

  useEffect(() => {
    let cancelled = false;

    const initAccessAndLoad = async () => {
      if (user?.nip && !isAdmin && nip && String(user.nip) !== String(nip)) {
        if (activeRole === "penempatan" && hasPenempatanAccess) {
          setCounselorAccessChecked(true);
        } else if (activeRole === "konselor" && isKonselor) {
          try {
            const accessRes = await checkPortalPegawaiAccess(user.nip, nip);
            if (cancelled) return;
            if (!accessRes?.allowed) {
              await Swal.fire({
                icon: "warning",
                title: "Akses Dibatasi",
                text: "Detail pegawai hanya dapat diakses untuk pegawai pada unit kerja yang Anda ampu atau yang sedang mengajukan konseling (Diajukan/Diterima).",
                confirmButtonColor: PRIMARY_COLORS.blue,
              });
              navigate("/konselor", { replace: true });
              return;
            }
            setCounselorAccessChecked(true);
          } catch {
            if (!cancelled) {
              navigate("/konselor", { replace: true });
            }
            return;
          }
        } else {
          navigate(`/detail-pegawai/${user.nip}`, { replace: true });
          return;
        }
      } else {
        setCounselorAccessChecked(true);
      }

      if (cancelled) return;
      document.title = `Detail Pegawai | SIMANTAP`;
      fetchDetailPegawai();
    };

    initAccessAndLoad();

    // Ensure Poppins font is available for chart tooltips and labels
    const fontLinkHref =
      "https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap";
    let fontLink = Array.from(
      document.head.querySelectorAll('link[rel="stylesheet"]'),
    ).find(
      (l) =>
        l.href &&
        l.href.includes("fonts.googleapis.com") &&
        l.href.includes("Poppins"),
    );
    if (!fontLink) {
      fontLink = document.createElement("link");
      fontLink.rel = "stylesheet";
      fontLink.href = fontLinkHref;
      fontLink.setAttribute("data-poppins", "true");
      document.head.appendChild(fontLink);
    }
    return () => {
      cancelled = true;
      // remove injected font link if we added it
      if (
        fontLink &&
        fontLink.getAttribute &&
        fontLink.getAttribute("data-poppins") === "true" &&
        fontLink.parentNode
      ) {
        fontLink.parentNode.removeChild(fontLink);
      }
    };
  }, [nip, user?.nip, isAdmin, isKonselor, hasPenempatanAccess, activeRole, navigate]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const isDataReady =
      Boolean(pegawaiData) &&
      !loadingProfile &&
      !loadingIndicators &&
      !loadingCompetency;

    if (!isDataReady) {
      setShowTutorial(false);
      return;
    }

    const isIgnored =
      window.localStorage.getItem(tutorialStorageKey) === "true";
    if (!isIgnored && !isAdmin) {
      setShowTutorial(true);
      setTutorialStep(0);
      return;
    }

    setShowTutorial(false);
  }, [
    pegawaiData,
    loadingProfile,
    loadingIndicators,
    loadingCompetency,
    tutorialStorageKey,
  ]);

  const handleIgnoreTutorial = () => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(tutorialStorageKey, "true");
    }
    setShowTutorial(false);
  };

  const handleCloseTutorial = () => {
    setShowTutorial(false);
  };

  const handlePreviousTutorial = () => {
    setTutorialStep((prev) => Math.max(prev - 1, 0));
  };

  const konsultasiTutorialSteps = useMemo(
    () => [
      {
        title: "Mulai dari tombol Ajukan Konsultasi",
        description: (
          <>
            Klik tombol <strong>Ajukan Konsultasi</strong> pada bagian Profil
            Pegawai, Penilaian Kompetensi dan Potensi, atau bagian Konsultasi
            Manajemen Talenta untuk membuka form pengajuan.
          </>
        ),
        note: "Setiap pegawai hanya dapat memiliki 1 pengajuan konsultasi yang aktif hingga sesi selesai atau ditolak.",
        targetRef: konsultasiButtonRef,
      },
      {
        title: "Pilih jadwal, isi keperluan, dan tulis pertanyaan",
        description: (
          <>
            Pilih <strong>konselor unit kerja</strong> Anda, tentukan{" "}
            <strong>tanggal &amp; slot waktu</strong> yang tersedia, isi{" "}
            <strong>keperluan konsultasi</strong>, serta tambahkan{" "}
            <strong>pertanyaan</strong> yang ingin dijawab konselor, lalu klik{" "}
            <strong>Kirim Pengajuan</strong>.
          </>
        ),
        note: "Slot waktu yang tampil otomatis menyesuaikan jadwal ketersediaan mingguan dan tanggal pengecualian konselor.",
        targetRef: konsultasiModalRef,
      },
      {
        title: "Pantau status, jawaban, dan rekaman konsultasi",
        description: (
          <>
            Lihat status pengajuan (<strong>Diajukan</strong>,{" "}
            <strong>Diterima</strong>, <strong>Selesai</strong>, atau{" "}
            <strong>Ditolak</strong>), baca jawaban tertulis konselor, serta
            putar atau buka <strong>rekaman hasil konsultasi</strong> di bagian ini.
          </>
        ),
        note: "Selama status masih Diajukan, Anda masih dapat menghapus pengajuan melalui tombol Hapus Pengajuan.",
        targetRef: konselingSectionRef,
      },
    ],
    [],
  );

  const activeTutorialSteps =
    tutorialMode === "konsultasi" ? konsultasiTutorialSteps : tutorialSteps;

  const handleNextTutorial = () => {
    setTutorialStep((prev) =>
      Math.min(prev + 1, activeTutorialSteps.length - 1),
    );
  };

  useEffect(() => {
    if (!showTutorial) {
      setShowPengajuanPotensialModal(false);
      return;
    }

    if (tutorialMode === "penilaian" && tutorialStep === 1) {
      setShowPengajuanPotensialModal(true);
      return;
    }

    setShowPengajuanPotensialModal(false);
  }, [showTutorial, tutorialStep, tutorialMode]);

  const fetchDetailPegawai = async () => {
    try {
      // Fetch pegawai data via apiService helper
      const pegawai = await fetchPegawaiByNip(nip, true, true);
      if (!pegawai) throw new Error("Data tidak tersedia");
      setPegawaiData(pegawai);
      setLoadingProfile(false);

      // Load indikator definitions (used to compute per-indikator sums)
      fetchIndikators()
        .then((inds) => {
          setIndikators(inds || []);
          setLoadingIndicators(false);
        })
        .catch((err) => {
          console.error("Could not load indikators:", err);
          setIndikators([]);
          setLoadingIndicators(false);
        });

      // Load instrumens data
      fetchInstrumens()
        .then((inst) => {
          setInstrumens(inst || []);
        })
        .catch((err) => {
          console.error("Could not load instrumens:", err);
          setInstrumens([]);
        });

      // Fetch standar MSK based on jenis jabatan (use apiService helper)
      if (pegawai.jenis_jabatan_id) {
        fetchStandarKompetensiMSK(pegawai.jenis_jabatan_id)
          .then((msk) => {
            setStandarMSK(msk || []);
            setLoadingCompetency(false);
          })
          .catch((err) => {
            console.error("Could not load standar MSK:", err);
            setStandarMSK([]);
            setLoadingCompetency(false);
          });
      } else {
        setLoadingCompetency(false);
      }
    } catch (error) {
      console.error("Error fetching pegawai detail:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: error.message || "Gagal mengambil data pegawai",
      });
      navigate("/daftar-talenta");
    }
  };

  const getRiwayatAsesmenList = () => {
    if (!Array.isArray(pegawaiData?.riwayat_asesmen)) return [];

    return [...pegawaiData.riwayat_asesmen].sort((a, b) => {
      const dateA = a?.created_at ? new Date(a.created_at).getTime() : 0;
      const dateB = b?.created_at ? new Date(b.created_at).getTime() : 0;
      return dateB - dateA;
    });
  };

  const getSelectedRiwayatAsesmen = () => {
    const list = getRiwayatAsesmenList();
    if (list.length === 0) return null;

    return (
      list.find(
        (item) => String(item.id) === String(selectedRiwayatAsesmenId),
      ) || list[0]
    );
  };

  useEffect(() => {
    const list = getRiwayatAsesmenList();
    if (list.length === 0) {
      setSelectedRiwayatAsesmenId("");
      return;
    }

    const isValidSelection = list.some(
      (item) => String(item.id) === String(selectedRiwayatAsesmenId),
    );
    if (!isValidSelection) {
      setSelectedRiwayatAsesmenId(String(list[0].id));
    }
  }, [pegawaiData?.riwayat_asesmen, selectedRiwayatAsesmenId]);

  // Process MSK data for radar chart
  const processCompetencyData = () => {
    const selectedRiwayat = getSelectedRiwayatAsesmen();
    const assessmentData =
      selectedRiwayat?.data_asesmen || pegawaiData?.penilaian || null;
    if (!assessmentData) return null;

    // Helper: get standar value for a subindikator id from standarMSK which
    // may be an object keyed by id or an array of entries { subindikator_id, standar }
    const getStandarForSub = (subId) => {
      if (!standarMSK) return 0;
      // If standarMSK is an array (as in InputPenilaian), find by subindikator_id
      if (Array.isArray(standarMSK)) {
        const found = standarMSK.find(
          (s) =>
            s.subindikator_id === subId ||
            String(s.subindikator_id) === String(subId),
        );
        return (
          (found &&
            (found.standar || found.standar === 0
              ? Number(found.standar)
              : 0)) ||
          0
        );
      }
      // If it's an object, try keyed access
      if (typeof standarMSK === "object") {
        return Number(standarMSK[subId] ?? standarMSK[String(subId)] ?? 0) || 0;
      }
      return 0;
    };

    // Find the indikator entry that represents MSK competencies from fetched indikator list
    const mskIndikator = indikators.find((it) => {
      const name = (it.indikator || it.penilaian || "")
        .toString()
        .toLowerCase();
      return (
        name.includes("kompetensi manajerial") ||
        name.includes("msk") ||
        name.includes("manajerial")
      );
    });

    const subs =
      mskIndikator && Array.isArray(mskIndikator.sub_indikators)
        ? mskIndikator.sub_indikators
        : [];

    // Fallback: if no fetched MSK, try to use existing standarMSK keys if structured differently
    if (subs.length === 0) {
      // Try to derive labels from standarMSK if it's an object with keys
      if (
        standarMSK &&
        typeof standarMSK === "object" &&
        !Array.isArray(standarMSK)
      ) {
        const keys = Object.keys(standarMSK).slice(0, 50);
        const labels = [];
        const standardValues = [];
        const actualValues = [];
        keys.forEach((k) => {
          if (assessmentData[k]) {
            labels.push(k);
            actualValues.push(assessmentData[k]?.nilai || 0);
            standardValues.push(Number(standarMSK[k] || 0));
          }
        });
        const codes = labels.map((l, i) => `MSK-${i + 1}`);
        const legend = labels.map((l, i) => ({ code: codes[i], label: l }));
        return { labels, codes, standardValues, actualValues, legend };
      }
      return null;
    }

    const labels = [];
    const standardValues = [];
    const actualValues = [];

    subs.forEach((s) => {
      const subId = s.id;
      // Only include if there's a penilaian entry for this subindikator
      if (assessmentData && assessmentData[subId] !== undefined) {
        labels.push(s.subindikator || s.nama || s.name || String(subId));
        const actual =
          assessmentData[subId]?.nilai ?? assessmentData[subId]?.hasil ?? 0;
        actualValues.push(Number(actual) || 0);
        standardValues.push(getStandarForSub(subId) || 0);
      }
    });

    const codes = labels.map((l, i) => `MSK-${i + 1}`);
    const legend = labels.map((l, i) => ({ code: codes[i], label: l }));
    return { labels, codes, standardValues, actualValues, legend };
  };

  // Process Potensi Talenta data for radar chart
  const processPotensiTalentaData = () => {
    const selectedRiwayat = getSelectedRiwayatAsesmen();
    const assessmentData =
      selectedRiwayat?.data_asesmen || pegawaiData?.penilaian || null;
    if (!assessmentData) return null;

    // Find the indikator entry for Potensi Talenta
    const potensiIndikator = indikators.find((it) => {
      const name = (it.indikator || it.penilaian || "")
        .toString()
        .toLowerCase();
      return (
        name.includes("potensi talenta") ||
        name.includes("penilaian potensi talenta")
      );
    });

    if (!potensiIndikator) return null;

    const subs =
      potensiIndikator && Array.isArray(potensiIndikator.sub_indikators)
        ? potensiIndikator.sub_indikators
        : [];

    if (subs.length === 0) return null;

    const labels = [];
    const actualValues = [];

    subs.forEach((s) => {
      const subId = s.id;
      // Only include if there's a penilaian entry for this subindikator
      if (assessmentData && assessmentData[subId] !== undefined) {
        labels.push(s.subindikator || s.nama || s.name || String(subId));
        const actual =
          assessmentData[subId]?.nilai ?? assessmentData[subId]?.hasil ?? 0;
        actualValues.push(Number(actual) || 0);
      }
    });

    if (labels.length === 0) return null;

    const codes = labels.map((l, i) => `PT-${i + 1}`);
    const legend = labels.map((l, i) => ({ code: codes[i], label: l }));
    return { labels, codes, actualValues, legend };
  };

  // Calculate indicator scores (sum of sub-indicators)
  const calculateIndicatorScores = () => {
    const assessmentData = pegawaiData?.penilaian || null;
    if (!assessmentData) return { potensial: [], kinerja: [] };

    const getSubEntry = (subId) => {
      const direct = assessmentData?.[subId] ?? assessmentData?.[String(subId)];
      if (direct !== undefined && direct !== null) {
        if (typeof direct === "object") {
          return {
            nilai: direct.nilai ?? null,
            hasil: direct.hasil ?? null,
          };
        }
        return {
          nilai: Number(direct),
          hasil: null,
        };
      }

      return {
        nilai: null,
        hasil: null,
      };
    };

    const getStandarForSub = (subId) => {
      if (!standarMSK) return 0;
      if (Array.isArray(standarMSK)) {
        const found = standarMSK.find(
          (s) =>
            s.subindikator_id === subId ||
            String(s.subindikator_id) === String(subId),
        );
        return found && found.standar !== undefined && found.standar !== null
          ? Number(found.standar) || 0
          : 0;
      }
      if (typeof standarMSK === "object") {
        return Number(standarMSK[subId] ?? standarMSK[String(subId)] ?? 0) || 0;
      }
      return 0;
    };

    const calculateHasilSub = (indikator, sub, nilaiRaw) => {
      const nilaiNum = Number.parseFloat(nilaiRaw);
      if (!Number.isFinite(nilaiNum)) return 0;

      const bobot = Number.parseFloat(sub?.bobot) || 0;
      const indikatorName = (indikator?.indikator || "").toLowerCase();
      const isMSK =
        indikatorName === "penilaian kompetensi manajerial dan sosial kultural";
      const isPotensiTalenta = indikatorName === "penilaian potensi talenta";

      if (isMSK) {
        const standar = getStandarForSub(sub?.id);
        if (!standar) return 0;
        const effectiveNilai = Math.min(nilaiNum, standar);
        return (effectiveNilai / standar) * 100 * (bobot / 100);
      }

      if (isPotensiTalenta) {
        const standar = 5;
        const effectiveNilai = Math.min(nilaiNum, standar);
        return (effectiveNilai / standar) * 100 * (bobot / 100);
      }

      return nilaiNum * (bobot / 100);
    };

    const buildIndicatorList = (penilaianType) =>
      indikators
        .filter((it) => (it.penilaian || "").toLowerCase() === penilaianType)
        .map((indikator) => {
          const subs = Array.isArray(indikator.sub_indikators)
            ? indikator.sub_indikators
            : [];

          const totals = subs.reduce(
            (acc, sub) => {
              const entry = getSubEntry(sub.id);
              if (
                entry.nilai === null ||
                entry.nilai === undefined ||
                entry.nilai === ""
              ) {
                return acc;
              }

              const nilaiNum = Number.parseFloat(entry.nilai);
              if (!Number.isFinite(nilaiNum)) return acc;

              const hasilNum = calculateHasilSub(indikator, sub, nilaiNum);
              return {
                nilai: acc.nilai + nilaiNum,
                hasil: acc.hasil + (Number.isFinite(hasilNum) ? hasilNum : 0),
              };
            },
            { nilai: 0, hasil: 0 },
          );

          return {
            name: indikator.indikator || indikator.penilaian || "-",
            nilai: totals.nilai,
            hasil: totals.hasil,
            bobot: indikator.bobot,
          };
        });

    const potensialList = buildIndicatorList("potensial");
    const kinerjaList = buildIndicatorList("kinerja");

    return { potensial: potensialList, kinerja: kinerjaList };
  };

  // Accordion state for indicators
  const [expandedPotensial, setExpandedPotensial] = useState({});
  const [expandedKinerja, setExpandedKinerja] = useState({});
  const [activeRadarTab, setActiveRadarTab] = useState("msk"); // 'msk' or 'potensi'
  const [activeRiwayatTab, setActiveRiwayatTab] = useState("jabatan");

  const togglePotensial = (name) => {
    setExpandedPotensial((p) => ({ ...p, [name]: !p[name] }));
  };

  const toggleKinerja = (name) => {
    setExpandedKinerja((p) => ({ ...p, [name]: !p[name] }));
  };

  const getSubValue = (subId) => {
    const stored =
      getSelectedRiwayatAsesmen()?.data_asesmen?.[subId] ??
      pegawaiData?.penilaian?.[subId];
    if (stored === undefined || stored === null)
      return { nilai: null, hasil: null };
    if (typeof stored === "object") {
      return { nilai: stored.nilai ?? null, hasil: stored.hasil ?? null };
    }
    // legacy scalar
    return { nilai: Number(stored) || null, hasil: Number(stored) || null };
  };

  // Get instrumens for a subindikator with their nilai
  const getInstrumensForSub = (subId) => {
    const subIdStr = String(subId);
    const subInstrumens = instrumens.filter(
      (inst) => String(inst.subindikator_id) === subIdStr,
    );
    const val = getSubValue(subId);
    const currentNilai = val.nilai;

    // If there's a nilai, try to find matching instrumen by skor
    if (currentNilai !== null && currentNilai !== undefined) {
      const matchedInstrumen = subInstrumens.find(
        (inst) => parseFloat(inst.skor) === parseFloat(currentNilai),
      );
      if (matchedInstrumen) {
        return [{ ...matchedInstrumen, nilai: currentNilai }];
      }
    }

    // Return all instrumens with their skor as nilai
    return subInstrumens.map((inst) => ({ ...inst, nilai: inst.skor }));
  };

  const getAllInstrumensForSub = (subId) => {
    const subIdStr = String(subId);
    return instrumens
      .filter((inst) => String(inst.subindikator_id) === subIdStr)
      .map((inst) => ({ ...inst, nilai: inst.skor }));
  };

  const handleOpenInstrumenModal = (indikatorObj, fallbackType) => {
    const indikatorName = indikatorObj?.indikator || indikatorObj?.name || "-";
    const penilaianType = (indikatorObj?.penilaian || fallbackType || "")
      .toString()
      .toLowerCase();
    const subs = Array.isArray(indikatorObj?.sub_indikators)
      ? indikatorObj.sub_indikators
      : [];

    const subindikators = subs.map((sub) => ({
      id: sub.id,
      label: sub.subindikator || sub.nama || sub.name || String(sub.id),
      bobot: sub.bobot,
      instrumens: getAllInstrumensForSub(sub.id),
    }));

    setSelectedInstrumenIndicator({
      title: indikatorName,
      penilaianType,
      subindikators,
    });
    setShowInstrumenModal(true);
  };

  // Helper function to clean instrument text by removing letter prefixes (a., b., c., etc.)
  const cleanInstrumenText = (text) => {
    if (!text) return text;
    // Remove patterns like "a. ", "b. ", "c. ", etc. from the beginning
    return text.replace(/^[a-z]\.\s*/i, "");
  };

  // Helper function to get standar for a specific subindikator
  const getStandarForSubIndikator = (subIndikatorId) => {
    if (!standarMSK) return 5;

    // If standarMSK is an array, find by subindikator_id
    if (Array.isArray(standarMSK)) {
      const standar = standarMSK.find(
        (s) =>
          s.subindikator_id === subIndikatorId ||
          String(s.subindikator_id) === String(subIndikatorId),
      );
      return standar?.standar || 5;
    }

    // If it's an object, try keyed access
    if (typeof standarMSK === "object") {
      return (
        Number(
          standarMSK[subIndikatorId] ?? standarMSK[String(subIndikatorId)] ?? 5,
        ) || 5
      );
    }

    return 5;
  };

  // Helper function to categorize kompetensi (MSK)
  const getKompetensiCategory = (nilai, subIndikatorId) => {
    if (nilai === null || nilai === undefined) return null;
    const standar = getStandarForSubIndikator(subIndikatorId);
    return parseFloat(nilai) >= standar
      ? "Memenuhi Standar"
      : "Di Bawah Standar";
  };

  // Helper function to categorize potensi (max value 5)
  const getPotensiCategory = (nilai) => {
    if (nilai === null || nilai === undefined) return null;
    const nilaiFloat = parseFloat(nilai);
    if (nilaiFloat >= 4) return "Tinggi";
    if (nilaiFloat >= 2) return "Sedang";
    return "Rendah";
  };

  // Helper function to categorize tambahan (max value 100)
  const getTambahanCategory = (nilai) => {
    if (nilai === null || nilai === undefined) return null;
    const nilaiFloat = parseFloat(nilai);
    if (nilaiFloat >= 80) return "Sangat Tinggi";
    if (nilaiFloat >= 60) return "Tinggi";
    if (nilaiFloat >= 40) return "Sedang";
    if (nilaiFloat >= 20) return "Rendah";
    return "Sangat Rendah";
  };

  // Get quadrant data
  const getQuadrantData = () => {
    if (!pegawaiData) return null;

    const nilaiPotensial = pegawaiData.nilai_potensial || 0;
    const nilaiKinerja = pegawaiData.nilai_kinerja || 0;
    // Determine quadrant using kotak config logic (same as Dashboard)
    const cfg = loadKotakConfig();
    const kotakId = computeQuadrantDynamic(nilaiPotensial, nilaiKinerja);
    const kotak =
      cfg && Array.isArray(cfg.kotak)
        ? cfg.kotak.find((k) => Number(k.id) === Number(kotakId))
        : null;

    const quadrantLabel = kotak ? `Kotak ${kotak.id}` : `Kotak ${kotakId}`;
    const color = kotak?.warna || PRIMARY_COLORS.teal;
    const kategori = kotak?.kategori || "";

    return {
      quadrant: quadrantLabel,
      color,
      kategori,
      nilaiPotensial,
      nilaiKinerja,
    };
  };

  // Format date to Indonesian long form, e.g. "1 Januari 2025"
  const formatDateIndo = (dateStr) => {
    if (!dateStr) return "-";
    const monthNames = [
      "Januari",
      "Februari",
      "Maret",
      "April",
      "Mei",
      "Juni",
      "Juli",
      "Agustus",
      "September",
      "Oktober",
      "November",
      "Desember",
    ];

    // Try split by common delimiters
    const parts = String(dateStr)
      .trim()
      .split(/[-/\\sT:]+/);
    let day, month, year;

    if (parts.length >= 3) {
      // detect ISO-like YYYY-MM-DD
      if (parts[0].length === 4) {
        year = parts[0];
        month = parts[1];
        day = parts[2];
      } else {
        // assume DD-MM-YYYY or DD/MM/YYYY
        day = parts[0];
        month = parts[1];
        year = parts[2];
      }
    } else {
      // fallback to Date parse
      const d = new Date(dateStr);
      if (isNaN(d)) return dateStr;
      day = d.getDate();
      month = d.getMonth() + 1;
      year = d.getFullYear();
    }

    const dNum = Number(day);
    const mNum = Number(month);
    const yNum = Number(year);
    if (!dNum || !mNum || !yNum) return dateStr;

    return `${dNum} ${monthNames[mNum - 1]} ${yNum}`;
  };

  const formatDateTimeIndo = (dateStr) => {
    if (!dateStr) return "-";
    const dt = new Date(dateStr);
    if (Number.isNaN(dt.getTime())) return dateStr;

    return dt.toLocaleString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatFileSize = (size) => {
    const bytes = Number(size);
    if (!Number.isFinite(bytes) || bytes <= 0) return "-";

    const units = ["B", "KB", "MB", "GB"];
    let value = bytes;
    let unitIndex = 0;

    while (value >= 1024 && unitIndex < units.length - 1) {
      value /= 1024;
      unitIndex += 1;
    }

    const formatted = unitIndex === 0 ? value.toFixed(0) : value.toFixed(2);
    return `${formatted} ${units[unitIndex]}`;
  };

  const getLampiranAsesmenList = (riwayat, globalLampiranList = []) => {
    if (!riwayat || typeof riwayat !== "object") return [];

    const possibleCollections = [
      riwayat?.lampiran_asesmen,
      riwayat?.lampiran_asesmens,
      riwayat?.lampiranAsesmen,
      riwayat?.lampiranAsesmenList,
      riwayat?.attachments,
    ];

    const items = possibleCollections.flatMap((collection) => {
      if (Array.isArray(collection)) return collection;
      if (collection && typeof collection === "object") return [collection];
      return [];
    });

    const selectedNamaAsesmen = String(riwayat?.nama_asesmen || "")
      .trim()
      .toLowerCase();
    const selectedRiwayatId = String(riwayat?.id || "");

    if (Array.isArray(globalLampiranList) && globalLampiranList.length > 0) {
      const matchedGlobal = globalLampiranList.filter((item) => {
        if (!item || typeof item !== "object") return false;

        const itemRiwayatId = String(
          item.riwayat_asesmen_id || item.asesmen_id || "",
        );
        if (selectedRiwayatId && itemRiwayatId === selectedRiwayatId) {
          return true;
        }

        const itemNamaAsesmen = String(item.nama_asesmen || "")
          .trim()
          .toLowerCase();
        return Boolean(
          selectedNamaAsesmen && itemNamaAsesmen === selectedNamaAsesmen,
        );
      });

      items.push(...matchedGlobal);
    }

    if (riwayat.file_path || riwayat.original_filename || riwayat.file_type) {
      items.unshift(riwayat);
    }

    const unique = new Map();
    items.forEach((item, index) => {
      if (!item || typeof item !== "object") return;
      const key = String(
        item.id ||
        item.file_path ||
        item.original_filename ||
        `lampiran-${index}`,
      );
      if (!unique.has(key)) {
        unique.set(key, item);
      }
    });

    return Array.from(unique.values()).sort((a, b) => {
      const dateA = a?.updated_at ? new Date(a.updated_at).getTime() : 0;
      const dateB = b?.updated_at ? new Date(b.updated_at).getTime() : 0;
      return dateB - dateA;
    });
  };

  const handleDownloadLampiran = async (lampiran) => {
    if (!lampiran?.id) {
      Swal.fire({
        icon: "warning",
        title: "Lampiran Tidak Valid",
        text: "ID lampiran tidak ditemukan sehingga file belum bisa diunduh.",
      });
      return;
    }

    try {
      setDownloadingLampiranId(String(lampiran.id));
      const { blob, filename } = await downloadLampiranAsesmenById(lampiran.id);
      const finalFilename =
        lampiran.original_filename ||
        filename ||
        `lampiran-asesmen-${lampiran.id}.${lampiran.file_type === "application/pdf" ? "pdf" : "bin"
        }`;

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = finalFilename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(objectUrl);
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Unduh Gagal",
        text: error.message || "Terjadi kesalahan saat mengunduh lampiran.",
      });
    } finally {
      setDownloadingLampiranId("");
    }
  };

  const handleSyncPenilaian = async () => {
    const result = await Swal.fire({
      icon: "question",
      title: "Sinkronisasi Penilaian",
      html: pegawaiData
        ? `Sinkronisasi penilaian untuk <strong>${pegawaiData.nama || pegawaiData.name}</strong> (${nip})?`
        : `Sinkronisasi penilaian untuk NIP <strong>${nip}</strong>?`,
      showCancelButton: true,
      confirmButtonText: "Ya, Sinkronisasi",
      cancelButtonText: "Batal",
      confirmButtonColor: PRIMARY_COLORS.blue,
      cancelButtonColor: PRIMARY_COLORS.red,
      reverseButtons: true,
    });

    if (!result.isConfirmed) return;

    try {
      setIsSyncingPenilaian(true);
      await syncPenilaian([nip]);
      const { completed, isError } = await pollSyncProgress([nip]);
      await fetchDetailPegawai();

      if (isError) {
        return;
      }

      if (completed) {
        Swal.fire({
          icon: "success",
          title: "Sukses",
          text: "Sinkronisasi penilaian selesai",
          timer: 2000,
          showConfirmButton: false,
        });
      } else {
        Swal.fire({
          icon: "info",
          title: "Job Masih Berjalan",
          text: "Sinkronisasi masih diproses di latar belakang. Data akan diperbarui setelah selesai.",
          timer: 3000,
          showConfirmButton: false,
        });
      }
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Gagal",
        text: error.message || "Sinkronisasi penilaian gagal",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setIsSyncingPenilaian(false);
    }
  };

  const handleBack = () => {
    navigate("/daftar-talenta");
  };

  const jsonData = pegawaiData?.json || {};
  const quadrantData = pegawaiData ? getQuadrantData() : null;
  const competencyData = pegawaiData ? processCompetencyData() : null;
  const kotakConfig = loadKotakConfig();
  const potensiTalentaData = pegawaiData ? processPotensiTalentaData() : null;
  const activeChartData =
    activeRadarTab === "msk" ? competencyData : potensiTalentaData;
  const totalLegend = activeChartData ? activeChartData.legend.length : 0;
  const splitIndex = Math.ceil(totalLegend / 2);
  const legendLeft = activeChartData
    ? activeChartData.legend.slice(0, splitIndex)
    : [];
  const legendRight = activeChartData
    ? activeChartData.legend.slice(splitIndex)
    : [];
  const indicatorScores = pegawaiData
    ? calculateIndicatorScores()
    : { potensial: [], kinerja: [] };

  const isScoreIncomplete = (bobotValue, hasilValue) => {
    const bobot = Number(bobotValue);
    if (!Number.isFinite(bobot) || bobot <= 0) return false;
    const hasilRounded = Number((Number(hasilValue) || 0).toFixed(2));
    return hasilRounded < bobot;
  };
  const satyalancanaAwards = jsonData?.tglSkCpns
    ? calculateSatyalancana(jsonData.tglSkCpns)
    : [];
  const riwayatAsesmenList = getRiwayatAsesmenList();
  const selectedRiwayatAsesmen = getSelectedRiwayatAsesmen();
  const lampiranAsesmenList = getLampiranAsesmenList(
    selectedRiwayatAsesmen,
    Array.isArray(pegawaiData?.lampiran_asesmen)
      ? pegawaiData.lampiran_asesmen
      : [],
  );
  const riwayatAsesmenOptions = riwayatAsesmenList.map((item) => ({
    value: String(item.id),
    label: `${item.nama_asesmen || "Nama asesmen"}`,
  }));

  // Chart configurations
  const radarChartData = activeChartData
    ? {
      labels: activeChartData.codes || activeChartData.labels,
      datasets:
        activeRadarTab === "msk"
          ? [
            {
              label: "Kompetensi Pegawai",
              data: activeChartData.actualValues,
              fill: true,
              backgroundColor: "rgba(20, 184, 166, 0.2)",
              borderColor: "rgba(20, 184, 166, 1)",
              pointBackgroundColor: "rgba(20, 184, 166, 1)",
              pointBorderColor: "#fff",
              pointHoverBackgroundColor: "#fff",
              pointHoverBorderColor: "rgba(20, 184, 166, 1)",
            },
            {
              label: "Standar Kompetensi",
              data: activeChartData.standardValues,
              fill: true,
              backgroundColor: "rgba(54, 162, 235, 0.2)",
              borderColor: "rgba(59, 130, 246, 1)",
              pointBackgroundColor: "rgba(59, 130, 246, 1)",
              pointBorderColor: "#fff",
              pointHoverBackgroundColor: "#fff",
              pointHoverBorderColor: "rgba(59, 130, 246, 1)",
            },
          ]
          : [
            {
              label: "Nilai Potensi Pegawai",
              data: activeChartData.actualValues,
              fill: true,
              backgroundColor: "rgba(20, 184, 166, 0.2)",
              borderColor: "rgb(20, 184, 166)",
              pointBackgroundColor: "rgb(20, 184, 166)",
              pointBorderColor: "#fff",
              pointHoverBackgroundColor: "#fff",
              pointHoverBorderColor: "rgb(20, 184, 166)",
            },
          ],
    }
    : null;

  // Calculate dynamic max value for radar chart
  const getRadarMaxValue = () => {
    // if (activeRadarTab === "msk" && competencyData?.actualValues) {
    //   const maxActual = Math.max(...competencyData.actualValues, 0);
    //   return Math.ceil(maxActual);
    // }
    // For potensi talenta, use hardcoded 6
    return 5;
  };

  const radarOptions = {
    responsive: true,
    maintainAspectRatio: true,
    aspectRatio: 1.5, // 1 = square; increase to 1.2 for taller chart
    // add symmetric horizontal padding so long point labels don't shift the chart
    layout: {
      padding: { top: 0, bottom: 0, left: 0, right: 48 },
    },
    scales: {
      r: {
        beginAtZero: true,
        max: getRadarMaxValue(),
        ticks: {
          stepSize: 1,
          color: "#6B7280",
        },
        grid: {
          color: "#E5E7EB",
        },
        pointLabels: {
          color: "#374151",
          font: {
            size: 13,
            weight: "bold",
          },
          padding: 8,
        },
      },
    },
    plugins: {
      legend: {
        position: "bottom",
        labels: {
          padding: 16,
          font: {
            size: 13,
          },
        },
      },
    },
  };

  // Calculate doughnut percentage based on kotak number (e.g., Kotak 9 = 100%, Kotak 8 = 88.89%, etc.)
  const kotakNumber =
    parseInt(quadrantData?.quadrant?.replace(/\D/g, "") || "0") || 0;
  const kotakPercentage = (kotakNumber / 9) * 100;

  const doughnutData = {
    labels: ["Posisi Kotak", "Gap"],
    datasets: [
      {
        data: [kotakPercentage, 100 - kotakPercentage],
        backgroundColor: [
          quadrantData?.color || PRIMARY_COLORS.teal,
          "#E5E7EB",
        ],
        borderWidth: 0,
      },
    ],
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: "70%",
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        enabled: false,
      },
    },
  };

  // Settings for 9-box scatter (reuse kotak config)
  const isDark =
    typeof document !== "undefined" &&
    document.documentElement.classList.contains("dark");

  const computeCentersFromConfig = () => {
    const cfg = loadKotakConfig();
    const p = cfg?.intervals?.potensial || [
      { min: 0, max: 50 },
      { min: 50, max: 75 },
      { min: 75, max: 100 },
    ];
    const k = cfg?.intervals?.kinerja || [
      { min: 0, max: 50 },
      { min: 50, max: 75 },
      { min: 75, max: 100 },
    ];
    const mapping = [
      [0, 0],
      [0, 1],
      [1, 0],
      [0, 2],
      [1, 1],
      [2, 0],
      [1, 2],
      [2, 1],
      [2, 2],
    ];
    return mapping.map((m, idx) => {
      const pc = p[m[0]];
      const kc = k[m[1]];
      const potensial = ((pc?.min ?? 0) + (pc?.max ?? 100)) / 2;
      const kinerja = ((kc?.min ?? 0) + (kc?.max ?? 100)) / 2;
      return { potensial, kinerja, label: String(idx + 1) };
    });
  };

  const quadrantCenters = computeCentersFromConfig();

  const backgroundPlugin = {
    id: "detailBackgroundPlugin",
    beforeDatasetsDraw: (chart) => {
      const {
        ctx,
        chartArea: { left, right, top, bottom },
        scales: { x, y },
      } = chart;
      const cfg = loadKotakConfig();
      const p = cfg?.intervals?.potensial || [
        { min: 0, max: 50 },
        { min: 50, max: 75 },
        { min: 75, max: 100 },
      ];
      const k = cfg?.intervals?.kinerja || [
        { min: 0, max: 50 },
        { min: 50, max: 75 },
        { min: 75, max: 100 },
      ];

      ctx.save();

      (cfg.kotak || []).forEach((kotak) => {
        const x1 = x.getPixelForValue(
          kotak.potensialRange.min === 0
            ? kotak.potensialRange.min
            : kotak.potensialRange.min - 0.01,
        );
        const x2 = x.getPixelForValue(kotak.potensialRange.max);
        const y1 = y.getPixelForValue(
          kotak.kinerjaRange.min === 0
            ? kotak.kinerjaRange.min
            : kotak.kinerjaRange.min - 0.01,
        );
        const y2 = y.getPixelForValue(kotak.kinerjaRange.max);

        ctx.fillStyle = kotak.warna;
        ctx.globalAlpha = 0.15;
        ctx.fillRect(x1, y2, x2 - x1, y1 - y2);
      });

      ctx.globalAlpha = 1;

      // Draw grid lines
      ctx.strokeStyle = "#9CA3AF";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      [p[0].max, p[1].max].forEach((val) => {
        const xPos = x.getPixelForValue(val);
        ctx.beginPath();
        ctx.moveTo(xPos, top);
        ctx.lineTo(xPos, bottom);
        ctx.stroke();
      });
      [k[0].max, k[1].max].forEach((val) => {
        const yPos = y.getPixelForValue(val);
        ctx.beginPath();
        ctx.moveTo(left, yPos);
        ctx.lineTo(right, yPos);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // labels
      ctx.font = "bold 18px 'Poppins', sans-serif";
      ctx.fillStyle = isDark ? "#E5E7EB" : "#374151";
      ctx.globalAlpha = 0.28;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      quadrantCenters.forEach((center) => {
        const xPos = x.getPixelForValue(center.potensial);
        const yPos = y.getPixelForValue(center.kinerja);
        ctx.fillText(center.label, xPos, yPos);
      });

      ctx.restore();
    },
  };

  const scatterData = {
    datasets: [
      {
        label: "Pegawai",
        data: [
          {
            x: quadrantData?.nilaiPotensial ?? 0,
            y: quadrantData?.nilaiKinerja ?? 0,
            name: pegawaiData?.nama,
          },
        ],
        backgroundColor: "#3085d6",
        borderColor: "#FFFFFF",
        borderWidth: 2,
        pointRadius: 6,
        pointHoverRadius: 8,
      },
    ],
  };

  const scatterOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: isDark ? "#1F2937" : "#FFFFFF",
        titleColor: isDark ? "#F3F4F6" : "#1F2937",
        bodyColor: isDark ? "#F3F4F6" : "#1F2937",
        borderColor: isDark ? "#374151" : "#E5E7EB",
        borderWidth: 1,
        padding: 12,
        displayColors: false,
        titleFont: {
          family:
            'Poppins, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial',
          weight: "600",
          size: 14,
        },
        bodyFont: {
          family:
            'Poppins, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial',
          weight: "500",
          size: 13,
        },
        callbacks: {
          title: () => "",
          label: (ctx) => {
            const d = ctx.raw || ctx;
            return `${d.name || "Pegawai"}`;
          },
          afterLabel: (ctx) => {
            const d = ctx.raw || ctx;
            const kotak = computeQuadrantDynamic(d.x, d.y);
            return [`Potensial: ${d.x}`, `Kinerja: ${d.y}`, `Kotak: ${kotak}`];
          },
        },
      },
    },
    scales: {
      x: { type: "linear", min: 0, max: 100, ticks: { color: "#6B7280" } },
      y: { type: "linear", min: 0, max: 100, ticks: { color: "#6B7280" } },
    },
  };

  if (!counselorAccessChecked) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100 dark:bg-gray-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-gray-200 dark:border-gray-700 border-t-teal-500 mx-auto"></div>
          <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
            Memeriksa izin akses...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto p-4 md:p-6 lg:p-8">
      {/* Breadcrumb */}
      {isAdmin && <Breadcrumb />}

      {/* Page Title */}
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-800 dark:text-white">
            Detail Pegawai
          </h1>
          <p className="mt-2 text-sm md:text-base text-gray-600 dark:text-gray-300">
            Informasi lengkap profil dan penilaian pegawai
          </p>
        </div>

        {!isAdmin && (
          <div className="flex flex-wrap items-center gap-2 md:justify-end">
            {isCounselorViewingClient && (
              <IconButton
                onClick={() => {
                  selectActiveRole("konselor");
                  navigate("/konselor");
                }}
                variant="blue"
                size="lg"
              >
                <i className="fas fa-arrow-left mr-2" />
                <span>Kembali ke Portal Konselor</span>
              </IconButton>
            )}
            {isPenempatanViewingCandidate && (
              <IconButton
                onClick={() => {
                  selectActiveRole("penempatan");
                  navigate("/penempatan-portal");
                }}
                variant="primary"
                size="lg"
              >
                <i className="fas fa-arrow-left mr-2" />
                <span>Kembali ke Penempatan Talenta</span>
              </IconButton>
            )}
            {!isCounselorViewingClient && !isPenempatanViewingCandidate && (
              <RoleSwitcher />
            )}
            {!isCounselorViewingClient && !isPenempatanViewingCandidate && (
              <IconButton
                onClick={logout}
                variant="danger"
                title="Keluar"
                size="lg"
              >
                <i className="fas fa-right-from-bracket mr-2" />
                Keluar
              </IconButton>
            )}
          </div>
        )}
      </div>

      {/* Pemberitahuan Cut-off Perhitungan Kotak Talenta */}
      <KotakCutoffBanner />

      <div ref={profilSectionRef} className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="md:col-span-2">
          {/* Profile Section */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden h-full">
            {/* Header with gradient */}
            <div
              className="px-6 py-4"
              style={{ backgroundColor: PRIMARY_COLORS.teal }}
            >
              <h1 className="text-xl md:text-2xl font-bold text-white flex items-center gap-2">
                <i className="fas fa-user"></i>
                Profil Pegawai
              </h1>
            </div>
            {loadingProfile ? (
              <div className="flex items-center justify-center py-20">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-10 w-10 border-4 border-gray-200 dark:border-gray-700 border-t-teal-500 mx-auto mb-4"></div>
                  <p className="mt-3 text-gray-600 dark:text-gray-300">
                    Memuat profil...
                  </p>
                </div>
              </div>
            ) : !pegawaiData ? (
              <div className="flex items-center justify-center py-20">
                <p className="text-gray-500 dark:text-gray-400">
                  Data tidak tersedia
                </p>
              </div>
            ) : (
              <div className="px-4 md:px-8 pb-8">
                <div className="flex flex-col md:flex-row items-center md:items-start gap-6 mt-4 md:mt-6">
                  {/* Avatar */}
                  <div className="relative">
                    {pegawaiData.avatar ? (
                      <img
                        src={pegawaiData.avatar}
                        alt={pegawaiData.nama}
                        className="w-28 h-28 md:w-32 md:h-32 rounded-full object-cover border-4 border-white dark:border-gray-800 shadow-md"
                      />
                    ) : (
                      <div className="w-28 h-28 md:w-32 md:h-32 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-white font-bold text-4xl border-4 border-white dark:border-gray-800 shadow-md">
                        {pegawaiData.nama?.charAt(0)?.toUpperCase() || "?"}
                      </div>
                    )}
                  </div>

                  {/* Basic Info */}
                  <div className="flex-1 text-center md:text-left">
                    <h2 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-2">
                      {pegawaiData.nama}
                    </h2>
                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mb-4">
                      <span className="px-3 py-1 bg-teal-50 dark:bg-teal-900 text-teal-500 dark:text-teal-200 rounded-full text-sm font-medium">
                        <i className="fas fa-id-card mr-1"></i>
                        {pegawaiData.nip}
                      </span>
                      <span className="px-3 py-1 bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 rounded-full text-sm font-medium">
                        <i className="fas fa-briefcase mr-1"></i>
                        {pegawaiData.golongan}
                      </span>
                    </div>
                    <div className="space-y-2 text-gray-600 dark:text-gray-300">
                      <p className="text-lg font-semibold text-gray-800 dark:text-gray-100">
                        {pegawaiData.jabatan}
                      </p>
                      <p className="text-sm">
                        <i className="fas fa-building mr-2 text-gray-400"></i>
                        {pegawaiData.unit_kerja}
                      </p>
                      {pegawaiData.email && (
                        <p className="text-sm">
                          <i className="fas fa-envelope mr-2 text-gray-400"></i>
                          {pegawaiData.email}
                        </p>
                      )}
                      {/* Modal buttons */}
                      <div className="flex gap-2 mt-3">
                        <IconButton
                          onClick={() => setShowPersonalModal(true)}
                          variant="primary"
                          size="lg"
                          title="Lihat Informasi Personal"
                        >
                          <i className="fas fa-user mr-2"></i>
                          Info Personal
                        </IconButton>
                        <IconButton
                          onClick={() => setShowEmploymentModal(true)}
                          variant="blue"
                          size="lg"
                          title="Lihat Informasi Kepegawaian"
                        >
                          <i className="fas fa-briefcase mr-2"></i>
                          Info Kepegawaian
                        </IconButton>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-3">
                        <div ref={syncButtonRef} className="inline-block">
                          <IconButton
                            onClick={handleSyncPenilaian}
                            variant="purple"
                            size="lg"
                            disabled={isSyncingPenilaian}
                            title="Sinkronisasi Penilaian"
                          >
                            {isSyncingPenilaian ? (
                              <i className="fas fa-spinner fa-spin mr-2"></i>
                            ) : (
                              <i className="fas fa-sync mr-2"></i>
                            )}
                            Sinkronisasi Data
                          </IconButton>
                        </div>
                        {!isCounselorViewingClient && (
                          <IconButton
                            onClick={() => setOpenKonsultasiTrigger((n) => n + 1)}
                            variant="primary"
                            size="lg"
                            title="Ajukan Konsultasi Manajemen Talenta"
                          >
                            <i className="fas fa-comments mr-2"></i>
                            Ajukan Konsultasi
                          </IconButton>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quick Stats */}
                  <div className="flex md:flex-col gap-4 mt-4 md:mt-6">
                    <div className="bg-gradient-to-br from-teal-50 to-teal-100 dark:from-teal-900 dark:to-teal-800 rounded-lg p-4 text-center min-w-[120px]">
                      <div className="text-md text-teal-500 dark:text-teal-400 mt-1 font-medium">
                        Nilai Potensial
                      </div>
                      <div
                        className="text-3xl font-bold dark:text-teal-500"
                        style={{ color: PRIMARY_COLORS.teal }}
                      >
                        {quadrantData?.nilaiPotensial?.toFixed(2) || "0.0"}
                      </div>
                    </div>
                    <div className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900 dark:to-blue-800 rounded-lg p-4 text-center min-w-[120px]">
                      <div className="text-md text-[#3085d6] dark:text-blue-400 mt-1 font-medium">
                        Nilai Kinerja
                      </div>
                      <div className="text-3xl font-bold text-[#3085d6] dark:text-blue-300">
                        {quadrantData?.nilaiKinerja?.toFixed(2) || "0.0"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Quadrant Position */}
        <div className="md:col-span-1">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 h-full">
            <h3 className="text-lg font-bold text-gray-800 dark:text-white mb-4 flex items-center gap-2">
              <i
                className="fas fa-chart-pie"
                style={{ color: PRIMARY_COLORS.teal }}
              ></i>
              Posisi Kotak Talenta
            </h3>
            {loadingProfile ? (
              <div className="flex items-center justify-center py-20">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-10 w-10 border-4 border-gray-200 dark:border-gray-700 border-t-teal-500 mx-auto mb-4"></div>
                  <p className="mt-3 text-gray-600 dark:text-gray-300">
                    Memuat data kotak...
                  </p>
                </div>
              </div>
            ) : !pegawaiData || !quadrantData ? (
              <div className="flex items-center justify-center py-20">
                <p className="text-gray-500 dark:text-gray-400">
                  Data tidak tersedia
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <div className="relative w-48 h-48 mb-4">
                  <Doughnut data={doughnutData} options={doughnutOptions} />
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <div
                      className="text-3xl font-bold"
                      style={{
                        color: quadrantData?.color || PRIMARY_COLORS.teal,
                      }}
                    >
                      {quadrantData?.quadrant || "-"}
                    </div>
                  </div>
                </div>
                <div className="w-full space-y-2">
                  <div className="flex justify-between items-center p-3 bg-teal-50 dark:bg-teal-900/30 rounded-lg">
                    <span className="text-md font-medium text-teal-500 dark:text-teal-300">
                      {quadrantData?.kategori || "-"}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Penilaian Kompetensi dan Potensi Section */}
      <div className="mb-6">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
          {loadingIndicators || loadingCompetency ? (
            <div className="flex items-center justify-center py-20">
              <div className="text-center">
                <div className="animate-spin rounded-full h-10 w-10 border-4 border-gray-200 dark:border-gray-700 border-t-teal-500 mx-auto mb-4"></div>
                <p className="mt-3 text-gray-600 dark:text-gray-300">
                  Memuat data penilaian...
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Kompetensi Manajerial & Sosial Kultural */}
              {(() => {
                const mskIndikator = indikators.find((it) => {
                  const name = (it.indikator || it.penilaian || "")
                    .toString()
                    .toLowerCase();
                  return (
                    name.includes("kompetensi manajerial") ||
                    name.includes("sosial kultural") ||
                    name.includes("msk")
                  );
                });

                const mskSubs =
                  mskIndikator && Array.isArray(mskIndikator.sub_indikators)
                    ? mskIndikator.sub_indikators.filter((s) => s.isactive)
                    : [];

                if (mskSubs.length === 0) return null;

                return (
                  <div>
                    <h4 className="text-md font-semibold text-gray-700 dark:text-gray-200 mb-3 flex items-center gap-2">
                      <i className="fas fa-users-cog text-teal-500 dark:text-teal-400"></i>
                      Kompetensi Manajerial & Sosial Kultural
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {mskSubs.map((sub) => {
                        const subValue = getSubValue(sub.id);
                        const nilai = subValue.nilai ?? subValue.hasil;

                        // Show loading badge if standarMSK is not yet available
                        if (!standarMSK) {
                          return (
                            <div
                              key={sub.id}
                              className="inline-flex items-center px-3 py-2 bg-gray-100 dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-600 animate-pulse"
                            >
                              <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
                                {sub.subindikator}:{" "}
                                <span className="text-gray-400 dark:text-gray-500">
                                  Memuat...
                                </span>
                              </span>
                            </div>
                          );
                        }

                        const category = getKompetensiCategory(nilai, sub.id);
                        const standar = getStandarForSubIndikator(sub.id);

                        if (category === null) {
                          return (
                            <div
                              key={sub.id}
                              className="inline-flex items-center px-3 py-2 bg-gray-100 dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-600"
                            >
                              <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
                                {sub.subindikator}:{" "}
                                <span className="text-gray-400 dark:text-gray-500">
                                  Belum dinilai
                                </span>
                              </span>
                            </div>
                          );
                        }

                        const isMeetStandard = category === "Memenuhi Standar";
                        const bgColor = isMeetStandard
                          ? "bg-teal-500 dark:bg-teal-600"
                          : "bg-red-500 dark:bg-red-600";

                        return (
                          <div
                            key={sub.id}
                            className={`inline-flex items-center px-3 py-2 ${bgColor} rounded-lg shadow-sm`}
                            title={`${category}: ${parseFloat(nilai).toFixed(2)} / ${standar}`}
                          >
                            <span className="text-sm font-medium text-white">
                              {sub.subindikator}: {parseFloat(nilai).toFixed(2)}
                              /{standar}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Potensi Talenta */}
              {(() => {
                const potensiIndikator = indikators.find((it) => {
                  const name = (it.indikator || it.penilaian || "")
                    .toString()
                    .toLowerCase();
                  return name.includes("potensi talenta");
                });

                const potensiSubs =
                  potensiIndikator &&
                    Array.isArray(potensiIndikator.sub_indikators)
                    ? potensiIndikator.sub_indikators.filter((s) => s.isactive)
                    : [];

                if (potensiSubs.length === 0) return null;

                return (
                  <div>
                    <h4 className="text-md font-semibold text-gray-700 dark:text-gray-200 mb-3 flex items-center gap-2">
                      <i className="fas fa-star text-teal-500 dark:text-teal-400"></i>
                      Potensi Talenta
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {potensiSubs.map((sub) => {
                        const subValue = getSubValue(sub.id);
                        const nilai = subValue.nilai ?? subValue.hasil;
                        const category = getPotensiCategory(nilai);

                        if (category === null) {
                          return (
                            <div
                              key={sub.id}
                              className="inline-flex items-center px-3 py-2 bg-gray-100 dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-600"
                            >
                              <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
                                {sub.subindikator}:{" "}
                                <span className="text-gray-400 dark:text-gray-500">
                                  Belum dinilai
                                </span>
                              </span>
                            </div>
                          );
                        }

                        let bgColor;
                        if (category === "Tinggi") {
                          bgColor = "bg-teal-500 dark:bg-teal-600";
                        } else if (category === "Sedang") {
                          bgColor = "bg-[#3085d6] dark:bg-blue-600";
                        } else {
                          bgColor = "bg-red-500 dark:bg-red-600";
                        }

                        return (
                          <div
                            key={sub.id}
                            className={`inline-flex items-center px-3 py-2 ${bgColor} rounded-lg shadow-sm`}
                            title={`${category}: ${parseFloat(nilai).toFixed(2)} / 5`}
                          >
                            <span className="text-sm font-medium text-white">
                              {sub.subindikator}: {parseFloat(nilai).toFixed(2)}
                              /5
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Penilaian Tambahan */}
              {(() => {
                const tambahanIndikators = indikators.filter((it) => {
                  const penilaian = (it.penilaian || "")
                    .toString()
                    .toLowerCase();
                  return penilaian === "tambahan";
                });

                if (tambahanIndikators.length === 0) return null;

                // Check if there's any subindikator with actual nilai
                const hasAnyNilai = tambahanIndikators.some((indikator) => {
                  const subs =
                    indikator?.sub_indikators?.filter((s) => s.isactive) || [];
                  return subs.some((sub) => {
                    const subValue = getSubValue(sub.id);
                    const nilai = subValue.nilai ?? subValue.hasil;
                    return nilai !== null && nilai !== undefined;
                  });
                });

                if (!hasAnyNilai) return null;

                return (
                  <div>
                    <h4 className="text-md font-semibold text-gray-700 dark:text-gray-200 mb-3 flex items-center gap-2">
                      <i className="fas fa-plus-circle text-teal-500 dark:text-teal-400"></i>
                      Penilaian Tambahan
                    </h4>
                    <div className="space-y-3">
                      {tambahanIndikators.map((indikator) => {
                        const tambahanSubs =
                          indikator && Array.isArray(indikator.sub_indikators)
                            ? indikator.sub_indikators.filter((s) => s.isactive)
                            : [];

                        if (tambahanSubs.length === 0) return null;

                        // Filter only subs with nilai
                        const subsWithNilai = tambahanSubs.filter((sub) => {
                          const subValue = getSubValue(sub.id);
                          const nilai = subValue.nilai ?? subValue.hasil;
                          return nilai !== null && nilai !== undefined;
                        });

                        if (subsWithNilai.length === 0) return null;

                        return (
                          <div key={indikator.id}>
                            <div className="flex flex-wrap gap-2">
                              {subsWithNilai.map((sub) => {
                                const subValue = getSubValue(sub.id);
                                const nilai = subValue.nilai ?? subValue.hasil;
                                const category = getTambahanCategory(nilai);

                                let bgColor;
                                if (category === "Sangat Tinggi") {
                                  bgColor = "bg-teal-500 dark:bg-teal-600";
                                } else if (category === "Tinggi") {
                                  bgColor = "bg-[#3085d6] dark:bg-blue-600";
                                } else if (category === "Sedang") {
                                  bgColor = "bg-yellow-500 dark:bg-yellow-600";
                                } else if (category === "Rendah") {
                                  bgColor = "bg-orange-500 dark:bg-orange-600";
                                } else {
                                  bgColor = "bg-red-500 dark:bg-red-600";
                                }

                                return (
                                  <div
                                    key={sub.id}
                                    className={`inline-flex items-center px-3 py-2 ${bgColor} rounded-lg shadow-sm`}
                                    title={`${category}: ${parseFloat(nilai).toFixed(2)} / 100`}
                                  >
                                    <span className="text-sm font-medium text-white">
                                      {sub.subindikator}:{" "}
                                      {parseFloat(nilai).toFixed(2)}/100
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </div>

      <div ref={kompetensiSectionRef} className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        {/* Competency Radar Chart with Tabs */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 h-full">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="text-lg font-bold text-gray-800 dark:text-white flex items-center gap-2">
              <i
                className="fas fa-chart-bar"
                style={{ color: PRIMARY_COLORS.teal }}
              ></i>
              Penilaian Kompetensi dan Potensi
            </h3>
            {!isCounselorViewingClient && (
              <IconButton
                onClick={() => setOpenKonsultasiTrigger((n) => n + 1)}
                variant="primary"
                size="lg"
                title="Ajukan Konsultasi Manajemen Talenta"
              >
                <i className="fas fa-comments mr-2"></i>
                Ajukan Konsultasi
              </IconButton>
            )}
          </div>
          {loadingCompetency ? (
            <div className="flex items-center justify-center py-20">
              <div className="text-center">
                <div className="animate-spin rounded-full h-10 w-10 border-4 border-gray-200 dark:border-gray-700 border-t-teal-500 mx-auto mb-4"></div>
                <p className="mt-3 text-gray-600 dark:text-gray-300">
                  Memuat data kompetensi...
                </p>
              </div>
            </div>
          ) : !(competencyData || potensiTalentaData) ? (
            <div className="flex items-center justify-center py-20">
              <p className="text-gray-500 dark:text-gray-400">
                Data kompetensi tidak tersedia
              </p>
            </div>
          ) : (
            <>
              {riwayatAsesmenList.length > 0 && (
                <div className="mb-4">
                  <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                    Riwayat Asesmen
                  </label>
                  <SearchableSelect
                    value={String(selectedRiwayatAsesmen?.id || "")}
                    onChange={(value) => setSelectedRiwayatAsesmenId(value)}
                    options={riwayatAsesmenOptions}
                    placeholder="-- Pilih nama asesmen --"
                  />
                </div>
              )}

              {lampiranAsesmenList.length > 0 && (
                <div className="mb-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-gradient-to-br from-cyan-50 via-white to-blue-50 dark:from-slate-800 dark:via-slate-800 dark:to-slate-900 p-4 md:p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-teal-500/10 dark:bg-teal-400/20 flex items-center justify-center">
                        <i className="fas fa-paperclip text-teal-600 dark:text-teal-300"></i>
                      </div>
                      <h4 className="text-sm md:text-base font-semibold text-gray-800 dark:text-gray-100">
                        Laporan Individu
                      </h4>
                    </div>
                    {lampiranAsesmenList.map((lampiran) => {
                      const isDownloading =
                        String(downloadingLampiranId) ===
                        String(lampiran?.id || "");
                      const hasId = Boolean(lampiran?.id);
                      const extension =
                        lampiran?.file_type === "application/pdf"
                          ? "PDF"
                          : "FILE";

                      return (
                        <IconButton
                          onClick={() => handleDownloadLampiran(lampiran)}
                          disabled={!hasId || isDownloading}
                          variant="blue"
                          size="lg"
                          title="Download Lampiran"
                        >
                          {isDownloading ? (
                            <>
                              <i className="fas fa-spinner fa-spin mr-2"></i>
                              Mengunduh...
                            </>
                          ) : (
                            <>
                              <i className="fas fa-download mr-2"></i>
                              Download
                            </>
                          )}
                        </IconButton>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tab Navigation */}
              <div className="flex gap-2 mb-4 border-b border-gray-200 dark:border-gray-700">
                {competencyData && (
                  <button
                    onClick={() => setActiveRadarTab("msk")}
                    className={`cursor-pointer px-4 py-2 font-medium text-sm transition-colors relative ${activeRadarTab === "msk"
                      ? "dark:text-teal-400"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
                      }`}
                    style={
                      activeRadarTab === "msk"
                        ? { color: PRIMARY_COLORS.teal }
                        : {}
                    }
                  >
                    Kompetensi MSK
                    {activeRadarTab === "msk" && (
                      <div
                        className="absolute bottom-0 left-0 right-0 h-0.5"
                        style={{ backgroundColor: PRIMARY_COLORS.teal }}
                      ></div>
                    )}
                  </button>
                )}
                {potensiTalentaData && (
                  <button
                    onClick={() => setActiveRadarTab("potensi")}
                    className={`cursor-pointer px-4 py-2 font-medium text-sm transition-colors relative ${activeRadarTab === "potensi"
                      ? "dark:text-teal-400"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
                      }`}
                    style={
                      activeRadarTab === "potensi"
                        ? { color: PRIMARY_COLORS.teal }
                        : {}
                    }
                  >
                    Potensi Talenta
                    {activeRadarTab === "potensi" && (
                      <div
                        className="absolute bottom-0 left-0 right-0 h-0.5"
                        style={{ backgroundColor: PRIMARY_COLORS.teal }}
                      ></div>
                    )}
                  </button>
                )}
              </div>

              {/* Chart */}
              {radarChartData && (
                <div className="flex items-center justify-center">
                  <Radar data={radarChartData} options={radarOptions} />
                </div>
              )}

              {/* Keterangan Subindikator */}
              <div className="mt-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg top-2 shadow-sm">
                <h3 className="font-semibold text-gray-800 dark:text-white mb-2 text-md">
                  {activeRadarTab === "msk"
                    ? "Keterangan Subindikator Kompetensi"
                    : "Keterangan Subindikator Potensi Talenta"}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-md">
                  <div className="space-y-2">
                    {legendLeft.map((it) => (
                      <div key={it.code} className="flex items-start gap-3">
                        <div className="text-gray-800 dark:text-gray-200 w-16 font-bold">
                          {it.code}
                        </div>
                        <div className="flex-1 text-gray-500 dark:text-gray-400">
                          {it.label}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-2">
                    {legendRight.map((it) => (
                      <div key={it.code} className="flex items-start gap-3">
                        <div className="text-gray-800 dark:text-gray-200 w-16 font-bold">
                          {it.code}
                        </div>
                        <div className="flex-1 text-gray-500 dark:text-gray-400">
                          {it.label}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
        {/* Competency Radar Chart (right column) */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 h-full">
          <h3 className="text-lg font-bold text-gray-800 dark:text-white mb-4 flex items-center gap-2">
            <i className="fas fa-th" style={{ color: PRIMARY_COLORS.teal }}></i>
            Matriks 9 Kotak - Potensial vs Kinerja
          </h3>
          {loadingProfile ? (
            <div className="flex items-center justify-center py-20">
              <div className="text-center">
                <div className="animate-spin rounded-full h-10 w-10 border-4 border-gray-200 dark:border-gray-700 border-t-teal-500 mx-auto mb-4"></div>
                <p className="mt-3 text-gray-600 dark:text-gray-300">
                  Memuat matriks...
                </p>
              </div>
            </div>
          ) : !competencyData ? (
            <div className="flex items-center justify-center py-20">
              <p className="text-gray-500 dark:text-gray-400">
                Data matriks tidak tersedia
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center overflow-x-auto">
                {/* Y-axis label (outside chart) */}
                <div className="flex items-center pr-3" style={{ width: 28 }}>
                  <div className="transform -rotate-90 origin-center text-md font-semibold text-gray-600 dark:text-gray-300">
                    Kinerja
                  </div>
                </div>

                {/* Chart area + X-axis label */}
                <div className="flex-1 flex flex-col">
                  <div
                    style={
                      isMobile
                        ? { width: "100%", aspectRatio: "1" }
                        : { height: "325px", width: "100%" }
                    }
                  >
                    <Scatter
                      data={scatterData}
                      options={scatterOptions}
                      plugins={[backgroundPlugin]}
                    />
                  </div>
                  <div className="text-center mt-2 text-md font-semibold text-gray-600 dark:text-gray-300">
                    Potensial
                  </div>
                </div>
              </div>

              {/* Keterangan Warna Kotak */}
              <div className="mt-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg top-2 shadow-sm">
                <h3 className="font-semibold text-gray-800 dark:text-white mb-2 text-md">
                  Keterangan Warna Kotak
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-md">
                  {(!isMobile
                    ? [1, 6, 2, 7, 3, 8, 4, 9, 5]
                    : [1, 2, 3, 4, 5, 6, 7, 8, 9]
                  ).map((q) => {
                    const kotak = kotakConfig?.kotak.find((k) => k.id === q);
                    const warna = kotak?.warna || PRIMARY_COLORS.teal;
                    const kategori = kotak?.kategori;
                    return (
                      <div key={q} className="flex items-start gap-2">
                        <div
                          className="flex-shrink-0 w-4 h-4 rounded mt-1"
                          style={{ backgroundColor: warna, opacity: 0.5 }}
                        ></div>
                        <div className="flex-1 min-w-0">
                          <div className="text-gray-700 dark:text-gray-300 font-medium">
                            Kotak {q}
                          </div>
                          {kategori && (
                            <div className="text-sm text-gray-500 dark:text-gray-400">
                              {kategori}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Indicator Scores */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Potensial Indicators */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 sm:p-6">
          <h3 className="text-base sm:text-lg font-bold text-gray-800 dark:text-white mb-4 flex items-center gap-2">
            <i
              className="fas fa-star"
              style={{ color: PRIMARY_COLORS.teal }}
            ></i>
            Nilai Potensial per Indikator
          </h3>
          <div className="mb-4">
            <div ref={pengajuanButtonRef} className="inline-block">
              <IconButton
                onClick={() => setShowPengajuanPotensialModal(true)}
                variant="primary"
                size="lg"
                title="Ajukan Penilaian Potensial"
              >
                <i className="fas fa-paper-plane mr-2"></i>
                Ajukan Penilaian
              </IconButton>
            </div>
          </div>
          <div className="mb-4 rounded-lg border border-yellow-100 dark:border-yellow-800/60 bg-yellow-50/70 dark:bg-yellow-900/20 px-3 py-2.5">
            <p className="text-sm text-yellow-700 dark:text-yellow-300 leading-relaxed">
              <i className="fas fa-info-circle mr-2"></i>
              Untuk indikator{" "}
              <strong>
                Penilaian Kompetensi Manajerial dan Sosial Kultural
              </strong>{" "}
              serta <strong>Penilaian Potensi Talenta</strong>, jika nilai
              subindikator melebihi standar maka nilai yang digunakan dalam
              perhitungan bobot akan disesuaikan maksimal sebesar standarnya.
            </p>
          </div>
          {loadingIndicators ? (
            <div className="flex items-center justify-center py-10">
              <div className="text-center">
                <div className="animate-spin rounded-full h-10 w-10 border-4 border-gray-200 dark:border-gray-700 border-t-teal-500 mx-auto mb-4"></div>
                <p className="mt-3 text-gray-600 dark:text-gray-300">
                  Memuat indikator...
                </p>
              </div>
            </div>
          ) : indicatorScores.potensial.length === 0 ? (
            <div className="flex items-center justify-center py-10">
              <p className="text-gray-500 dark:text-gray-400">
                Data indikator tidak tersedia
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              {indicatorScores.potensial.map((ind, idx) => {
                const isOpen = !!expandedPotensial[ind.name];
                const indikatorObj = indikators.find(
                  (it) =>
                    (it.indikator || it.penilaian || "").toLowerCase() ===
                    (ind.name || "").toLowerCase(),
                );
                const subs = indikatorObj?.sub_indikators || [];
                const indName = (
                  indikatorObj?.indikator ||
                  ind.name ||
                  ""
                ).toLowerCase();
                const isMSKInd =
                  indName.includes("kompetensi manajerial") ||
                  indName.includes("msk") ||
                  indName.includes("sosial kultural");
                const isPotensiTalentaInd = indName.includes("potensi talenta");
                const isIncomplete = isScoreIncomplete(ind?.bobot, ind?.hasil);
                return (
                  <div
                    key={idx}
                    className="bg-teal-50 dark:bg-teal-900/10 rounded overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => togglePotensial(ind.name)}
                      className="w-full text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 p-2.5 sm:p-3 hover:bg-teal-100 dark:hover:bg-teal-900/20 rounded transition-colors cursor-pointer"
                    >
                      <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                        <i
                          className={`fas fa-chevron-right transform transition-transform duration-200 mt-1 sm:mt-0 flex-shrink-0 ${isOpen ? "rotate-90" : ""
                            }`}
                          style={{ color: PRIMARY_COLORS.teal }}
                        ></i>
                        <span className="text-sm sm:text-md font-semibold sm:font-normal text-gray-800 dark:text-gray-200 break-words leading-snug">
                          {ind.name}
                        </span>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-2.5 sm:gap-4 w-full sm:w-auto pl-6 sm:pl-0 pt-1.5 sm:pt-0 border-t sm:border-t-0 border-teal-200/50 dark:border-teal-800/40">
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenInstrumenModal(indikatorObj, "potensial");
                          }}
                          role="button"
                          tabIndex={0}
                          title={`Lihat instrumen ${ind.name}`}
                          className="inline-flex items-center text-sm font-medium text-teal-700 dark:text-teal-300 hover:text-teal-900 dark:hover:text-teal-100 bg-teal-100/70 dark:bg-teal-900/40 hover:bg-teal-200/70 dark:hover:bg-teal-900/60 px-2 py-1 rounded transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <i className="fas fa-clipboard-list mr-1.5 text-sm"></i>
                          <span>Lihat Instrumen</span>
                        </span>
                        <div className="flex items-center gap-2.5 sm:gap-3 flex-shrink-0">
                          {ind.bobot !== undefined && ind.bobot !== null && (
                            <span className="text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                              Bobot: {ind.bobot}%
                            </span>
                          )}
                          <div className="text-right">
                            <span
                              className={`text-base sm:text-md font-bold ${
                                isIncomplete
                                  ? "text-red-600 dark:text-red-400"
                                  : "dark:text-teal-400"
                              }`}
                              style={
                                isIncomplete
                                  ? undefined
                                  : { color: PRIMARY_COLORS.teal }
                              }
                            >
                              {(Number(ind.hasil) || 0).toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>

                    <div
                      className={`overflow-hidden transition-[max-height,opacity] duration-300 ${isOpen ? "max-h-[3000px] opacity-100" : "max-h-0 opacity-0"
                        }`}
                    >
                      <div className="p-2 pl-3 sm:pl-7 space-y-1.5 overflow-visible">
                        {subs.length > 0 ? (
                          subs.map((s, subIdx) => {
                            const val = getSubValue(s.id);
                            const display = val.hasil ?? val.nilai ?? 0;
                            const subInstrumens = getInstrumensForSub(s.id);
                            const hasInstrumens = subInstrumens.length > 0;
                            const isFirstSub = subIdx === 0;
                            const isSubIncomplete = isScoreIncomplete(
                              s?.bobot,
                              val?.hasil,
                            );
                            return (
                              <div
                                key={s.id}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-4 p-2 sm:p-1.5 rounded bg-white/60 dark:bg-gray-800/40 sm:bg-transparent border border-teal-100/60 dark:border-teal-900/30 sm:border-0"
                              >
                                <div className="flex flex-col min-w-0 flex-1">
                                  <div className="text-sm md:text-md text-gray-700 dark:text-gray-300 font-medium sm:font-normal break-words leading-snug">
                                    {s.subindikator}
                                  </div>
                                  <div className="text-sm text-gray-500 dark:text-gray-400">
                                    Bobot: {s.bobot ?? "-"}%
                                  </div>
                                </div>
                                <div className="flex items-center justify-between sm:justify-end gap-3 text-right pt-1 sm:pt-0 border-t sm:border-t-0 border-dashed border-teal-100 dark:border-teal-900/30 flex-shrink-0">
                                  <div className="text-sm text-gray-500 dark:text-gray-400 flex items-center justify-end gap-1.5">
                                    <span>
                                      Nilai:{" "}
                                      {val.nilai !== null
                                        ? isMSKInd
                                          ? `${Number(val.nilai).toFixed(2)}/${getStandarForSubIndikator(s.id)}`
                                          : isPotensiTalentaInd
                                            ? `${Number(val.nilai).toFixed(2)}/5`
                                            : Number(val.nilai).toFixed(2)
                                        : "-"}
                                    </span>
                                    {hasInstrumens && (
                                      <div className="group relative inline-block">
                                        <i
                                          className="fas fa-info-circle cursor-help text-sm"
                                          style={{ color: PRIMARY_COLORS.teal }}
                                        ></i>
                                        <div
                                          className={`invisible group-hover:visible absolute right-0 ${isFirstSub ? "top-full mt-2" : "bottom-full mb-2"} w-72 sm:w-80 md:w-96 max-w-[calc(100vw-2.5rem)] p-2.5 bg-white dark:bg-gray-100 text-gray-800 dark:text-gray-900 text-sm text-left rounded-lg shadow-xl border border-gray-200 z-50 break-words pointer-events-none`}
                                        >
                                          {subInstrumens.map((inst) => (
                                            <div key={inst.id} className="py-0.5">
                                              {cleanInstrumenText(
                                                inst.instrumen,
                                              )}
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                  <div
                                    className={`text-sm sm:text-md font-bold sm:font-medium min-w-[3rem] text-right ${
                                      isSubIncomplete
                                        ? "text-red-600 dark:text-red-400"
                                        : "dark:text-teal-400"
                                    }`}
                                    style={
                                      isSubIncomplete
                                        ? undefined
                                        : { color: PRIMARY_COLORS.teal }
                                    }
                                  >
                                    {val.hasil !== null
                                      ? Number(val.hasil).toFixed(2)
                                      : "-"}
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-sm text-gray-500 italic p-1">
                            Tidak ada subindikator
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Kinerja Indicators */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 sm:p-6">
          <h3 className="text-base sm:text-lg font-bold text-gray-800 dark:text-white mb-4 flex items-center gap-2">
            <i className="fas fa-chart-line text-[#3085d6]"></i>
            Nilai Kinerja per Indikator
          </h3>
          <div className="mb-4">
            <IconButton
              onClick={() => setShowPengajuanKinerjaModal(true)}
              variant="primary"
              size="lg"
              title="Ajukan Penilaian Kinerja"
            >
              <i className="fas fa-paper-plane mr-2"></i>
              Ajukan Penilaian
            </IconButton>
          </div>
          {loadingIndicators ? (
            <div className="flex items-center justify-center py-10">
              <div className="text-center">
                <div className="animate-spin rounded-full h-10 w-10 border-4 border-gray-200 dark:border-gray-700 border-t-teal-500 mx-auto mb-4"></div>
                <p className="mt-3 text-gray-600 dark:text-gray-300">
                  Memuat indikator...
                </p>
              </div>
            </div>
          ) : indicatorScores.kinerja.length === 0 ? (
            <div className="flex items-center justify-center py-10">
              <p className="text-gray-500 dark:text-gray-400">
                Data indikator tidak tersedia
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              {indicatorScores.kinerja.map((ind, idx) => {
                const isOpen = !!expandedKinerja[ind.name];
                const indikatorObj = indikators.find(
                  (it) =>
                    (it.indikator || it.penilaian || "").toLowerCase() ===
                    (ind.name || "").toLowerCase(),
                );
                const subs = indikatorObj?.sub_indikators || [];
                const indName = (
                  indikatorObj?.indikator ||
                  ind.name ||
                  ""
                ).toLowerCase();
                const isMSKInd =
                  indName.includes("kompetensi manajerial") ||
                  indName.includes("msk") ||
                  indName.includes("sosial kultural");
                const isPotensiTalentaInd = indName.includes("potensi talenta");
                const isIncomplete = isScoreIncomplete(ind?.bobot, ind?.hasil);
                return (
                  <div
                    key={idx}
                    className="bg-blue-50 dark:bg-blue-900/10 rounded overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => toggleKinerja(ind.name)}
                      className="w-full text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 p-2.5 sm:p-3 hover:bg-blue-100 dark:hover:bg-blue-900/20 rounded transition-colors cursor-pointer"
                    >
                      <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                        <i
                          className={`fas fa-chevron-right text-[#3085d6] transform transition-transform duration-200 mt-1 sm:mt-0 flex-shrink-0 ${isOpen ? "rotate-90" : ""
                            }`}
                        ></i>
                        <span className="text-sm sm:text-md font-semibold sm:font-normal text-gray-800 dark:text-gray-200 break-words leading-snug">
                          {ind.name}
                        </span>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-2.5 sm:gap-4 w-full sm:w-auto pl-6 sm:pl-0 pt-1.5 sm:pt-0 border-t sm:border-t-0 border-blue-200/50 dark:border-blue-800/40">
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenInstrumenModal(indikatorObj, "kinerja");
                          }}
                          role="button"
                          tabIndex={0}
                          title={`Lihat instrumen ${ind.name}`}
                          className="inline-flex items-center text-sm font-medium text-[#3085d6] dark:text-blue-200 hover:text-[#2075c6] dark:hover:text-blue-100 bg-blue-50 dark:bg-blue-900 hover:bg-blue-100 dark:hover:bg-blue-800 px-2 py-1 rounded transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <i className="fas fa-clipboard-list mr-1.5 text-sm"></i>
                          <span>Lihat Instrumen</span>
                        </span>
                        <div className="flex items-center gap-2.5 sm:gap-3 flex-shrink-0">
                          {ind.bobot !== undefined && ind.bobot !== null && (
                            <span className="text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                              Bobot: {ind.bobot}%
                            </span>
                          )}
                          <div className="text-right">
                            <span
                              className={`text-base sm:text-md font-bold ${
                                isIncomplete
                                  ? "text-red-600 dark:text-red-400"
                                  : "text-[#3085d6] dark:text-[#60a5fa]"
                              }`}
                            >
                              {(Number(ind.hasil) || 0).toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>

                    <div
                      className={`overflow-hidden transition-[max-height,opacity] duration-300 ${isOpen ? "max-h-[3000px] opacity-100" : "max-h-0 opacity-0"
                        }`}
                    >
                      <div className="p-2 pl-3 sm:pl-7 space-y-1.5 overflow-visible">
                        {subs.length > 0 ? (
                          subs.map((s, subIdx) => {
                            const val = getSubValue(s.id);
                            const display = val.hasil ?? val.nilai ?? 0;
                            const subInstrumens = getInstrumensForSub(s.id);
                            const hasInstrumens = subInstrumens.length > 0;
                            const isFirstSub = subIdx === 0;
                            const isSubIncomplete = isScoreIncomplete(
                              s?.bobot,
                              val?.hasil,
                            );
                            return (
                              <div
                                key={s.id}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-4 p-2 sm:p-1.5 rounded bg-white/60 dark:bg-gray-800/40 sm:bg-transparent border border-blue-100/60 dark:border-blue-900/30 sm:border-0"
                              >
                                <div className="flex flex-col min-w-0 flex-1">
                                  <div className="text-sm md:text-md text-gray-700 dark:text-gray-300 font-medium sm:font-normal break-words leading-snug">
                                    {s.subindikator}
                                  </div>
                                  <div className="text-sm text-gray-500 dark:text-gray-400">
                                    Bobot: {s.bobot ?? "-"}%
                                  </div>
                                </div>
                                <div className="flex items-center justify-between sm:justify-end gap-3 text-right pt-1 sm:pt-0 border-t sm:border-t-0 border-dashed border-blue-100 dark:border-blue-900/30 flex-shrink-0">
                                  <div className="text-sm text-gray-500 dark:text-gray-400 flex items-center justify-end gap-1.5">
                                    <span>
                                      Nilai:{" "}
                                      {val.nilai !== null
                                        ? isMSKInd
                                          ? `${Number(val.nilai).toFixed(2)}/${getStandarForSubIndikator(s.id)}`
                                          : isPotensiTalentaInd
                                            ? `${Number(val.nilai).toFixed(2)}/5`
                                            : Number(val.nilai).toFixed(2)
                                        : "-"}
                                    </span>
                                    {hasInstrumens && (
                                      <div className="group relative inline-block">
                                        <i className="fas fa-info-circle cursor-help text-[#3085d6] text-sm"></i>
                                        <div
                                          className={`invisible text-sm text-left group-hover:visible absolute right-0 ${isFirstSub ? "top-full mt-2" : "bottom-full mb-2"} w-72 sm:w-80 md:w-96 max-w-[calc(100vw-2.5rem)] p-2.5 bg-white dark:bg-gray-100 text-gray-800 dark:text-gray-900 rounded-lg shadow-xl border border-gray-200 z-50 break-words pointer-events-none`}
                                        >
                                          {subInstrumens.map((inst) => (
                                            <div key={inst.id} className="py-0.5">
                                              {cleanInstrumenText(
                                                inst.instrumen,
                                              )}
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                  <div
                                    className={`text-sm sm:text-md font-bold sm:font-medium min-w-[3rem] text-right ${
                                      isSubIncomplete
                                        ? "text-red-600 dark:text-red-400"
                                        : "text-[#3085d6] dark:text-[#60a5fa]"
                                    }`}
                                  >
                                    {val.hasil !== null
                                      ? Number(val.hasil).toFixed(2)
                                      : "-"}
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-sm text-gray-500 italic p-1">
                            Tidak ada subindikator
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Personal Information Modal */}
      {showPersonalModal && (
        <PersonalInfoModal
          isOpen={showPersonalModal}
          onClose={() => setShowPersonalModal(false)}
          jsonData={jsonData}
          pegawaiData={pegawaiData}
          calculateAge={calculateAge}
          formatDateIndo={formatDateIndo}
        />
      )}

      {/* Employment Information Modal */}
      {showEmploymentModal && (
        <EmploymentInfoModal
          isOpen={showEmploymentModal}
          onClose={() => setShowEmploymentModal(false)}
          jsonData={jsonData}
          calculateMasaKerja={calculateMasaKerja}
          formatDateIndo={formatDateIndo}
        />
      )}

      {/* Pengajuan Penilaian History */}
      {pegawaiData && (
        <div className="mb-6" ref={pengajuanHistoryRef}>
          <PengajuanPenilaianHistory
            pegawaiId={pegawaiData.id}
            refreshTrigger={pengajuanRefreshTrigger}
            onDeleteSuccess={() =>
              setPengajuanRefreshTrigger((prev) => prev + 1)
            }
          />
        </div>
      )}

      {/* Konsultasi Manajemen Talenta */}
      {pegawaiData && !isCounselorViewingClient && (
        <div ref={konselingSectionRef}>
          <KonselingPegawaiSection
            pegawaiId={pegawaiData.id}
            canSubmit={!isCounselorViewingClient}
            openModalTrigger={openKonsultasiTrigger}
            tutorialOpenModal={
              showTutorial &&
              tutorialMode === "konsultasi" &&
              tutorialStep === 1
            }
            tutorialButtonRef={konsultasiButtonRef}
            tutorialModalRef={konsultasiModalRef}
          />
        </div>
      )}

      {/* Pengajuan Penilaian Modals */}
      <PengajuanPenilaianModal
        isOpen={showPengajuanPotensialModal}
        onClose={() => {
          setShowPengajuanPotensialModal(false);
          setSertifikasiPrefill(null);
        }}
        pegawaiId={pegawaiData?.id}
        tipeNilai="potensial"
        prefillData={sertifikasiPrefill}
        riwayatSertifikasi={pegawaiData?.riwayat_sertifikasi || []}
        pengajuanList={pengajuanSertifikasiList}
        tutorialHighlightRef={pengajuanModalRef}
        onSubmitSuccess={() => {
          setShowPengajuanPotensialModal(false);
          setSertifikasiPrefill(null);
          setPengajuanRefreshTrigger((prev) => prev + 1);
        }}
      />

      <PengajuanPenilaianModal
        isOpen={showPengajuanKinerjaModal}
        onClose={() => setShowPengajuanKinerjaModal(false)}
        pegawaiId={pegawaiData?.id}
        tipeNilai="kinerja"
        riwayatSertifikasi={pegawaiData?.riwayat_sertifikasi || []}
        pengajuanList={pengajuanSertifikasiList}
        onSubmitSuccess={() => {
          setShowPengajuanKinerjaModal(false);
          setPengajuanRefreshTrigger((prev) => prev + 1);
        }}
      />

      <InstrumenIndicatorModal
        isOpen={showInstrumenModal}
        onClose={() => setShowInstrumenModal(false)}
        indicatorData={selectedInstrumenIndicator}
        cleanInstrumenText={cleanInstrumenText}
      />

      <DetailPegawaiTutorial
        isOpen={showTutorial}
        steps={activeTutorialSteps}
        currentStep={tutorialStep}
        skipNotice={tutorialMode === "konsultasi"}
        onPrevious={handlePreviousTutorial}
        onNext={handleNextTutorial}
        onIgnore={handleIgnoreTutorial}
        onClose={handleCloseTutorial}
      />

      {/* Riwayat Pegawai */}
      <div ref={riwayatSectionRef} className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
        {/* Header */}
        <div
          className="px-6 py-4"
          style={{ backgroundColor: PRIMARY_COLORS.teal }}
        >
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <i className="fas fa-history"></i>
            Riwayat Pegawai
          </h3>
        </div>

        {/* Tabs */}
        <div className="flex overflow-x-auto border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
          {[
            { key: "jabatan", label: "Jabatan", icon: "briefcase" },
            { key: "skp", label: "SKP", icon: "chart-line" },
            {
              key: "pengembangan",
              label: "Pengembangan Kompetensi",
              icon: "book-open",
            },
            {
              key: "diklat",
              label: "Diklat Struktural/Fungsional",
              icon: "graduation-cap",
            },
            {
              key: "sertifikasi",
              label: "Sertifikasi Keahlian",
              icon: "certificate",
            },
            { key: "pendidikan", label: "Pendidikan", icon: "university" },
            { key: "hukdis", label: "Hukuman Disiplin", icon: "gavel" },
            { key: "penghargaan", label: "Penghargaan", icon: "trophy" },
            { key: "umpan_balik", label: "Riwayat Umpan Balik 360", icon: "comments" },
            { key: "kotak_talenta", label: "Kotak Talenta", icon: "th-large" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveRiwayatTab(tab.key)}
              className={`cursor-pointer px-4 py-3 text-md font-medium whitespace-nowrap border-b-2 transition-colors flex items-center gap-1.5 ${activeRiwayatTab === tab.key
                ? "border-teal-500 bg-white dark:bg-gray-800 dark:text-teal-400"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 hover:bg-white/60 dark:hover:bg-gray-800/60"
                }`}
              style={
                activeRiwayatTab === tab.key
                  ? { color: PRIMARY_COLORS.teal }
                  : {}
              }
            >
              <i className={`fas fa-${tab.icon} text-sm`}></i>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="p-6 min-h-[320px]">
          {loadingProfile ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="animate-spin rounded-full h-10 w-10 border-4 border-gray-200 dark:border-gray-700 border-t-teal-500 mx-auto mb-4"></div>
                <p className="text-gray-600 dark:text-gray-300">
                  Memuat data riwayat...
                </p>
              </div>
            </div>
          ) : (
            <>
              {activeRiwayatTab === "jabatan" && (
                <RiwayatJabatanPanel
                  data={pegawaiData?.riwayat_jabatan}
                  formatDateIndo={formatDateIndo}
                />
              )}
              {activeRiwayatTab === "skp" && (
                <RiwayatSKPPanel data={pegawaiData?.riwayat_skp} />
              )}
              {activeRiwayatTab === "pengembangan" && (
                <RiwayatPengembanganPanel
                  data={pegawaiData?.riwayat_pengembangan_kompetensi}
                  formatDateIndo={formatDateIndo}
                />
              )}
              {activeRiwayatTab === "diklat" && (
                <RiwayatDiklatPanel
                  data={pegawaiData?.riwayat_diklat}
                  formatDateIndo={formatDateIndo}
                />
              )}
              {activeRiwayatTab === "sertifikasi" && (
                <RiwayatSertifikasiPanel
                  data={pegawaiData?.riwayat_sertifikasi}
                  pengajuanList={pengajuanSertifikasiList}
                  formatDateIndo={formatDateIndo}
                  canAjukan={!isAdmin || String(user?.nip) === String(nip)}
                  onAjukanSertifikasi={(item) => {
                    const toInputDate = (dmy) => {
                      if (!dmy || typeof dmy !== "string") return "";
                      const parts = dmy.trim().split("-");
                      if (parts.length === 3 && parts[0].length === 2 && parts[2].length === 4) {
                        return `${parts[2]}-${parts[1]}-${parts[0]}`;
                      }
                      return dmy;
                    };
                    if (item) {
                      setSertifikasiPrefill({
                        subindikatorKeyword: "diklat kepemimpinan",
                        sertifikasiItem: item,
                      });
                    } else {
                      setSertifikasiPrefill({ subindikatorKeyword: "diklat kepemimpinan" });
                    }
                    setShowPengajuanPotensialModal(true);
                  }}
                />
              )}
              {activeRiwayatTab === "pendidikan" && (
                <RiwayatPendidikanPanel
                  data={pegawaiData?.riwayat_pendidikan}
                  formatDateIndo={formatDateIndo}
                />
              )}
              {activeRiwayatTab === "hukdis" && (
                <RiwayatHukdisPanel
                  data={pegawaiData?.riwayat_hukdis}
                  formatDateIndo={formatDateIndo}
                />
              )}
              {activeRiwayatTab === "penghargaan" && (
                <PenghargaanPanel awards={satyalancanaAwards} />
              )}
              {activeRiwayatTab === "umpan_balik" && (
                <RiwayatUmpanBalikPanel data={pegawaiData?.riwayat_umpan_balik} />
              )}
              {activeRiwayatTab === "kotak_talenta" && pegawaiData && (
                <PegawaiKotakLogSection
                  pegawaiId={pegawaiData.id}
                  refreshTrigger={pengajuanRefreshTrigger}
                  embedded={true}
                />
              )}
            </>
          )}
        </div>
      </div>

      {/* Floating Assistant: Si MANTA */}
      {!isCounselorViewingClient && (
        <DetailPegawaiAssistant
          pegawaiName={pegawaiData?.nama || user?.nama || user?.name || ""}
          nilaiPotensial={pegawaiData?.nilai_potensial ?? null}
          nilaiKinerja={pegawaiData?.nilai_kinerja ?? null}
          onStartPenilaianTutorial={() => {
            setTutorialMode("penilaian");
            setTutorialStep(0);
            setShowTutorial(true);
          }}
          onStartKonsultasiTutorial={() => {
            setTutorialMode("konsultasi");
            setTutorialStep(0);
            setShowTutorial(true);
          }}
          onOpenKonsultasi={() => setOpenKonsultasiTrigger((n) => n + 1)}
          onScrollToSection={handleAssistantScrollToSection}
        />
      )}
    </div>
  );
};

// Modal Components
const PersonalInfoModal = ({
  isOpen,
  onClose,
  jsonData,
  pegawaiData,
  calculateAge,
  formatDateIndo,
}) => {
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === "Escape") onClose();
    };

    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 transition-opacity duration-300 ease-out"
        onClick={onClose}
        style={{ animation: "fadeIn 0.3s ease-out" }}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div
          className="modal-resizable w-full max-w-3xl max-h-[90vh] bg-white dark:bg-gray-800 rounded-lg pointer-events-auto overflow-y-auto shadow-2xl"
          style={{
            "--modal-default-width": "48rem",
            "--modal-min-height": "260px",
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 sticky top-0 z-10">
            <div>
              <h2 className="text-2xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
                <i
                  className="fas fa-user"
                  style={{ color: PRIMARY_COLORS.teal }}
                ></i>
                Informasi Personal
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                Data pribadi pegawai
              </p>
            </div>
            <button
              onClick={onClose}
              className="cursor-pointer p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-all duration-200 hover:scale-110"
              aria-label="Close"
            >
              <i className="fas fa-times text-xl text-gray-600 dark:text-gray-300"></i>
            </button>
          </div>

          {/* Content */}
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InfoRow
                label="Jenis Jabatan"
                value={pegawaiData.jenis_jabatan}
              />
              <InfoRow
                label="Jenis Kelamin"
                value={
                  jsonData.jenisKelamin === "M" ? "Laki-laki" : "Perempuan"
                }
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InfoRow
                label="Tempat, Tanggal Lahir"
                value={`${jsonData.tempatLahir}, ${formatDateIndo(jsonData.tglLahir)}`}
              />
              <InfoRow label="Usia" value={calculateAge(jsonData.tglLahir)} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InfoRow label="Agama" value={jsonData.agama} />
              <InfoRow
                label="Status Perkawinan"
                value={jsonData.statusPerkawinan}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InfoRow label="No. Telepon" value={jsonData.noTelp} />
              <InfoRow label="No. HP" value={jsonData.noHp} />
            </div>
            <InfoRow label="Alamat" value={jsonData.alamat} />
          </div>
        </div>
      </div>

      {/* Animation styles */}
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
      `}</style>
    </>
  );
};

const EmploymentInfoModal = ({
  isOpen,
  onClose,
  jsonData,
  calculateMasaKerja,
  formatDateIndo,
}) => {
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === "Escape") onClose();
    };

    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 transition-opacity duration-300 ease-out"
        onClick={onClose}
        style={{ animation: "fadeIn 0.3s ease-out" }}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div
          className="modal-resizable w-full max-w-3xl max-h-[90vh] bg-white dark:bg-gray-800 rounded-lg pointer-events-auto overflow-y-auto shadow-2xl"
          style={{
            "--modal-default-width": "48rem",
            "--modal-min-height": "260px",
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 sticky top-0 z-10">
            <div>
              <h2 className="text-2xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
                <i
                  className="fas fa-briefcase"
                  style={{ color: PRIMARY_COLORS.teal }}
                ></i>
                Informasi Kepegawaian
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                Data kepegawaian
              </p>
            </div>
            <button
              onClick={onClose}
              className=" cursor-pointer p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-all duration-200 hover:scale-110"
              aria-label="Close"
            >
              <i className="fas fa-times text-xl text-gray-600 dark:text-gray-300"></i>
            </button>
          </div>

          {/* Content */}
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InfoRow label="NIP Lama" value={jsonData.nipLama} />
              <InfoRow label="NIP Baru" value={jsonData.nipBaru} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InfoRow
                label="Kedudukan PNS"
                value={jsonData.kedudukanPnsNama}
              />
              <InfoRow
                label="Masa Kerja"
                value={calculateMasaKerja(jsonData.tglSkCpns)}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InfoRow
                label="TMT CPNS"
                value={formatDateIndo(jsonData.tmtCpns)}
              />
              <InfoRow
                label="TMT PNS"
                value={formatDateIndo(jsonData.tmtPns)}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InfoRow
                label="TMT Jabatan"
                value={formatDateIndo(jsonData.tmtJabatan)}
              />
              <InfoRow
                label="TMT Golongan"
                value={formatDateIndo(jsonData.tmtGolAkhir)}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InfoRow label="Lokasi Kerja" value={jsonData.lokasiKerja} />
              <InfoRow
                label="Pendidikan Terakhir"
                value={jsonData.pendidikanTerakhirNama}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Animation styles */}
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
      `}</style>
    </>
  );
};

const InstrumenIndicatorModal = ({
  isOpen,
  onClose,
  indicatorData,
  cleanInstrumenText,
}) => {
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === "Escape") onClose();
    };

    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const subindikators = Array.isArray(indicatorData?.subindikators)
    ? indicatorData.subindikators
    : [];
  const totalInstrumen = subindikators.reduce(
    (count, sub) =>
      count + (Array.isArray(sub.instrumens) ? sub.instrumens.length : 0),
    0,
  );

  return (
    <>
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 transition-opacity duration-300 ease-out"
        onClick={onClose}
        style={{ animation: "fadeIn 0.3s ease-out" }}
      />

      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div className="modal-resizable w-full max-w-4xl max-h-[90vh] bg-white dark:bg-gray-800 rounded-lg pointer-events-auto overflow-y-auto shadow-2xl">
          <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 sticky top-0 z-10">
            <div className="flex items-center gap-3">
              <i
                className="fas fa-clipboard-list text-3xl"
                style={{ color: PRIMARY_COLORS.teal }}
              ></i>
              <div>
                <h2 className="text-2xl font-bold text-gray-800 dark:text-white flex items-center mb-0">
                  Instrumen Penilaian
                </h2>
                <p className="text-md text-gray-600 dark:text-gray-400 mt-0">
                  {indicatorData?.title || "-"}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="cursor-pointer p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-all duration-200 hover:scale-110"
              aria-label="Close"
            >
              <i className="fas fa-times text-xl text-gray-600 dark:text-gray-300"></i>
            </button>
          </div>

          <div className="p-6 space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {indicatorData?.penilaianType && (
                <span className="inline-flex items-center rounded-full bg-teal-100 dark:bg-teal-900/30 px-3 py-1 font-semibold text-teal-700 dark:text-teal-300">
                  {indicatorData.penilaianType === "potensial"
                    ? "Potensial"
                    : indicatorData.penilaianType === "kinerja"
                      ? "Kinerja"
                      : indicatorData.penilaianType}
                </span>
              )}
              <span className="inline-flex items-center rounded-full bg-gray-100 dark:bg-gray-700 px-3 py-1 font-semibold text-gray-600 dark:text-gray-300">
                {subindikators.length} subindikator
              </span>
              <span className="inline-flex items-center rounded-full bg-blue-50 dark:bg-blue-900 px-3 py-1 font-semibold text-[#3085d6] dark:text-blue-200">
                {totalInstrumen} instrumen
              </span>
            </div>

            {subindikators.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/40 p-8 text-center text-gray-500 dark:text-gray-400">
                Tidak ada instrumen yang tersedia untuk indikator ini.
              </div>
            ) : (
              <div className="space-y-3">
                {subindikators.map((sub) => (
                  <div
                    key={sub.id}
                    className="rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/40 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                      <div>
                        <h3 className="text-md font-semibold text-gray-900 dark:text-white">
                          {sub.label}
                        </h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          Bobot: {sub.bobot ?? "-"}%
                        </p>
                      </div>
                      <span className="text-sm font-semibold rounded-full bg-white dark:bg-gray-800 px-2.5 py-1 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700">
                        {Array.isArray(sub.instrumens)
                          ? sub.instrumens.length
                          : 0}{" "}
                        item
                      </span>
                    </div>

                    {Array.isArray(sub.instrumens) &&
                      sub.instrumens.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {sub.instrumens.map((inst) => (
                          <div
                            key={inst.id}
                            className="rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-3 shadow-sm"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-md font-medium text-gray-800 dark:text-gray-100">
                                  {cleanInstrumenText(inst.instrumen) || "-"}
                                </p>
                              </div>
                              <span className="flex-shrink-0 rounded-full bg-teal-100 dark:bg-teal-900/30 px-2.5 py-1 text-sm font-semibold text-teal-700 dark:text-teal-300">
                                Skor {inst.skor ?? "-"}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-gray-300 dark:border-gray-600 bg-white/60 dark:bg-gray-800/60 p-3 text-sm text-gray-500 dark:text-gray-400">
                        Tidak ada instrumen yang terhubung ke subindikator ini.
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
      `}</style>
    </>
  );
};

// Helper Components
const InfoRow = ({ label, value }) => (
  <div className="flex flex-col items-start gap-1 py-2 border-b border-gray-100 dark:border-gray-700 last:border-0">
    <span className="text-md text-gray-600 dark:text-gray-400 font-bold">
      {label}
    </span>
    <span className="text-md text-gray-900 dark:text-gray-100">
      {value || "-"}
    </span>
    <hr className="w-full border-t border-gray-200 dark:border-gray-700" />
  </div>
);

const HistoryCard = ({ title, subtitle, icon, color }) => {
  const colorClasses = {
    purple:
      "bg-[#F3E8FF] dark:bg-purple-900/30 text-[#7a5cd6] dark:text-purple-400",
    yellow:
      "bg-[#FFF8E1] dark:bg-yellow-900/30 text-[#854d0e] dark:text-yellow-400",
    blue: "bg-[#E7F3FF] dark:bg-blue-900/30 dark:text-blue-400",
    green:
      "bg-[#E9F7EF] dark:bg-green-900/30 text-[#166534] dark:text-green-400",
    gold: "bg-yellow-200 dark:bg-yellow-800/30 text-yellow-800 dark:text-yellow-300",
    silver: "bg-gray-200 dark:bg-gray-800/30 text-gray-800 dark:text-gray-300",
    bronze:
      "bg-orange-200 dark:bg-orange-800/30 text-orange-800 dark:text-orange-300",
  };

  return (
    <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg hover:shadow-md transition-shadow">
      <div
        className={`w-10 h-10 rounded-full flex items-center justify-center ${colorClasses[color]}`}
      >
        <i className={`fas fa-${icon}`}></i>
      </div>
      <div className="flex-1">
        <p className="text-md font-semibold text-gray-900 dark:text-gray-100">
          {title}
        </p>
        <p className="text-md text-gray-600 dark:text-gray-400">{subtitle}</p>
      </div>
    </div>
  );
};

// ─── Riwayat Panel Components ──────────────────────────────────────────────

const EmptyState = ({ icon, message }) => (
  <div className="flex flex-col items-center justify-center py-12 text-gray-400 dark:text-gray-600">
    <i className={`fas fa-${icon} text-5xl mb-4 opacity-25`}></i>
    <p className="text-sm">{message}</p>
  </div>
);

const StatusTooltipBadge = ({
  icon,
  label = "",
  tooltipTitle = "",
  tooltip,
  badgeClassName,
  iconOnly = false,
}) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const ref = useRef(null);

  useEffect(() => {
    if (!open || !ref.current) return;

    const updatePos = () => {
      if (!ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      const tooltipWidth = Math.min(272, window.innerWidth - 24);
      let left = rect.right - tooltipWidth;
      if (left < 12) left = 12;
      if (left + tooltipWidth > window.innerWidth - 12) {
        left = window.innerWidth - tooltipWidth - 12;
      }
      const top = Math.max(12, rect.top - 8);
      setPos({ top, left, width: tooltipWidth });
    };

    updatePos();

    const handleOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleScroll = () => setOpen(false);

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", updatePos);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", updatePos);
    };
  }, [open]);

  const hasTooltip = Boolean(tooltipTitle || tooltip);

  return (
    <span
      ref={ref}
      role={hasTooltip ? "button" : undefined}
      tabIndex={hasTooltip ? 0 : undefined}
      aria-label={tooltipTitle || label}
      onMouseEnter={() => hasTooltip && setOpen(true)}
      onMouseLeave={() => hasTooltip && setOpen(false)}
      onClick={(e) => {
        if (!hasTooltip) return;
        e.stopPropagation();
        setOpen((prev) => !prev);
      }}
      onKeyDown={(e) => {
        if (hasTooltip && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          setOpen((prev) => !prev);
        } else if (e.key === "Escape") {
          setOpen(false);
        }
      }}
      className={`relative inline-flex items-center justify-center border flex-shrink-0 transition-transform ${
        iconOnly
          ? "w-8 h-8 rounded-full"
          : "gap-1 px-2.5 py-0.5 rounded-full text-sm font-semibold"
      } ${hasTooltip ? "cursor-pointer hover:scale-105" : ""} ${badgeClassName}`}
    >
      <i className={`${icon} ${iconOnly ? "text-sm" : ""}`}></i>
      {!iconOnly && label && <span>{label}</span>}
      {hasTooltip &&
        open &&
        createPortal(
          <span
            style={{
              position: "fixed",
              top: `${pos.top}px`,
              left: `${pos.left}px`,
              width: `${pos.width || 272}px`,
              transform: "translateY(-100%)",
            }}
            className="pointer-events-none z-[9999] rounded-lg bg-gray-900 px-3 py-2 text-sm font-normal text-white shadow-xl dark:bg-gray-700 text-left whitespace-normal"
          >
            {tooltipTitle && (
              <span className="block font-semibold mb-0.5">{tooltipTitle}</span>
            )}
            {tooltip && <span className="block opacity-90">{tooltip}</span>}
          </span>,
          document.body
        )}
    </span>
  );
};

const PenilaianUsageBadge = ({ used, alasan }) => {
  if (used) {
    return (
      <StatusTooltipBadge
        icon="fas fa-check"
        iconOnly
        tooltipTitle="Digunakan dalam Penilaian"
        tooltip={alasan || "Masuk dalam perhitungan nilai penilaian."}
        badgeClassName="bg-teal-100 text-teal-700 border-teal-300 dark:bg-teal-900/50 dark:text-teal-200 dark:border-teal-700"
      />
    );
  }

  return (
    <StatusTooltipBadge
      icon="fas fa-ban"
      iconOnly
      tooltipTitle="Tidak Digunakan dalam Penilaian"
      tooltip={alasan || "Tidak masuk dalam perhitungan nilai penilaian."}
      badgeClassName="bg-gray-100 text-gray-500 border-gray-300 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600"
    />
  );
};

const RiwayatJabatanPanel = ({ data, formatDateIndo }) => {
  const parseDateMs = (val) => {
    if (!val) return 0;
    const str = String(val).trim();
    const dmy = str.match(/^(\d{2})-(\d{2})-(\d{4})/);
    if (dmy) {
      return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])).getTime();
    }
    const ts = Date.parse(str);
    return Number.isNaN(ts) ? 0 : ts;
  };

  const filteredData = (Array.isArray(data) ? data : [])
    .filter((item) => {
      const sk =
        item?.nomorSk ??
        item?.nomor_sk ??
        item?.noSk ??
        item?.no_sk ??
        item?.nomorSK;
      if (sk === null || sk === undefined) return false;
      const str = String(sk).trim();
      return str !== "" && str.toLowerCase() !== "null";
    })
    .sort((a, b) => {
      const ta =
        parseDateMs(a?.tmtJabatan ?? a?.tmt_jabatan) ||
        parseDateMs(a?.tanggalSk ?? a?.tanggal_sk);
      const tb =
        parseDateMs(b?.tmtJabatan ?? b?.tmt_jabatan) ||
        parseDateMs(b?.tanggalSk ?? b?.tanggal_sk);
      return tb - ta;
    });

  if (!filteredData || filteredData.length === 0)
    return (
      <EmptyState icon="briefcase" message="Tidak ada data riwayat jabatan" />
    );

  const eselonMeta = (eselon) => {
    if (!eselon)
      return {
        dot: "border-gray-400 bg-gray-200",
        badge: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300",
      };
    const e = eselon.toUpperCase();
    if (e.startsWith("I.") || e === "I")
      return {
        dot: "border-purple-500 bg-purple-200 dark:bg-purple-900/40",
        badge:
          "bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-300",
      };
    if (e.startsWith("II.") || e === "II")
      return {
        dot: "border-[#3085d6] bg-blue-200 dark:bg-blue-900/40",
        badge:
          "bg-blue-50 text-[#3085d6] dark:bg-blue-900 dark:text-blue-200",
      };
    if (e.startsWith("III."))
      return {
        dot: "border-teal-500 bg-teal-200 dark:bg-teal-900/40",
        badge:
          "bg-teal-100 text-teal-500 dark:bg-teal-900/30 dark:text-teal-400",
      };
    if (e.startsWith("IV."))
      return {
        dot: "border-orange-400 bg-orange-200 dark:bg-orange-900/40",
        badge:
          "bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-300",
      };
    return {
      dot: "border-gray-400 bg-gray-200",
      badge: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300",
    };
  };

  return (
    <div className="relative">
      <p className="text-sm text-gray-400 dark:text-gray-500 mb-4">
        {filteredData.length} entri jabatan
      </p>
      <div className="space-y-1">
        {filteredData.map((item, idx) => {
          const meta = eselonMeta(item.eselon);
          return (
            <div key={item.id || idx} className="flex gap-4">
              {/* Timeline line + dot */}
              <div className="flex flex-col items-center pt-1.5">
                <div
                  className={`w-3 h-3 rounded-full border-2 flex-shrink-0 ${meta.dot}`}
                ></div>
                {idx < filteredData.length - 1 && (
                  <div className="w-0.5 flex-1 bg-gray-200 dark:bg-gray-700 mt-1 min-h-[20px]"></div>
                )}
              </div>
              {/* Card */}
              <div className="flex-1 pb-3">
                <div className="bg-gray-50 dark:bg-gray-700/50 rounded-xl p-4 border border-gray-100 dark:border-gray-700 hover:shadow-md transition-shadow">
                  <div className="flex flex-wrap items-start justify-between gap-2 mb-1.5">
                    <h4 className="text-md font-semibold text-gray-900 dark:text-white leading-tight flex-1">
                      {(
                        item.namaJabatan ||
                        item.jabatanFungsionalNama ||
                        item.jabatanFungsionalUmumNama ||
                        "-"
                      ).replaceAll("\\/", "/")}
                    </h4>
                    <div className="flex flex-wrap items-center gap-1.5 flex-shrink-0">
                      <PenilaianUsageBadge
                        used={item.digunakan_dalam_penilaian}
                        alasan={item.penilaian_alasan}
                      />
                      {item.eselon && (
                        <span
                          className={`text-sm font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${meta.badge}`}
                        >
                          Eselon {item.eselon}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-0.5">
                    <i className="fas fa-building mr-1 opacity-60"></i>
                    {item.namaUnor || item.unorNama}
                  </p>
                  {item.instansiKerjaNama && (
                    <p className="text-sm text-gray-500 dark:text-gray-500 mb-2">
                      <i className="fas fa-landmark mr-1 opacity-60"></i>
                      {item.instansiKerjaNama}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm text-gray-500 dark:text-gray-400 border-t border-gray-100 dark:border-gray-700 pt-2">
                    {item.tmtJabatan && (
                      <span>
                        <i className="fas fa-calendar-check mr-1"></i>TMT:{" "}
                        {formatDateIndo(item.tmtJabatan)}
                      </span>
                    )}
                    {item.nomorSk && (
                      <span>
                        <i className="fas fa-file-alt mr-1"></i>SK:{" "}
                        {item.nomorSk}
                      </span>
                    )}
                    {item.tanggalSk && (
                      <span>
                        <i className="fas fa-calendar mr-1"></i>
                        {formatDateIndo(item.tanggalSk)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const RiwayatSKPPanel = ({ data }) => {
  if (!data || data.length === 0)
    return (
      <EmptyState icon="chart-line" message="Tidak ada data riwayat SKP" />
    );

  const sorted = [...data].sort((a, b) => Number(b.tahun) - Number(a.tahun));

  const kuadranColor = (k) => {
    if (!k)
      return "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300";
    const v = k.toUpperCase();
    if (v.includes("SANGAT BAIK") || v.includes("ISTIMEWA"))
      return "bg-teal-100 text-teal-500 dark:bg-teal-900/30 dark:text-teal-400";
    if (v.includes("BAIK"))
      return "bg-blue-50 text-[#3085d6] dark:bg-blue-900 dark:text-blue-200";
    if (v.includes("CUKUP"))
      return "bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-300";
    return "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-300";
  };

  const hasilColor = (h) => {
    if (!h) return "text-gray-500 dark:text-gray-400";
    const v = h.toUpperCase();
    if (v.includes("DIATAS") || v.includes("ATAS"))
      return "text-teal-500 dark:text-teal-400 font-semibold";
    if (v.includes("SESUAI"))
      return "text-[#3085d6] dark:text-blue-400 font-semibold";
    return "text-orange-600 dark:text-orange-400 font-semibold";
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
      {sorted.map((item) => (
        <div
          key={item.id}
          className="bg-gray-50 dark:bg-gray-700/50 rounded-xl p-5 border border-gray-100 dark:border-gray-700 hover:shadow-md transition-shadow"
        >
          <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
            <span className="text-3xl font-extrabold text-gray-800 dark:text-white">
              {item.tahun}
            </span>
            <div className="flex flex-wrap items-center justify-end gap-1.5 ml-auto">
              <PenilaianUsageBadge
                used={item.digunakan_dalam_penilaian}
                alasan={item.penilaian_alasan}
              />
              <span
                className={`text-md font-semibold px-2.5 py-1 rounded-full ${kuadranColor(item.kuadranKinerja)}`}
              >
                {item.kuadranKinerja}
              </span>
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-gray-400 dark:text-gray-500 w-28 flex-shrink-0">
                Hasil Kinerja
              </span>
              <span className={hasilColor(item.hasilKinerja)}>
                {item.hasilKinerja}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-gray-400 dark:text-gray-500 w-28 flex-shrink-0">
                Perilaku Kerja
              </span>
              <span className={hasilColor(item.perilakuKerja)}>
                {item.perilakuKerja}
              </span>
            </div>
            <div className="pt-2 mt-2 border-t border-gray-200 dark:border-gray-600">
              <p className="text-gray-600 dark:text-gray-400">
                <i className="fas fa-user-tie mr-1 opacity-60"></i>
                {item.namaPenilai}
              </p>
              <p className="text-gray-400 dark:text-gray-500 mt-0.5">
                {item.penilaiJabatanNm}
              </p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

const RiwayatPengembanganPanel = ({ data, formatDateIndo }) => {
  if (!data || data.length === 0)
    return (
      <EmptyState
        icon="book-open"
        message="Tidak ada data riwayat pengembangan kompetensi"
      />
    );

  const parseDateToTimestamp = (dateStr) => {
    if (!dateStr || dateStr === "-") return 0;
    if (dateStr instanceof Date) {
      const t = dateStr.getTime();
      return Number.isFinite(t) ? t : 0;
    }

    const str = String(dateStr).trim();
    if (!str || str === "-") return 0;

    // Check if it's already a 4-digit year like "2024"
    if (/^\d{4}$/.test(str)) {
      const yr = parseInt(str, 10);
      if (yr > 1900 && yr < 2100) {
        return new Date(yr, 0, 1).getTime();
      }
    }

    // Split date components
    const parts = str.split(/[-/.\sT:]+/);
    if (parts.length >= 3) {
      let year, month, day;
      if (parts[0].length === 4) {
        // YYYY-MM-DD
        year = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10) - 1;
        day = parseInt(parts[2], 10);
      } else {
        // DD-MM-YYYY
        day = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10) - 1;
        year = parseInt(parts[2], 10);
      }

      if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
        const d = new Date(year, month, day);
        if (!isNaN(d.getTime())) {
          return d.getTime();
        }
      }
    }

    // Direct Date.parse fallback
    const direct = Date.parse(str);
    if (!isNaN(direct)) return direct;

    return 0;
  };

  const getCourseTime = (item) => {
    // 1. Prioritize tanggalSelesaiKursus
    if (item?.tanggalSelesaiKursus) {
      const ts = parseDateToTimestamp(item.tanggalSelesaiKursus);
      if (ts > 0) return ts;
    }
    // 2. Fall back to tanggalKursus
    if (item?.tanggalKursus) {
      const ts = parseDateToTimestamp(item.tanggalKursus);
      if (ts > 0) return ts;
    }
    // 3. Fall back to tahunKursus
    if (item?.tahunKursus) {
      const yr = parseInt(item.tahunKursus, 10);
      if (yr > 1900 && yr < 2100) {
        return new Date(yr, 0, 1).getTime();
      }
    }
    return 0;
  };

  const getUpdatedTime = (item) => {
    const rawDate =
      item?.updatedAt ||
      item?.updated_at ||
      item?.createdAt ||
      item?.created_at ||
      null;
    const ts = rawDate ? new Date(rawDate).getTime() : 0;
    return Number.isFinite(ts) ? ts : 0;
  };

  const uniqueMap = new Map();
  data.forEach((item, index) => {
    const rawNoSertipikat = String(item?.noSertipikat || "").trim();
    const normalizedNoSertipikat = rawNoSertipikat.replace(/\s+/g, "");
    const hasNoSertipikat = Boolean(
      normalizedNoSertipikat && normalizedNoSertipikat !== "-",
    );
    const dedupeKey = hasNoSertipikat
      ? `sertipikat:${normalizedNoSertipikat.toLowerCase()}`
      : `unique:${item?.id || "item"}-${index}`;

    const existing = uniqueMap.get(dedupeKey);
    const itemCourseTime = getCourseTime(item);
    const existingCourseTime = existing ? getCourseTime(existing) : 0;

    if (
      !existing ||
      itemCourseTime > existingCourseTime ||
      (itemCourseTime === existingCourseTime &&
        getUpdatedTime(item) > getUpdatedTime(existing))
    ) {
      const mergedUsed = Boolean(
        item?.digunakan_dalam_penilaian || existing?.digunakan_dalam_penilaian,
      );
      const mergedAlasan = item?.digunakan_dalam_penilaian
        ? item?.penilaian_alasan
        : existing?.penilaian_alasan || item?.penilaian_alasan;
      uniqueMap.set(dedupeKey, {
        ...item,
        digunakan_dalam_penilaian: mergedUsed,
        penilaian_alasan: mergedAlasan,
      });
    } else if (!existing?.digunakan_dalam_penilaian && item?.digunakan_dalam_penilaian) {
      uniqueMap.set(dedupeKey, {
        ...existing,
        digunakan_dalam_penilaian: true,
        penilaian_alasan: item?.penilaian_alasan || existing?.penilaian_alasan,
      });
    }
  });

  const sorted = [...uniqueMap.values()].sort((a, b) => {
    // 1. Urutkan berdasarkan tanggalSelesaiKursus / tanggalKursus / tahunKursus terbaru
    const courseTimeDiff = getCourseTime(b) - getCourseTime(a);
    if (courseTimeDiff !== 0) return courseTimeDiff;

    // 2. Fallback jika waktu kursus sama: tahunKursus
    const ya = parseInt(a?.tahunKursus, 10) || 0;
    const yb = parseInt(b?.tahunKursus, 10) || 0;
    if (yb !== ya) return yb - ya;

    // 3. Fallback ke updated time
    const updatedDiff = getUpdatedTime(b) - getUpdatedTime(a);
    if (updatedDiff !== 0) return updatedDiff;

    return (Number(b?.id) || 0) - (Number(a?.id) || 0);
  });

  const totalJam = sorted.reduce((s, i) => s + (parseInt(i.jumlahJam) || 0), 0);

  const jenisColor = (j) => {
    if (!j)
      return "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400";
    const v = j.toUpperCase();
    if (v.includes("SEMINAR") || v.includes("WORKSHOP"))
      return "bg-blue-50 text-[#3085d6] dark:bg-blue-900 dark:text-blue-200";
    if (v.includes("TEKNIS"))
      return "bg-teal-100 text-teal-500 dark:bg-teal-900/30 dark:text-teal-400";
    return "bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-300";
  };

  return (
    <div>
      {/* Summary */}
      <div className="grid grid-cols-2 gap-4 mb-5">
        <div className="bg-teal-50 dark:bg-teal-900/20 rounded-xl p-4 text-center">
          <div className="text-3xl font-extrabold text-teal-500 dark:text-teal-400">
            {sorted.length}
          </div>
          <div className="text-sm text-teal-500 dark:text-teal-400 mt-0.5">
            Total Pelatihan
          </div>
        </div>
        <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4 text-center">
          <div className="text-3xl font-extrabold text-[#3085d6] dark:text-blue-400">
            {totalJam}
          </div>
          <div className="text-sm text-[#3085d6] dark:text-blue-400 mt-0.5">
            Total JP
          </div>
        </div>
      </div>
      <div className="space-y-3">
        {sorted.map((item) => (
          <div
            key={item.id}
            className="flex gap-3 bg-gray-50 dark:bg-gray-700/50 rounded-xl p-4 border border-gray-100 dark:border-gray-700 hover:shadow-md transition-shadow"
          >
            {/* JP circle */}
            <div className="flex-shrink-0 w-12 h-12 rounded-full bg-teal-100 dark:bg-teal-900/40 flex flex-col items-center justify-center">
              <span className="text-sm font-bold text-teal-500 dark:text-teal-400 leading-none">
                {item.jumlahJam || 0}
              </span>
              <span className="text-sm text-teal-500 dark:text-teal-400">
                JP
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-start gap-2 mb-1.5">
                <h4 className="text-md font-semibold text-gray-900 dark:text-white leading-tight flex-1">
                  {item.namaKursus}
                </h4>
                <div className="flex flex-wrap items-center gap-1.5 flex-shrink-0">
                  <PenilaianUsageBadge
                    used={item.digunakan_dalam_penilaian}
                    alasan={item.penilaian_alasan}
                  />
                  {(item.jenisDiklat || item.jenisKursusSertifikat) && (
                    <span
                      className={`text-sm font-medium px-1.5 py-0.5 rounded flex-shrink-0 ${jenisColor(item.jenisDiklat || item.jenisKursusSertifikat)}`}
                    >
                      {item.jenisDiklat || item.jenisKursusSertifikat}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-500 dark:text-gray-400">
                {item.institusiPenyelenggara && (
                  <span>
                    <i className="fas fa-building mr-1 opacity-60"></i>
                    {item.institusiPenyelenggara}
                  </span>
                )}
                {(item.tanggalKursus ||
                  item.tanggalSelesaiKursus ||
                  item.tahunKursus) && (
                  <span>
                    <i className="fas fa-calendar mr-1 opacity-60"></i>
                    {item.tanggalKursus
                      ? `${formatDateIndo(item.tanggalKursus)}${
                          item.tanggalSelesaiKursus &&
                          item.tanggalSelesaiKursus !== item.tanggalKursus
                            ? ` – ${formatDateIndo(item.tanggalSelesaiKursus)}`
                            : ""
                        }`
                      : item.tanggalSelesaiKursus
                        ? formatDateIndo(item.tanggalSelesaiKursus)
                        : item.tahunKursus}
                  </span>
                )}
                {item.noSertipikat &&
                  item.noSertipikat !== "-" &&
                  item.noSertipikat.trim() !== "" && (
                    <span>
                      <i className="fas fa-certificate mr-1 opacity-60"></i>
                      {item.noSertipikat}
                    </span>
                  )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const RiwayatDiklatPanel = ({ data, formatDateIndo }) => {
  if (!data || data.length === 0)
    return (
      <EmptyState
        icon="graduation-cap"
        message="Tidak ada data riwayat diklat"
      />
    );

  const getUpdatedTime = (item) => {
    const rawDate =
      item?.updatedAt ||
      item?.updated_at ||
      item?.createdAt ||
      item?.created_at ||
      null;
    const ts = rawDate ? new Date(rawDate).getTime() : 0;
    return Number.isFinite(ts) ? ts : 0;
  };

  const uniqueMap = new Map();
  data.forEach((item, index) => {
    const rawNomor = String(item?.nomor || "").trim();
    const normalizedNomor = rawNomor.replace(/\s+/g, "");
    const hasNomor = Boolean(normalizedNomor && normalizedNomor !== "-");
    const dedupeKey = hasNomor
      ? `nomor:${normalizedNomor.toLowerCase()}`
      : `unique:${item?.id || "item"}-${index}`;

    const existing = uniqueMap.get(dedupeKey);
    if (!existing || getUpdatedTime(item) > getUpdatedTime(existing)) {
      const mergedUsed = Boolean(
        item?.digunakan_dalam_penilaian || existing?.digunakan_dalam_penilaian,
      );
      const mergedAlasan = item?.digunakan_dalam_penilaian
        ? item?.penilaian_alasan
        : existing?.penilaian_alasan || item?.penilaian_alasan;
      uniqueMap.set(dedupeKey, {
        ...item,
        digunakan_dalam_penilaian: mergedUsed,
        penilaian_alasan: mergedAlasan,
      });
    } else if (!existing?.digunakan_dalam_penilaian && item?.digunakan_dalam_penilaian) {
      uniqueMap.set(dedupeKey, {
        ...existing,
        digunakan_dalam_penilaian: true,
        penilaian_alasan: item?.penilaian_alasan || existing?.penilaian_alasan,
      });
    }
  });

  const sorted = [...uniqueMap.values()].sort((a, b) => {
    const updatedDiff = getUpdatedTime(b) - getUpdatedTime(a);
    if (updatedDiff !== 0) return updatedDiff;
    return Number(b.tahun) - Number(a.tahun);
  });

  return (
    <div className="space-y-4">
      {sorted.map((item) => (
        <div
          key={item.id}
          className="bg-gray-50 dark:bg-gray-700/50 rounded-xl p-5 border border-gray-100 dark:border-gray-700 hover:shadow-md transition-shadow"
        >
          <div className="flex flex-wrap items-start gap-2 mb-3">
            <div className="flex-shrink-0 w-10 h-10 bg-purple-100 dark:bg-purple-900/40 rounded-full flex items-center justify-center">
              <i className="fas fa-graduation-cap text-purple-600 dark:text-purple-400"></i>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-start gap-2">
                <h4 className="text-md font-semibold text-gray-900 dark:text-white flex-1 leading-tight">
                  {item.latihanStrukturalNama ?? item.namaKursus}
                </h4>
                <div className="flex flex-wrap items-center gap-1.5 flex-shrink-0">
                  <PenilaianUsageBadge
                    used={item.digunakan_dalam_penilaian}
                    alasan={item.penilaian_alasan}
                  />
                  <span className="text-md font-semibold px-2.5 py-1 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 flex-shrink-0">
                    {item.tahun ?? item.tahunKursus}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-sm text-gray-500 dark:text-gray-400">
            {item.institusiPenyelenggara && (
              <span>
                <i className="fas fa-building mr-1 opacity-60"></i>
                {item.institusiPenyelenggara}
              </span>
            )}
            {item.jumlahJam > 0 && (
              <span>
                <i className="fas fa-clock mr-1 opacity-60"></i>
                {item.jumlahJam} JP
              </span>
            )}
            {(item.tanggal || item.tanggalKursus) && (
              <span>
                <i className="fas fa-calendar-alt mr-1 opacity-60"></i>
                {formatDateIndo(item.tanggal || item.tanggalKursus)}
                {item.tanggalSelesai
                  ? ` s/d ${formatDateIndo(item.tanggalSelesai)}`
                  : ""}
                {item.tanggalSelesaiKursus
                  ? ` s/d ${formatDateIndo(item.tanggalSelesaiKursus)}`
                  : ""}
              </span>
            )}
            {(item.nomor || item.noSertipikat) && (
              <span>
                <i className="fas fa-file-alt mr-1 opacity-60"></i>No:{" "}
                {item.nomor || item.noSertipikat}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

const RiwayatSertifikasiPanel = ({
  data,
  pengajuanList = [],
  formatDateIndo,
  canAjukan = false,
  onAjukanSertifikasi,
}) => {
  const findMatchedPengajuan = (item) => {
    if (!Array.isArray(pengajuanList) || pengajuanList.length === 0) return null;
    const itemId = String(item?.id || "");
    const itemNo = String(item?.noSertifikat || "");
    const itemNama = String(item?.namaSertifikasi || "");

    const matches = pengajuanList.filter((p) => {
      const pSertId = String(p?.sertifikasi_id || "");
      const pDataId = String(p?.sertifikasi_data?.id || "");
      const pDataNo = String(p?.sertifikasi_data?.noSertifikat || "");
      return (
        (itemId && (pSertId === itemId || pDataId === itemId)) ||
        (itemNo && (pSertId === itemNo || pDataNo === itemNo)) ||
        (itemNama && pSertId === itemNama)
      );
    });

    if (matches.length === 0) return null;
    // Prefer Diterima -> Diajukan -> Ditolak (latest)
    return (
      matches.find((m) => (m.status || "").toLowerCase() === "diterima") ||
      matches.find((m) => (m.status || "").toLowerCase() === "diajukan") ||
      matches[0]
    );
  };

  return (
    <div className="space-y-4">
      {/* Petunjuk pengajuan sertifikasi mandiri */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-800 dark:border-amber-800/60 dark:bg-amber-900/20 dark:text-amber-200">
        <div className="flex items-start gap-2.5">
          <i className="fas fa-circle-info mt-0.5 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-semibold">Petunjuk Pengajuan Sertifikasi</p>
            <p className="text-sm opacity-90 mt-0.5">
              Data sertifikasi yang ditarik dari sistem tidak otomatis dihitung ke dalam nilai penilaian. Agar sertifikasi masuk ke perhitungan nilai, silakan ajukan sertifikasi secara mandiri dan tunggu persetujuan (approval) Admin.
            </p>
          </div>
        </div>
        {canAjukan && onAjukanSertifikasi && (
          <button
            type="button"
            onClick={() => onAjukanSertifikasi(null)}
            className="flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 transition-colors cursor-pointer"
          >
            <i className="fas fa-paper-plane"></i>
            <span>Ajukan Sertifikasi</span>
          </button>
        )}
      </div>

      {!data || data.length === 0 ? (
        <EmptyState
          icon="certificate"
          message="Tidak ada data riwayat sertifikasi"
        />
      ) : (
        data.map((item, idx) => {
          const matchedPengajuan = findMatchedPengajuan(item);
          const statusLower = (matchedPengajuan?.status || "").toLowerCase();
          const isDiterima = statusLower === "diterima";
          const isDiajukan = statusLower === "diajukan";
          const isDitolak = statusLower === "ditolak";
          const isUsedFlag =
            item?.digunakan_dalam_penilaian !== undefined
              ? Boolean(item.digunakan_dalam_penilaian)
              : matchedPengajuan?.digunakan_dalam_penilaian !== undefined
                ? Boolean(matchedPengajuan.digunakan_dalam_penilaian)
                : true;
          const isDigunakan = isDiterima && isUsedFlag;
          const isDiterimaKadaluarsa = isDiterima && !isUsedFlag;
          const catatanAdmin = String(matchedPengajuan?.catatan_admin || "").trim();

          const diterimaTooltip = catatanAdmin
            ? `Catatan Admin: ${catatanAdmin}`
            : item?.penilaian_alasan ||
              "Disetujui Admin dan digunakan dalam perhitungan penilaian";
          const kadaluarsaTooltip = catatanAdmin
            ? `Diterima, namun sudah kadaluarsa (> 3 tahun). Catatan Admin: ${catatanAdmin}`
            : item?.penilaian_alasan ||
              "Pengajuan disetujui Admin, namun masa berlaku sudah lebih dari 3 tahun sehingga tidak dihitung";
          const ditolakTooltip = catatanAdmin
            ? `Catatan Admin: ${catatanAdmin}`
            : "Pengajuan ditolak oleh Admin (tidak ada catatan)";

          return (
            <div
              key={item.id || idx}
              className={`rounded-xl p-5 border hover:shadow-md transition-shadow ${
                isDigunakan
                  ? "bg-gradient-to-r from-teal-50 to-emerald-50 dark:from-teal-900/15 dark:to-emerald-900/10 border-teal-300 dark:border-teal-700"
                  : isDiterimaKadaluarsa
                    ? "bg-gradient-to-r from-slate-50 to-gray-50 dark:from-slate-900/20 dark:to-gray-900/20 border-slate-300 dark:border-slate-700"
                    : "bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/10 dark:to-orange-900/10 border-amber-100 dark:border-amber-900/30"
              }`}
            >
              <div className="flex flex-wrap gap-3 mb-3 items-start">
                <div
                  className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
                    isDigunakan
                      ? "bg-teal-100 dark:bg-teal-900/40"
                      : isDiterimaKadaluarsa
                        ? "bg-slate-200 dark:bg-slate-800"
                        : "bg-amber-100 dark:bg-amber-900/40"
                  }`}
                >
                  <i
                    className={`fas fa-certificate ${
                      isDigunakan
                        ? "text-teal-600 dark:text-teal-400"
                        : isDiterimaKadaluarsa
                          ? "text-slate-600 dark:text-slate-300"
                          : "text-amber-600 dark:text-amber-400"
                    }`}
                  ></i>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h4 className="text-md font-semibold text-gray-900 dark:text-white leading-tight flex-1">
                      {item.namaSertifikasi}
                    </h4>
                    <div className="flex flex-wrap items-center justify-end gap-1.5 ml-auto flex-shrink-0">
                      {isDigunakan && (
                        <StatusTooltipBadge
                          icon="fas fa-check"
                          iconOnly
                          tooltipTitle="Digunakan dalam Penilaian"
                          tooltip={diterimaTooltip}
                          badgeClassName="bg-teal-100 text-teal-700 border-teal-300 dark:bg-teal-900/50 dark:text-teal-200 dark:border-teal-700"
                        />
                      )}
                      {isDiterimaKadaluarsa && (
                        <StatusTooltipBadge
                          icon="fas fa-history"
                          label="Diterima (Kadaluarsa)"
                          tooltipTitle="Diterima (Kadaluarsa)"
                          tooltip={kadaluarsaTooltip}
                          badgeClassName="bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600"
                        />
                      )}
                      {!isDigunakan && !isDiterimaKadaluarsa && (
                        <StatusTooltipBadge
                          icon="fas fa-ban"
                          iconOnly
                          tooltipTitle="Tidak Digunakan dalam Penilaian"
                          tooltip={
                            item?.penilaian_alasan ||
                            "Belum disetujui Admin sehingga tidak digunakan dalam perhitungan penilaian"
                          }
                          badgeClassName="bg-gray-100 text-gray-500 border-gray-300 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600"
                        />
                      )}
                      {isDiajukan && (
                        <StatusTooltipBadge
                          icon="fas fa-clock"
                          label="Menunggu Approval Admin"
                          tooltipTitle="Menunggu Approval Admin"
                          tooltip="Pengajuan sedang menunggu persetujuan Admin"
                          badgeClassName="bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/50 dark:text-blue-200 dark:border-blue-700"
                        />
                      )}
                      {isDitolak && (
                        <StatusTooltipBadge
                          icon="fas fa-times-circle"
                          label="Pengajuan Ditolak"
                          tooltipTitle="Pengajuan Ditolak"
                          tooltip={ditolakTooltip}
                          badgeClassName="bg-red-100 text-red-700 border-red-200 dark:bg-red-900/50 dark:text-red-200 dark:border-red-700"
                        />
                      )}
                      {canAjukan && onAjukanSertifikasi && !isDiterima && !isDiajukan && (
                        <button
                          type="button"
                          onClick={() => onAjukanSertifikasi(item)}
                          className="flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold text-amber-700 bg-amber-100 hover:bg-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:hover:bg-amber-900/60 border border-amber-200 dark:border-amber-800 transition-colors cursor-pointer"
                          title="Ajukan sertifikasi ini agar dihitung ke dalam penilaian"
                        >
                          <i className="fas fa-paper-plane"></i>
                          <span>{isDitolak ? "Ajukan Ulang" : "Ajukan ke Penilaian"}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-sm ${
                      isDigunakan
                        ? "text-teal-600 dark:text-teal-400"
                        : isDiterimaKadaluarsa
                          ? "text-slate-600 dark:text-slate-400"
                          : "text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {item.jenisSertifikasiNama}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-sm text-gray-600 dark:text-gray-400">
                {item.lembagaSertifikasiNama && (
                  <span>
                    <i className="fas fa-landmark mr-1 opacity-60"></i>
                    {item.lembagaSertifikasiNama}
                  </span>
                )}
                {item.noSertifikat && (
                  <span>
                    <i className="fas fa-hashtag mr-1 opacity-60"></i>No:{" "}
                    {item.noSertifikat}
                  </span>
                )}
                {item.tanggalSertifikat && (
                  <span>
                    <i className="fas fa-calendar-check mr-1 opacity-60"></i>
                    {formatDateIndo(item.tanggalSertifikat)}
                  </span>
                )}
                {item.masaBerlakuSertMulai && (
                  <span>
                    <i className="fas fa-hourglass-half mr-1 opacity-60"></i>
                    Berlaku: {formatDateIndo(item.masaBerlakuSertMulai)}
                    {item.masaBerlakuSertSelesai
                      ? ` s/d ${formatDateIndo(item.masaBerlakuSertSelesai)}`
                      : ""}
                  </span>
                )}
              </div>
              {item.rumpunJabatanNama && (
                <div className="mt-3 pt-3 border-t border-amber-100 dark:border-amber-900/30">
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    <i className="fas fa-tag mr-1 opacity-60"></i>Rumpun:{" "}
                    {item.rumpunJabatanNama}
                  </span>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
};

const RiwayatHukdisPanel = ({ data, formatDateIndo }) => {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-teal-200 bg-teal-50/70 px-5 py-4 text-teal-700 dark:border-teal-800/50 dark:bg-teal-900/20 dark:text-teal-300">
        <i className="fas fa-shield-check text-xl"></i>
        <div>
          <p className="font-semibold text-sm sm:text-base">Tidak Ada Riwayat Hukuman Disiplin</p>
          <p className="text-sm opacity-80">Pegawai tidak memiliki catatan hukuman disiplin yang tercatat.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {data.map((item, idx) => (
        <div
          key={item.id || idx}
          className="bg-red-50/60 dark:bg-red-900/10 rounded-xl p-5 border border-red-200 dark:border-red-900/40"
        >
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-10 h-10 bg-red-100 dark:bg-red-900/40 rounded-full flex items-center justify-center">
              <i className="fas fa-gavel text-red-600 dark:text-red-400"></i>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-md font-semibold text-gray-900 dark:text-white">
                  {item.jenisHukumanNama || item.jenisHukuman || "Hukuman Disiplin"}
                </h4>
                <PenilaianUsageBadge
                  used={item.digunakan_dalam_penilaian}
                  alasan={item.penilaian_alasan}
                />
              </div>
              {item.jenisTingkatHukumanNama && (
                <span className="inline-block mt-1 text-sm font-medium px-2 py-0.5 rounded bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300">
                  Tingkat: {item.jenisTingkatHukumanNama}
                </span>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 mt-2 text-sm text-gray-600 dark:text-gray-400">
                {item.skNomor && (
                  <span>
                    <i className="fas fa-file-alt mr-1 opacity-60"></i>SK: {item.skNomor}
                  </span>
                )}
                {item.hukumanTanggal && (
                  <span>
                    <i className="fas fa-calendar mr-1 opacity-60"></i>Mulai: {formatDateIndo(item.hukumanTanggal)}
                  </span>
                )}
                {item.akhirHukumTanggal && (
                  <span>
                    <i className="fas fa-calendar-times mr-1 opacity-60"></i>Selesai: {formatDateIndo(item.akhirHukumTanggal)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

const RiwayatPendidikanPanel = ({ data, formatDateIndo }) => {
  if (!data || data.length === 0)
    return (
      <EmptyState
        icon="university"
        message="Tidak ada data riwayat pendidikan"
      />
    );

  const sorted = [...data].sort(
    (a, b) => Number(b.tkPendidikanId || 0) - Number(a.tkPendidikanId || 0),
  );

  const levelMeta = (level) => {
    if (!level)
      return {
        bg: "bg-gray-100 dark:bg-gray-700",
        text: "text-gray-600 dark:text-gray-400",
        border: "border-gray-200 dark:border-gray-600",
        icon: "school",
      };
    const l = level.toUpperCase();
    if (l.includes("S-3") || l.includes("DOKTOR"))
      return {
        bg: "bg-purple-100 dark:bg-purple-900/30",
        text: "text-purple-500 dark:text-purple-300",
        border: "border-purple-200 dark:border-purple-700",
        icon: "user-graduate",
      };
    if (l.includes("S-2") || l.includes("MAGISTER"))
      return {
        bg: "bg-blue-50 dark:bg-blue-900",
        text: "text-[#3085d6] dark:text-blue-200",
        border: "border-blue-200 dark:border-blue-700",
        icon: "graduation-cap",
      };
    if (l.includes("S-1") || l.includes("D-IV"))
      return {
        bg: "bg-teal-100 dark:bg-teal-900/30",
        text: "text-teal-500 dark:text-teal-300",
        border: "border-teal-200 dark:border-teal-700",
        icon: "graduation-cap",
      };
    if (l.includes("D-"))
      return {
        bg: "bg-indigo-100 dark:bg-indigo-900/30",
        text: "text-indigo-600 dark:text-indigo-300",
        border: "border-indigo-200 dark:border-indigo-700",
        icon: "certificate",
      };
    if (l.includes("SMA") || l.includes("SLTA"))
      return {
        bg: "bg-green-100 dark:bg-green-900/30",
        text: "text-green-600 dark:text-green-300",
        border: "border-green-200 dark:border-green-700",
        icon: "school",
      };
    if (l.includes("SMP") || l.includes("SLTP"))
      return {
        bg: "bg-lime-100 dark:bg-lime-900/30",
        text: "text-lime-600 dark:text-lime-300",
        border: "border-lime-200 dark:border-lime-700",
        icon: "school",
      };
    return {
      bg: "bg-gray-100 dark:bg-gray-700",
      text: "text-gray-600 dark:text-gray-400",
      border: "border-gray-200 dark:border-gray-600",
      icon: "school",
    };
  };

  return (
    <div className="space-y-4">
      {sorted.map((item) => {
        const meta = levelMeta(item.tkPendidikanNama);
        const gelar = [item.gelarDepan, item.gelarBelakang]
          .filter(Boolean)
          .join(" / ");
        return (
          <div
            key={item.id}
            className={`rounded-xl p-5 border ${meta.bg} ${meta.border} hover:shadow-md transition-shadow`}
          >
            <div className="flex gap-3 mb-3">
              <div
                className={`flex-shrink-0 w-10 h-10 rounded-full bg-white/60 dark:bg-gray-900/30 flex items-center justify-center`}
              >
                <i className={`fas fa-${meta.icon} ${meta.text} text-lg`}></i>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-start justify-between gap-2 mb-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-sm font-bold uppercase tracking-wide ${meta.text}`}
                    >
                      {item.tkPendidikanNama}
                    </span>
                    {item.tahunLulus && (
                      <span className="text-sm px-2 py-0.5 rounded-full bg-white/70 dark:bg-gray-800/50 text-gray-600 dark:text-gray-300 font-medium">
                        Lulus {item.tahunLulus}
                      </span>
                    )}
                  </div>
                  <PenilaianUsageBadge
                    used={item.digunakan_dalam_penilaian}
                    alasan={item.penilaian_alasan}
                  />
                </div>
                <p className="text-md font-semibold text-gray-900 dark:text-white leading-tight">
                  {item.pendidikanNama}
                </p>
              </div>
            </div>
            <div className="space-y-1 text-sm text-gray-600 dark:text-gray-400">
              {item.namaSekolah && (
                <p>
                  <i className="fas fa-university mr-1 opacity-60"></i>
                  {item.namaSekolah}
                </p>
              )}
              {item.nomorIjasah && (
                <p>
                  <i className="fas fa-file-alt mr-1 opacity-60"></i>No. Ijazah:{" "}
                  {item.nomorIjasah}
                </p>
              )}
              {gelar && (
                <p>
                  <i className="fas fa-user-graduate mr-1 opacity-60"></i>Gelar:{" "}
                  {gelar}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

const PenghargaanPanel = ({ awards }) => {
  if (!awards || awards.length === 0)
    return (
      <EmptyState
        icon="trophy"
        message="Belum memenuhi syarat penghargaan Satyalancana"
      />
    );

  const colorMap = {
    gold: {
      bg: "bg-gradient-to-r from-yellow-100 to-amber-100 dark:from-yellow-900/20 dark:to-amber-900/20",
      text: "text-yellow-600 dark:text-yellow-300",
      border: "border-yellow-300 dark:border-yellow-700",
      icon: "bg-yellow-200 dark:bg-yellow-800/40 text-yellow-700 dark:text-yellow-300",
    },
    silver: {
      bg: "bg-gradient-to-r from-gray-100 to-slate-100 dark:from-gray-700/40 dark:to-slate-700/40",
      text: "text-gray-700 dark:text-gray-300",
      border: "border-gray-300 dark:border-gray-600",
      icon: "bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300",
    },
    bronze: {
      bg: "bg-gradient-to-r from-orange-100 to-amber-50 dark:from-orange-900/20 dark:to-amber-900/10",
      text: "text-orange-600 dark:text-orange-300",
      border: "border-orange-300 dark:border-orange-700",
      icon: "bg-orange-200 dark:bg-orange-800/40 text-orange-700 dark:text-orange-300",
    },
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {awards.map((award, idx) => {
        let key = "bronze";
        if (award.name && award.name.includes("XXX")) key = "gold";
        else if (award.name && award.name.includes("XX")) key = "silver";
        const c = colorMap[key];
        return (
          <div
            key={idx}
            className={`flex flex-col gap-3 p-5 rounded-xl border ${c.bg} ${c.border} hover:shadow-md transition-shadow`}
          >
            <div className="flex items-start justify-between gap-2">
              <div
                className={`w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 ${c.icon}`}
              >
                <i className="fas fa-medal text-xl"></i>
              </div>
              <PenilaianUsageBadge
                used={false}
                alasan="Penghargaan Satyalancana berdasarkan masa kerja CPNS tidak dihitung ke dalam perhitungan nilai penilaian."
              />
            </div>
            <div className="min-w-0">
              <h4 className={`font-bold text-sm leading-tight ${c.text}`}>
                {award.name}
              </h4>
              <p className={`text-sm mt-0.5 opacity-80 ${c.text}`}>
                {award.years} tahun masa kerja
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const RiwayatUmpanBalikPanel = ({ data }) => {
  const parsedData = useMemo(() => {
    if (!data) return [];
    let items = data;
    if (typeof data === "string") {
      try {
        items = JSON.parse(data);
      } catch (e) {
        items = [];
      }
    }
    if (!Array.isArray(items)) return [];
    return [...items].sort((a, b) => (b.periode || "").localeCompare(a.periode || ""));
  }, [data]);

  const [selectedPeriode, setSelectedPeriode] = useState("");
  const [expandedPages, setExpandedPages] = useState({});

  useEffect(() => {
    if (parsedData.length > 0 && !selectedPeriode) {
      setSelectedPeriode(parsedData[0].periode);
    }
  }, [parsedData, selectedPeriode]);

  if (parsedData.length === 0) {
    return (
      <EmptyState
        icon="comments"
        message="Tidak ada data riwayat umpan balik 360"
      />
    );
  }

  const activeData = parsedData.find((item) => item.periode === selectedPeriode) || parsedData[0];

  const templatePages = [
    {
      key: "page2",
      title: "BERORIENTASI PELAYANAN",
      description: "Responsivitas & Solusi, Ketepatan Waktu, Pemahaman Kebutuhan",
      questions: [
        { key: "question1", label: "Responsivitas & Solusi" },
        { key: "question2", label: "Ketepatan Waktu" },
        { key: "question3", label: "Pemahaman Kebutuhan" },
      ],
    },
    {
      key: "page3",
      title: "AKUNTABEL",
      description: "Ketaatan Prosedur, Manajemen Sumber Daya, Transparansi",
      questions: [
        { key: "question4", label: "Ketaatan Prosedur" },
        { key: "question5", label: "Manajemen Sumber Daya" },
        { key: "question6", label: "Transparansi & Kejujuran" },
      ],
    },
    {
      key: "page4",
      title: "KOMPETEN",
      description: "Pemahaman Peran, Kualitas Output, Pengembangan Kapasitas",
      questions: [
        { key: "question7", label: "Pemahaman Peran" },
        { key: "question8", label: "Kualitas Output" },
        { key: "question9", label: "Pengembangan Kapasitas" },
      ],
    },
    {
      key: "page5",
      title: "HARMONIS",
      description: "Manajemen Konflik, Empati & Dukungan, Inklusivitas",
      questions: [
        { key: "question10", label: "Manajemen Konflik" },
        { key: "question11", label: "Empati & Dukungan" },
        { key: "question12", label: "Inklusivitas" },
      ],
    },
    {
      key: "page6",
      title: "LOYAL",
      description: "Penyelarasan Visi, Prioritas Lembaga, Integritas & Netralitas",
      questions: [
        { key: "question13", label: "Penyelarasan Visi" },
        { key: "question14", label: "Prioritas Lembaga" },
        { key: "question15", label: "Integritas & Netralitas" },
      ],
    },
    {
      key: "page7",
      title: "ADAPTIF",
      description: "Fleksibilitas, Keterbukaan Inovasi, Optimalisasi Teknologi",
      questions: [
        { key: "question16", label: "Fleksibilitas" },
        { key: "question17", label: "Keterbukaan Inovasi" },
        { key: "question18", label: "Optimalisasi Teknologi" },
      ],
    },
    {
      key: "page8",
      title: "KOLABORATIF",
      description: "Sinergi Lintas Unit, Keterbukaan Informasi, Apresiasi Kontribusi",
      questions: [
        { key: "question19", label: "Sinergi Lintas Unit" },
        { key: "question20", label: "Keterbukaan Informasi" },
        { key: "question21", label: "Apresiasi Kontribusi" },
      ],
    },
  ];

  const togglePageExpand = (key) => {
    setExpandedPages((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const formatPeriodeIndo = (periodeStr) => {
    if (!periodeStr || typeof periodeStr !== "string") return periodeStr || "-";
    const match = periodeStr.trim().match(/^(\d{4})-(\d{1,2})$/);
    if (!match) return periodeStr;
    const year = match[1];
    const monthIdx = parseInt(match[2], 10) - 1;
    const monthNames = [
      "Januari",
      "Februari",
      "Maret",
      "April",
      "Mei",
      "Juni",
      "Juli",
      "Agustus",
      "September",
      "Oktober",
      "November",
      "Desember",
    ];
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${monthNames[monthIdx]} ${year}`;
    }
    return periodeStr;
  };

  const roleLabels = {
    atasan_langsung: "Atasan Langsung",
    rekan_kerja: "Rekan Kerja",
    bawahan: "Bawahan",
    penerima_manfaat: "Penerima Manfaat Kerja",
    penilaian_diri: "Diri Sendiri",
  };

  const penilaian = activeData?.penilaian || {};
  const roles = activeData?.roles || {};
  const isBelumMenilaiSemua = activeData?.sudah_menilai_semua === false;
  const evalDone = Number(activeData?.penilaian_dilakukan_selesai ?? 0);
  const evalTotal = Number(activeData?.penilaian_dilakukan_total ?? 0);
  const evalMissing = Number(activeData?.penilaian_dilakukan_kurang ?? 0);

  return (
    <div className="space-y-6">
      {/* Top Header Bar with Dropdown Filter on the Top Right */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-200 dark:border-gray-700">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-md font-bold text-gray-800 dark:text-white flex items-center gap-2">
              <i className="fas fa-comments text-teal-500"></i>
              Riwayat Umpan Balik 360
            </h3>
            <PenilaianUsageBadge
              used={activeData?.digunakan_dalam_penilaian}
              alasan={activeData?.penilaian_alasan}
            />
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Hasil evaluasi 360 derajat per periode penilaian
          </p>
        </div>

        {/* Dropdown Filter Periode (Top Right) */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <label htmlFor="filter-periode-360" className="text-sm font-medium text-gray-600 dark:text-gray-300 flex items-center gap-1.5 whitespace-nowrap">
            <i className="fas fa-filter text-teal-500 text-sm"></i> Periode:
          </label>
          <CustomSelect
            id="filter-periode-360"
            value={selectedPeriode || parsedData[0]?.periode || ""}
            onChange={(val) => setSelectedPeriode(val)}
            className="min-w-[200px]"
            options={parsedData.map((item) => ({
              value: item.periode,
              label: formatPeriodeIndo(item.periode),
            }))}
          />
        </div>
      </div>

      {/* Warning when employee has not finished assessing others */}
      {isBelumMenilaiSemua && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50/90 px-4 py-3.5 text-sm text-amber-900 dark:border-amber-700/60 dark:bg-amber-900/25 dark:text-amber-200 shadow-xs">
          <i className="fas fa-exclamation-triangle mt-0.5 text-amber-600 dark:text-amber-400 text-base flex-shrink-0"></i>
          <div>
            <p className="font-bold">Nilai Umpan Balik 360 Belum Dapat Ditampilkan</p>
            <p className="mt-0.5 opacity-90">
              Pegawai harus melengkapi seluruh penilaian Umpan Balik 360 untuk pegawai lain terlebih dahulu agar nilai akhir dan rincian penilaian dapat muncul serta dihitung ke dalam penilaian
              {evalTotal > 0 ? ` (${evalDone}/${evalTotal} selesai, kurang ${evalMissing} penilaian).` : "."}
            </p>
          </div>
        </div>
      )}

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Nilai Akhir Card */}
        <div className="bg-gradient-to-br from-teal-50 to-emerald-50 dark:from-teal-900/20 dark:to-emerald-900/20 rounded-xl p-4 border border-teal-200 dark:border-teal-800 flex items-center justify-between shadow-sm">
          <div>
            <p className="text-sm uppercase tracking-wider text-teal-600 dark:text-teal-400 font-semibold mb-1">
              Nilai Akhir 360
            </p>
            <div className="text-3xl font-extrabold text-teal-700 dark:text-teal-300">
              {isBelumMenilaiSemua
                ? "Terkunci"
                : activeData?.nilai_akhir !== undefined && activeData?.nilai_akhir !== null
                  ? Number(activeData.nilai_akhir).toFixed(2)
                  : "-"}
            </div>
            <p className="text-sm text-teal-600/80 dark:text-teal-400/80 mt-1">
              Periode: {formatPeriodeIndo(activeData?.periode)}
            </p>
          </div>
          <div className="w-12 h-12 rounded-full bg-teal-100 dark:bg-teal-900/40 text-teal-600 dark:text-teal-300 flex items-center justify-center text-xl">
            <i className={`fas ${isBelumMenilaiSemua ? "fa-lock" : "fa-star"}`}></i>
          </div>
        </div>

        {/* Keterangan & Status */}
        <div className="bg-gray-50 dark:bg-gray-700/40 rounded-xl p-4 border border-gray-200 dark:border-gray-700 flex items-center justify-between shadow-sm">
          <div>
            <p className="text-sm uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold mb-1">
              Status Kelengkapan
            </p>
            <span
              className={`inline-block px-2.5 py-1 rounded-full text-sm font-bold ${(activeData?.keterangan || "").toLowerCase().includes("lengkap")
                ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"
                : "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300"
                }`}
            >
              {activeData?.keterangan || "Proses"}
            </span>
          </div>
          <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 flex items-center justify-center text-xl">
            <i className="fas fa-tasks"></i>
          </div>
        </div>

        {/* Roles Progress Card */}
        <div className="bg-gray-50 dark:bg-gray-700/40 rounded-xl p-4 border border-gray-200 dark:border-gray-700 shadow-sm flex flex-col justify-between">
          <p className="text-sm uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold mb-2">
            Ringkasan Penilai
          </p>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {Object.entries(roles).map(([rKey, rVal]) => {
              if (!rVal || rVal.bobot === 0) return null;
              return (
                <div key={rKey} className="bg-white dark:bg-gray-800 p-1.5 rounded border border-gray-100 dark:border-gray-700 flex justify-between items-center">
                  <span className="truncate text-gray-600 dark:text-gray-400">{roleLabels[rKey] || rKey}</span>
                  <span className="font-bold text-teal-600 dark:text-teal-400 ml-1">
                    {rVal.jumlah_penilai}/{rVal.target_penilai}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Detail Peran Penilai Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm">
        <div className="bg-gray-100 dark:bg-gray-700/60 px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex items-center gap-2">
          <i className="fas fa-users text-teal-500"></i>
          <h4 className="text-sm font-bold text-gray-800 dark:text-white">
            Detail Bobot & Target Penilai Peran
          </h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-700 dark:text-gray-300">
            <thead className="bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 uppercase font-semibold border-b border-gray-200 dark:border-gray-700">
              <tr>
                <th className="px-4 py-2.5">Peran Penilai</th>
                <th className="px-4 py-2.5 text-center">Bobot (%)</th>
                <th className="px-4 py-2.5 text-center">Jumlah / Target Penilai</th>
                <th className="px-4 py-2.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {Object.entries(roles).map(([rKey, rVal]) => {
                if (!rVal) return null;
                const isZero = rVal.bobot === 0 && rVal.target_penilai === 0;
                return (
                  <tr key={rKey} className={isZero ? "opacity-40" : "hover:bg-gray-50 dark:hover:bg-gray-700/30"}>
                    <td className="px-4 py-2.5 font-medium">
                      {roleLabels[rKey] || rKey}
                    </td>
                    <td className="px-4 py-2.5 text-center font-bold text-teal-600 dark:text-teal-400">
                      {rVal.bobot}%
                      {rVal.bobot_efektif !== undefined &&
                        rVal.jumlah_penilai > 0 &&
                        Number(rVal.bobot_efektif) !== Number(rVal.bobot) && (
                          <span className="block text-xs font-normal text-gray-500 dark:text-gray-400">
                            (efektif {Number(rVal.bobot_efektif).toFixed(2)}%)
                          </span>
                        )}
                    </td>
                    <td className="px-4 py-2.5 text-center font-semibold">
                      {rVal.jumlah_penilai} / {rVal.target_penilai}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <span className={`px-2 py-0.5 rounded text-sm font-semibold ${(rVal.keterangan || "").toLowerCase().includes("lengkap")
                        ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
                        : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400"
                        }`}>
                        {rVal.keterangan || "-"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Nilai Per Page (Core Values BerAKHLAK) */}
      {!isBelumMenilaiSemua && (
      <div className="space-y-3">
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-md font-bold text-gray-800 dark:text-white flex items-center gap-2">
            <i className="fas fa-layer-group text-teal-500"></i>
            Rata-rata Nilai per Core Value
          </h4>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templatePages.map((page) => {
            const count = page.questions.length;
            const pageSum = page.questions.reduce((sum, q) => {
              return sum + (parseFloat(penilaian[q.key]) || 0);
            }, 0);
            const pageAvg = count > 0 ? pageSum / count : 0;
            const isExpanded = !!expandedPages[page.key];

            return (
              <div
                key={page.key}
                className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden hover:shadow-md transition-all"
              >
                <div
                  onClick={() => togglePageExpand(page.key)}
                  className="p-4 cursor-pointer flex items-start justify-between gap-3 bg-gradient-to-r from-gray-50 to-white dark:from-gray-800 dark:to-gray-750"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold px-2 py-0.5 rounded bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
                        {page.title}
                      </span>
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 line-clamp-1">
                      {page.description}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="text-xl font-black text-teal-600 dark:text-teal-400">
                      {pageAvg.toFixed(2)}
                    </div>
                    <span className="text-sm text-gray-400 dark:text-gray-500 flex items-center justify-end gap-1">
                      Rata-rata <i className={`fas fa-chevron-down transform transition-transform duration-300 ${isExpanded ? "rotate-180" : ""}`}></i>
                    </span>
                  </div>
                </div>

                {/* Question Breakdown Accordion with Smooth Show/Hide Animation */}
                <div
                  className={`overflow-hidden transition-all duration-300 ease-in-out ${isExpanded ? "max-h-96 opacity-100 border-t border-gray-100 dark:border-gray-700" : "max-h-0 opacity-0"
                    }`}
                >
                  <div className="bg-gray-50 dark:bg-gray-700/30 p-3 space-y-2 text-sm">
                    {page.questions.map((q) => {
                      const score = parseFloat(penilaian[q.key]) || 0;
                      return (
                        <div key={q.key} className="flex items-center justify-between bg-white dark:bg-gray-800 p-2 rounded border border-gray-100 dark:border-gray-700">
                          <span className="text-gray-700 dark:text-gray-300 font-medium">
                            {q.label}
                          </span>
                          <span className="font-bold text-gray-900 dark:text-white">
                            {score.toFixed(2)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* Refleksi & Validasi (Question 22 & 23 Feedback & Question 24) */}
      {!isBelumMenilaiSemua && (Array.isArray(penilaian?.question22) || Array.isArray(penilaian?.question23)) && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 shadow-sm space-y-5">
          <h4 className="text-md font-bold text-gray-800 dark:text-white flex items-center gap-2">
            <i className="fas fa-comment-dots text-teal-500"></i>
            Catatan Refleksi & Umpan Balik Kualitatif
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Question 22: Kekuatan Utama */}
            {Array.isArray(penilaian?.question22) && penilaian.question22.length > 0 && (
              <div className="bg-emerald-50/60 dark:bg-emerald-900/10 rounded-xl p-4 border border-emerald-200 dark:border-emerald-800/40">
                <h5 className="text-sm font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 mb-3 flex items-center gap-1.5">
                  <i className="fas fa-thumbs-up"></i> Kekuatan Utama ASN
                </h5>
                <ul className="space-y-2 text-sm">
                  {penilaian.question22.map((item, i) => (
                    <li key={i} className="bg-white dark:bg-gray-800 p-2.5 rounded-lg border border-emerald-100 dark:border-emerald-900/30 text-gray-700 dark:text-gray-300 shadow-2xs flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 flex-shrink-0"></span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Question 23: Area Perbaikan */}
            {Array.isArray(penilaian?.question23) && penilaian.question23.length > 0 && (
              <div className="bg-amber-50/60 dark:bg-amber-900/10 rounded-xl p-4 border border-amber-200 dark:border-amber-800/40">
                <h5 className="text-sm font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 mb-3 flex items-center gap-1.5">
                  <i className="fas fa-lightbulb"></i> Area Spesifik Perlu Ditingkatkan
                </h5>
                <ul className="space-y-2 text-sm">
                  {penilaian.question23.map((item, i) => (
                    <li key={i} className="bg-white dark:bg-gray-800 p-2.5 rounded-lg border border-amber-100 dark:border-amber-900/30 text-gray-700 dark:text-gray-300 shadow-2xs flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 flex-shrink-0"></span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default DetailPegawai;
