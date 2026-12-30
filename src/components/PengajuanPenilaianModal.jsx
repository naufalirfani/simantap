import { useState, useEffect } from "react";
import Swal from "sweetalert2";
import IconButton from "./IconButton";
import SearchableSelect from "./SearchableSelect";
import { PRIMARY_COLORS } from "../config/colors";
import {
  fetchSubIndikators,
  fetchInstrumens,
  createPengajuanPenilaian,
} from "../services/apiService";

const PengajuanPenilaianModal = ({
  isOpen,
  onClose,
  pegawaiId,
  onSubmitSuccess,
  tutorialHighlightRef,
  tipeNilai = "potensial", // "potensial" or "kinerja"
  prefillData = null,
  riwayatSertifikasi = [],
  pengajuanList = [],
}) => {
  const [subIndikators, setSubIndikators] = useState([]);
  const [instrumens, setInstrumens] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form fields
  const [selectedSubindikator, setSelectedSubindikator] = useState(null);
  const [selectedInstrumen, setSelectedInstrumen] = useState(null);
  const [selectedSertifikasi, setSelectedSertifikasi] = useState(null);
  const [tanggalSK, setTanggalSK] = useState("");
  const [masaBerlakuMulai, setMasaBerlakuMulai] = useState("");
  const [masaBerlakuSelesai, setMasaBerlakuSelesai] = useState("");
  const [institusiPenyelenggara, setInstitusiPenyelenggara] = useState("");
  const [buktiDukung, setBuktiDukung] = useState(null);
  const [buktiDukungName, setBuktiDukungName] = useState("");
  const [catatan, setCatatan] = useState("");

  // Load subindikators and instrumens on mount
  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [subs, insts] = await Promise.all([
        fetchSubIndikators(),
        fetchInstrumens(),
      ]);

      // Filter subindikators to show "Penugasan Dalam Jabatan Nondefinitif", "Penugasan dalam Tim Kerja", "Penghargaan atas Capaian Kinerja", and "Diklat Kepemimpinan/Keahlian/Penjenjangan" (Sertifikasi)
      const filteredSubs = subs.filter((sub) => {
        const nama = (sub.subindikator || sub.nama || "").toLowerCase();
        return (
          nama.includes("penugasan dalam jabatan nondefinitif") ||
          nama.includes("penugasan dalam tim kerja") ||
          nama.includes("penghargaan atas capaian kinerja") ||
          nama.includes("diklat kepemimpinan") ||
          nama.includes("diklat keahlian") ||
          nama.includes("diklat penjenjangan")
        );
      });

      setSubIndikators(filteredSubs);
      setInstrumens(insts || []);

      // Apply prefillData when opening from Riwayat Sertifikasi
      if (prefillData) {
        const keyword = (prefillData.subindikatorKeyword || "diklat kepemimpinan").toLowerCase();
        const matchedSub =
          filteredSubs.find((s) => (s.subindikator || s.nama || "").toLowerCase().includes(keyword)) ||
          filteredSubs.find((s) => {
            const n = (s.subindikator || s.nama || "").toLowerCase();
            return n.includes("diklat keahlian") || n.includes("diklat penjenjangan");
          });

        if (matchedSub) {
          setSelectedSubindikator(matchedSub);
        }
        if (prefillData.sertifikasiItem) {
          applySertifikasiSelection(prefillData.sertifikasiItem);
        } else {
          if (prefillData.tanggal_sk) setTanggalSK(prefillData.tanggal_sk);
          if (prefillData.masa_berlaku_mulai) setMasaBerlakuMulai(prefillData.masa_berlaku_mulai);
          if (prefillData.masa_berlaku_selesai) setMasaBerlakuSelesai(prefillData.masa_berlaku_selesai);
          if (prefillData.institusi_penyelenggara) setInstitusiPenyelenggara(prefillData.institusi_penyelenggara);
          if (prefillData.catatan) setCatatan(prefillData.catatan);
        }
      }
    } catch (error) {
      console.error("Error loading data:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Gagal memuat data subindikator dan instrumen",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Get instrumens for selected subindikator
  const getInstrumensForSub = () => {
    if (!selectedSubindikator) return [];
    return instrumens
      .filter(
        (inst) =>
          inst.subindikator_id === selectedSubindikator.id ||
          String(inst.subindikator_id) === String(selectedSubindikator.id)
      )
      .sort((a, b) => {
        const nameA = a.instrumen || a.nama || a.name || "";
        const nameB = b.instrumen || b.nama || b.name || "";
        return nameA.localeCompare(nameB, undefined, { sensitivity: "base", numeric: true });
      });
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const allowedExtensions = ["pdf", "doc", "docx"];
      const fileExtension = file.name.split(".").pop()?.toLowerCase();

      if (!allowedExtensions.includes(fileExtension)) {
        Swal.fire({
          icon: "warning",
          title: "Format Tidak Didukung",
          text: "File harus berformat PDF, DOC, atau DOCX",
        });
        return;
      }

      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        Swal.fire({
          icon: "warning",
          title: "File Terlalu Besar",
          text: "Ukuran file maksimal 5 MB",
        });
        return;
      }
      setBuktiDukung(file);
      setBuktiDukungName(file.name);
    }
  };

  const toInputDate = (dmy) => {
    if (!dmy || typeof dmy !== "string") return "";
    const parts = dmy.trim().split("-");
    if (parts.length === 3 && parts[0].length === 2 && parts[2].length === 4) {
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    return dmy;
  };

  const getSertifikasiKey = (item, idx) =>
    String(item?.id || item?.noSertifikat || idx);

  const applySertifikasiSelection = (item) => {
    setSelectedSertifikasi(item || null);
    if (!item) return;

    setTanggalSK(toInputDate(item.tanggalSertifikat));
    setMasaBerlakuMulai(toInputDate(item.masaBerlakuSertMulai));
    setMasaBerlakuSelesai(toInputDate(item.masaBerlakuSertSelesai));
    setInstitusiPenyelenggara(item.lembagaSertifikasiNama || "");
    const noteParts = [
      item.namaSertifikasi ? `Sertifikasi: ${item.namaSertifikasi}` : null,
      item.noSertifikat ? `No: ${item.noSertifikat}` : null,
    ].filter(Boolean);
    setCatatan(noteParts.join(" | "));
  };

  const selectedSubNameLower = (
    selectedSubindikator?.subindikator ||
    selectedSubindikator?.nama ||
    selectedSubindikator?.name ||
    ""
  ).toLowerCase();

  const isPenghargaan = selectedSubNameLower.includes("penghargaan atas capaian kinerja");
  const isSertifikasi =
    selectedSubNameLower.includes("diklat kepemimpinan") ||
    selectedSubNameLower.includes("diklat keahlian") ||
    selectedSubNameLower.includes("diklat penjenjangan") ||
    selectedSubNameLower.includes("sertifikasi");

  const getInstrumenTahun = (inst) => {
    const text = inst?.instrumen || inst?.nama || inst?.name || "";
    const match = text.match(/(\d+)\s*tahun/i);
    return match ? parseInt(match[1], 10) : null;
  };

  const dynamicYears = isPenghargaan ? getInstrumenTahun(selectedInstrumen) : null;

  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];

  const minTanggalSKStr = (() => {
    if (!dynamicYears) return undefined;
    const d = new Date();
    d.setFullYear(d.getFullYear() - dynamicYears);
    return d.toISOString().split("T")[0];
  })();

  const activeCountForSelectedSub = selectedSubindikator
    ? (Array.isArray(pengajuanList) ? pengajuanList : []).filter(
        (p) =>
          String(p?.subindikator_id || p?.subindikator?.id || "") ===
            String(selectedSubindikator.id) &&
          (p?.status || "").toLowerCase() === "diajukan"
      ).length
    : 0;
  const isSubQuotaFull = activeCountForSelectedSub >= 3;

  const validateForm = () => {
    if (!selectedSubindikator) {
      Swal.fire({
        icon: "warning",
        title: "Validasi",
        text: "Silakan pilih subindikator",
      });
      return false;
    }

    if (isSubQuotaFull) {
      Swal.fire({
        icon: "warning",
        title: "Batas Pengajuan Tercapai",
        text: "Maksimal hanya dapat mengajukan 3 pengajuan secara bersamaan untuk setiap subindikator.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return false;
    }

    if (isSertifikasi) {
      if (!selectedSertifikasi) {
        Swal.fire({
          icon: "warning",
          title: "Validasi",
          text: "Silakan pilih sertifikasi yang ingin diajukan",
        });
        return false;
      }
    } else if (!selectedInstrumen) {
      Swal.fire({
        icon: "warning",
        title: "Validasi",
        text: "Silakan pilih instrumen",
      });
      return false;
    }

    if (!isSertifikasi && !tanggalSK) {
      Swal.fire({
        icon: "warning",
        title: "Validasi",
        text: "Silakan masukkan tanggal SK",
      });
      return false;
    }

    if (isPenghargaan) {
      if (dynamicYears && minTanggalSKStr && tanggalSK < minTanggalSKStr) {
        Swal.fire({
          icon: "warning",
          title: "Validasi Tanggal SK",
          text: `Berdasarkan ketentuan instrumen penghargaan, tanggal SK harus dalam rentang ${dynamicYears} tahun terakhir`,
        });
        return false;
      }

      if (tanggalSK > todayStr) {
        Swal.fire({
          icon: "warning",
          title: "Validasi Tanggal SK",
          text: "Tanggal SK tidak boleh melebihi tanggal hari ini",
        });
        return false;
      }

      if (!institusiPenyelenggara.trim()) {
        Swal.fire({
          icon: "warning",
          title: "Validasi",
          text: "Silakan masukkan institusi penyelenggara",
        });
        return false;
      }
    } else if (!isSertifikasi) {
      if (!masaBerlakuMulai || !masaBerlakuSelesai) {
        Swal.fire({
          icon: "warning",
          title: "Validasi",
          text: "Silakan lengkapi masa berlaku (tanggal mulai dan selesai)",
        });
        return false;
      }

      if (masaBerlakuSelesai < masaBerlakuMulai) {
        Swal.fire({
          icon: "warning",
          title: "Validasi",
          text: "Tanggal selesai masa berlaku tidak boleh lebih awal dari tanggal mulai",
        });
        return false;
      }
    }

    if (!buktiDukung) {
      Swal.fire({
        icon: "warning",
        title: "Validasi",
        text: isSertifikasi ? "Silakan upload bukti dukung berupa sertifikat" : "Silakan upload bukti dukung",
      });
      return false;
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    try {
      setIsSubmitting(true);

      const sertifikasiPath = (() => {
        if (!selectedSertifikasi?.path || typeof selectedSertifikasi.path !== "object") {
          return null;
        }
        const firstEntry = Object.values(selectedSertifikasi.path)[0];
        return firstEntry?.dok_uri || firstEntry?.object || null;
      })();

      const response = await createPengajuanPenilaian({
        pegawai_id: pegawaiId,
        subindikator_id: selectedSubindikator.id,
        instrumen_id: isSertifikasi ? null : selectedInstrumen?.id,
        sertifikasi_id: isSertifikasi
          ? String(selectedSertifikasi?.id || selectedSertifikasi?.noSertifikat || selectedSertifikasi?.namaSertifikasi || "")
          : null,
        sertifikasi_data: isSertifikasi ? selectedSertifikasi : null,
        bukti_dukung: isSertifikasi && !buktiDukung ? sertifikasiPath : null,
        tanggal_sk: tanggalSK,
        masa_berlaku_mulai: isPenghargaan ? null : (masaBerlakuMulai || null),
        masa_berlaku_selesai: isPenghargaan ? null : (masaBerlakuSelesai || null),
        institusi_penyelenggara: (isPenghargaan || isSertifikasi) ? (institusiPenyelenggara.trim() || null) : null,
        file: buktiDukung,
        catatan: catatan || null,
      });

      Swal.fire({
        icon: "success",
        title: "Berhasil",
        text: "Pengajuan penilaian berhasil diajukan",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });

      // Reset form
      resetForm();
      onClose();

      // Call callback
      if (onSubmitSuccess) {
        onSubmitSuccess();
      }
    } catch (error) {
      console.error("Submit error:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: error.message || "Gagal mengajukan penilaian",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setSelectedSubindikator(null);
    setSelectedInstrumen(null);
    setSelectedSertifikasi(null);
    setTanggalSK("");
    setMasaBerlakuMulai("");
    setMasaBerlakuSelesai("");
    setInstitusiPenyelenggara("");
    setBuktiDukung(null);
    setBuktiDukungName("");
    setCatatan("");
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  if (!isOpen) return null;

  const availableInstrumens = getInstrumensForSub();
  const subindikatorOptions = subIndikators.map((sub) => ({
    value: sub.id,
    label: sub.subindikator || sub.nama || sub.name,
  }));
  const instrumenOptions = availableInstrumens.map((inst) => ({
    value: inst.id,
    label: inst.instrumen || inst.nama || inst.name,
  }));
  const sertifikasiList = Array.isArray(riwayatSertifikasi) ? riwayatSertifikasi : [];
  const sertifikasiOptions = sertifikasiList.map((item, idx) => {
    const tgl = item.tanggalSertifikat ? ` (${item.tanggalSertifikat})` : "";
    const no = item.noSertifikat ? ` - ${item.noSertifikat}` : "";
    return {
      value: getSertifikasiKey(item, idx),
      label: `${item.namaSertifikasi || "Sertifikasi"}${no}${tgl}`,
    };
  });

  return (
    <>
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 transition-opacity duration-300 ease-out"
        onClick={handleClose}
        style={{ animation: "fadeIn 0.3s ease-out" }}
      />

      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div
          ref={tutorialHighlightRef}
          className="modal-resizable w-full max-w-2xl max-h-[90vh] bg-white dark:bg-gray-800 rounded-lg pointer-events-auto overflow-y-auto shadow-2xl flex flex-col"
        >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700 rounded-t-2xl bg-white dark:bg-gray-800 sticky top-0 z-10">
          <div>
            <h2 className="text-2xl font-bold text-gray-800 dark:text-white">
              Ajukan Penilaian Potensial atau Kinerja
            </h2>
            <p className="text-md text-gray-600 dark:text-gray-400 mt-1">
              per Indikator - Bukti Dukung & Instrumen
            </p>
          </div>
          <button
            onClick={handleClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-all duration-200 hover:scale-110 cursor-pointer"
            aria-label="Close"
          >
            <i className="fas fa-times text-xl text-gray-600 dark:text-gray-300"></i>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-[#3085d6] dark:border-blue-800 dark:bg-blue-900 dark:text-blue-200">
            <i className="fas fa-circle-info mt-0.5 text-[#3085d6] dark:text-blue-300" />
            <p>
              Penilaian yang akan digunakan untuk setiap subindikator adalah penilaian terakhir yang sudah diterima.
            </p>
          </div>

          {isLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-10 w-10 border-4 border-gray-200 dark:border-gray-700 border-t-teal-500 mx-auto mb-4"></div>
              <p className="text-gray-600 dark:text-gray-300">
                Memuat data...
              </p>
            </div>
          ) : (
            <>
              {/* Subindikator */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Subindikator <span className="text-red-500">*</span>
                </label>
                <SearchableSelect
                  value={selectedSubindikator?.id}
                  onChange={(value) => {
                    const selected = subIndikators.find((s) => s.id === value);
                    setSelectedSubindikator(selected);
                    // Reset instrumen, sertifikasi and specific fields when subindikator changes
                    setSelectedInstrumen(null);
                    setSelectedSertifikasi(null);
                    setTanggalSK("");
                    setInstitusiPenyelenggara("");
                    setMasaBerlakuMulai("");
                    setMasaBerlakuSelesai("");
                    setCatatan("");
                  }}
                  options={subindikatorOptions}
                  placeholder="Pilih subindikator"
                  isDisabled={subIndikators.length === 0}
                />
                {selectedSubindikator && (
                  <div
                    className={`mt-2 flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${
                      isSubQuotaFull
                        ? "border-red-200 bg-red-50 text-red-700 dark:border-red-800/60 dark:bg-red-900/20 dark:text-red-300"
                        : "border-blue-200 bg-blue-50 text-[#3085d6] dark:border-blue-800 dark:bg-blue-900 dark:text-blue-200"
                    }`}
                  >
                    <span>
                      {isSubQuotaFull
                        ? "Batas pengajuan (3/3) untuk subindikator ini sudah tercapai. Tunggu persetujuan Admin sebelum mengajukan lagi."
                        : "Kuota pengajuan untuk subindikator ini"}
                    </span>
                    <span className="font-bold whitespace-nowrap">
                      {activeCountForSelectedSub} / 3
                    </span>
                  </div>
                )}
              </div>

              {isSertifikasi ? (
                /* Pilih Sertifikasi Keahlian dari Riwayat Sertifikasi */
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900 px-3.5 py-2.5 text-sm text-[#3085d6] dark:text-blue-200">
                    <i className="fas fa-info-circle mt-0.5 flex-shrink-0" />
                    <p>
                      Pengajuan pada subindikator ini <strong>khusus untuk Sertifikasi Keahlian</strong>.
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Pilih Sertifikasi Keahlian <span className="text-red-500">*</span>
                    </label>
                    <SearchableSelect
                      value={
                        selectedSertifikasi
                          ? getSertifikasiKey(
                              selectedSertifikasi,
                              sertifikasiList.indexOf(selectedSertifikasi)
                            )
                          : undefined
                      }
                      onChange={(value) => {
                        const idx = sertifikasiList.findIndex(
                          (item, i) => getSertifikasiKey(item, i) === String(value)
                        );
                        if (idx >= 0) {
                          applySertifikasiSelection(sertifikasiList[idx]);
                        }
                      }}
                      options={sertifikasiOptions}
                      placeholder={
                        sertifikasiOptions.length === 0
                          ? "Tidak ada data riwayat sertifikasi keahlian"
                          : "Pilih sertifikasi keahlian yang akan diajukan"
                      }
                      disabled={sertifikasiOptions.length === 0}
                    />
                    {sertifikasiOptions.length === 0 && (
                      <div className="mt-2 flex items-start gap-2.5 rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-900/20 px-3.5 py-2.5 text-sm text-amber-800 dark:text-amber-300">
                        <i className="fas fa-exclamation-triangle mt-0.5 flex-shrink-0 text-amber-600 dark:text-amber-400" />
                        <p>
                          Belum ada data riwayat sertifikasi keahlian dari hasil sinkronisasi. Silakan unggah data sertifikasi Anda melalui <strong>SIASN</strong> terlebih dahulu, lalu lakukan <strong>Sinkronisasi Data</strong>.
                        </p>
                      </div>
                    )}
                  </div>
                  <div className="flex items-start gap-2.5 rounded-lg border border-teal-200 bg-teal-50/80 px-3.5 py-2.5 text-sm text-teal-800 dark:border-teal-800/60 dark:bg-teal-900/20 dark:text-teal-200">
                    <i className="fas fa-calculator mt-0.5 text-teal-600 dark:text-teal-400" />
                    <p>
                      Instrumen dan nilai akan <strong>dihitung secara otomatis</strong> berdasarkan akumulasi sertifikasi &amp; diklat yang memenuhi syarat saat pengajuan disetujui Admin.
                    </p>
                  </div>
                </div>
              ) : (
                /* Instrumen */
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Instrumen <span className="text-red-500">*</span>
                  </label>
                  <SearchableSelect
                    value={selectedInstrumen?.id}
                    onChange={(value) => {
                      const selected = availableInstrumens.find(
                        (i) => i.id === value
                      );
                      setSelectedInstrumen(selected);
                    }}
                    options={instrumenOptions}
                    placeholder={
                      !selectedSubindikator
                        ? "Pilih subindikator terlebih dahulu"
                        : "Pilih instrumen"
                    }
                    isDisabled={!selectedSubindikator || availableInstrumens.length === 0}
                  />
                  {selectedSubindikator && availableInstrumens.length === 0 && (
                    <p className="text-sm text-amber-600 dark:text-amber-400 mt-1">
                      Tidak ada instrumen untuk subindikator yang dipilih
                    </p>
                  )}
                </div>
              )}

              {isSertifikasi ? (
                selectedSertifikasi && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 dark:border-amber-800/50 dark:bg-amber-900/15 p-4 space-y-2 text-sm">
                    <p className="font-semibold text-amber-800 dark:text-amber-300">
                      <i className="fas fa-certificate mr-1.5" />
                      Ringkasan Data Sertifikasi (Terisi Otomatis)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-gray-700 dark:text-gray-300">
                      <div>
                        <span className="text-xs text-gray-500 dark:text-gray-400 block">Tanggal Sertifikat</span>
                        <span className="font-medium">{selectedSertifikasi.tanggalSertifikat || "-"}</span>
                      </div>
                      <div>
                        <span className="text-xs text-gray-500 dark:text-gray-400 block">No. Sertifikat</span>
                        <span className="font-medium">{selectedSertifikasi.noSertifikat || "-"}</span>
                      </div>
                      <div>
                        <span className="text-xs text-gray-500 dark:text-gray-400 block">Institusi / Lembaga</span>
                        <span className="font-medium">{selectedSertifikasi.lembagaSertifikasiNama || "-"}</span>
                      </div>
                      <div>
                        <span className="text-xs text-gray-500 dark:text-gray-400 block">Masa Berlaku</span>
                        <span className="font-medium">
                          {selectedSertifikasi.masaBerlakuSertMulai
                            ? `${selectedSertifikasi.masaBerlakuSertMulai}${selectedSertifikasi.masaBerlakuSertSelesai ? ` s/d ${selectedSertifikasi.masaBerlakuSertSelesai}` : ""}`
                            : "-"}
                        </span>
                      </div>
                    </div>
                  </div>
                )
              ) : (
                <>
                  {/* Tanggal SK */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Tanggal SK <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={tanggalSK}
                      min={isPenghargaan ? minTanggalSKStr : undefined}
                      max={isPenghargaan ? todayStr : undefined}
                      onClick={(e) => e.currentTarget.showPicker?.()}
                      onFocus={(e) => e.currentTarget.showPicker?.()}
                      onChange={(e) => setTanggalSK(e.target.value)}
                      className="w-full cursor-pointer px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    {isPenghargaan && dynamicYears && (
                      <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                        * Sesuai ketentuan instrumen, tanggal SK penghargaan harus dalam kurun waktu {dynamicYears} tahun terakhir.
                      </p>
                    )}
                  </div>

                  {isPenghargaan ? (
                    /* Institusi Penyelenggara */
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Institusi Penyelenggara <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={institusiPenyelenggara}
                        onChange={(e) => setInstitusiPenyelenggara(e.target.value)}
                        placeholder="Masukkan institusi penyelenggara (contoh: Kementerian PANRB, BKN, dsb.)"
                        className="w-full px-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                  ) : (
                    /* Masa Berlaku */
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Masa Berlaku <span className="text-red-500">*</span>
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-2 items-center">
                        <input
                          type="date"
                          value={masaBerlakuMulai}
                          onClick={(e) => e.currentTarget.showPicker?.()}
                          onFocus={(e) => e.currentTarget.showPicker?.()}
                          onChange={(e) => setMasaBerlakuMulai(e.target.value)}
                          className="w-full cursor-pointer px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                        <span className="text-center text-sm text-gray-500 dark:text-gray-400">
                          s/d
                        </span>
                        <input
                          type="date"
                          value={masaBerlakuSelesai}
                          min={masaBerlakuMulai || undefined}
                          onClick={(e) => e.currentTarget.showPicker?.()}
                          onFocus={(e) => e.currentTarget.showPicker?.()}
                          onChange={(e) => setMasaBerlakuSelesai(e.target.value)}
                          className="w-full cursor-pointer px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Bukti Dukung */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {isSertifikasi ? "Bukti Dukung Sertifikat (Upload File)" : "Bukti Dukung (Upload File)"}{" "}
                  <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="file"
                    id="bukti-dukung"
                    onChange={handleFileChange}
                    className="hidden"
                    accept=".pdf,.doc,.docx"
                  />
                  <label
                    htmlFor="bukti-dukung"
                    className="flex items-center gap-2 px-4 py-2 bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-300 rounded-lg cursor-pointer hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors"
                  >
                    <i className="fas fa-cloud-arrow-up"></i>
                    Pilih File
                  </label>
                  {buktiDukungName && (
                    <span className="text-sm text-gray-600 dark:text-gray-300 flex items-center gap-2">
                      <i className="fas fa-check-circle text-teal-500"></i>
                      {buktiDukungName}
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                  Format: PDF, DOC, DOCX (Maks. 5 MB)
                </p>
              </div>

              {/* Catatan (Optional) */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Catatan (Opsional)
                </label>
                <textarea
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Tambahkan catatan jika diperlukan"
                  rows="3"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                ></textarea>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 bg-gray-50 dark:bg-gray-700/50 border-t border-gray-200 dark:border-gray-700">
          <IconButton onClick={handleClose} variant="default" size="lg" disabled={isSubmitting}>
            <i className="far fa-times-circle mr-2" />
            Batal
          </IconButton>
          <IconButton onClick={handleSubmit} variant="primary" size="lg" disabled={isLoading || isSubmitting}>
            {isSubmitting ? (
              <>
                <i className="fas fa-spinner fa-spin mr-2"></i>
                Mengirim...
              </>
            ) : (
              <>
                <i className="fas fa-paper-plane mr-2"></i>
                Ajukan Penilaian
              </>
            )}
          </IconButton>
        </div>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes modalSlideUp {
          from {
            opacity: 0;
            transform: translateY(30px) scale(0.95);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>
    </>
  );
};

export default PengajuanPenilaianModal;
