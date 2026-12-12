import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Swal from "sweetalert2";
import Breadcrumb from "../../components/Breadcrumb";
import { PRIMARY_COLORS } from "../../config/colors";
import {
  deleteRencanaSuksesi,
  fetchRencanaSuksesiList,
  forwardRencanaSuksesi,
  rejectRencanaSuksesi,
} from "../../services/apiService";

const STATUS_BADGE = {
  Diajukan:
    "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
  "Menunggu Approval":
    "bg-blue-50 text-[#3085d6] border border-blue-200 dark:bg-blue-900 dark:text-blue-200 dark:border-blue-800",
  Disetujui:
    "bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-900/30 dark:text-teal-300 dark:border-teal-800",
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

const RencanaSuksesi = () => {
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({
    all: 0,
    Diajukan: 0,
    "Menunggu Approval": 0,
    Disetujui: 0,
    Ditetapkan: 0,
    Ditolak: 0,
  });
  const [statusFilter, setStatusFilter] = useState("");
  const [searchQ, setSearchQ] = useState("");
  const [loading, setLoading] = useState(true);

  // Process modal
  const [selectedItem, setSelectedItem] = useState(null);
  const [selectedPegawaiIds, setSelectedPegawaiIds] = useState([]);
  const [targetPelantikan, setTargetPelantikan] = useState("");
  const [catatanRencana, setCatatanRencana] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.title = "Rencana Suksesi | SIMANTAP";
  }, []);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetchRencanaSuksesiList({
        stage: "rencana",
        status: statusFilter,
        q: searchQ,
      });
      setItems(res?.data || []);
      if (res?.counts) setCounts(res.counts);
    } catch (err) {
      console.error("Error loading rencana suksesi:", err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQ]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openModal = (item) => {
    setSelectedItem(item);
    const topThreeIds = (item.kandidat || [])
      .filter((c) => [7, 8, 9].includes(Number(c.kotak_rank)))
      .slice(0, 3)
      .map((c) => c.pegawai_id);
    setSelectedPegawaiIds(topThreeIds);
    setTargetPelantikan(item.target_pelantikan || "");
    setCatatanRencana(item.catatan_rencana || "");
  };

  const toggleCandidate = (cand) => {
    if (![7, 8, 9].includes(Number(cand.kotak_rank))) return;
    setSelectedPegawaiIds((prev) =>
      prev.includes(cand.pegawai_id)
        ? prev.filter((id) => id !== cand.pegawai_id)
        : [...prev, cand.pegawai_id]
    );
  };

  const handleForward = async () => {
    if (!selectedItem) return;
    if (selectedPegawaiIds.length === 0) {
      Swal.fire({
        icon: "warning",
        title: "Kandidat Belum Dipilih",
        text: "Pilih minimal 1 kandidat di Kotak 7, 8, atau 9 untuk diteruskan ke Approval Suksesor.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }

    const confirm = await Swal.fire({
      icon: "question",
      title: "Teruskan ke Approval Suksesor?",
      text: `Sebanyak ${selectedPegawaiIds.length} kandidat terpilih akan diteruskan ke tahap Approval Suksesor.`,
      showCancelButton: true,
      confirmButtonText: "Ya, Teruskan",
      cancelButtonText: "Batal",
      confirmButtonColor: PRIMARY_COLORS.blue,
      cancelButtonColor: PRIMARY_COLORS.red,
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;

    try {
      setSaving(true);
      await forwardRencanaSuksesi(selectedItem.id, {
        selected_pegawai_ids: selectedPegawaiIds,
        selected_pegawai_id: selectedPegawaiIds[0] || null,
        target_pelantikan: targetPelantikan || null,
        catatan_rencana: catatanRencana.trim() || null,
      });
      setSelectedItem(null);
      await loadData();
      window.dispatchEvent(new Event("penempatan-updated"));
      Swal.fire({
        icon: "success",
        title: "Diteruskan ke Approval",
        text: "Rencana suksesi kini masuk ke tahap Approval Suksesor.",
        timer: 2000,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal",
        text: err.message || "Gagal meneruskan rencana suksesi.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReject = async () => {
    if (!selectedItem) return;
    if (!catatanRencana.trim()) {
      Swal.fire({
        icon: "warning",
        title: "Alasan Diperlukan",
        text: "Isi catatan rencana sebagai alasan penolakan terlebih dahulu.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }

    const confirm = await Swal.fire({
      icon: "warning",
      title: "Tolak Rencana Suksesi?",
      text: "Usulan rencana suksesi ini akan ditandai sebagai Ditolak.",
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
        catatan_approval: catatanRencana.trim(),
      });
      setSelectedItem(null);
      await loadData();
      window.dispatchEvent(new Event("penempatan-updated"));
      Swal.fire({
        icon: "success",
        title: "Ditolak",
        text: "Rencana suksesi telah ditolak.",
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal",
        text: err.message || "Gagal menolak rencana suksesi.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    const confirm = await Swal.fire({
      icon: "warning",
      title: "Hapus Rencana Suksesi?",
      text: `Usulan suksesi untuk jabatan ${item.peta_jabatan?.nama_jabatan || "ini"} akan dihapus.`,
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: PRIMARY_COLORS.red,
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;

    try {
      await deleteRencanaSuksesi(item.id);
      await loadData();
      window.dispatchEvent(new Event("penempatan-updated"));
      Swal.fire({
        icon: "success",
        title: "Terhapus",
        text: "Rencana suksesi berhasil dihapus.",
        timer: 1600,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Menghapus",
        text: err.message || "Gagal menghapus rencana suksesi.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    }
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-[1440px] mx-auto">
      <Breadcrumb />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
            Rencana Suksesi
          </h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Kelola usulan rencana suksesi dari Kelompok Rencana Suksesi, jadwalkan target pelantikan, dan teruskan ke tahap Approval Suksesor.
          </p>
        </div>

        <Link
          to="/akuisisi/kelompok-rencana-suksesi"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors self-start sm:self-auto"
        >
          <i className="fas fa-sitemap" />
          <span>Buka Kelompok Rencana Suksesi</span>
        </Link>
      </div>

      {/* Pipeline Summary Strip */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xs mb-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-gray-200 dark:divide-gray-700 overflow-hidden">
        {[
          { key: "", label: "Semua Usulan", count: counts.all },
          { key: "Diajukan", label: "Diajukan", count: counts.Diajukan },
          { key: "Menunggu Approval", label: "Menunggu Approval", count: counts["Menunggu Approval"] },
          { key: "Disetujui", label: "Siap Ditetapkan", count: counts.Disetujui },
          { key: "Ditetapkan", label: "Ditetapkan", count: counts.Ditetapkan },
          { key: "Ditolak", label: "Ditolak", count: counts.Ditolak },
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

      {/* Main Table Card */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Cari jabatan, unit kerja, atau nama kandidat..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>
          <div className="text-sm text-gray-500 dark:text-gray-400">
            Menampilkan <strong className="text-gray-900 dark:text-white">{items.length}</strong> data
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 rounded-lg bg-gray-100 dark:bg-gray-700/40 animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 flex items-center justify-center mx-auto mb-3">
              <i className="fas fa-map-signs text-lg" />
            </div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              Belum Ada Rencana Suksesi
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Ajukan rencana suksesi dari menu Akuisisi Talenta → Kelompok Rencana Suksesi.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 font-semibold text-gray-600 dark:text-gray-300">
                  <th className="py-3.5 px-4">Jabatan Target</th>
                  <th className="py-3.5 px-4">Jalur & Kandidat</th>
                  <th className="py-3.5 px-4">Kandidat Utama</th>
                  <th className="py-3.5 px-4">Tanggal Ajuan</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50/80 dark:hover:bg-gray-700/30 transition-colors">
                    <td className="py-4 px-4">
                      <div className="font-semibold text-gray-900 dark:text-white">
                        {item.peta_jabatan?.nama_jabatan || "-"}
                      </div>
                      <div className="text-gray-500 dark:text-gray-400 mt-0.5">
                        {item.peta_jabatan?.unit_kerja || "-"}
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      <span className="inline-flex px-2.5 py-0.5 rounded-full text-sm font-semibold capitalize bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200">
                        {item.jalur_utama}
                      </span>
                      <div className="text-gray-500 dark:text-gray-400 mt-1">
                        {(item.kandidat || []).length} kandidat diusulkan
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      {item.selected_pegawai ? (
                        <div>
                          <a
                            href={`/detail-pegawai/${item.selected_pegawai.nip}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-semibold text-gray-900 dark:text-white hover:text-[#3085d6] hover:underline"
                          >
                            <span>{item.selected_pegawai.name}</span>
                            <i className="fas fa-external-link-alt text-xs text-[#3085d6]" />
                          </a>
                          <div className="text-gray-500 dark:text-gray-400">
                            NIP {item.selected_pegawai.nip}
                          </div>
                        </div>
                      ) : (
                        <span className="text-gray-400">Belum dipilih</span>
                      )}
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap text-gray-600 dark:text-gray-300">
                      {formatDateIndo(item.submitted_at || item.created_at)}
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
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openModal(item)}
                          className="px-3 py-1.5 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer"
                        >
                          {item.status === "Diajukan" ? "Proses" : "Detail"}
                        </button>
                        {(item.status === "Diajukan" || item.status === "Ditolak") && (
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 cursor-pointer"
                            title="Hapus"
                          >
                            <i className="fas fa-trash" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Detail & Proses ke Approval */}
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
                  {selectedItem.peta_jabatan?.nama_jabatan}
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {selectedItem.peta_jabatan?.unit_kerja} • Jalur{" "}
                  <span className="capitalize font-semibold">{selectedItem.jalur_utama}</span>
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
              {selectedItem.catatan_pengajuan && (
                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
                  <div className="font-semibold text-gray-600 dark:text-gray-300 mb-1">
                    Catatan Pengajuan Awal:
                  </div>
                  <p className="text-gray-800 dark:text-gray-200">
                    {selectedItem.catatan_pengajuan}
                  </p>
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <label className="block font-semibold text-gray-700 dark:text-gray-200">
                    Daftar Kandidat ({(selectedItem.kandidat || []).length}) — Khusus Kotak 7, 8, dan 9
                  </label>
                  {selectedItem.status === "Diajukan" && (
                    <span className="text-sm font-semibold text-[#3085d6] dark:text-blue-300">
                      {selectedPegawaiIds.length} kandidat dipilih
                    </span>
                  )}
                </div>
                <div className="space-y-2.5">
                  {(selectedItem.kandidat || []).map((cand, idx) => {
                    const isEligible = [7, 8, 9].includes(Number(cand.kotak_rank));
                    const checked = isEligible && selectedPegawaiIds.includes(cand.pegawai_id);
                    const disabled = selectedItem.status !== "Diajukan" || !isEligible;
                    return (
                      <label
                        key={cand.pegawai_id || idx}
                        className={`flex items-start gap-3 p-3.5 rounded-xl border transition-colors ${
                          disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                        } ${
                          checked
                            ? "border-[#3085d6] bg-blue-50 dark:bg-blue-900/40"
                            : "border-gray-200 dark:border-gray-700"
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={disabled}
                          checked={checked}
                          onChange={() => toggleCandidate(cand)}
                          className="mt-1 rounded text-teal-600"
                        />
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-gray-900 dark:text-white">
                              #{idx + 1} {cand.nama}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {!isEligible && (
                                <span className="px-2.5 py-0.5 rounded-full text-sm font-semibold bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300">
                                  Di luar Kotak 7–9
                                </span>
                              )}
                              <span className="px-2.5 py-0.5 rounded-full text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200">
                                Kotak {cand.kotak_rank ?? "-"} • Nilai {cand.nilai_akhir_talenta ?? cand.nilai_talenta ?? "-"}
                              </span>
                              {cand.nip && (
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
                              )}
                            </div>
                          </div>
                          <div className="text-gray-500 dark:text-gray-400 mt-0.5">
                            NIP {cand.nip} • {cand.jabatan || "-"}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                    Target Tanggal Pelantikan (Opsional)
                  </label>
                  <input
                    type="date"
                    disabled={selectedItem.status !== "Diajukan"}
                    value={targetPelantikan}
                    onChange={(e) => setTargetPelantikan(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                  Catatan Rencana Suksesi
                </label>
                <textarea
                  rows={3}
                  disabled={selectedItem.status !== "Diajukan"}
                  value={catatanRencana}
                  onChange={(e) => setCatatanRencana(e.target.value)}
                  placeholder="Catatan verifikasi rencana suksesi atau alasan penolakan..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white disabled:opacity-60"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => !saving && setSelectedItem(null)}
                className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer"
              >
                Tutup
              </button>
              {selectedItem.status === "Diajukan" && (
                <>
                  <button
                    type="button"
                    onClick={handleReject}
                    disabled={saving}
                    className="px-4 py-2 rounded-lg text-sm font-semibold bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 cursor-pointer disabled:opacity-50"
                  >
                    Tolak Usulan
                  </button>
                  <button
                    type="button"
                    onClick={handleForward}
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {saving && <i className="fas fa-spinner fa-spin" />}
                    <span>Teruskan ke Approval Suksesor</span>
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

export default RencanaSuksesi;
