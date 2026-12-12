import { useEffect, useMemo, useRef, useState } from "react";
import siMantaWave from "../assets/si-manta/si-manta-wave.jpeg";
import siMantaSmile from "../assets/si-manta/si-manta-smile.jpeg";
import siMantaCheer from "../assets/si-manta/si-manta-cheer.jpeg";
import siMantaTablet from "../assets/si-manta/si-manta-tablet.jpeg";

const FEATURE_GUIDES = [
  {
    id: "profil",
    title: "Profil Pegawai, Info Personal & Kepegawaian",
    icon: "fa-user",
    sectionKey: "profil",
    summary:
      "Menampilkan identitas utama pegawai, ringkasan Nilai Potensial dan Nilai Kinerja, serta rincian data personal dan kepegawaian.",
    details: [
      "Klik Info Personal untuk melihat data pribadi seperti tempat/tanggal lahir, kontak, dan alamat.",
      "Klik Info Kepegawaian untuk melihat pangkat/golongan, TMT, masa kerja, dan riwayat status kepegawaian.",
      "Gunakan tombol Sinkronisasi Data untuk menarik pembaruan data terbaru dari layanan kepegawaian.",
    ],
  },
  {
    id: "sinkronisasi",
    title: "Sinkronisasi Data Penilaian",
    icon: "fa-sync",
    sectionKey: "sync",
    summary:
      "Memperbarui seluruh nilai indikator dan riwayat pegawai (SKP, Jabatan, Pengembangan Kompetensi, Diklat, Sertifikasi, Pendidikan, dan Umpan Balik 360) agar skor talenta selalu terkini.",
    details: [
      "Klik tombol Sinkronisasi Data pada bagian Profil Pegawai.",
      "Jalankan sinkronisasi setelah pengajuan penilaian Anda disetujui admin agar nilai terbaru masuk ke perhitungan.",
      "Proses berjalan bertahap di latar belakang; tunggu hingga indikator progres selesai.",
    ],
  },
  {
    id: "matriks",
    title: "Matriks 9 Kotak & Rekomendasi Kuadran",
    icon: "fa-th",
    sectionKey: "kompetensi",
    summary:
      "Memetakan posisi pegawai ke dalam 9 Kotak Talenta berdasarkan sumbu X (Nilai Potensial) dan sumbu Y (Nilai Kinerja) beserta rekomendasi tindak lanjutnya.",
    details: [
      "Kotak 1–9 menunjukkan kategori kesiapan dan kinerja pegawai secara objektif.",
      "Panel Rekomendasi Kuadran memberikan arahan pengembangan atau penempatan yang sesuai dengan kotak Anda saat ini.",
    ],
  },
  {
    id: "kompetensi",
    title: "Penilaian Kompetensi (MSK) & Potensi",
    icon: "fa-chart-bar",
    sectionKey: "kompetensi",
    summary:
      "Menampilkan grafik radar perbandingan capaian Kompetensi Manajerial & Sosial Kultural (MSK) terhadap standar jabatan serta nilai Potensi Talenta.",
    details: [
      "Beralih antara tab MSK dan Potensi untuk melihat grafik radar masing-masing aspek.",
      "Jika memiliki lebih dari satu riwayat asesmen, pilih tanggal asesmen pada pemilih riwayat untuk membandingkan hasil.",
    ],
  },
  {
    id: "pengajuan_penilaian",
    title: "Ajukan Penilaian & Riwayat Pengajuan",
    icon: "fa-paper-plane",
    sectionKey: "pengajuan",
    summary:
      "Mengajukan klaim nilai tambahan pada indikator Penugasan Dalam Jabatan Nondefinitif atau Penugasan dalam Tim Kerja beserta bukti dukung.",
    details: [
      "Klik tombol Ajukan Penilaian pada bagian rincian indikator Potensial atau Kinerja.",
      "Lengkapi subindikator, instrumen, tanggal SK, masa berlaku, dan unggah dokumen bukti dukung.",
      "Pantau status persetujuan (Menunggu, Disetujui, Ditolak) di tabel Riwayat Pengajuan Penilaian di bagian bawah.",
    ],
  },
  {
    id: "konsultasi",
    title: "Konsultasi Manajemen Talenta",
    icon: "fa-comments",
    sectionKey: "konseling",
    summary:
      "Layanan konsultasi 1-on-1 dengan Konselor Manajemen Talenta yang mengampu unit kerja (Eselon II / Kantor Daerah) Anda.",
    details: [
      "Klik tombol Ajukan Konsultasi pada Profil Pegawai, Penilaian Kompetensi, atau bagian Konsultasi Manajemen Talenta.",
      "Pilih konselor unit Anda, lalu pilih tanggal dan slot waktu yang tersedia.",
      "Tuliskan keperluan konsultasi dan daftar pertanyaan yang ingin dijawab oleh konselor.",
      "Anda hanya dapat memiliki 1 pengajuan aktif sampai sesi selesai atau ditolak. Selama status masih Diajukan, pengajuan masih dapat dihapus.",
    ],
  },
  {
    id: "riwayat",
    title: "Riwayat Pegawai & Log Kotak Talenta",
    icon: "fa-history",
    sectionKey: "riwayat",
    summary:
      "Berisi 9 tab riwayat lengkap: Jabatan, SKP, Pengembangan Kompetensi, Diklat, Sertifikasi, Pendidikan, Penghargaan, Umpan Balik 360, serta Log Perubahan Kotak Talenta.",
    details: [
      "Buka tab Kotak Talenta di dalam Riwayat Pegawai untuk melihat Line Chart perkembangan skor Potensial, Kinerja, dan perpindahan kotak dari waktu ke waktu.",
      "Klik titik pada grafik atau daftar riwayat untuk memeriksa detail perubahan nilai pada setiap subaspek.",
    ],
  },
];

