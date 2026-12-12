import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Swal from "sweetalert2";
import Breadcrumb from "../../components/Breadcrumb";
import { PRIMARY_COLORS } from "../../config/colors";
import {
  fetchRencanaSuksesiList,
  tetapkanRencanaSuksesi,
} from "../../services/apiService";

const STATUS_BADGE = {
  Disetujui:
    "bg-blue-50 text-[#3085d6] border border-blue-200 dark:bg-blue-900 dark:text-blue-200 dark:border-blue-800",
  Ditetapkan:
    "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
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

const PenetapanTalenta = () => {
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({ Disetujui: 0, Ditetapkan: 0 });
  const [statusFilter, setStatusFilter] = useState("Disetujui");
  const [searchQ, setSearchQ] = useState("");
  const [loading, setLoading] = useState(true);

  const [selectedItem, setSelectedItem] = useState(null);
  const [nomorSk, setNomorSk] = useState("");
  const [tanggalSk, setTanggalSk] = useState("");
  const [tmtJabatan, setTmtJabatan] = useState("");
  const [catatanPenetapan, setCatatanPenetapan] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.title = "Penetapan Talenta | SIMANTAP";
  }, []);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetchRencanaSuksesiList({
        stage: "penetapan",
        status: statusFilter,
        q: searchQ,
      });
      setItems(res?.data || []);
      if (res?.counts) setCounts(res.counts);
    } catch (err) {
      console.error("Error loading penetapan talenta:", err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQ]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openModal = (item) => {
    setSelectedItem(item);
    setNomorSk(item.nomor_sk || "");
    setTanggalSk(item.tanggal_sk || new Date().toISOString().split("T")[0]);
    setTmtJabatan(item.tmt_jabatan || item.target_pelantikan || new Date().toISOString().split("T")[0]);
    setCatatanPenetapan(item.catatan_penetapan || "");
  };

  const handleTetapkan = async (e) => {
    e.preventDefault();
    if (!selectedItem) return;
    if (!nomorSk.trim() || !tanggalSk || !tmtJabatan) {
      Swal.fire({
        icon: "warning",
        title: "Data SK Belum Lengkap",
        text: "Harap lengkapi Nomor SK, Tanggal SK, dan TMT Jabatan.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }

    const confirm = await Swal.fire({
      icon: "question",
      title: "Tetapkan Talenta?",
      text: `Talenta ${selectedItem.selected_pegawai?.name || ""} akan ditetapkan dengan Nomor SK ${nomorSk.trim()}.`,
      showCancelButton: true,
      confirmButtonText: "Ya, Tetapkan",
      cancelButtonText: "Batal",
      confirmButtonColor: PRIMARY_COLORS.blue,
      cancelButtonColor: PRIMARY_COLORS.red,
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;

    try {
      setSaving(true);
      await tetapkanRencanaSuksesi(selectedItem.id, {
        nomor_sk: nomorSk.trim(),
        tanggal_sk: tanggalSk,
        tmt_jabatan: tmtJabatan,
        catatan_penetapan: catatanPenetapan.trim() || null,
      });
      setSelectedItem(null);
      await loadData();
      window.dispatchEvent(new Event("penempatan-updated"));
      Swal.fire({
        icon: "success",
        title: "Penempatan Ditetapkan",
        text: "Talenta berhasil ditetapkan pada jabatan target suksesi.",
        timer: 2000,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Menetapkan",
        text: err.message || "Gagal menyimpan penetapan talenta.",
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
          Penetapan Talenta
        </h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Finalisasi penempatan suksesor yang telah disetujui dengan pencatatan Nomor SK, Tanggal SK, dan TMT Jabatan.
        </p>
      </div>

      {/* Status Strip */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xs mb-6 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-gray-200 dark:divide-gray-700 overflow-hidden">
        {[
          { key: "Disetujui", label: "Siap Ditetapkan", count: counts.Disetujui },
          { key: "Ditetapkan", label: "Sudah Ditetapkan", count: counts.Ditetapkan },
          {
            key: "",
            label: "Total Penempatan",
            count: (counts.Disetujui || 0) + (counts.Ditetapkan || 0),
          },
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

      {/* Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Cari nama talenta, NIP, jabatan, atau Nomor SK..."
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
              <i className="fas fa-user-tag text-lg" />
            </div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              Belum Ada Data Penetapan Talenta
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Suksesor yang telah disetujui di menu Approval Suksesor akan masuk ke sini untuk penetapan SK.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 font-semibold text-gray-600 dark:text-gray-300">
                  <th className="py-3.5 px-4">Talenta Terpilih</th>
                  <th className="py-3.5 px-4">Jabatan Target</th>
                  <th className="py-3.5 px-4">SK & TMT Jabatan</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50/80 dark:hover:bg-gray-700/30 transition-colors">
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
                          <div className="text-gray-500 dark:text-gray-400 mt-0.5">
                            NIP {item.selected_pegawai.nip} • {item.selected_pegawai.jabatan_name || "-"}
                          </div>
                        </div>
                      ) : (
                        "-"
                      )}
                    </td>

                    <td className="py-4 px-4">
                      <div className="font-semibold text-gray-900 dark:text-white">
                        {item.peta_jabatan?.nama_jabatan || "-"}
                      </div>
                      <div className="text-gray-500 dark:text-gray-400 mt-0.5">
                        {item.peta_jabatan?.unit_kerja || "-"}
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      {item.nomor_sk ? (
                        <div>
                          <div className="font-semibold text-gray-900 dark:text-white">
                            {item.nomor_sk}
                          </div>
                          <div className="text-gray-500 dark:text-gray-400 mt-0.5">
                            Tgl SK: {formatDateIndo(item.tanggal_sk)} • TMT: {formatDateIndo(item.tmt_jabatan)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-gray-400">Belum diinput</span>
                      )}
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex px-3 py-1 rounded-full text-sm font-semibold ${
                          STATUS_BADGE[item.status] || STATUS_BADGE.Disetujui
                        }`}
                      >
                        {item.status === "Disetujui" ? "Siap Ditetapkan" : "Ditetapkan"}
                      </span>
                    </td>

                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openModal(item)}
                        className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                          item.status === "Disetujui"
                            ? "bg-teal-600 hover:bg-teal-700 text-white"
                            : "bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800"
                        }`}
                      >
                        {item.status === "Disetujui" ? "Tetapkan SK" : "Detail SK"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Input / Detail SK Penetapan */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
          onClick={() => !saving && setSelectedItem(null)}
        >
          <div
            className="w-full max-w-xl bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  Penetapan Talenta
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                  <span>
                    {selectedItem.selected_pegawai?.name} → {selectedItem.peta_jabatan?.nama_jabatan}
                  </span>
                  {selectedItem.selected_pegawai?.nip && (
                    <a
                      href={`/detail-pegawai/${selectedItem.selected_pegawai.nip}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors"
                    >
                      <span>Detail Pegawai</span>
                      <i className="fas fa-external-link-alt text-xs" />
                    </a>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => !saving && setSelectedItem(null)}
                className="p-2 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
              >
                <i className="fas fa-times" />
              </button>
            </div>

            <form onSubmit={handleTetapkan} className="flex-1 overflow-y-auto p-6 space-y-4 text-sm">
              <div>
                <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                  Nomor SK Penempatan <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={selectedItem.status === "Ditetapkan"}
                  value={nomorSk}
                  onChange={(e) => setNomorSk(e.target.value)}
                  placeholder="Contoh: SK-821.2/124/SETJEN/2026"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                    Tanggal SK <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    disabled={selectedItem.status === "Ditetapkan"}
                    value={tanggalSk}
                    onChange={(e) => setTanggalSk(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                    TMT Jabatan <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    disabled={selectedItem.status === "Ditetapkan"}
                    value={tmtJabatan}
                    onChange={(e) => setTmtJabatan(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                  Catatan Penetapan (Opsional)
                </label>
                <textarea
                  rows={3}
                  disabled={selectedItem.status === "Ditetapkan"}
                  value={catatanPenetapan}
                  onChange={(e) => setCatatanPenetapan(e.target.value)}
                  placeholder="Keterangan tambahan pelantikan atau serah terima jabatan..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white disabled:opacity-60"
                />
              </div>
            </form>

            <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => !saving && setSelectedItem(null)}
                className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer"
              >
                Tutup
              </button>
              {selectedItem.status === "Disetujui" && (
                <button
                  type="button"
                  onClick={handleTetapkan}
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {saving && <i className="fas fa-spinner fa-spin" />}
                  <span>Tetapkan Talenta</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PenetapanTalenta;
