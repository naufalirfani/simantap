export const BAGIAN_2_ATRIBUT = [
  { no: 1, atribut: "Kemampuan Intelektual" },
  { no: 2, atribut: "Berpikir Kritis & Strategis" },
  { no: 3, atribut: "Problem Solving" },
  { no: 4, atribut: "Growth Mindset" },
  { no: 5, atribut: "Motivasi & Komitmen (Grit)" },
  { no: 6, atribut: "Kesadaran Diri (Self-Awareness)" },
  { no: 7, atribut: "Kecerdasan Emosional (EQ)" },
  { no: 8, atribut: "Kemampuan Interpersonal" },
];

export const BAGIAN_3_DOMAIN = [
  { no: 1, domain: "Integritas" },
  { no: 2, domain: "Kerjasama" },
  { no: 3, domain: "Komunikasi" },
  { no: 4, domain: "Orientasi pada Hasil" },
  { no: 5, domain: "Pelayanan Publik" },
  { no: 6, domain: "Pengembangan Diri & Orang Lain" },
  { no: 7, domain: "Mengelola Perubahan" },
  { no: 8, domain: "Pengambilan Keputusan" },
  { no: 9, domain: "Perekat Bangsa (Sosial Kultural)" },
];

export const PANDUAN_JPM = [
  {
    rentang: ">= 90%",
    kategori: "OPTIMAL",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
    definisi:
      "Kompetensi pegawai memenuhi atau melebihi standar level jabatan target. Pegawai direkomendasikan untuk pengayaan tugas (Job Enrichment), pelibatan dalam proyek strategis instansi, atau dipersiapkan sebagai calon suksesor (Talent Pool / Successor) dan mentor bagi pegawai lain.",
  },
  {
    rentang: "78% - 89%",
    kategori: "CUKUP OPTIMAL",
    badgeClass: "bg-blue-50 text-[#3085d6] border-blue-200 dark:bg-blue-900 dark:text-blue-200 dark:border-blue-800",
    definisi:
      "Kompetensi pegawai memenuhi sebagian besar standar jabatan, namun terdapat gap minor (-1 level) pada 1 hingga 3 domain kompetensi. Pegawai memerlukan intervensi pengembangan terarah melalui kombinasi penugasan khusus (70%), mentoring/coaching (20%), dan pelatihan teknis singkat (10%).",
  },
  {
    rentang: "< 78%",
    kategori: "KURANG OPTIMAL",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
    definisi:
      "Kompetensi pegawai berada di bawah standar jabatan dengan gap signifikan (>= -2 level pada beberapa domain atau gap pada kompetensi inti). Pegawai memerlukan program pembinaan intensif (Remedial Program), pelatihan formal mandatory, bimbingan teknis khusus, dan evaluasi kesesuaian penempatan jabatan (reassessment).",
  },
];