const TUTORIAL_ITEMS = [
  {
    id: "tut_penilaian",
    title: "Cara Ajukan Penilaian",
    icon: "fa-paper-plane",
    badge: "Interaktif",
    description: "Ajukan penilaian penugasan nondefinitif atau tim kerja lengkap dengan sorotan layar.",
    steps: [
      "Klik tombol Ajukan Penilaian pada bagian indikator Potensial atau Kinerja.",
      "Pilih subindikator, instrumen, isi tanggal SK, masa berlaku, dan unggah bukti dukung.",
      "Kirim pengajuan lalu pantau statusnya di Riwayat Pengajuan Penilaian. Jika disetujui admin, lakukan Sinkronisasi Data.",
    ],
    actionLabel: "Mulai Tutorial Sorotan Layar",
    actionType: "start_penilaian_tutorial",
  },
  {
    id: "tut_konsultasi",
    title: "Cara Ajukan Konsultasi",
    icon: "fa-comments",
    badge: "Interaktif",
    description: "Panduan sorotan layar untuk memilih jadwal konselor, mengisi keperluan, dan menulis pertanyaan.",
    steps: [
      "Klik tombol Ajukan Konsultasi di Profil Pegawai, Penilaian Kompetensi, atau bagian Konsultasi Manajemen Talenta.",
      "Pilih konselor yang mengampu unit kerja Anda, lalu pilih tanggal dan slot jam yang tersedia.",
      "Isi keperluan konsultasi, tambahkan pertanyaan, lalu kirim pengajuan dan pantau jawaban serta rekaman di bagian Konsultasi.",
    ],
    actionLabel: "Mulai Tutorial Sorotan Layar",
    actionType: "start_konsultasi_tutorial",
  },
  {
    id: "tut_sync",
    title: "Cara Sinkronisasi Data",
    icon: "fa-sync",
    badge: "3 Langkah",
    description: "Perbarui nilai SKP, diklat, jabatan, dan hasil pengajuan yang sudah disetujui.",
    steps: [
      "Buka bagian Profil Pegawai di bagian atas halaman.",
      "Klik tombol ungu bertuliskan Sinkronisasi Data.",
      "Tunggu hingga proses sinkronisasi selesai; Nilai Potensial, Nilai Kinerja, dan Kotak Talenta akan otomatis diperbarui.",
    ],
    actionLabel: "Arahkan ke Tombol Sinkronisasi",
    actionType: "scroll_sync",
  },
  {
    id: "tut_kotak_log",
    title: "Cara Cek Log Perubahan Kotak Talenta",
    icon: "fa-chart-line",
    badge: "3 Langkah",
    description: "Pantau grafik perkembangan skor dan detail perubahan per subaspek.",
    steps: [
      "Gulir ke bagian Riwayat Pegawai di bagian bawah halaman.",
      "Pilih tab Kotak Talenta untuk melihat grafik Line Chart (Skor Potensial & Kinerja atau Posisi Kotak 1–9).",
      "Klik titik pada grafik atau pilih catatan di daftar sebelah kiri untuk melihat perubahan nilai per subaspek.",
    ],
    actionLabel: "Lihat Riwayat Pegawai",
    actionType: "scroll_riwayat",
  },
];

