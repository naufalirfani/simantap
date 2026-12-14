import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  computeKompetensiStats,
  computePotensiStats,
  formatTanggalIndoLong,
  getKategoriFitPotensi,
} from "./diagnosaTemplate";

const NAVY = [31, 78, 120]; // #1F4E78
const ROYAL = [59, 89, 152]; // #3B5998
const SUMMARY_BG = [217, 225, 242]; // #D9E1F2
const ALT_BG = [242, 245, 249]; // #F2F5F9
const BORDER_GRAY = [203, 213, 225];

const loadImageDimensions = (dataUrl) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || 300,
        height: img.naturalHeight || 120,
      });
    };
    img.onerror = () => resolve({ width: 300, height: 120 });
    img.src = dataUrl;
  });

const sectionBanner = (doc, title, startY) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = startY;
  if (y > 268) {
    doc.addPage();
    y = 14;
  }
  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12 },
    body: [[title]],
    theme: "plain",
    styles: {
      fillColor: ROYAL,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8.5,
      cellPadding: { top: 2.2, right: 3, bottom: 2.2, left: 3 },
    },
    tableWidth: pageWidth - 24,
  });
  return doc.lastAutoTable.finalY + 1.5;
};

export const generateFormulirDiagnosaPdf = async ({
  konseling,
  formulir,
  ttdDataUrl = null,
}) => {
  if (!formulir) {
    throw new Error("Data formulir diagnosa belum tersedia.");
  }

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - 24;

  const b1 = formulir.bagian1 || {};
  const b2 = formulir.bagian2 || [];
  const b3 = formulir.bagian3 || [];
  const b4 = formulir.bagian4 || {};
  const b5 = formulir.bagian5 || {};
  const pengesahan = formulir.pengesahan || {};

  const potensiStats = computePotensiStats(b2);
  const kompetensiStats = computeKompetensiStats(b3);

  // Header Banner
  autoTable(doc, {
    startY: 12,
    margin: { left: 12, right: 12 },
    body: [
      [
        {
          content: "FORMULIR DIAGNOSA AWAL KONSULTAN SDMA SETJEN DPD RI",
          styles: {
            fillColor: NAVY,
            textColor: [255, 255, 255],
            fontStyle: "bold",
            fontSize: 11,
            halign: "center",
            cellPadding: { top: 3.5, bottom: 2.5, left: 3, right: 3 },
          },
        },
      ],
      [
        {
          content:
            "Pemetaan Potensi, Matriks Gap Kompetensi, dan Draf Intervensi Pengembangan Individu (IDP)",
          styles: {
            fillColor: ROYAL,
            textColor: [255, 255, 255],
            fontStyle: "italic",
            fontSize: 8.5,
            halign: "center",
            cellPadding: { top: 2, bottom: 2.5, left: 3, right: 3 },
          },
        },
      ],
    ],
    theme: "plain",
    tableWidth: contentWidth,
  });

  let y = doc.lastAutoTable.finalY + 4;

  // BAGIAN I
  y = sectionBanner(
    doc,
    "BAGIAN I: PROFIL DEMOGRAFI DAN TARGET JABATAN PEGAWAI",
    y
  );

  const instrumenLabel =
    b1.asal_instrumen === "BKD/Konsultan"
      ? "[ ] BKN   [X] BKD/Konsultan"
      : "[X] BKN   [ ] BKD/Konsultan";
  const keselarasanLabel =
    b1.status_keselarasan === "Perlu Penyesuaian"
      ? "[ ] Selaras (Fit)   [X] Perlu Penyesuaian"
      : "[X] Selaras (Fit)   [ ] Perlu Penyesuaian";

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12 },
    body: [
      [
        { content: "Nama Lengkap Pegawai", styles: { fillColor: ALT_BG, fontStyle: "bold" } },
        `: ${b1.nama_pegawai || "-"}`,
        { content: "Standar Level Kompetensi Target", styles: { fillColor: ALT_BG, fontStyle: "bold" } },
        `: ${b1.standar_level_target || "-"}`,
      ],
      [
        { content: "NIP / Golongan Ruang", styles: { fillColor: ALT_BG, fontStyle: "bold" } },
        `: ${b1.nip_golongan || "-"}`,
        { content: "Asal Instrumen & Tgl Asesmen", styles: { fillColor: ALT_BG, fontStyle: "bold" } },
        `: ${instrumenLabel} | ${formatTanggalIndoLong(b1.tanggal_asesmen)}`,
      ],
      [
        { content: "Jabatan Saat Ini / Jenjang", styles: { fillColor: ALT_BG, fontStyle: "bold" } },
        `: ${b1.jabatan_saat_ini || "-"}`,
        { content: "Periode Pelaksanaan IDP", styles: { fillColor: ALT_BG, fontStyle: "bold" } },
        `: ${b1.periode_idp || "-"}`,
      ],
      [
        { content: "Unit Kerja (Biro / Bagian)", styles: { fillColor: ALT_BG, fontStyle: "bold" } },
        `: ${b1.unit_kerja || "-"}`,
        { content: "Status Keselarasan Talenta", styles: { fillColor: ALT_BG, fontStyle: "bold" } },
        `: ${keselarasanLabel}`,
      ],
    ],
    theme: "grid",
    styles: {
      fontSize: 7.5,
      textColor: [30, 41, 59],
      lineColor: BORDER_GRAY,
      lineWidth: 0.2,
      cellPadding: 1.8,
      valign: "middle",
    },
    columnStyles: {
      0: { cellWidth: 37 },
      1: { cellWidth: 55 },
      2: { cellWidth: 40 },
      3: { cellWidth: 54 },
    },
  });

  y = doc.lastAutoTable.finalY + 4;

  // BAGIAN II
  y = sectionBanner(
    doc,
    "BAGIAN II: DIAGNOSA ASPEK POTENSI DAN PERSON-JOB FIT",
    y
  );

  const potensiRows = b2.map((r, idx) => [
    r.no ?? idx + 1,
    r.atribut || "-",
    r.skor ?? "-",
    getKategoriFitPotensi(r.skor),
    r.catatan_klinis || "-",
  ]);

  potensiRows.push([
    {
      content: "Total Skor Potensi",
      colSpan: 2,
      styles: { fillColor: SUMMARY_BG, fontStyle: "bold" },
    },
    {
      content: `${potensiStats.total}`,
      styles: { fillColor: SUMMARY_BG, fontStyle: "bold", halign: "center" },
    },
    {
      content: `(Skor Maksimal: ${potensiStats.maks})`,
      colSpan: 2,
      styles: { fillColor: SUMMARY_BG, fontStyle: "italic" },
    },
  ]);

  potensiRows.push([
    {
      content: "Indeks Fit Potensi",
      colSpan: 2,
      styles: { fillColor: SUMMARY_BG, fontStyle: "bold" },
    },
    {
      content: potensiStats.indeks,
      colSpan: 2,
      styles: { fillColor: SUMMARY_BG, fontStyle: "bold", halign: "center" },
    },
    {
      content: "Kriteria: >=32 Tight Fit | 24-31 Moderate Fit | <24 Low Fit",
      styles: { fillColor: SUMMARY_BG, fontSize: 7 },
    },
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12 },
    head: [
      [
        "No",
        "Atribut Potensi Psikologis",
        "Skor (1-5)",
        "Kategori Fit",
        "Catatan Klinis Asesor (Observable Latent Behavior)",
      ],
    ],
    body: potensiRows,
    theme: "grid",
    headStyles: {
      fillColor: NAVY,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.5,
      halign: "center",
    },
    styles: {
      fontSize: 7.5,
      textColor: [30, 41, 59],
      lineColor: BORDER_GRAY,
      lineWidth: 0.2,
      cellPadding: 1.7,
      valign: "middle",
    },
    alternateRowStyles: { fillColor: ALT_BG },
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 50 },
      2: { cellWidth: 18, halign: "center" },
      3: { cellWidth: 24, halign: "center" },
      4: { cellWidth: 84 },
    },
  });

  y = doc.lastAutoTable.finalY + 4;

  // BAGIAN III
  y = sectionBanner(
    doc,
    "BAGIAN III: MATRIKS IDENTIFIKASI GAP KOMPETENSI DAN ANALISIS JPM (PERMENPANRB 38/2017)",
    y
  );

  const komRows = kompetensiStats.rows.map((r, idx) => [
    r.no ?? idx + 1,
    r.domain || "-",
    r.standar_level,
    r.capaian_aktual,
    r.selisih_gap,
    `${r.jpm_persen.toFixed(1)}%`,
    r.kategori_jpm,
    r.bukti_perilaku || "-",
  ]);

  komRows.push([
    {
      content: "Akumulasi Total & Nilai JPM Jabatan",
      colSpan: 2,
      styles: { fillColor: SUMMARY_BG, fontStyle: "bold" },
    },
    {
      content: `${kompetensiStats.totalStandar}`,
      styles: { fillColor: SUMMARY_BG, fontStyle: "bold", halign: "center" },
    },
    {
      content: `${kompetensiStats.totalCapaian}`,
      styles: { fillColor: SUMMARY_BG, fontStyle: "bold", halign: "center" },
    },
    {
      content: `${kompetensiStats.totalGap}`,
      styles: { fillColor: SUMMARY_BG, fontStyle: "bold", halign: "center" },
    },
    {
      content: `${kompetensiStats.totalJpm.toFixed(1)}%`,
      styles: { fillColor: SUMMARY_BG, fontStyle: "bold", halign: "center" },
    },
    {
      content: kompetensiStats.kategori,
      colSpan: 2,
      styles: { fillColor: SUMMARY_BG, fontStyle: "bold" },
    },
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12 },
    head: [
      [
        "No",
        "Domain Kompetensi",
        "Standar Level",
        "Capaian Aktual",
        "Selisih Gap",
        "JPM (%)",
        "Kategori JPM",
        "Bukti Perilaku Kritis dari Laporan Asesmen",
      ],
    ],
    body: komRows,
    theme: "grid",
    headStyles: {
      fillColor: NAVY,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.2,
      halign: "center",
    },
    styles: {
      fontSize: 7.3,
      textColor: [30, 41, 59],
      lineColor: BORDER_GRAY,
      lineWidth: 0.2,
      cellPadding: 1.6,
      valign: "middle",
    },
    alternateRowStyles: { fillColor: ALT_BG },
    columnStyles: {
      0: { cellWidth: 9, halign: "center" },
      1: { cellWidth: 42 },
      2: { cellWidth: 16, halign: "center" },
      3: { cellWidth: 16, halign: "center" },
      4: { cellWidth: 15, halign: "center" },
      5: { cellWidth: 16, halign: "center" },
      6: { cellWidth: 20, halign: "center" },
      7: { cellWidth: 52 },
    },
  });

  y = doc.lastAutoTable.finalY + 4;

  // BAGIAN IV
  y = sectionBanner(
    doc,
    "BAGIAN IV: DIAGNOSA LITERASI DIGITAL DAN TRIPATHA KARIER (RIASEC / ECR)",
    y
  );

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12 },
    body: [
      [
        { content: "1. Capaian JPM Literasi Digital & Gap Skills", styles: { fillColor: ALT_BG, fontStyle: "bold" } },
        b4.jpm_literasi_digital || "-",
      ],
      [
        { content: "2. Kode Minat Tripatha Karier (RIASEC)", styles: { fillColor: ALT_BG, fontStyle: "bold" } },
        b4.kode_riasec || "-",
      ],
      [
        { content: "3. Analisis Keselarasan Vokasional", styles: { fillColor: ALT_BG, fontStyle: "bold" } },
        b4.analisis_vokasional || "-",
      ],
    ],
    theme: "grid",
    styles: {
      fontSize: 7.5,
      textColor: [30, 41, 59],
      lineColor: BORDER_GRAY,
      lineWidth: 0.2,
      cellPadding: 2,
      valign: "top",
    },
    columnStyles: {
      0: { cellWidth: 62 },
      1: { cellWidth: 124 },
    },
  });

  y = doc.lastAutoTable.finalY + 4;

  // BAGIAN V
  y = sectionBanner(
    doc,
    "BAGIAN V: TRIANGULASI DIAGNOSTIK DAN DRAF HIPOTESIS INTERVENSI (MODEL 10:20:70)",
    y
  );

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12 },
    body: [
      [
        { content: "1. Kekuatan Utama (Core Strengths)", styles: { fillColor: ALT_BG, fontStyle: "bold" } },
        b5.kekuatan_utama || "-",
      ],
      [
        { content: "2. Area Gap Kompetensi Prioritas", styles: { fillColor: ALT_BG, fontStyle: "bold" } },
        b5.area_gap_prioritas || "-",
      ],
      [
        { content: "3. Triangulasi Akar Masalah (Root Cause)", styles: { fillColor: ALT_BG, fontStyle: "bold" } },
        b5.akar_masalah || "-",
      ],
      [
        {
          content: "4. Draf Rekomendasi Intervensi Model 10:20:70 (Rencana Pengembangan Individu / IDP)",
          colSpan: 2,
          styles: { fillColor: SUMMARY_BG, fontStyle: "bold" },
        },
      ],
      [
        { content: "a. Pilar 70% (Experiential Learning / Assignment)", styles: { fillColor: ALT_BG, fontStyle: "bold" } },
        b5.pilar_70 || "-",
      ],
      [
        { content: "b. Pilar 20% (Social Learning / Mentoring & Coaching)", styles: { fillColor: ALT_BG, fontStyle: "bold" } },
        b5.pilar_20 || "-",
      ],
      [
        { content: "c. Pilar 10% (Formal Learning / Training & Workshop)", styles: { fillColor: ALT_BG, fontStyle: "bold" } },
        b5.pilar_10 || "-",
      ],
    ],
    theme: "grid",
    styles: {
      fontSize: 7.5,
      textColor: [30, 41, 59],
      lineColor: BORDER_GRAY,
      lineWidth: 0.2,
      cellPadding: 2,
      valign: "top",
    },
    columnStyles: {
      0: { cellWidth: 62 },
      1: { cellWidth: 124 },
    },
  });

  y = doc.lastAutoTable.finalY + 8;

  // Signature block (ensure it fits on page)
  if (y + 48 > 285) {
    doc.addPage();
    y = 18;
  }

  const sigBlockX = pageWidth - 82;
  const sigBoxW = 68;
  const sigBoxH = 22;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text(
    `${pengesahan.tempat || "Jakarta"}, ${formatTanggalIndoLong(pengesahan.tanggal)}`,
    sigBlockX,
    y
  );
  doc.text(
    `${pengesahan.jabatan_penandatangan || "Analis SDM Aparatur / Asesor SDM"},`,
    sigBlockX,
    y + 4.5
  );

  const sigAreaTop = y + 6.5;

  if (ttdDataUrl) {
    try {
      const dims = await loadImageDimensions(ttdDataUrl);
      const pos = pengesahan.ttd_position || { x: 0, y: 0, scale: 100 };
      const scaleFactor = Math.max(0.4, Math.min(1.6, (Number(pos.scale) || 100) / 100));

      const baseMaxW = 46;
      const baseMaxH = 20;
      const ratio = Math.min(baseMaxW / dims.width, baseMaxH / dims.height);
      const drawW = dims.width * ratio * scaleFactor;
      const drawH = dims.height * ratio * scaleFactor;

      const offsetX = ((Number(pos.x) || 0) / 100) * sigBoxW;
      const offsetY = ((Number(pos.y) || 0) / 100) * sigBoxH;

      const drawX = sigBlockX + (sigBoxW - drawW) / 2 + offsetX;
      const drawY = sigAreaTop + (sigBoxH - drawH) / 2 + offsetY;

      const format = ttdDataUrl.includes("image/jpeg") ? "JPEG" : "PNG";
      doc.addImage(ttdDataUrl, format, drawX, drawY, drawW, drawH);
    } catch (e) {
      console.warn("Failed to embed signature image in PDF:", e);
    }
  }

  const nameY = sigAreaTop + sigBoxH + 3;
  doc.setFont("helvetica", "bold");
  doc.text(
    `( ${pengesahan.nama_penandatangan || "..........................................................."} )`,
    sigBlockX,
    nameY
  );
  doc.setFont("helvetica", "normal");
  doc.text(
    `NIP. ${pengesahan.nip_penandatangan || "......................................................"}`,
    sigBlockX,
    nameY + 4.5
  );
  doc.text(
    `Jabatan: ${pengesahan.jabatan_fungsional || "Analis SDM Aparatur"}`,
    sigBlockX,
    nameY + 9
  );

  const safeNip = String(konseling?.pegawai?.nip || b1.nip_golongan || "pegawai")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 30);
  const safeName = String(b1.nama_pegawai || "diagnosa")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 30);

  doc.save(`Formulir_Diagnosa_${safeNip}_${safeName}.pdf`);
};
