import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Swal from "sweetalert2";
import Breadcrumb from "../../components/Breadcrumb";
import { PRIMARY_COLORS } from "../../config/colors";
import {
  approveRencanaSuksesi,
  fetchRencanaSuksesiList,
  rejectRencanaSuksesi,
} from "../../services/apiService";

const STATUS_BADGE = {
  "Menunggu Approval":
    "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
  Disetujui:
    "bg-blue-50 text-[#3085d6] border border-blue-200 dark:bg-blue-900 dark:text-blue-200 dark:border-blue-800",
  Ditetapkan:
    "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
  Ditolak:
    "bg-red-50 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800",
};

const formatDateIndo = (isoStr) => {
  if (!isoStr) return "-";
  const d = new Date(isoStr.length === 10 ? `${isoStr}T00:00:00` : isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const ApprovalSuksesor = () => {
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({
    "Menunggu Approval": 0,
    Disetujui: 0,
    Ditetapkan: 0,
    Ditolak: 0,
  });
  const [statusFilter, setStatusFilter] = useState("Menunggu Approval");
  const [searchQ, setSearchQ] = useState("");
  const [loading, setLoading] = useState(true);

  const [selectedItem, setSelectedItem] = useState(null);
  const [approvedPegawaiId, setApprovedPegawaiId] = useState("");
  const [catatanApproval, setCatatanApproval] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.title = "Approval Suksesor | SIMANTAP";
  }, []);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetchRencanaSuksesiList({
        stage: "approval",
        status: statusFilter,
        q: searchQ,
      });
      setItems(res?.data || []);
      if (res?.counts) setCounts(res.counts);
    } catch (err) {
      console.error("Error loading approval suksesor:", err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQ]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openModal = (item) => {
    setSelectedItem(item);
    setApprovedPegawaiId(
      item.selected_pegawai_id || item.kandidat?.[0]?.pegawai_id || ""
    );
    setCatatanApproval(item.catatan_approval || "");
  };

  const handleApprove = async () => {
    if (!selectedItem || !approvedPegawaiId) {
      Swal.fire({
        icon: "warning",
        title: "Pilih Suksesor",
        text: "Pilih salah satu kandidat yang akan disetujui sebagai suksesor.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }

    const selectedCand = (selectedItem.kandidat || []).find(
      (c) => c.pegawai_id === approvedPegawaiId
    );
    const confirm = await Swal.fire({
      icon: "question",
      title: "Setujui Suksesor?",
      text: `Anda akan menyetujui ${selectedCand?.nama || "kandidat terpilih"} untuk dilanjutkan ke tahap Penetapan Talenta.`,
      showCancelButton: true,
      confirmButtonText: "Ya, Setujui",
      cancelButtonText: "Batal",
      confirmButtonColor: PRIMARY_COLORS.blue,
      cancelButtonColor: PRIMARY_COLORS.red,
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;

    try {
      setSaving(true);
      await approveRencanaSuksesi(selectedItem.id, {
        selected_pegawai_id: approvedPegawaiId,
        catatan_approval: catatanApproval.trim() || null,
      });
      setSelectedItem(null);
      await loadData();
      window.dispatchEvent(new Event("penempatan-updated"));
      Swal.fire({
        icon: "success",
        title: "Suksesor Disetujui",
        text: "Suksesor disetujui dan diteruskan ke tahap Penetapan Talenta.",
        timer: 2000,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Menyetujui",
        text: err.message || "Terjadi kesalahan saat menyetujui suksesor.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReject = async () => {
    if (!selectedItem) return;
    if (!catatanApproval.trim()) {
      Swal.fire({
        icon: "warning",
        title: "Alasan Penolakan Diperlukan",
        text: "Harap isi catatan persetujuan/alasan penolakan terlebih dahulu.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }

    const confirm = await Swal.fire({
      icon: "warning",
      title: "Tolak Usulan Suksesor?",
      text: "Usulan suksesor ini akan ditandai sebagai Ditolak.",
      showCancelButton: true,
      confirmButtonText: "Ya, Tolak",
      cancelButtonText: "Batal",
      confirmButtonColor: PRIMARY_COLORS.blue,
      cancelButtonColor: PRIMARY_COLORS.red,
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;

    try {
      setSaving(true);
      await rejectRencanaSuksesi(selectedItem.id, {
        catatan_approval: catatanApproval.trim(),
      });
      setSelectedItem(null);
      await loadData();
      window.dispatchEvent(new Event("penempatan-updated"));
      Swal.fire({
        icon: "success",
        title: "Usulan Ditolak",
        text: "Usulan suksesor telah ditolak.",
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Menolak",
        text: err.message || "Gagal menolak usulan suksesor.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-[1440px] mx-auto">
      <Breadcrumb />

      <div className="mb-6">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
          Approval Suksesor
        </h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Tinjau perbandingan kandidat suksesor dan berikan persetujuan akhir sebelum masuk ke Penetapan Talenta.
        </p>
      </div>

      {/* Status Strip */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xs mb-6 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-gray-200 dark:divide-gray-700 overflow-hidden">
        {[
          { key: "Menunggu Approval", label: "Menunggu Approval", count: counts["Menunggu Approval"] },
          { key: "Disetujui", label: "Disetujui (Siap Ditetapkan)", count: counts.Disetujui },
          { key: "Ditetapkan", label: "Sudah Ditetapkan", count: counts.Ditetapkan },
          { key: "Ditolak", label: "Ditolak", count: counts.Ditolak },
        ].map((s) => {
          const active = statusFilter === s.key;
          return (
            <button
              key={s.key}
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

      {/* Main List */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Cari jabatan, unit kerja, atau kandidat..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>
          <button
            type="button"
            onClick={() => setStatusFilter("")}
            className="text-sm font-semibold text-[#3085d6] dark:text-blue-300 hover:underline cursor-pointer self-start sm:self-auto"
          >
            Tampilkan Semua Status
          </button>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 rounded-lg bg-gray-100 dark:bg-gray-700/40 animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 flex items-center justify-center mx-auto mb-3">
              <i className="fas fa-user-check text-lg" />
            </div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              Tidak Ada Usulan pada Status Ini
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Usulan suksesor yang diteruskan dari Rencana Suksesi akan muncul di sini.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200 dark:divide-gray-700">
            {items.map((item) => (
              <div
                key={item.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 hover:bg-gray-50/70 dark:hover:bg-gray-700/20 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-3 py-0.5 rounded-full text-sm font-semibold ${
                        STATUS_BADGE[item.status] || STATUS_BADGE["Menunggu Approval"]
                      }`}
                    >
                      {item.status}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-sm font-semibold capitalize bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200">
                      Jalur {item.jalur_utama}
                    </span>
                    {item.target_pelantikan && (
                      <span className="text-sm text-gray-500 dark:text-gray-400">
                        • Target Pelantikan: {formatDateIndo(item.target_pelantikan)}
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-gray-900 dark:text-white">
                    {item.peta_jabatan?.nama_jabatan}
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-300">
                    {item.peta_jabatan?.unit_kerja} • Usulan Utama:{" "}
                    <strong>{item.selected_pegawai?.name || "-"}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openModal(item)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer"
                  >
                    <i className="fas fa-check-double" />
                    <span>
                      {item.status === "Menunggu Approval"
                        ? "Tinjau & Putuskan"
                        : "Lihat Keputusan"}
                    </span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Tinjau & Approval */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
          onClick={() => !saving && setSelectedItem(null)}
        >
          <div
            className="w-full max-w-3xl bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  Persetujuan Suksesor — {selectedItem.peta_jabatan?.nama_jabatan}
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {selectedItem.peta_jabatan?.unit_kerja}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !saving && setSelectedItem(null)}
                className="p-2 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
              >
                <i className="fas fa-times" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm">
              {selectedItem.catatan_rencana && (
                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
                  <div className="font-semibold text-gray-600 dark:text-gray-300 mb-1">
                    Catatan Tim Rencana Suksesi:
                  </div>
                  <p className="text-gray-800 dark:text-gray-200">
                    {selectedItem.catatan_rencana}
                  </p>
                </div>
              )}

              <div>
                <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-2">
                  Pilih Suksesor yang Disetujui
                </label>
                <div className="space-y-3">
                  {(selectedItem.kandidat || []).map((cand, idx) => {
                    const checked = approvedPegawaiId === cand.pegawai_id;
                    const disabled = selectedItem.status !== "Menunggu Approval";
                    return (
                      <label
                        key={cand.pegawai_id || idx}
                        className={`block p-4 rounded-xl border transition-colors ${
                          disabled ? "cursor-default" : "cursor-pointer"
                        } ${
                          checked
                            ? "border-[#3085d6] bg-blue-50 dark:bg-blue-900/40"
                            : "border-gray-200 dark:border-gray-700"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="radio"
                            disabled={disabled}
                            name="approval_kandidat"
                            checked={checked}
                            onChange={() => setApprovedPegawaiId(cand.pegawai_id)}
                            className="mt-1 text-teal-600"
                          />
                          <div className="flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-gray-900 dark:text-white">
                                #{idx + 1} {cand.nama}
                              </span>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2.5 py-0.5 rounded-full text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200">
                                  Kotak {cand.kotak_rank ?? "-"}
                                </span>
                                <a
                                  href={`/detail-pegawai/${cand.nip}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors"
                                >
                                  <span>Detail Pegawai</span>
                                  <i className="fas fa-external-link-alt text-xs" />
                                </a>
                              </div>
                            </div>
                            <div className="text-gray-500 dark:text-gray-400 mt-0.5">
                              NIP {cand.nip} • {cand.jabatan || "-"}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-4 text-gray-700 dark:text-gray-300">
                              <span>
                                Potensial: <strong>{cand.nilai_potensial ?? "-"}</strong>
                              </span>
                              <span>
                                Kinerja: <strong>{cand.nilai_kinerja ?? "-"}</strong>
                              </span>
                              <span>
                                Nilai Akhir: <strong>{cand.nilai_akhir_talenta ?? cand.nilai_talenta ?? "-"}</strong>
                              </span>
                            </div>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                  Catatan Persetujuan / Penolakan
                </label>
                <textarea
                  rows={3}
                  disabled={selectedItem.status !== "Menunggu Approval"}
                  value={catatanApproval}
                  onChange={(e) => setCatatanApproval(e.target.value)}
                  placeholder="Tuliskan pertimbangan persetujuan atau alasan penolakan..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white disabled:opacity-60"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => !saving && setSelectedItem(null)}
                className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer"
              >
                Tutup
              </button>
              {selectedItem.status === "Menunggu Approval" && (
                <>
                  <button
                    type="button"
                    onClick={handleReject}
                    disabled={saving}
                    className="px-4 py-2 rounded-lg text-sm font-semibold bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 cursor-pointer disabled:opacity-50"
                  >
                    Tolak
                  </button>
                  <button
                    type="button"
                    onClick={handleApprove}
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {saving && <i className="fas fa-spinner fa-spin" />}
                    <span>Setujui Suksesor</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ApprovalSuksesor;