const QNA_ITEMS = [
  {
    id: "q_sync",
    question: "Kapan saya harus menekan tombol Sinkronisasi Data?",
    keywords: ["sinkronisasi", "sync", "update", "nilai tidak berubah", "skp", "diklat", "terbaru"],
    answer:
      "Gunakan Sinkronisasi Data setiap kali Anda merasa ada data kepegawaian baru (SKP, riwayat jabatan, diklat, sertifikasi, pendidikan, atau umpan balik 360) atau tepat setelah pengajuan penilaian Anda disetujui oleh admin agar skor Potensial & Kinerja diperbarui.",
    relatedAction: { label: "Arahkan ke Sinkronisasi Data", type: "scroll_sync" },
  },
  {
    id: "q_ajukan_penilaian",
    question: "Indikator apa saja yang bisa diajukan lewat Ajukan Penilaian?",
    keywords: ["ajukan penilaian", "penilaian", "nondefinitif", "tim kerja", "bukti dukung", "sk"],
    answer:
      "Fitur Ajukan Penilaian digunakan khusus untuk indikator Penugasan Dalam Jabatan Nondefinitif dan Penugasan dalam Tim Kerja. Anda perlu memilih subindikator, instrumen, mengisi tanggal SK, masa berlaku, dan melampirkan dokumen bukti dukung.",
    relatedAction: { label: "Mulai Tutorial Ajukan Penilaian", type: "start_penilaian_tutorial" },
  },
  {
    id: "q_konsultasi_limit",
    question: "Kenapa tombol Ajukan Konsultasi tidak aktif / tertulis 'Konseling Sedang Berjalan'?",
    keywords: ["konsultasi", "konseling", "tidak bisa", "aktif", "sedang berjalan", "hapus", "batal"],
    answer:
      "Setiap pegawai hanya dapat memiliki 1 pengajuan konsultasi yang aktif (berstatus Diajukan atau Diterima). Anda bisa mengajukan lagi setelah konseling tersebut berstatus Selesai, Ditolak, atau Dibatalkan. Jika statusnya masih Diajukan, Anda dapat menghapusnya lewat tombol Hapus Pengajuan.",
    relatedAction: { label: "Mulai Tutorial Ajukan Konsultasi", type: "start_konsultasi_tutorial" },
  },
  {
    id: "q_jadwal_kosong",
    question: "Mengapa tidak ada jadwal konselor yang muncul saat ingin mengajukan konsultasi?",
    keywords: ["jadwal", "kosong", "slot", "konselor", "tidak ada", "unit kerja"],
    answer:
      "Jadwal hanya muncul apabila konselor yang mengampu unit Eselon II / Kantor Daerah Anda sudah menetapkan jam ketersediaan mingguan dan tidak sedang menandai tanggal tersebut sebagai tidak tersedia (atau semua slot sudah dipesan pegawai lain).",
    relatedAction: { label: "Lihat Bagian Konsultasi", type: "scroll_konseling" },
  },
  {
    id: "q_rekaman",
    question: "Di mana saya bisa melihat jawaban pertanyaan dan rekaman hasil konsultasi?",
    keywords: ["rekaman", "video", "jawaban", "pertanyaan", "konselor", "link"],
    answer:
      "Pada bagian Konsultasi Manajemen Talenta di halaman Detail Pegawai, setiap riwayat pengajuan akan menampilkan jawaban tertulis dari konselor di bawah masing-masing pertanyaan, catatan konselor, serta tautan atau pemutar video rekaman jika konselor telah melampirkannya.",
    relatedAction: { label: "Lihat Bagian Konsultasi", type: "scroll_konseling" },
  },
  {
    id: "q_kotak",
    question: "Bagaimana cara melihat riwayat perpindahan Kotak Talenta saya?",
    keywords: ["kotak", "talenta", "log", "perubahan", "line chart", "grafik", "subaspek"],
    answer:
      "Buka bagian Riwayat Pegawai di bawah, lalu klik tab Kotak Talenta. Di sana tersedia Line Chart perkembangan Nilai Potensial, Nilai Kinerja, dan Posisi Kotak (1–9), lengkap dengan detail perubahan per subaspek.",
    relatedAction: { label: "Buka Riwayat Pegawai", type: "scroll_riwayat" },
  },
  {
    id: "q_radar",
    question: "Apa fungsi grafik Radar Penilaian Kompetensi (MSK) dan Potensi?",
    keywords: ["radar", "msk", "kompetensi", "potensi", "standar", "asesmen"],
    answer:
      "Grafik Radar MSK membandingkan capaian kompetensi manajerial & sosial kultural Anda terhadap standar jabatan yang dipersyaratkan sehingga terlihat area kekuatan maupun kesenjangan (gap) kompetensi. Anda juga bisa memilih riwayat asesmen jika terdapat lebih dari satu hasil asesmen.",
    relatedAction: { label: "Lihat Penilaian Kompetensi", type: "scroll_kompetensi" },
  },
];