export const KAMUS_INTERVENSI_10_20_70 = [
  {
    pilar: "Experiential Learning (On-the-Job / Assignment)",
    proporsi: "70%",
    kegiatan: [
      "Penugasan sebagai Ketua/Anggota Tim Kerja Ad-Hoc penyusunan regulasi, SOP, atau kajian teknis di lingkungan Setjen DPD RI.",
      "Pelibatan aktif dalam proyek cross-functional lintas biro (misal: Satgas Reformasi Birokrasi, Tim Manajemen Talenta, atau Proyek Digitalisasi Layanan).",
      "Rotasi internal sementara (Internal Secondment) antar bagian/biro untuk memperluas wawasan proses bisnis.",
      "Job Enrichment / Job Enlargement: Penambahan tanggung jawab analitis yang lebih kompleks pada jabatan saat ini.",
      "Penunjukan sebagai Pelaksana Tugas (Plt.) atau Koordinator Sub-Tim Kerja dalam kegiatan keparlemenan/persidangan.",
    ],
    output: "SK Tim Kerja, Laporan Kinerja Proyek, Portofolio Hasil Kerja (Draf Kebijakan/SOP/Kajian), Bukti Penugasan Resmi.",
  },
  {
    pilar: "Social Learning (Relational / Coaching)",
    proporsi: "20%",
    kegiatan: [
      "Executive Mentoring berkala bersama Pejabat Pimpinan Tinggi Pratama (Kepala Biro) atau Pejabat Administrator (Kepala Bagian).",
      "Coaching intensif bersama Atasan Langsung atau Analis SDM Aparatur Ahli Madya/Utama terkait pemecahan masalah kerja.",
      "Peer Mentoring / Shadowing dengan rekan kerja berkinerja tinggi (High Performer) pada bidang spesifik.",
      "Keikutsertaan aktif dalam Forum Group Discussion (FGD), Komunitas Praktisi (Community of Practice / CoP) SDM Aparatur.",
      "Kegiatan Benchmarking / Studi Banding ke instansi pembina (BKN, KemenPANRB, atau Setjen DPR RI/MPR RI).",
    ],
    output: "Logbook Mentoring & Coaching, Catatan Feedback Atasan, Laporan Hasil FGD/Studi Banding, Rencana Tindak Lanjut (RTL).",
  },
  {
    pilar: "Formal Learning (Educational / Training)",
    proporsi: "10%",
    kegiatan: [
      "Diklat Klasikal / Pelatihan Teknis Fungsional Analis SDM Aparatur (Kerjasama dengan Pusdiklat / BPSDM).",
      "Bimbingan Teknis (Bimtek) dan Workshop intensif terkait penerapan PermenPANRB No. 38/2017, Manajemen Talenta, dan SIASN.",
      "Seminar Nasional, Konferensi Kebijakan Publik, atau Simposium Manajemen SDM Sektor Publik.",
      "Pelatihan E-Learning / MOOC mandiri (Smart ASN, Swajar LAN, Coursera, LinkedIn Learning, dsb.).",
      "Program Sertifikasi Kompetensi Profesi SDM (LSP Terakreditasi BNSP/BKN) atau program Tugas Belajar / Izin Belajar lanjutan.",
    ],
    output: "Sertifikat / STTPP, Laporan Pelaksanaan Pelatihan, Action Plan Pasca-Pelatihan, Transkrip Nilai / Ijazah.",
  },
];

export const getKategoriFitPotensi = (skor) => {
  const n = Number(skor);
  if (!n || Number.isNaN(n)) return "-";
  if (n >= 4) return "Tinggi";
  if (n === 3) return "Menengah";
  return "Rendah";
};

export const computePotensiStats = (rows = []) => {
  const total = rows.reduce((sum, r) => sum + (Number(r.skor) || 0), 0);
  const maks = rows.length * 5 || 40;
  let indeks = "LOW FIT (Rendah)";
  if (total >= 32) indeks = "TIGHT FIT (Tinggi)";
  else if (total >= 24) indeks = "MODERATE FIT (Menengah)";
  return { total, maks, indeks };
};

export const getKategoriJpmRow = (gap) => {
  if (gap >= 0) return "Optimal";
  if (gap === -1) return "Cukup";
  return "Kurang";
};

export const computeKompetensiStats = (rows = []) => {
  const totalStandar = rows.reduce((s, r) => s + (Number(r.standar_level) || 0), 0);
  const totalCapaian = rows.reduce((s, r) => s + (Number(r.capaian_aktual) || 0), 0);
  const totalGap = totalCapaian - totalStandar;
  const totalJpm = totalStandar > 0 ? (totalCapaian / totalStandar) * 100 : 0;
  let kategori = "KURANG OPTIMAL (<78%)";
  if (totalJpm >= 90) kategori = "OPTIMAL (>=90%)";
  else if (totalJpm >= 78) kategori = "CUKUP OPTIMAL (78%-89%)";

  const enrichedRows = rows.map((r) => {
    const std = Number(r.standar_level) || 0;
    const cap = Number(r.capaian_aktual) || 0;
    const gap = cap - std;
    const jpm = std > 0 ? (cap / std) * 100 : 0;
    return {
      ...r,
      standar_level: std,
      capaian_aktual: cap,
      selisih_gap: gap,
      jpm_persen: jpm,
      kategori_jpm: getKategoriJpmRow(gap),
    };
  });

  return {
    rows: enrichedRows,
    totalStandar,
    totalCapaian,
    totalGap,
    totalJpm,
    kategori,
  };
};

