import { useCallback, useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";
import Breadcrumb from "../../components/Breadcrumb";
import IconButton from "../../components/IconButton";
import SearchableSelect from "../../components/SearchableSelect";
import CustomSelect from "../../components/CustomSelect";
import { PRIMARY_COLORS } from "../../config/colors";
import {
  createVerifikatorPengajuan,
  deleteVerifikatorPengajuan,
  fetchPegawaiList,
  fetchVerifikatorIndikatorOptions,
  fetchVerifikatorPengajuans,
  updateVerifikatorPengajuan,
} from "../../services/apiService";

const PENEMPATAN_MENU_OPTIONS = [
  {
    key: "rencana_suksesi",
    label: "Rencana Suksesi",
    desc: "Proses usulan rencana suksesi & teruskan ke approval suksesor",
    icon: "fas fa-map-signs",
  },
  {
    key: "approval_suksesor",
    label: "Approval Suksesor",
    desc: "Tinjau kandidat & berikan persetujuan akhir suksesor",
    icon: "fas fa-user-check",
  },
  {
    key: "penetapan_talenta",
    label: "Penetapan Talenta",
    desc: "Catat Nomor SK, Tanggal SK, dan TMT Jabatan suksesor",
    icon: "fas fa-user-tag",
  },
];

const PENEMPATAN_LABEL_MAP = {
  rencana_suksesi: "Rencana Suksesi",
  approval_suksesor: "Approval Suksesor",
  penetapan_talenta: "Penetapan Talenta",
};

const Avatar = ({ src, name }) => {
  if (src) {
    const imgSrc =
      src.startsWith("data:") || src.startsWith("http")
        ? src
        : `data:image/jpeg;base64,${src}`;
    return (
      <img
        src={imgSrc}
        alt={name}
        className="w-10 h-10 rounded-full object-cover border border-gray-200 dark:border-gray-700 flex-shrink-0"
      />
    );
  }
  const initials = String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  return (
    <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 text-sm font-semibold flex items-center justify-center flex-shrink-0">
      {initials || "?"}
    </div>
  );
};

const VerifikatorPengajuan = () => {
  const [items, setItems] = useState([]);
  const [indikatorOptions, setIndikatorOptions] = useState([]);
  const [pegawaiList, setPegawaiList] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [selectedPegawaiId, setSelectedPegawaiId] = useState("");
  const [selectedIndikatorIds, setSelectedIndikatorIds] = useState([]);
  const [selectedPenempatanMenus, setSelectedPenempatanMenus] = useState([]);
  const [formStatus, setFormStatus] = useState("aktif");
  const [formCatatan, setFormCatatan] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.title = "Verifikator Pengajuan & Akses Penempatan | SIMANTAP";
  }, []);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [listRes, indRes, pegRes] = await Promise.all([
        fetchVerifikatorPengajuans(),
        fetchVerifikatorIndikatorOptions(),
        fetchPegawaiList({ with_pagination: false }),
      ]);
      setItems(listRes?.data || []);
      setIndikatorOptions(indRes?.data || []);
      const pegRows = pegRes?.data?.data || pegRes?.data || [];
      setPegawaiList(Array.isArray(pegRows) ? pegRows : []);
    } catch (err) {
      console.error("Failed to load verifikator data:", err);
      Swal.fire({
        icon: "error",
        title: "Gagal Memuat Data",
        text: err.message || "Gagal memuat data verifikator pengajuan.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const pegawaiOptions = useMemo(() => {
    const assignedPegawaiIds = new Set(
      items
        .filter((it) => !editingItem || it.id !== editingItem.id)
        .map((it) => it.pegawai_id)
    );
    return pegawaiList
      .filter((p) => !assignedPegawaiIds.has(p.id))
      .map((p) => ({
        value: p.id,
        label: `${p.nama || p.name} (${p.nip})${p.jabatan ? ` — ${p.jabatan}` : p.jabatan_name ? ` — ${p.jabatan_name}` : ""}`,
      }));
  }, [pegawaiList, items, editingItem]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter && item.status !== statusFilter) return false;
      if (!q) return true;
      const p = item.pegawai || {};
      const matchPegawai =
        (p.name || "").toLowerCase().includes(q) ||
        (p.nip || "").toLowerCase().includes(q) ||
        (p.jabatan_name || "").toLowerCase().includes(q);
      const matchInd = (item.indikators || []).some((ind) =>
        (ind.indikator || "").toLowerCase().includes(q)
      );
      const matchPenempatan = (item.penempatan_menus || []).some((m) =>
        (PENEMPATAN_LABEL_MAP[m] || m).toLowerCase().includes(q)
      );
      return matchPegawai || matchInd || matchPenempatan;
    });
  }, [items, searchQuery, statusFilter]);

  const stats = useMemo(() => {
    const total = items.length;
    const aktif = items.filter((i) => i.status === "aktif").length;
    const withIndikator = items.filter((i) => (i.indikator_ids || []).length > 0).length;
    const withPenempatan = items.filter((i) => (i.penempatan_menus || []).length > 0).length;
    return { total, aktif, withIndikator, withPenempatan };
  }, [items]);

  const openCreateModal = () => {
    setEditingItem(null);
    setSelectedPegawaiId("");
    setSelectedIndikatorIds([]);
    setSelectedPenempatanMenus([]);
    setFormStatus("aktif");
    setFormCatatan("");
    setIsModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setSelectedPegawaiId(item.pegawai_id);
    setSelectedIndikatorIds(
      item.subindikator_ids?.length ? item.subindikator_ids : item.indikator_ids || []
    );
    setSelectedPenempatanMenus(item.penempatan_menus || []);
    setFormStatus(item.status || "aktif");
    setFormCatatan(item.catatan || "");
    setIsModalOpen(true);
  };

  const toggleIndikator = (indId) => {
    setSelectedIndikatorIds((prev) =>
      prev.includes(indId) ? prev.filter((id) => id !== indId) : [...prev, indId]
    );
  };

  const togglePenempatanMenu = (key) => {
    setSelectedPenempatanMenus((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selectedPegawaiId) {
      Swal.fire({
        icon: "warning",
        title: "Pegawai Belum Dipilih",
        text: "Pilih pegawai yang akan ditetapkan sebagai verifikator / pengelola.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }

    if (selectedIndikatorIds.length === 0 && selectedPenempatanMenus.length === 0) {
      Swal.fire({
        icon: "warning",
        title: "Hak Akses Belum Dipilih",
        text: "Pilih minimal 1 subindikator pengajuan atau 1 akses menu Penempatan Talenta.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
      return;
    }

    const payload = {
      pegawai_id: selectedPegawaiId,
      status: formStatus,
      catatan: formCatatan.trim() || null,
      subindikator_ids: selectedIndikatorIds,
      penempatan_menus: selectedPenempatanMenus,
    };

    try {
      setSaving(true);
      if (editingItem) {
        await updateVerifikatorPengajuan(editingItem.id, payload);
      } else {
        await createVerifikatorPengajuan(payload);
      }
      setIsModalOpen(false);
      await loadAll();
      Swal.fire({
        icon: "success",
        title: "Berhasil",
        text: editingItem
          ? "Data verifikator pengajuan berhasil diperbarui."
          : "Verifikator pengajuan berhasil ditetapkan.",
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Menyimpan",
        text: err.message || "Terjadi kesalahan saat menyimpan data.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    const confirm = await Swal.fire({
      icon: "warning",
      title: "Hapus Verifikator Pengajuan?",
      text: `Hak akses untuk ${item.pegawai?.name || "pegawai ini"} akan dihapus.`,
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: PRIMARY_COLORS.blue,
      cancelButtonColor: PRIMARY_COLORS.red,
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;

    try {
      await deleteVerifikatorPengajuan(item.id);
      await loadAll();
      Swal.fire({
        icon: "success",
        title: "Terhapus",
        text: "Data verifikator pengajuan telah dihapus.",
        timer: 1600,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Menghapus",
        text: err.message || "Tidak dapat menghapus data verifikator.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    }
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-[1440px] mx-auto">
      <Breadcrumb />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
            Verifikator Pengajuan &amp; Akses Penempatan
          </h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Tetapkan pegawai yang berwenang melakukan approval pengajuan penilaian per indikator serta akses khusus halaman Penempatan Talenta.
          </p>
        </div>

        <IconButton onClick={openCreateModal} variant="blue" size="lg">
          <i className="fas fa-user-plus mr-2" />
          Tetapkan Verifikator
        </IconButton>
      </div>

      {/* Stats Strip */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xs mb-6 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-gray-200 dark:divide-gray-700">
        {[
          { label: "Total Terdaftar", value: stats.total, icon: "fa-users" },
          { label: "Status Aktif", value: stats.aktif, icon: "fa-check-circle" },
          { label: "Verifikator Indikator", value: stats.withIndikator, icon: "fa-file-signature" },
          { label: "Akses Penempatan Talenta", value: stats.withPenempatan, icon: "fa-user-tie" },
        ].map((st) => (
          <div key={st.label} className="p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-gray-500 dark:text-gray-400">
                {st.label}
              </div>
              <div className="mt-1 text-2xl font-bold text-gray-900 dark:text-white">
                {st.value}
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 flex items-center justify-center">
              <i className={`fas ${st.icon}`} />
            </div>
          </div>
        ))}
      </div>

      {/* Table Card */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama pegawai, NIP, indikator, atau menu..."
              className="w-full pl-9 pr-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <CustomSelect
              value={statusFilter}
              onChange={(val) => setStatusFilter(val)}
              className="w-44"
              options={[
                { value: "", label: "Semua Status" },
                { value: "aktif", label: "Aktif" },
                { value: "nonaktif", label: "Nonaktif" },
              ]}
              placeholder="Semua Status"
            />
          </div>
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
        ) : filteredItems.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 flex items-center justify-center mx-auto mb-3">
              <i className="fas fa-user-check text-lg" />
            </div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              Belum Ada Verifikator Pengajuan
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Klik tombol &ldquo;Tetapkan Verifikator&rdquo; untuk memberikan wewenang approval pengajuan atau akses Penempatan Talenta.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 text-sm font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  <th className="py-3.5 px-4">Pegawai</th>
                  <th className="py-3.5 px-4">Indikator Pengajuan</th>
                  <th className="py-3.5 px-4">Akses Penempatan Talenta</th>
                  <th className="py-3.5 px-4 w-28">Status</th>
                  <th className="py-3.5 px-4 w-28 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700 text-sm">
                {filteredItems.map((item) => {
                  const p = item.pegawai || {};
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-gray-50/80 dark:hover:bg-gray-700/30 transition-colors align-top"
                    >
                      <td className="py-4 px-4">
                        <div className="flex items-start gap-3">
                          <Avatar src={p.avatar} name={p.name} />
                          <div>
                            <div className="font-semibold text-gray-900 dark:text-white">
                              {p.name || "-"}
                            </div>
                            <div className="text-sm text-gray-500 dark:text-gray-400 font-mono">
                              {p.nip || "-"}
                            </div>
                            {p.jabatan_name && (
                              <div className="text-sm text-gray-600 dark:text-gray-300 mt-0.5">
                                {p.jabatan_name}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        {(item.indikators || []).length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {item.indikators.map((ind) => (
                              <span
                                key={ind.id}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-sm font-medium bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 border border-blue-200/80 dark:border-blue-800/60"
                              >
                                <i className="fas fa-check-square text-xs opacity-75" />
                                <span>{ind.subindikator || ind.indikator}</span>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-gray-400 italic">Tidak ada</span>
                        )}
                      </td>

                      <td className="py-4 px-4">
                        {(item.penempatan_menus || []).length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {item.penempatan_menus.map((m) => (
                              <span
                                key={m}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-sm font-medium bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800/60"
                              >
                                <i className="fas fa-user-shield text-xs opacity-75" />
                                <span>{PENEMPATAN_LABEL_MAP[m] || m}</span>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-gray-400 italic">Tidak ada</span>
                        )}
                      </td>

                      <td className="py-4 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-sm font-semibold ${
                            item.status === "aktif"
                              ? "bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300"
                              : "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.status === "aktif" ? "bg-emerald-500" : "bg-gray-400"
                            }`}
                          />
                          {item.status === "aktif" ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>

                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="p-2 rounded-lg bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 cursor-pointer"
                            title="Edit"
                          >
                            <i className="fas fa-edit text-sm" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            className="p-2 rounded-lg bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 cursor-pointer"
                            title="Hapus"
                          >
                            <i className="fas fa-trash text-sm" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Add/Edit */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
          onClick={() => !saving && setIsModalOpen(false)}
        >
          <div
            className="w-full max-w-3xl bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  {editingItem
                    ? "Edit Verifikator Pengajuan & Akses"
                    : "Tetapkan Verifikator Pengajuan & Akses"}
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Pilih pegawai, indikator pengajuan yang dapat disetujui, serta akses menu Penempatan Talenta.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !saving && setIsModalOpen(false)}
                className="p-2 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
              >
                <i className="fas fa-times" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-5 text-sm">
              <div>
                <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                  Pilih Pegawai <span className="text-red-500">*</span>
                </label>
                <SearchableSelect
                  options={pegawaiOptions}
                  value={selectedPegawaiId}
                  onChange={(val) => setSelectedPegawaiId(val || "")}
                  placeholder="Cari nama atau NIP pegawai..."
                  disabled={Boolean(editingItem) || saving}
                />
              </div>

              {/* Indikator Pengajuan */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block font-semibold text-gray-700 dark:text-gray-200">
                    Subindikator Pengajuan yang Diampu (Approval Pengajuan)
                  </label>
                  <span className="text-sm font-semibold text-[#3085d6] dark:text-blue-300">
                    {selectedIndikatorIds.length} subindikator dipilih
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {indikatorOptions.map((ind) => {
                    const checked = selectedIndikatorIds.includes(ind.id);
                    return (
                      <label
                        key={ind.id}
                        className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                          checked
                            ? "border-[#3085d6] bg-blue-50 dark:bg-blue-900/40"
                            : "border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/30"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleIndikator(ind.id)}
                          className="mt-0.5 rounded text-[#3085d6]"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-gray-900 dark:text-white">
                            {ind.subindikator || ind.indikator}
                          </div>
                          <div className="text-sm text-gray-500 dark:text-gray-400">
                            {ind.parent_indikator
                              ? `${ind.parent_indikator} • Bobot ${ind.bobot ?? 0}%`
                              : `Bobot ${ind.bobot ?? 0}%`}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Akses Penempatan Talenta */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block font-semibold text-gray-700 dark:text-gray-200">
                    Akses Khusus Halaman Penempatan Talenta (Opsional)
                  </label>
                  <span className="text-sm font-semibold text-teal-600 dark:text-teal-300">
                    {selectedPenempatanMenus.length} menu dipilih
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {PENEMPATAN_MENU_OPTIONS.map((m) => {
                    const checked = selectedPenempatanMenus.includes(m.key);
                    return (
                      <label
                        key={m.key}
                        className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                          checked
                            ? "border-teal-500 bg-teal-50/70 dark:bg-teal-900/30"
                            : "border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/30"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePenempatanMenu(m.key)}
                          className="mt-0.5 rounded text-teal-600"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-gray-900 dark:text-white flex items-center gap-1.5">
                            <i className={`${m.icon} text-xs text-teal-600 dark:text-teal-300`} />
                            <span>{m.label}</span>
                          </div>
                          <div className="text-sm text-gray-500 dark:text-gray-400 mt-0.5 leading-snug">
                            {m.desc}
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
                    Status
                  </label>
                  <CustomSelect
                    value={formStatus}
                    onChange={(val) => setFormStatus(val)}
                    options={[
                      { value: "aktif", label: "Aktif" },
                      { value: "nonaktif", label: "Nonaktif" },
                    ]}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                    Catatan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={formCatatan}
                    onChange={(e) => setFormCatatan(e.target.value)}
                    placeholder="Keterangan penugasan..."
                    className="w-full px-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>
            </form>

            <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 flex justify-end gap-3">
              <IconButton
                onClick={() => !saving && setIsModalOpen(false)}
                variant="default"
                size="lg"
                disabled={saving}
              >
                Batal
              </IconButton>
              <IconButton
                onClick={handleSave}
                variant="blue"
                size="lg"
                disabled={saving}
              >
                {saving && <i className="fas fa-spinner fa-spin mr-2" />}
                <span>{editingItem ? "Simpan Perubahan" : "Tetapkan Verifikator"}</span>
              </IconButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VerifikatorPengajuan;