const QUICK_PROMPTS = [
  "Cara sinkronisasi data?",
  "Cara ajukan penilaian?",
  "Kenapa tidak bisa ajukan konsultasi?",
  "Cara lihat log kotak talenta?",
];

const DetailPegawaiAssistant = ({
  pegawaiName = "",
  nilaiPotensial = null,
  nilaiKinerja = null,
  onStartPenilaianTutorial,
  onStartKonsultasiTutorial,
  onOpenKonsultasi,
  onScrollToSection,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("qna"); // 'qna' | 'tutorial' | 'fitur'
  const [selectedTutorialId, setSelectedTutorialId] = useState(null);
  const [expandedFeatureId, setExpandedFeatureId] = useState("profil");
  const [featureSearch, setFeatureSearch] = useState("");

  // Chat / QnA state
  const [chatInput, setChatInput] = useState("");
  const [lastUserMsgId, setLastUserMsgId] = useState(null);
  const [messages, setMessages] = useState(() => [
    {
      id: "welcome",
      sender: "bot",
      text: `Halo${pegawaiName ? `, ${pegawaiName}` : ""}! Saya MANTA, asisten virtual Anda di aplikasi SIMAnTAP. Tanyakan apa saja tentang fitur, minta tutorial langkah demi langkah, atau pilih topik QnA di bawah.`,
      action: null,
    },
  ]);

  const lastUserMsgRef = useRef(null);

  // Auto-scroll right to the submitted/selected user question so question + reply are in view
  useEffect(() => {
    if (!isOpen || activeTab !== "qna" || !lastUserMsgId) return;
    const timer = setTimeout(() => {
      lastUserMsgRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 60);
    return () => clearTimeout(timer);
  }, [messages, lastUserMsgId, isOpen, activeTab]);

  const headerMascot = useMemo(() => {
    if (activeTab === "tutorial") return siMantaCheer;
    if (activeTab === "fitur") return siMantaTablet;
    return siMantaWave;
  }, [activeTab]);

  const handleAction = (actionType) => {
    if (!actionType) return;
    if (actionType === "start_penilaian_tutorial") {
      setIsOpen(false);
      onStartPenilaianTutorial?.();
      return;
    }
    if (actionType === "start_konsultasi_tutorial") {
      setIsOpen(false);
      onStartKonsultasiTutorial?.();
      return;
    }
    if (actionType === "open_konsultasi") {
      setIsOpen(false);
      onOpenKonsultasi?.();
      return;
    }
    const map = {
      scroll_sync: "sync",
      scroll_profil: "profil",
      scroll_kompetensi: "kompetensi",
      scroll_pengajuan: "pengajuan",
      scroll_konseling: "konseling",
      scroll_riwayat: "riwayat",
    };
    const key = map[actionType] || actionType;
    onScrollToSection?.(key);
  };

  const findBestAnswer = (queryText) => {
    const q = queryText.toLowerCase().trim();

    if (
      (q.includes("nilai saya") || q.includes("skor saya") || q.includes("berapa nilai")) &&
      (nilaiPotensial !== null || nilaiKinerja !== null)
    ) {
      return {
        text: `Saat ini Nilai Potensial Anda tercatat sebesar ${
          nilaiPotensial !== null ? Number(nilaiPotensial).toFixed(2) : "-"
        } dan Nilai Kinerja sebesar ${
          nilaiKinerja !== null ? Number(nilaiKinerja).toFixed(2) : "-"
        }. Anda dapat memantau rincian indikator maupun riwayat perubahannya pada bagian Penilaian dan tab Kotak Talenta di Riwayat Pegawai.`,
        action: { label: "Lihat Riwayat Kotak Talenta", type: "scroll_riwayat" },
      };
    }

    let bestItem = null;
    let bestScore = 0;

    for (const item of QNA_ITEMS) {
      let score = 0;
      for (const kw of item.keywords) {
        if (q.includes(kw)) {
          score += kw.split(" ").length * 2;
        }
      }
      const qWords = q.split(/\s+/).filter((w) => w.length > 2);
      for (const w of qWords) {
        if (item.question.toLowerCase().includes(w)) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        bestItem = item;
      }
    }

    if (bestItem && bestScore > 0) {
      return {
        text: bestItem.answer,
        action: bestItem.relatedAction || null,
      };
    }

    for (const feat of FEATURE_GUIDES) {
      if (q.includes(feat.title.toLowerCase().split(" ")[0])) {
        return {
          text: `${feat.title}: ${feat.summary} ${feat.details[0] || ""}`,
          action: { label: `Lihat ${feat.title}`, type: feat.sectionKey },
        };
      }
    }

    return {
      text: "Si MANTA siap membantu Anda mengenai Sinkronisasi Data, Ajukan Penilaian, Konsultasi Manajemen Talenta, Matriks 9 Kotak, Grafik Radar MSK/Potensi, maupun Log Perubahan Kotak Talenta. Coba pilih topik di tab Tutorial atau Panduan Fitur.",
      action: null,
    };
  };

  const handleSendQuestion = (textToSend) => {
    const clean = (textToSend ?? chatInput).trim();
    if (!clean) return;

    const uId = `u-${Date.now()}`;
    const userMsg = {
      id: uId,
      sender: "user",
      text: clean,
    };

    const reply = findBestAnswer(clean);
    const botMsg = {
      id: `b-${Date.now() + 1}`,
      sender: "bot",
      text: reply.text,
      action: reply.action,
    };

    setLastUserMsgId(uId);
    setMessages((prev) => [...prev, userMsg, botMsg]);
    if (textToSend === undefined) {
      setChatInput("");
    }
  };

  const filteredFeatures = useMemo(() => {
    const q = featureSearch.trim().toLowerCase();
    if (!q) return FEATURE_GUIDES;
    return FEATURE_GUIDES.filter(
      (f) =>
        f.title.toLowerCase().includes(q) ||
        f.summary.toLowerCase().includes(q) ||
        f.details.some((d) => d.toLowerCase().includes(q))
    );
  }, [featureSearch]);

  const activeTutorial = useMemo(
    () => TUTORIAL_ITEMS.find((t) => t.id === selectedTutorialId) || null,
    [selectedTutorialId]
  );

  return (
    <>
      {/* Floating Launcher Button with Mascot & Animations */}
      <div className="fixed bottom-6 right-5 sm:right-6 z-40">
        {!isOpen && (
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-teal-500/40 animate-manta-ring pointer-events-none"
          />
        )}
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          aria-label="Buka Asisten Si MANTA"
          className={`relative group inline-flex items-center gap-2.5 pl-2 pr-4 py-2 rounded-full bg-teal-600 hover:bg-teal-700 text-white shadow-xl hover:shadow-2xl transition-all duration-300 cursor-pointer border border-teal-400/40 hover:scale-105 ${
            !isOpen ? "animate-manta-float" : ""
          }`}
        >
          <span className="w-10 h-10 rounded-full overflow-hidden border-2 border-white/80 bg-[#7da7df] flex-shrink-0 shadow-sm group-hover:rotate-6 transition-transform duration-300">
            <img
              src={isOpen ? siMantaSmile : siMantaWave}
              alt="Si MANTA"
              className="w-full h-full object-cover"
            />
          </span>
          <span className="text-sm font-bold tracking-wide hidden sm:inline">
            {isOpen ? "Tutup MANTA" : "Tanya MANTA"}
          </span>
        </button>
      </div>

      {/* Floating Assistant Panel */}
      {isOpen && (
        <div className="fixed bottom-24 right-4 sm:right-6 z-40 w-[calc(100vw-2rem)] sm:w-[440px] h-[610px] max-h-[calc(100vh-7.5rem)] bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 flex flex-col overflow-hidden animate-manta-panel">
          {/* Header */}
          <div className="px-5 py-3.5 border-b border-gray-200 dark:border-gray-700 bg-gray-50/90 dark:bg-gray-900/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl overflow-hidden border-2 border-blue-200 dark:border-blue-800 bg-[#7da7df] flex-shrink-0 shadow-sm animate-manta-float">
                <img
                  src={headerMascot}
                  alt="Maskot Si MANTA"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-gray-900 dark:text-white leading-tight">
                    Si MANTA
                  </h3>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Online
                  </span>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Asisten Virtual Aplikasi SIMAnTAP
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-2 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer transition-colors"
              title="Tutup"
            >
              <i className="fas fa-times" />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="px-4 pt-3 pb-2 border-b border-gray-200 dark:border-gray-700 flex gap-1.5 bg-white dark:bg-gray-800">
            {[
              { key: "qna", label: "QnA & Tanya", icon: "fa-comments" },
              { key: "tutorial", label: "Tutorial", icon: "fa-route" },
              { key: "fitur", label: "Panduan Fitur", icon: "fa-book-open" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`flex-1 py-2 px-2.5 rounded-lg text-sm font-semibold transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5 ${
                  activeTab === tab.key
                    ? "bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 shadow-xs"
                    : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700/50"
                }`}
              >
                <i className={`fas ${tab.icon} text-sm`} />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Tab Body */}
          {activeTab === "qna" && (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-sm">
                {/* Chat Messages */}
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    ref={msg.id === lastUserMsgId ? lastUserMsgRef : null}
                    className={`flex items-end gap-2 animate-manta-msg scroll-mt-3 ${
                      msg.sender === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    {msg.sender === "bot" && (
                      <img
                        src={siMantaSmile}
                        alt="Si MANTA"
                        className="w-7 h-7 rounded-full object-cover border border-blue-200 dark:border-blue-800 flex-shrink-0"
                      />
                    )}
                    <div
                      className={`max-w-[84%] rounded-2xl px-4 py-3 space-y-2 ${
                        msg.sender === "user"
                          ? "bg-teal-600 text-white rounded-br-sm shadow-xs"
                          : "bg-gray-100 dark:bg-gray-700/70 text-gray-800 dark:text-gray-100 rounded-bl-sm"
                      }`}
                    >
                      <p className="leading-relaxed">{msg.text}</p>
                      {msg.action && (
                        <button
                          type="button"
                          onClick={() => handleAction(msg.action.type)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer"
                        >
                          <i className="fas fa-arrow-right text-sm" />
                          <span>{msg.action.label}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {/* Quick Prompts */}
                <div className="pt-2">
                  <div className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-2">
                    Pertanyaan yang sering diajukan:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => handleSendQuestion(prompt)}
                        className="px-3 py-1.5 rounded-full text-sm font-medium bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 hover:-translate-y-0.5 transition-all cursor-pointer text-left"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* All QnA List */}
                <div className="pt-2 border-t border-gray-200 dark:border-gray-700 space-y-2">
                  <div className="text-sm font-semibold text-gray-500 dark:text-gray-400">
                    Semua Topik QnA:
                  </div>
                  {QNA_ITEMS.map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => handleSendQuestion(q.question)}
                      className="w-full text-left p-2.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:border-[#3085d6] hover:bg-blue-50/40 dark:hover:bg-blue-900/20 text-sm text-gray-700 dark:text-gray-200 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span>{q.question}</span>
                      <i className="fas fa-chevron-right text-gray-400 flex-shrink-0" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Input Box */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendQuestion();
                }}
                className="p-3 border-t border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Tanya Si MANTA..."
                  className="flex-1 px-3.5 py-2 text-sm rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer flex-shrink-0 transition-transform active:scale-95"
                >
                  Kirim
                </button>
              </form>
            </>
          )}

          {activeTab === "tutorial" && (
            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-sm">
              {activeTutorial ? (
                <div className="space-y-4 animate-manta-msg">
                  <button
                    type="button"
                    onClick={() => setSelectedTutorialId(null)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3085d6] dark:text-blue-300 hover:underline cursor-pointer"
                  >
                    <i className="fas fa-arrow-left" />
                    <span>Kembali ke Daftar Tutorial</span>
                  </button>

                  <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 space-y-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 flex items-center justify-center">
                        <i className={`fas ${activeTutorial.icon}`} />
                      </div>
                      <div>
                        <h4 className="text-base font-bold text-gray-900 dark:text-white">
                          {activeTutorial.title}
                        </h4>
                        <span className="text-sm text-gray-500 dark:text-gray-400">
                          {activeTutorial.badge}
                        </span>
                      </div>
                    </div>

                    <ol className="space-y-2.5 pt-1">
                      {activeTutorial.steps.map((stepText, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="w-6 h-6 rounded-full bg-teal-600 text-white text-sm font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <span className="text-gray-700 dark:text-gray-200 leading-relaxed">
                            {stepText}
                          </span>
                        </li>
                      ))}
                    </ol>

                    <button
                      type="button"
                      onClick={() => handleAction(activeTutorial.actionType)}
                      className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer"
                    >
                      <i className="fas fa-play-circle" />
                      <span>{activeTutorial.actionLabel}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-sm text-gray-600 dark:text-gray-300">
                    Pilih tutorial di bawah untuk melihat panduan langkah demi langkah atau langsung menjalankan sorotan interaktif:
                  </p>
                  {TUTORIAL_ITEMS.map((tut) => (
                    <button
                      key={tut.id}
                      type="button"
                      onClick={() => setSelectedTutorialId(tut.id)}
                      className="w-full text-left p-4 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-[#3085d6] hover:bg-blue-50/40 dark:hover:bg-blue-900/20 hover:-translate-y-0.5 transition-all cursor-pointer space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 flex items-center justify-center">
                            <i className={`fas ${tut.icon}`} />
                          </span>
                          <span className="text-sm font-bold text-gray-900 dark:text-white">
                            {tut.title}
                          </span>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200">
                          {tut.badge}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-400 pl-10">
                        {tut.description}
                      </p>
                    </button>
                  ))}
                </>
              )}
            </div>
          )}

          {activeTab === "fitur" && (
            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-sm">
              <div className="relative">
                <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                <input
                  type="text"
                  value={featureSearch}
                  onChange={(e) => setFeatureSearch(e.target.value)}
                  placeholder="Cari penjelasan fitur..."
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>

              {filteredFeatures.map((feat) => {
                const expanded = expandedFeatureId === feat.id;
                return (
                  <div
                    key={feat.id}
                    className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedFeatureId(expanded ? null : feat.id)
                      }
                      className="w-full text-left p-3.5 bg-gray-50/70 dark:bg-gray-900/40 hover:bg-gray-100/70 dark:hover:bg-gray-700/40 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 flex items-center justify-center flex-shrink-0">
                          <i className={`fas ${feat.icon}`} />
                        </span>
                        <span className="font-semibold text-gray-900 dark:text-white">
                          {feat.title}
                        </span>
                      </div>
                      <i
                        className={`fas fa-chevron-${
                          expanded ? "up" : "down"
                        } text-gray-400`}
                      />
                    </button>

                    {expanded && (
                      <div className="p-4 space-y-3 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 animate-manta-msg">
                        <p className="text-gray-700 dark:text-gray-200 leading-relaxed">
                          {feat.summary}
                        </p>
                        <ul className="space-y-1.5 list-disc pl-5 text-gray-600 dark:text-gray-300">
                          {feat.details.map((d, idx) => (
                            <li key={idx}>{d}</li>
                          ))}
                        </ul>
                        <button
                          type="button"
                          onClick={() => handleAction(feat.sectionKey)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer"
                        >
                          <i className="fas fa-location-arrow" />
                          <span>Lompat ke Bagian Ini</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </>
  );
};

export default DetailPegawaiAssistant;
