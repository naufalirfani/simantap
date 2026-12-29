import { useCallback, useEffect, useState } from "react";
import Swal from "sweetalert2";
import { useAuth } from "../context/AuthContext";
import { PRIMARY_COLORS } from "../config/colors";
import logo from "../assets/logo.png";
import CustomSelect from "../components/CustomSelect";
import IconButton from "../components/IconButton";
import RoleSwitcher from "../components/RoleSwitcher";
import {
  approveVerifikatorPortalPengajuan,
  downloadPengajuanPenilaianFile,
  fetchPengajuanPenilaianPreviewBlob,
  fetchVerifikatorPortalPengajuans,
  rejectVerifikatorPortalPengajuan,
} from "../services/apiService";

const STATUS_BADGE = {
  Diajukan:
    "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
  Diterima:
    "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
  Ditolak:
    "bg-red-50 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800",
};

const formatDateIndo = (isoStr) => {
  if (!isoStr) return "-";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const VerifikatorPortal = () => {
  const {
    user,
    verifikatorProfile,
    logout,
  } = useAuth();

  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({ all: 0, Diajukan: 0, Diterima: 0, Ditolak: 0 });
  const [statusFilter, setStatusFilter] = useState("Diajukan");
  const [indikatorFilter, setIndikatorFilter] = useState("");
  const [searchQ, setSearchQ] = useState("");
  const [loading, setLoading] = useState(true);

  const [selectedItem, setSelectedItem] = useState(null);
  const [catatanVerifikator, setCatatanVerifikator] = useState("");
  const [processing, setProcessing] = useState(false);
  const [openingFile, setOpeningFile] = useState(false);

  useEffect(() => {
    document.title = "Portal Verifikator Pengajuan | SIMANTAP";
  }, []);

  const loadData = useCallback(async () => {
    if (!user?.nip) return;
    try {
      setLoading(true);
      const res = await fetchVerifikatorPortalPengajuans(user.nip, {
        status: statusFilter,
        indikator_id: indikatorFilter,
        q: searchQ,
      });
      setItems(res?.data || []);
      if (res?.counts) setCounts(res.counts);
    } catch (err) {
      console.error("Failed to load verifikator pengajuans:", err);
      Swal.fire({
        icon: "error",
        title: "Gagal Memuat Data",
        text: err.message || "Tidak dapat memuat daftar pengajuan.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setLoading(false);
    }
  }, [user?.nip, statusFilter, indikatorFilter, searchQ]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openDetailModal = (item) => {
    setSelectedItem(item);
    setCatatanVerifikator(item.catatan_admin || "");
  };

  const handleOpenBukti = async (item) => {
    if (!item) return;
    if (item.bukti_dukung && String(item.bukti_dukung).startsWith("http")) {
      window.open(item.bukti_dukung, "_blank", "noopener,noreferrer");
      return;
    }
    try {
      setOpeningFile(true);
      if (item.file_type === "application/pdf") {
        const blob = await fetchPengajuanPenilaianPreviewBlob(item);
        const url = URL.createObjectURL(blob);
        window.open(url, "_blank", "noopener,noreferrer");
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      } else {
        await downloadPengajuanPenilaianFile(item);
      }
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Membuka Bukti",
        text: err.message || "Tidak dapat membuka file bukti dukung.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setOpeningFile(false);
    }
  };

  const handleApprove = async () => {
    if (!selectedItem) return;
    const confirm = await Swal.fire({
      icon: "question",
      title: "Setujui Pengajuan Penilaian?",
      text: `Pengajuan ${selectedItem.subindikator?.subindikator || ""} oleh ${selectedItem.pegawai?.name || ""} akan disetujui.`,
      showCancelButton: true,
      confirmButtonText: "Ya, Setujui",
      cancelButtonText: "Batal",
      confirmButtonColor: PRIMARY_COLORS.blue,
      cancelButtonColor: PRIMARY_COLORS.red,
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;

    try {
      setProcessing(true);
      await approveVerifikatorPortalPengajuan(user.nip, selectedItem.id, {
        catatan_admin: catatanVerifikator.trim() || null,
      });
      setSelectedItem(null);
      await loadData();
      Swal.fire({
        icon: "success",
        title: "Disetujui",
        text: "Pengajuan penilaian berhasil disetujui.",
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Menyetujui",
        text: err.message || "Terjadi kesalahan saat menyetujui pengajuan.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!selectedItem) return;
    if (!catatanVerifikator.trim()) {
      Swal.fire({
        icon: "warning",
        title: "Alasan Penolakan Diperlukan",
        text: "Harap isi catatan alasan penolakan terlebih dahulu.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }

    const confirm = await Swal.fire({
      icon: "warning",
      title: "Tolak Pengajuan Penilaian?",
      text: `Pengajuan oleh ${selectedItem.pegawai?.name || ""} akan ditolak.`,
      showCancelButton: true,
      confirmButtonText: "Ya, Tolak",
      cancelButtonText: "Batal",
      confirmButtonColor: PRIMARY_COLORS.blue,
      cancelButtonColor: PRIMARY_COLORS.red,
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;

    try {
      setProcessing(true);
      await rejectVerifikatorPortalPengajuan(user.nip, selectedItem.id, {
        catatan_admin: catatanVerifikator.trim(),
      });
      setSelectedItem(null);
      await loadData();
      Swal.fire({
        icon: "success",
        title: "Ditolak",
        text: "Pengajuan penilaian telah ditolak.",
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Menolak",
        text: err.message || "Terjadi kesalahan saat menolak pengajuan.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setProcessing(false);
    }
  };

  const assignedIndikators = verifikatorProfile?.indikators || [];

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
      {/* Top Navbar */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src={logo} alt="SIMANTAP" className="h-9 w-auto" />
            <div>
              <div className="text-base font-bold text-gray-900 dark:text-white leading-tight">
                Portal Verifikator Pengajuan
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400">
                {user?.name} • NIP {user?.nip}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <RoleSwitcher />
            <IconButton
              onClick={logout}
              variant="danger"
              size="lg"
            >
              <i className="fas fa-sign-out-alt mr-2" />
              <span>Keluar</span>
            </IconButton>
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto p-4 md:p-6 lg:p-8 space-y-6">
        {/* Assigned Indikators Banner */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-gray-700 dark:text-gray-200">
              Indikator yang Menjadi Wewenang Anda:
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {assignedIndikators.map((ind) => (
                <span
                  key={ind.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200"
                >
                  <i className="fas fa-check-circle text-sm" />
                  <span>{ind.indikator}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Status Strip */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xs grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-gray-200 dark:divide-gray-700 overflow-hidden">
          {[
            { key: "Diajukan", label: "Menunggu Verifikasi", count: counts.Diajukan },
            { key: "Diterima", label: "Disetujui", count: counts.Diterima },
            { key: "Ditolak", label: "Ditolak", count: counts.Ditolak },
            { key: "", label: "Total Pengajuan", count: counts.all },
          ].map((s) => {
            const active = statusFilter === s.key;
            return (
              <button
                key={s.key || "all"}
                type="button"
                onClick={() => setStatusFilter(s.key)}
                className={`p-4 text-left transition-colors cursor-pointer ${
                  active
                    ? "bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200"
                    : "hover:bg-gray-50 dark:hover:bg-gray-700/40"
                }`}
              >
                <div className="text-sm font-medium opacity-80">{s.label}</div>
                <div className="mt-1 text-2xl font-bold">{s.count}</div>
              </button>
            );
          })}
        </div>

        {/* Table Card */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Cari nama pegawai, NIP, atau subindikator..."
                className="w-full pl-9 pr-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <CustomSelect
              value={indikatorFilter}
              onChange={(val) => setIndikatorFilter(val)}
              className="w-full sm:w-72"
              options={[
                { value: "", label: "Semua Subindikator Saya" },
                ...assignedIndikators.map((ind) => ({
                  value: ind.id,
                  label: ind.subindikator || ind.indikator,
                })),
              ]}
              placeholder="Semua Subindikator Saya"
            />
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-16 rounded-lg bg-gray-100 dark:bg-gray-700/40 animate-pulse"
                />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="p-12 text-center text-sm text-gray-500 dark:text-gray-400">
              Tidak ada pengajuan penilaian yang sesuai dengan filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 font-semibold text-gray-600 dark:text-gray-300">
                    <th className="py-3.5 px-4">Pegawai</th>
                    <th className="py-3.5 px-4">Indikator &amp; Subindikator</th>
                    <th className="py-3.5 px-4">Instrumen</th>
                    <th className="py-3.5 px-4">Tanggal</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {items.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-gray-50/80 dark:hover:bg-gray-700/30 transition-colors"
                    >
                      <td className="py-4 px-4">
                        <div className="font-semibold text-gray-900 dark:text-white">
                          {item.pegawai?.name || "-"}
                        </div>
                        <div className="text-gray-500 dark:text-gray-400">
                          NIP {item.pegawai?.nip || "-"}
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="font-semibold text-gray-900 dark:text-white">
                          {item.subindikator?.subindikator || "-"}
                        </div>
                        <div className="text-gray-500 dark:text-gray-400">
                          {item.subindikator?.indikator?.indikator || "-"}
                        </div>
                      </td>

                      <td className="py-4 px-4 text-gray-700 dark:text-gray-300">
                        {item.instrumen?.instrumen || "-"}
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap text-gray-600 dark:text-gray-300">
                        {formatDateIndo(item.created_at)}
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-3 py-1 rounded-full text-sm font-semibold ${
                            STATUS_BADGE[item.status] || STATUS_BADGE.Diajukan
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>

                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <IconButton
                          onClick={() => openDetailModal(item)}
                          variant={item.status === "Diajukan" ? "primary" : "blue"}
                          size="md"
                        >
                          <i
                            className={`fas ${
                              item.status === "Diajukan" ? "fa-check-double" : "fa-eye"
                            } mr-1.5 text-sm`}
                          />
                          <span>{item.status === "Diajukan" ? "Verifikasi" : "Detail"}</span>
                        </IconButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* Modal Detail & Approval */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
          onClick={() => !processing && setSelectedItem(null)}
        >
          <div
            className="w-full max-w-4xl bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  Verifikasi Pengajuan Penilaian
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {selectedItem.pegawai?.name} (NIP {selectedItem.pegawai?.nip})
                </p>
              </div>
              <button
                type="button"
                onClick={() => !processing && setSelectedItem(null)}
                className="p-2 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
              >
                <i className="fas fa-times" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
                <div>
                  <div className="text-gray-500 dark:text-gray-400">Indikator</div>
                  <div className="font-semibold text-gray-900 dark:text-white">
                    {selectedItem.subindikator?.indikator?.indikator || "-"}
                  </div>
                </div>
                <div>
                  <div className="text-gray-500 dark:text-gray-400">Subindikator</div>
                  <div className="font-semibold text-gray-900 dark:text-white">
                    {selectedItem.subindikator?.subindikator || "-"}
                  </div>
                </div>
                <div>
                  <div className="text-gray-500 dark:text-gray-400">Instrumen</div>
                  <div className="font-semibold text-gray-900 dark:text-white">
                    {selectedItem.instrumen?.instrumen || "-"}
                  </div>
                </div>
                <div>
                  <div className="text-gray-500 dark:text-gray-400">Status</div>
                  <div>
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-full text-sm font-semibold ${
                        STATUS_BADGE[selectedItem.status] || STATUS_BADGE.Diajukan
                      }`}
                    >
                      {selectedItem.status}
                    </span>
                  </div>
                </div>
              </div>

              {(selectedItem.file_url || selectedItem.bukti_dukung) && (
                <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 flex items-center justify-between gap-3">
                  <div className="font-semibold text-gray-800 dark:text-white">
                    Bukti Dukung Pengajuan
                  </div>
                  <IconButton
                    onClick={() => handleOpenBukti(selectedItem)}
                    disabled={openingFile}
                    variant="blue"
                    size="md"
                  >
                    {openingFile ? (
                      <i className="fas fa-spinner fa-spin mr-2 text-sm" />
                    ) : (
                      <i className="fas fa-external-link-alt mr-2 text-sm" />
                    )}
                    <span>Buka / Unduh Bukti Dukung</span>
                  </IconButton>
                </div>
              )}

              <div>
                <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                  Catatan Pengusul
                </label>
                <div className="w-full px-3 py-2.5 text-sm rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 text-gray-700 dark:text-gray-200 min-h-[64px] whitespace-pre-line">
                  {selectedItem.catatan || "-"}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                  Catatan Verifikator
                </label>
                <textarea
                  rows={3}
                  disabled={selectedItem.status !== "Diajukan"}
                  value={catatanVerifikator}
                  onChange={(e) => setCatatanVerifikator(e.target.value)}
                  placeholder="Tuliskan catatan persetujuan atau alasan penolakan..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white disabled:opacity-60"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 flex flex-wrap justify-end gap-3">
              <IconButton
                onClick={() => !processing && setSelectedItem(null)}
                variant="default"
                size="lg"
                disabled={processing}
              >
                Tutup
              </IconButton>
              {selectedItem.status === "Diajukan" && (
                <>
                  <IconButton
                    onClick={handleReject}
                    disabled={processing}
                    variant="danger"
                    size="lg"
                  >
                    Tolak
                  </IconButton>
                  <IconButton
                    onClick={handleApprove}
                    disabled={processing}
                    variant="blue"
                    size="lg"
                  >
                    {processing && <i className="fas fa-spinner fa-spin mr-2" />}
                    <span>Setujui Pengajuan</span>
                  </IconButton>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VerifikatorPortal;
