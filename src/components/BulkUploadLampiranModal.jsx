import { useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import Swal from "sweetalert2";
import SearchableSelect from "./SearchableSelect";
import { PRIMARY_COLORS } from "../config/colors";
import {
  bulkResolveLampiranAsesmen,
  bulkUploadLampiranAsesmen,
  fetchNamaAsesmenOptions,
} from "../services/apiService";

const MATCH_BADGE = {
  nip: {
    label: "Cocok (NIP)",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
  },
  nama: {
    label: "Cocok (Nama)",
    cls: "bg-blue-50 text-[#3085d6] border-blue-200 dark:bg-blue-900 dark:text-blue-200 dark:border-blue-800",
  },
  manual: {
    label: "Dipilih Manual",
    cls: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800",
  },
  ambiguous: {
    label: "Ambigu (Pilih Manual)",
    cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
  },
  unmatched: {
    label: "Tidak Ditemukan",
    cls: "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800",
  },
};

const formatBytes = (bytes) => {
  if (!bytes) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const BulkUploadLampiranModal = ({ isOpen, onClose, onSuccess }) => {
  const [asesmenOptions, setAsesmenOptions] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [selectedAsesmenName, setSelectedAsesmenName] = useState("");
  const [manualAsesmenName, setManualAsesmenName] = useState("");

  const [rows, setRows] = useState([]); // [{ id, file, filename, size, pegawai_id, match_reason, candidates }]
  const [pegawaiOptions, setPegawaiOptions] = useState([]);
  const [resolving, setResolving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setSelectedAsesmenName("");
      setManualAsesmenName("");
      setRows([]);
      setPegawaiOptions([]);
      setResolving(false);
      setUploading(false);
      return;
    }

    const loadOptions = async () => {
      try {
        setLoadingOptions(true);
        const names = await fetchNamaAsesmenOptions();
        setAsesmenOptions(names.map((n) => ({ value: n, label: n })));
      } catch (err) {
        setAsesmenOptions([]);
      } finally {
        setLoadingOptions(false);
      }
    };
    loadOptions();
  }, [isOpen]);

  const finalNamaAsesmen =
    manualAsesmenName.trim() || selectedAsesmenName.trim();

  const mappedCount = useMemo(
    () => rows.filter((r) => Boolean(r.pegawai_id)).length,
    [rows]
  );

  const unmatchedCount = rows.length - mappedCount;

  if (!isOpen) return null;

  const handleFilesSelected = async (fileList) => {
    const picked = Array.from(fileList || []);
    if (picked.length === 0) return;

    const oversized = picked.filter((f) => f.size > 10 * 1024 * 1024);
    const validFiles = picked.filter((f) => f.size <= 10 * 1024 * 1024);

    if (oversized.length > 0) {
      Swal.fire({
        icon: "warning",
        title: "Sebagian File Melebihi 10 MB",
        text: `${oversized.length} file dilewati karena ukurannya melebihi batas 10 MB.`,
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    }

    if (validFiles.length === 0) return;

    try {
      setResolving(true);
      const res = await bulkResolveLampiranAsesmen(
        validFiles.map((f) => f.name)
      );
      const mappings = res?.data?.mappings || [];
      const allPegawais = res?.data?.pegawais || [];

      setPegawaiOptions(
        allPegawais.map((p) => ({
          value: p.id,
          label: `${p.name} (${p.nip})${p.jabatan_name ? ` — ${p.jabatan_name}` : ""}`,
        }))
      );

      const newRows = validFiles.map((file, idx) => {
        const m = mappings[idx] || {};
        return {
          id: `${file.name}-${file.size}-${Date.now()}-${idx}`,
          file,
          filename: file.name,
          size: file.size,
          pegawai_id: m.matched_pegawai?.id || "",
          match_reason: m.match_reason || "unmatched",
          candidates: m.candidates || [],
        };
      });

      setRows((prev) => [...prev, ...newRows]);
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Memetakan File",
        text: err.message || "Terjadi kesalahan saat membaca daftar file.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setResolving(false);
    }
  };

  const handleChangeRowPegawai = (rowId, pegawaiId) => {
    setRows((prev) =>
      prev.map((r) =>
        r.id === rowId
          ? {
              ...r,
              pegawai_id: pegawaiId || "",
              match_reason: pegawaiId ? "manual" : "unmatched",
            }
          : r
      )
    );
  };

  const handleRemoveRow = (rowId) => {
    setRows((prev) => prev.filter((r) => r.id !== rowId));
  };

  const handleUploadAll = async () => {
    if (!finalNamaAsesmen) {
      Swal.fire({
        icon: "warning",
        title: "Nama Asesmen Wajib Diisi",
        text: "Pilih nama asesmen dari daftar atau ketik manual terlebih dahulu.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }

    const readyRows = rows.filter((r) => Boolean(r.pegawai_id));
    if (readyRows.length === 0) {
      Swal.fire({
        icon: "warning",
        title: "Belum Ada File Terpetakan",
        text: "Pilih minimal 1 file yang sudah terpetakan ke pegawai.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }

    const confirm = await Swal.fire({
      icon: "question",
      title: "Upload Lampiran Asesmen?",
      text: `Sebanyak ${readyRows.length} file terpetakan akan diunggah untuk asesmen "${finalNamaAsesmen}".${
        unmatchedCount > 0
          ? ` (${unmatchedCount} file belum terpetakan akan dilewati.)`
          : ""
      }`,
      showCancelButton: true,
      confirmButtonText: "Ya, Upload",
      cancelButtonText: "Batal",
      confirmButtonColor: PRIMARY_COLORS.blue,
      cancelButtonColor: PRIMARY_COLORS.red,
      reverseButtons: true,
    });

    if (!confirm.isConfirmed) return;

    try {
      setUploading(true);
      const res = await bulkUploadLampiranAsesmen({
        nama_asesmen: finalNamaAsesmen,
        items: readyRows.map((r) => ({
          pegawai_id: r.pegawai_id,
          file: r.file,
        })),
      });

      const data = res?.data;
      if (onSuccess) onSuccess(data);
      onClose();

      Swal.fire({
        icon: data?.failed_count > 0 ? "warning" : "success",
        title: "Bulk Upload Selesai",
        text: `${data?.success_count || 0} lampiran berhasil diunggah${
          data?.failed_count > 0 ? `, ${data.failed_count} gagal` : ""
        }.`,
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Bulk Upload Gagal",
        text: err.message || "Terjadi kesalahan saat mengunggah lampiran.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
      onClick={() => !uploading && onClose()}
    >
      <div
        className="w-full max-w-5xl bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <i className="fas fa-folder-open text-[#3085d6]" />
              <span>Bulk Upload Lampiran Asesmen</span>
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              Pilih banyak file sekaligus — sistem otomatis memetakan pegawai berdasarkan NIP atau Nama pada nama file.
            </p>
          </div>
          <button
            type="button"
            onClick={() => !uploading && onClose()}
            className="p-2 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
          >
            <i className="fas fa-times" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm">
          {/* 1. Nama Asesmen (Wajib) */}
          <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 space-y-3">
            <div className="font-semibold text-gray-900 dark:text-white">
              1. Nama Asesmen <span className="text-red-500">*</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-600 dark:text-gray-300 mb-1">
                  Pilih dari Daftar Asesmen
                </label>
                <SearchableSelect
                  options={asesmenOptions}
                  value={selectedAsesmenName}
                  onChange={(val) => {
                    setSelectedAsesmenName(val || "");
                    if (val) setManualAsesmenName("");
                  }}
                  placeholder={
                    loadingOptions ? "Memuat daftar asesmen..." : "Pilih nama asesmen..."
                  }
                  disabled={loadingOptions || uploading}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 dark:text-gray-300 mb-1">
                  Atau Ketik Nama Asesmen Baru
                </label>
                <input
                  type="text"
                  value={manualAsesmenName}
                  onChange={(e) => {
                    setManualAsesmenName(e.target.value);
                    if (e.target.value) setSelectedAsesmenName("");
                  }}
                  disabled={uploading}
                  placeholder="Contoh: Asesmen Kompetensi BKN 2026"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* 2. Pilih Banyak File */}
          <div>
            <div className="font-semibold text-gray-900 dark:text-white mb-2">
              2. Pilih File Lampiran (Bisa Lebih dari 1 File)
            </div>
            <label className="flex flex-col items-center justify-center p-6 rounded-xl border-2 border-dashed border-blue-300 dark:border-blue-700 bg-blue-50/40 dark:bg-blue-900/15 hover:bg-blue-50 dark:hover:bg-blue-900/25 transition-colors cursor-pointer text-center">
              {resolving ? (
                <>
                  <i className="fas fa-spinner fa-spin text-2xl text-[#3085d6] mb-2" />
                  <span className="font-semibold text-gray-800 dark:text-white">
                    Memetakan nama file ke data pegawai...
                  </span>
                </>
              ) : (
                <>
                  <i className="fas fa-cloud-upload-alt text-3xl text-[#3085d6] mb-2" />
                  <span className="font-semibold text-gray-800 dark:text-white">
                    Klik untuk memilih banyak file lampiran asesmen
                  </span>
                  <span className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Format disarankan: <code className="px-1.5 py-0.5 rounded bg-gray-200/70 dark:bg-gray-700">198501012010011001_Asesmen.pdf</code> atau{" "}
                    <code className="px-1.5 py-0.5 rounded bg-gray-200/70 dark:bg-gray-700">Nama Pegawai.pdf</code> (maks. 10 MB/file)
                  </span>
                </>
              )}
              <input
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                disabled={resolving || uploading}
                onChange={(e) => {
                  handleFilesSelected(e.target.files);
                  e.target.value = "";
                }}
                className="hidden"
              />
            </label>
          </div>

          {/* 3. Preview Mapping Table */}
          {rows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200">
                    Total: {rows.length} file
                  </span>
                  <span className="px-3 py-1 rounded-full text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300">
                    Terpetakan: {mappedCount}
                  </span>
                  {unmatchedCount > 0 && (
                    <span className="px-3 py-1 rounded-full text-sm font-semibold bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300">
                      Perlu Dipilih Manual: {unmatchedCount}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setRows([])}
                  disabled={uploading}
                  className="text-sm font-semibold text-red-600 hover:underline cursor-pointer"
                >
                  Kosongkan Daftar
                </button>
              </div>

              <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300">
                      <th className="py-2.5 px-3">Nama File</th>
                      <th className="py-2.5 px-3 w-44">Status Mapping</th>
                      <th className="py-2.5 px-3 min-w-[280px]">Pegawai Tujuan</th>
                      <th className="py-2.5 px-3 w-14 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {rows.map((row) => {
                      const badge =
                        MATCH_BADGE[row.match_reason] || MATCH_BADGE.unmatched;
                      return (
                        <tr key={row.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-700/25">
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-gray-900 dark:text-white break-all">
                              {row.filename}
                            </div>
                            <div className="text-sm text-gray-500 dark:text-gray-400">
                              {formatBytes(row.size)}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2.5 py-0.5 rounded-full text-sm font-semibold border ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <SearchableSelect
                              options={pegawaiOptions}
                              value={row.pegawai_id}
                              onChange={(val) =>
                                handleChangeRowPegawai(row.id, val)
                              }
                              placeholder="Pilih pegawai..."
                              disabled={uploading}
                            />
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemoveRow(row.id)}
                              disabled={uploading}
                              className="p-2 rounded-lg text-gray-400 hover:text-red-600 cursor-pointer"
                              title="Hapus file ini"
                            >
                              <i className="fas fa-trash text-sm" />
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

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-gray-500 dark:text-gray-400">
            Jika pegawai &amp; nama asesmen sudah ada, file lama akan diperbarui otomatis.
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => !uploading && onClose()}
              className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleUploadAll}
              disabled={uploading || resolving || mappedCount === 0}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#3085d6] hover:bg-[#2573c2] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {uploading && <i className="fas fa-spinner fa-spin" />}
              <span>Upload Lampiran ({mappedCount})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

BulkUploadLampiranModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func,
};

export default BulkUploadLampiranModal;