export const formatTanggalIndoLong = (dateStr) => {
  if (!dateStr) {
    return new Date().toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }
  const d = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

export const createInitialDiagnosaData = (
  konseling,
  konselorPegawai = null,
  pegawaiAsesmen = null
) => {
  const existing = konseling?.formulir_diagnosa;
  const pegawai = konseling?.pegawai || {};
  const konselor = konselorPegawai || konseling?.konselor?.pegawai || {};
  const todayIso = new Date().toISOString().split("T")[0];

  const defaultBagian1 = {
    nama_pegawai: pegawai.name || "",
    nip_golongan: [pegawai.nip, pegawai.golongan].filter(Boolean).join(" / "),
    jabatan_saat_ini: pegawai.jabatan_name || "",
    unit_kerja: konseling?.unit_kerja || pegawai.unit_organisasi_name || "",
    standar_level_target:
      pegawaiAsesmen?.standar_level_target ||
      (pegawai.jabatan_name ? `Level 3 (${pegawai.jabatan_name})` : "Level 3"),
    asal_instrumen: "BKN",
    tanggal_asesmen: konseling?.tanggal || todayIso,
    periode_idp: `April - Desember ${new Date().getFullYear()} (Siklus 1 Tahun)`,
    status_keselarasan: "Selaras (Fit)",
  };

  const potensiSnapshot = Array.isArray(pegawaiAsesmen?.potensi)
    ? pegawaiAsesmen.potensi
    : [];
  const kompetensiSnapshot = Array.isArray(pegawaiAsesmen?.kompetensi)
    ? pegawaiAsesmen.kompetensi
    : [];

  const defaultBagian2 = BAGIAN_2_ATRIBUT.map((item, idx) => ({
    no: item.no,
    atribut: item.atribut,
    skor: potensiSnapshot[idx]?.skor ?? 0,
    catatan_klinis: "",
  }));

  const defaultBagian3 = BAGIAN_3_DOMAIN.map((item, idx) => ({
    no: item.no,
    domain: item.domain,
    standar_level: kompetensiSnapshot[idx]?.standar_level ?? 0,
    capaian_aktual: kompetensiSnapshot[idx]?.capaian_aktual ?? 0,
    bukti_perilaku: "",
  }));

  const defaultBagian4 = {
    jpm_literasi_digital: "",
    kode_riasec: "",
    analisis_vokasional: "",
  };

  const defaultBagian5 = {
    kekuatan_utama: "",
    area_gap_prioritas: "",
    akar_masalah: "",
    pilar_70: "",
    pilar_20: "",
    pilar_10: "",
  };

  const defaultPengesahan = {
    tempat: "Jakarta",
    tanggal: todayIso,
    jabatan_penandatangan: "Analis SDM Aparatur / Asesor SDM",
    nama_penandatangan: konselor.name || "",
    nip_penandatangan: konselor.nip || "",
    jabatan_fungsional: konselor.jabatan_name || "Analis SDM Aparatur",
    ttd_type: "draw",
    ttd_position: { x: 0, y: 0, scale: 100 },
  };

  if (!existing) {
    return {
      bagian1: defaultBagian1,
      bagian2: defaultBagian2,
      bagian3: defaultBagian3,
      bagian4: defaultBagian4,
      bagian5: defaultBagian5,
      pengesahan: defaultPengesahan,
    };
  }

  const mergedBagian2 = (
    Array.isArray(existing.bagian2) && existing.bagian2.length === 8
      ? existing.bagian2
      : defaultBagian2
  ).map((row, idx) => ({
    ...row,
    skor: potensiSnapshot[idx]?.skor ?? row.skor ?? 0,
  }));

  const mergedBagian3 = (
    Array.isArray(existing.bagian3) && existing.bagian3.length === 9
      ? existing.bagian3
      : defaultBagian3
  ).map((row, idx) => ({
    ...row,
    standar_level: kompetensiSnapshot[idx]?.standar_level ?? row.standar_level ?? 0,
    capaian_aktual: kompetensiSnapshot[idx]?.capaian_aktual ?? row.capaian_aktual ?? 0,
  }));

  return {
    bagian1: { ...defaultBagian1, ...(existing.bagian1 || {}) },
    bagian2: mergedBagian2,
    bagian3: mergedBagian3,
    bagian4: { ...defaultBagian4, ...(existing.bagian4 || {}) },
    bagian5: { ...defaultBagian5, ...(existing.bagian5 || {}) },
    pengesahan: {
      ...defaultPengesahan,
      ...(existing.pengesahan || {}),
      ttd_position: {
        ...defaultPengesahan.ttd_position,
        ...(existing.pengesahan?.ttd_position || {}),
      },
    },
  };
};
