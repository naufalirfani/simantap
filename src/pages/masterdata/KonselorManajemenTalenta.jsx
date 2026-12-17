import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Swal from "sweetalert2";
import Breadcrumb from "../../components/Breadcrumb";
import { PRIMARY_COLORS } from "../../config/colors";
import {
  createKonselor,
  deleteKonselor,
  fetchKonselors,
  fetchKonselorUnitKerjaOptions,
  fetchPegawaiList,
  updateKonselor,
} from "../../services/apiService";

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const DAY_NAMES = {
  1: "Senin",
  2: "Selasa",
  3: "Rabu",
  4: "Kamis",
  5: "Jumat",
  6: "Sabtu",
  7: "Minggu",
};

const Avatar = ({ src, name, size = "md" }) => {
  const sizeClass =
    size === "sm"
      ? "w-8 h-8 text-sm"
      : size === "lg"
      ? "w-12 h-12 text-sm"
      : "w-10 h-10 text-sm";

  if (src) {
    const imgSrc = src.startsWith("data:") || src.startsWith("http")
      ? src
      : `data:image/jpeg;base64,${src}`;
    return (
      <img
        src={imgSrc}
        alt={name}
        className={`${sizeClass} rounded-full object-cover border border-gray-200 dark:border-gray-700 flex-shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-teal-600/10 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300 font-semibold flex items-center justify-center border border-teal-600/20 flex-shrink-0`}
    >
      {getInitials(name)}
    </div>
  );
};

const KonselorManajemenTalenta = () => {
  const [konselors, setKonselors] = useState([]);
  const [unitOptions, setUnitOptions] = useState([]);
  const [stats, setStats] = useState({
    total_konselor: 0,
    total_aktif: 0,
    eselon_2_total: 0,
    eselon_2_covered: 0,
    kantor_daerah_total: 0,
    kantor_daerah_covered: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [activeTab, setActiveTab] = useState("konselor"); // 'konselor' | 'cakupan'
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [coverageFilter, setCoverageFilter] = useState("all"); // 'all' | 'eselon_2' | 'kantor_daerah' | 'uncovered'
  const [expandedRows, setExpandedRows] = useState({});

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingKonselor, setEditingKonselor] = useState(null);
  const [selectedPegawai, setSelectedPegawai] = useState(null);
  const [selectedUnitIds, setSelectedUnitIds] = useState([]);
  const [formStatus, setFormStatus] = useState("aktif");
  const [formCatatan, setFormCatatan] = useState("");
  const [saving, setSaving] = useState(false);

  // Employee search inside modal
  const [pegawaiSearch, setPegawaiSearch] = useState("");
  const [pegawaiResults, setPegawaiResults] = useState([]);
  const [searchingPegawai, setSearchingPegawai] = useState(false);
  const [showPegawaiDropdown, setShowPegawaiDropdown] = useState(false);
  const pegawaiSearchTimeout = useRef(null);

  // Unit multi-select filter inside modal
  const [unitSearch, setUnitSearch] = useState("");
  const [unitCategoryTab, setUnitCategoryTab] = useState("all"); // 'all' | 'eselon_2' | 'kantor_daerah'

  useEffect(() => {
    document.title = "Konselor Manajemen Talenta | SIMANTAP";
  }, []);

  const loadAllData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [konselorRes, unitRes] = await Promise.all([
        fetchKonselors(),
        fetchKonselorUnitKerjaOptions(),
      ]);
      setKonselors(konselorRes.data || []);
      if (konselorRes.stats) setStats(konselorRes.stats);
      setUnitOptions(unitRes.data || []);
    } catch (err) {
      setError(err.message || "Gagal memuat data konselor manajemen talenta");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Debounced employee search
  useEffect(() => {
    if (!isModalOpen) return;
    if (pegawaiSearchTimeout.current) {
      clearTimeout(pegawaiSearchTimeout.current);
    }

    pegawaiSearchTimeout.current = setTimeout(async () => {
      try {
        setSearchingPegawai(true);
        const res = await fetchPegawaiList({
          q: pegawaiSearch.trim(),
          page: 1,
          per_page: 10,
        });
        setPegawaiResults(res?.data || []);
      } catch (err) {
        console.error("Error searching pegawai:", err);
      } finally {
        setSearchingPegawai(false);
      }
    }, 300);

    return () => {
      if (pegawaiSearchTimeout.current) {
        clearTimeout(pegawaiSearchTimeout.current);
      }
    };
  }, [pegawaiSearch, isModalOpen]);

  const registeredPegawaiIds = useMemo(() => {
    return new Set(
      konselors
        .filter((k) => !editingKonselor || k.id !== editingKonselor.id)
        .map((k) => k.pegawai_id)
    );
  }, [konselors, editingKonselor]);

  const openCreateModal = (preselectedUnitId = null) => {
    setEditingKonselor(null);
    setSelectedPegawai(null);
    setSelectedUnitIds(preselectedUnitId ? [preselectedUnitId] : []);
    setFormStatus("aktif");
    setFormCatatan("");
    setPegawaiSearch("");
    setShowPegawaiDropdown(true);
    setUnitSearch("");
    setUnitCategoryTab("all");
    setIsModalOpen(true);
  };

  const openEditModal = (konselor) => {
    setEditingKonselor(konselor);
    setSelectedPegawai(konselor.pegawai || null);
    setSelectedUnitIds((konselor.unit_kerjas || []).map((u) => u.peta_jabatan_id));
    setFormStatus(konselor.status || "aktif");
    setFormCatatan(konselor.catatan || "");
    setPegawaiSearch("");
    setShowPegawaiDropdown(false);
    setUnitSearch("");
    setUnitCategoryTab("all");
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;
    setIsModalOpen(false);
  };

  const toggleUnitSelection = (unitId) => {
    setSelectedUnitIds((prev) =>
      prev.includes(unitId) ? prev.filter((id) => id !== unitId) : [...prev, unitId]
    );
  };

  const filteredModalUnits = useMemo(() => {
    const q = unitSearch.trim().toLowerCase();
    return unitOptions.filter((u) => {
      if (unitCategoryTab !== "all" && u.kategori !== unitCategoryTab) return false;
      if (!q) return true;
      return (
        u.unit_kerja.toLowerCase().includes(q) ||
        (u.nama_jabatan && u.nama_jabatan.toLowerCase().includes(q))
      );
    });
  }, [unitOptions, unitSearch, unitCategoryTab]);

  const handleSelectAllFilteredUnits = () => {
    const filteredIds = filteredModalUnits.map((u) => u.id);
    setSelectedUnitIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
  };

  const handleClearFilteredUnits = () => {
    const filteredSet = new Set(filteredModalUnits.map((u) => u.id));
    setSelectedUnitIds((prev) => prev.filter((id) => !filteredSet.has(id)));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPegawai?.id) {
      Swal.fire({
        icon: "warning",
        title: "Pegawai Belum Dipilih",
        text: "Silakan pilih pegawai yang akan ditetapkan sebagai konselor.",
        confirmButtonColor: PRIMARY_COLORS.teal,
      });
      return;
    }

    if (selectedUnitIds.length === 0) {
      Swal.fire({
        icon: "warning",
        title: "Unit Kerja Kosong",
        text: "Pilih minimal 1 unit kerja (Eselon II atau Kantor Daerah) yang diampu.",
        confirmButtonColor: PRIMARY_COLORS.teal,
      });
      return;
    }

    try {
      setSaving(true);
      const payload = {
        pegawai_id: selectedPegawai.id,
        status: formStatus,
        catatan: formCatatan.trim() || null,
        unit_kerja_ids: selectedUnitIds,
      };

      if (editingKonselor) {
        await updateKonselor(editingKonselor.id, payload);
      } else {
        await createKonselor(payload);
      }

      setIsModalOpen(false);
      await loadAllData();

      Swal.fire({
        icon: "success",
        title: editingKonselor ? "Berhasil Diperbarui" : "Berhasil Ditetapkan",
        text: editingKonselor
          ? "Penetapan konselor dan unit kerja yang diampu telah diperbarui."
          : "Konselor manajemen talenta berhasil ditetapkan.",
        timer: 2000,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Menyimpan",
        text: err.message || "Terjadi kesalahan saat menyimpan data konselor.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (konselor) => {
    const nama = konselor.pegawai?.name || "konselor ini";
    const result = await Swal.fire({
      icon: "warning",
      title: "Hapus Penetapan Konselor?",
      text: `Penetapan ${nama} beserta seluruh unit kerja yang diampunya akan dihapus.`,
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: PRIMARY_COLORS.red,
      cancelButtonColor: "#6B7280",
      reverseButtons: true,
    });

    if (!result.isConfirmed) return;

    try {
      await deleteKonselor(konselor.id);
      await loadAllData();
      Swal.fire({
        icon: "success",
        title: "Terhapus",
        text: "Data konselor berhasil dihapus.",
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Menghapus",
        text: err.message || "Terjadi kesalahan saat menghapus data.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    }
  };

  // Filtered konselors list
  const filteredKonselors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return konselors.filter((k) => {
      if (statusFilter && k.status !== statusFilter) return false;
      if (!q) return true;
      const p = k.pegawai || {};
      const matchPegawai =
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.nip && p.nip.toLowerCase().includes(q)) ||
        (p.jabatan_name && p.jabatan_name.toLowerCase().includes(q)) ||
        (p.unit_organisasi_name && p.unit_organisasi_name.toLowerCase().includes(q));
      const matchUnit = (k.unit_kerjas || []).some((u) =>
        u.unit_kerja.toLowerCase().includes(q)
      );
      const matchCatatan = k.catatan && k.catatan.toLowerCase().includes(q);
      return matchPegawai || matchUnit || matchCatatan;
    });
  }, [konselors, searchQuery, statusFilter]);

  // Filtered coverage map units
  const filteredCoverageUnits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unitOptions.filter((u) => {
      const activeAssigned = (u.assigned_konselors || []).filter(
        (a) => a.status === "aktif"
      );
      if (coverageFilter === "eselon_2" && u.kategori !== "eselon_2") return false;
      if (coverageFilter === "kantor_daerah" && u.kategori !== "kantor_daerah")
        return false;
      if (coverageFilter === "uncovered" && activeAssigned.length > 0) return false;
      if (!q) return true;
      const matchUnit = u.unit_kerja.toLowerCase().includes(q);
      const matchKonselor = (u.assigned_konselors || []).some(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          (a.nip && a.nip.toLowerCase().includes(q))
      );
      return matchUnit || matchKonselor;
    });
  }, [unitOptions, searchQuery, coverageFilter]);

  const uncoveredCount = useMemo(() => {
    return unitOptions.filter(
      (u) => !(u.assigned_konselors || []).some((a) => a.status === "aktif")
    ).length;
  }, [unitOptions]);

  const unitMapById = useMemo(() => {
    const map = new Map();
    unitOptions.forEach((u) => map.set(u.id, u));
    return map;
  }, [unitOptions]);

  const eselon2Pct =
    stats.eselon_2_total > 0
      ? Math.round((stats.eselon_2_covered / stats.eselon_2_total) * 100)
      : 0;
  const daerahPct =
    stats.kantor_daerah_total > 0
      ? Math.round((stats.kantor_daerah_covered / stats.kantor_daerah_total) * 100)
      : 0;

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-[1440px] mx-auto">
      <Breadcrumb />

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
            Konselor Manajemen Talenta
          </h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Tetapkan pegawai sebagai konselor talenta dan atur cakupan unit kerja Eselon II serta Kantor Daerah yang diampu.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateModal()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer flex-shrink-0"
        >
          <i className="fas fa-user-plus text-sm" />
          <span>Tetapkan Konselor</span>
        </button>
      </div>

      {/* Unified Coverage Summary Strip */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xs mb-6 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-gray-200 dark:divide-gray-700">
        <div className="p-4 sm:p-5 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Konselor Aktif
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-gray-900 dark:text-white">
                {stats.total_aktif}
              </span>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                dari {stats.total_konselor} terdaftar
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-teal-50 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400 flex items-center justify-center">
            <i className="fas fa-user-tie text-base" />
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Cakupan Unit Eselon II
            </p>
            <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
              {eselon2Pct}%
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-gray-900 dark:text-white">
              {stats.eselon_2_covered}
            </span>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              / {stats.eselon_2_total} unit pusat
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 dark:bg-blue-500 rounded-full transition-all duration-500"
              style={{ width: `${eselon2Pct}%` }}
            />
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Cakupan Kantor Daerah
            </p>
            <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
              {daerahPct}%
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-gray-900 dark:text-white">
              {stats.kantor_daerah_covered}
            </span>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              / {stats.kantor_daerah_total} provinsi
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-teal-600 dark:bg-teal-500 rounded-full transition-all duration-500"
              style={{ width: `${daerahPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Error State */}
      {error && !loading && (
        <div className="mb-6 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 p-4 flex items-start gap-3">
          <i className="fas fa-exclamation-circle text-red-600 dark:text-red-400 mt-0.5" />
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-red-800 dark:text-red-200">
              Gagal Memuat Data
            </h3>
            <p className="text-sm text-red-700 dark:text-red-300 mt-0.5">{error}</p>
          </div>
          <button
            type="button"
            onClick={loadAllData}
            className="text-sm font-semibold text-red-700 dark:text-red-300 hover:underline cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Main Workspace Card */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xs overflow-hidden">
        {/* Toolbar: Tabs + Search + Filters */}
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* View Tabs */}
          <div className="inline-flex p-1 rounded-lg bg-gray-100 dark:bg-gray-900/60 self-start">
            <button
              type="button"
              onClick={() => setActiveTab("konselor")}
              className={`px-3.5 py-1.5 rounded-md text-sm font-medium transition-colors cursor-pointer flex items-center gap-2 ${
                activeTab === "konselor"
                  ? "bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-xs"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              <span>Daftar Konselor</span>
              <span className="px-1.5 py-0.5 text-sm rounded-full bg-gray-200/80 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                {konselors.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("cakupan")}
              className={`px-3.5 py-1.5 rounded-md text-sm font-medium transition-colors cursor-pointer flex items-center gap-2 ${
                activeTab === "cakupan"
                  ? "bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-xs"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              <span>Peta Cakupan Unit</span>
              {uncoveredCount > 0 && (
                <span
                  title={`${uncoveredCount} unit belum memiliki konselor aktif`}
                  className="px-1.5 py-0.5 text-sm rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 font-semibold"
                >
                  {uncoveredCount} kosong
                </span>
              )}
            </button>
          </div>

          {/* Search & Filter Controls */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative">
              <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeTab === "konselor"
                    ? "Cari nama, NIP, atau unit..."
                    : "Cari unit kerja atau konselor..."
                }
                className="w-full sm:w-64 pl-8 pr-8 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                >
                  <i className="fas fa-times text-sm" />
                </button>
              )}
            </div>

            {activeTab === "konselor" ? (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
              >
                <option value="">Semua Status</option>
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            ) : (
              <select
                value={coverageFilter}
                onChange={(e) => setCoverageFilter(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
              >
                <option value="all">Semua Unit ({unitOptions.length})</option>
                <option value="eselon_2">
                  Unit Eselon II ({stats.eselon_2_total})
                </option>
                <option value="kantor_daerah">
                  Kantor Daerah ({stats.kantor_daerah_total})
                </option>
                <option value="uncovered">
                  Belum Ada Konselor ({uncoveredCount})
                </option>
              </select>
            )}
          </div>
        </div>

        {/* Loading Skeleton */}
        {loading ? (
          <div className="p-8 space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-16 rounded-lg bg-gray-100 dark:bg-gray-700/50 animate-pulse"
              />
            ))}
          </div>
        ) : activeTab === "konselor" ? (
          /* TAB 1: DAFTAR KONSELOR */
          filteredKonselors.length === 0 ? (
            <div className="p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-400 flex items-center justify-center mx-auto mb-3">
                <i className="fas fa-user-tie text-lg" />
              </div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                {konselors.length === 0
                  ? "Belum Ada Konselor Ditetapkan"
                  : "Tidak Ada Hasil yang Cocok"}
              </h3>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto">
                {konselors.length === 0
                  ? "Mulai tetapkan konselor manajemen talenta beserta unit Eselon II atau Kantor Daerah yang diampu."
                  : "Ubah kata kunci pencarian atau filter status untuk melihat data lainnya."}
              </p>
              {konselors.length === 0 && (
                <button
                  type="button"
                  onClick={() => openCreateModal()}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium cursor-pointer"
                >
                  <i className="fas fa-plus text-sm" />
                  <span>Tetapkan Konselor Pertama</span>
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 text-sm font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    <th className="py-3.5 px-4">Konselor</th>
                    <th className="py-3.5 px-4">Unit Kerja yang Diampu</th>
                    <th className="py-3.5 px-4 min-w-[230px]">Jadwal Konseling</th>
                    <th className="py-3.5 px-4 w-28">Status</th>
                    <th className="py-3.5 px-4 w-52">Catatan</th>
                    <th className="py-3.5 px-4 w-28 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700 text-sm">
                  {filteredKonselors.map((k) => {
                    const p = k.pegawai || {};
                    const units = k.unit_kerjas || [];
                    const eselonCount = units.filter((u) => u.kategori === "eselon_2").length;
                    const daerahCount = units.filter((u) => u.kategori === "kantor_daerah").length;
                    const isExpanded = !!expandedRows[k.id];
                    const visibleUnits = isExpanded ? units : units.slice(0, 3);
                    const remaining = units.length - visibleUnits.length;

                    return (
                      <tr
                        key={k.id}
                        className="hover:bg-gray-50/80 dark:hover:bg-gray-700/30 transition-colors align-top"
                      >
                        <td className="py-4 px-4">
                          <div className="flex items-start gap-3">
                            <Avatar src={p.avatar} name={p.name} />
                            <div className="min-w-0">
                              <div className="font-semibold text-gray-900 dark:text-white">
                                {p.name || "-"}
                              </div>
                              <div className="text-sm text-gray-500 dark:text-gray-400 font-mono mt-0.5">
                                {p.nip || "-"}
                              </div>
                              {p.jabatan_name && (
                                <div className="text-sm text-gray-600 dark:text-gray-300 mt-1 line-clamp-1">
                                  {p.jabatan_name}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-4 px-4">
                          <div className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2 flex items-center gap-2">
                            <span>{units.length} unit diampu</span>
                            {eselonCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200">
                                {eselonCount} Eselon II
                              </span>
                            )}
                            {daerahCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300">
                                {daerahCount} Daerah
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {visibleUnits.map((u) => (
                              <span
                                key={u.id}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-sm font-medium border ${
                                  u.kategori === "eselon_2"
                                    ? "bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 border-blue-200/80 dark:border-blue-800/60"
                                    : "bg-teal-50/70 dark:bg-teal-900/20 text-teal-800 dark:text-teal-200 border-teal-200/80 dark:border-teal-800/60"
                                }`}
                              >
                                <i
                                  className={`fas ${
                                    u.kategori === "eselon_2"
                                      ? "fa-building"
                                      : "fa-map-marker-alt"
                                  } text-sm opacity-75`}
                                />
                                <span>{u.unit_kerja}</span>
                              </span>
                            ))}
                            {remaining > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedRows((prev) => ({
                                    ...prev,
                                    [k.id]: true,
                                  }))
                                }
                                className="px-2.5 py-1 rounded-md text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600 cursor-pointer"
                              >
                                +{remaining} lainnya
                              </button>
                            )}
                            {isExpanded && units.length > 3 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedRows((prev) => ({
                                    ...prev,
                                    [k.id]: false,
                                  }))
                                }
                                className="px-2 py-1 text-sm font-medium text-gray-500 hover:text-gray-700 dark:text-gray-400 cursor-pointer"
                              >
                                Ringkas
                              </button>
                            )}
                          </div>
                        </td>

                        <td className="py-4 px-4">
                          {Array.isArray(k.jadwals) && k.jadwals.length > 0 ? (
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap gap-1.5">
                                {k.jadwals.map((j) => (
                                  <span
                                    key={j.id}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-sm font-medium bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 border border-blue-200/80 dark:border-blue-800/60"
                                  >
                                    <i className="far fa-clock text-xs opacity-75" />
                                    <span>
                                      {DAY_NAMES[j.hari] || `Hari ${j.hari}`}: {j.jam_mulai}–{j.jam_selesai}
                                    </span>
                                  </span>
                                ))}
                              </div>
                              {Array.isArray(k.unavailable_dates) && k.unavailable_dates.length > 0 && (
                                <div className="flex flex-wrap gap-1 pt-0.5">
                                  {k.unavailable_dates.slice(0, 2).map((u) => (
                                    <span
                                      key={u.id}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-sm bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/50"
                                    >
                                      <i className="fas fa-calendar-times text-xs" />
                                      <span>
                                        Libur {u.tanggal}
                                        {u.is_all_day ? "" : ` (${u.jam_mulai}–${u.jam_selesai})`}
                                      </span>
                                    </span>
                                  ))}
                                  {k.unavailable_dates.length > 2 && (
                                    <span className="text-sm text-amber-700 dark:text-amber-300">
                                      +{k.unavailable_dates.length - 2} tanggal lainnya
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-sm text-gray-400 italic">
                              Belum ada jadwal
                            </span>
                          )}
                        </td>

                        <td className="py-4 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-sm font-semibold ${
                              k.status === "aktif"
                                ? "bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300"
                                : "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                k.status === "aktif"
                                  ? "bg-emerald-500"
                                  : "bg-gray-400"
                              }`}
                            />
                            {k.status === "aktif" ? "Aktif" : "Nonaktif"}
                          </span>
                        </td>

                        <td className="py-4 px-4 text-sm text-gray-600 dark:text-gray-300">
                          {k.catatan ? (
                            <p className="line-clamp-2">{k.catatan}</p>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>

                        <td className="py-4 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(k)}
                              title="Edit konselor & unit kerja"
                              className="p-2 rounded-lg text-gray-500 hover:text-[#3085d6] hover:bg-blue-50 dark:text-gray-400 dark:hover:text-blue-200 dark:hover:bg-blue-900 transition-colors cursor-pointer"
                            >
                              <i className="fas fa-pen text-sm" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(k)}
                              title="Hapus penetapan konselor"
                              className="p-2 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 dark:text-gray-400 dark:hover:text-red-400 dark:hover:bg-red-900/30 transition-colors cursor-pointer"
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
          )
        ) : (
          /* TAB 2: PETA CAKUPAN UNIT KERJA */
          <div className="p-4 sm:p-5">
            {filteredCoverageUnits.length === 0 ? (
              <div className="py-12 text-center text-sm text-gray-500 dark:text-gray-400">
                Tidak ada unit kerja yang cocok dengan filter saat ini.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {filteredCoverageUnits.map((unit) => {
                  const assigned = unit.assigned_konselors || [];
                  const hasActive = assigned.some((a) => a.status === "aktif");

                  return (
                    <div
                      key={unit.id}
                      className={`rounded-xl border p-4 transition-colors flex flex-col justify-between gap-3 ${
                        hasActive
                          ? "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/80"
                          : "border-amber-200/80 dark:border-amber-800/50 bg-amber-50/30 dark:bg-amber-900/10"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-sm font-semibold ${
                              unit.kategori === "eselon_2"
                                ? "bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200"
                                : "bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300"
                            }`}
                          >
                            <i
                              className={`fas ${
                                unit.kategori === "eselon_2"
                                  ? "fa-building"
                                  : "fa-map-marker-alt"
                              } text-sm`}
                            />
                            {unit.kategori_label}
                          </span>

                          {!hasActive && (
                            <span className="text-sm font-medium text-amber-700 dark:text-amber-300">
                              Belum ada konselor
                            </span>
                          )}
                        </div>

                        <h4 className="text-sm font-semibold text-gray-900 dark:text-white leading-snug">
                          {unit.unit_kerja}
                        </h4>
                      </div>

                      <div className="pt-2.5 border-t border-gray-100 dark:border-gray-700/80 flex items-center justify-between gap-2">
                        {assigned.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {assigned.map((a) => (
                              <button
                                key={a.konselor_id}
                                type="button"
                                onClick={() => {
                                  const found = konselors.find(
                                    (k) => k.id === a.konselor_id
                                  );
                                  if (found) openEditModal(found);
                                }}
                                className="inline-flex items-center gap-1.5 pr-2.5 pl-1 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-sm text-gray-800 dark:text-gray-200 transition-colors cursor-pointer"
                              >
                                <Avatar src={a.avatar} name={a.name} size="sm" />
                                <span className="font-medium truncate max-w-[140px]">
                                  {a.name}
                                </span>
                                {a.status !== "aktif" && (
                                  <span className="text-sm text-gray-500">
                                    (Nonaktif)
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openCreateModal(unit.id)}
                            className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 cursor-pointer"
                          >
                            <i className="fas fa-plus-circle" />
                            <span>Tetapkan Konselor</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal: Tetapkan / Edit Konselor */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
          onClick={closeModal}
        >
          <div
            className="w-full max-w-6xl bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                  {editingKonselor
                    ? "Edit Konselor & Unit Kerja"
                    : "Tetapkan Konselor Manajemen Talenta"}
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                  Pilih pegawai dan tentukan satu atau lebih unit Eselon II / Kantor Daerah yang diampu.
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-2 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer"
              >
                <i className="fas fa-times" />
              </button>
            </div>

            {/* Modal Body */}
            <form
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6"
            >
              {/* Left Column: Pegawai & Status/Catatan */}
              <div className="lg:col-span-6 space-y-5">
                <div>
                  <label className="block text-sm font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-2">
                    1. Pegawai (Konselor) <span className="text-red-500">*</span>
                  </label>

                  {selectedPegawai && !showPegawaiDropdown ? (
                    <div className="p-3.5 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/50 dark:bg-teal-900/20 flex items-start gap-3">
                      <Avatar
                        src={selectedPegawai.avatar}
                        name={selectedPegawai.nama || selectedPegawai.name}
                        size="lg"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-sm text-gray-900 dark:text-white">
                          {selectedPegawai.nama || selectedPegawai.name}
                        </div>
                        <div className="text-sm text-gray-500 dark:text-gray-400 font-mono">
                          {selectedPegawai.nip}
                        </div>
                        {(selectedPegawai.jabatan || selectedPegawai.jabatan_name) && (
                          <div className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                            {selectedPegawai.jabatan || selectedPegawai.jabatan_name}
                          </div>
                        )}
                      </div>
                      {!editingKonselor && (
                        <button
                          type="button"
                          onClick={() => setShowPegawaiDropdown(true)}
                          className="text-sm font-semibold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer flex-shrink-0"
                        >
                          Ganti
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="relative">
                        <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                        <input
                          type="text"
                          value={pegawaiSearch}
                          onChange={(e) => setPegawaiSearch(e.target.value)}
                          placeholder="Ketik nama atau NIP pegawai..."
                          className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
                        />
                      </div>

                      <div className="max-h-56 overflow-y-auto rounded-xl border border-gray-200 dark:border-gray-700 divide-y divide-gray-100 dark:divide-gray-700/70 bg-gray-50/50 dark:bg-gray-900/40">
                        {searchingPegawai ? (
                          <div className="p-4 text-center text-sm text-gray-500">
                            <i className="fas fa-spinner fa-spin mr-1.5" />
                            Mencari pegawai...
                          </div>
                        ) : pegawaiResults.length === 0 ? (
                          <div className="p-4 text-center text-sm text-gray-500">
                            Pegawai tidak ditemukan.
                          </div>
                        ) : (
                          pegawaiResults.map((emp) => {
                            const alreadyRegistered = registeredPegawaiIds.has(emp.id);
                            return (
                              <button
                                key={emp.id}
                                type="button"
                                disabled={alreadyRegistered}
                                onClick={() => {
                                  setSelectedPegawai(emp);
                                  setShowPegawaiDropdown(false);
                                }}
                                className={`w-full text-left p-2.5 flex items-center gap-2.5 transition-colors ${
                                  alreadyRegistered
                                    ? "opacity-50 cursor-not-allowed bg-gray-100 dark:bg-gray-800"
                                    : "hover:bg-teal-50 dark:hover:bg-teal-900/20 cursor-pointer"
                                }`}
                              >
                                <Avatar src={emp.avatar} name={emp.nama || emp.name} size="sm" />
                                <div className="min-w-0 flex-1">
                                  <div className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                                    {emp.nama || emp.name}
                                  </div>
                                  <div className="text-sm text-gray-500 dark:text-gray-400 truncate">
                                    {emp.nip} • {emp.jabatan || emp.jabatan_name || "-"}
                                  </div>
                                </div>
                                {alreadyRegistered && (
                                  <span className="text-sm font-medium px-1.5 py-0.5 rounded bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300">
                                    Terdaftar
                                  </span>
                                )}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Status */}
                <div>
                  <label className="block text-sm font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-2">
                    2. Status Penugasan
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { value: "aktif", label: "Aktif" },
                      { value: "nonaktif", label: "Nonaktif" },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setFormStatus(opt.value)}
                        className={`py-2 px-3 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                          formStatus === opt.value
                            ? "border-teal-600 bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300"
                            : "border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/40"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Catatan */}
                <div>
                  <label className="block text-sm font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-2">
                    3. Catatan / Nomor SK (Opsional)
                  </label>
                  <textarea
                    rows={3}
                    value={formCatatan}
                    onChange={(e) => setFormCatatan(e.target.value)}
                    maxLength={500}
                    placeholder="Contoh: SK Sekjen No. ... / Periode 2026"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
                  />
                </div>
              </div>

              {/* Right Column: Multi-select Unit Kerja */}
              <div className="lg:col-span-6 flex flex-col">
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">
                    4. Unit Kerja yang Diampu <span className="text-red-500">*</span>
                  </label>
                  <span className="text-sm font-semibold text-teal-700 dark:text-teal-300">
                    {selectedUnitIds.length} unit dipilih
                  </span>
                </div>

                {/* Search + Category Pills */}
                <div className="space-y-2.5 mb-3">
                  <div className="relative">
                    <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                    <input
                      type="text"
                      value={unitSearch}
                      onChange={(e) => setUnitSearch(e.target.value)}
                      placeholder="Cari unit Eselon II atau Kantor Daerah..."
                      className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex p-0.5 rounded-lg bg-gray-100 dark:bg-gray-900/60">
                      {[
                        { key: "all", label: `Semua (${unitOptions.length})` },
                        { key: "eselon_2", label: `Eselon II (${stats.eselon_2_total})` },
                        {
                          key: "kantor_daerah",
                          label: `Kantor Daerah (${stats.kantor_daerah_total})`,
                        },
                      ].map((tab) => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setUnitCategoryTab(tab.key)}
                          className={`px-2.5 py-1 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                            unitCategoryTab === tab.key
                              ? "bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-xs"
                              : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2 text-sm">
                      <button
                        type="button"
                        onClick={handleSelectAllFilteredUnits}
                        className="font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                      >
                        Pilih semua
                      </button>
                      <span className="text-gray-300 dark:text-gray-600">|</span>
                      <button
                        type="button"
                        onClick={handleClearFilteredUnits}
                        className="font-medium text-gray-500 hover:text-gray-700 dark:text-gray-400 hover:underline cursor-pointer"
                      >
                        Bersihkan
                      </button>
                    </div>
                  </div>
                </div>

                {/* Checklist */}
                <div className="flex-1 min-h-[240px] max-h-[290px] overflow-y-auto rounded-xl border border-gray-200 dark:border-gray-700 divide-y divide-gray-100 dark:divide-gray-700/70">
                  {filteredModalUnits.length === 0 ? (
                    <div className="p-6 text-center text-sm text-gray-500">
                      Tidak ada unit kerja yang sesuai.
                    </div>
                  ) : (
                    filteredModalUnits.map((unit) => {
                      const checked = selectedUnitIds.includes(unit.id);
                      const otherKonselors = (unit.assigned_konselors || []).filter(
                        (a) => !editingKonselor || a.konselor_id !== editingKonselor.id
                      );

                      return (
                        <label
                          key={unit.id}
                          className={`flex items-start gap-3 p-3 cursor-pointer transition-colors ${
                            checked
                              ? "bg-teal-50/60 dark:bg-teal-900/20"
                              : "hover:bg-gray-50 dark:hover:bg-gray-700/30"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleUnitSelection(unit.id)}
                            className="mt-0.5 w-4 h-4 rounded border-gray-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-medium text-gray-900 dark:text-white">
                                {unit.unit_kerja}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-sm font-semibold ${
                                  unit.kategori === "eselon_2"
                                    ? "bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200"
                                    : "bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300"
                                }`}
                              >
                                {unit.kategori === "eselon_2"
                                  ? "Eselon II"
                                  : "Daerah"}
                              </span>
                            </div>
                            {otherKonselors.length > 0 && (
                              <div className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                                Diampu juga oleh:{" "}
                                {otherKonselors.map((o) => o.name).join(", ")}
                              </div>
                            )}
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>

                {/* Selected Units Tray */}
                {selectedUnitIds.length > 0 && (
                  <div className="mt-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-semibold text-gray-600 dark:text-gray-300">
                        Unit Terpilih ({selectedUnitIds.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedUnitIds([])}
                        className="text-sm text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                      >
                        Hapus semua
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                      {selectedUnitIds.map((id) => {
                        const unit = unitMapById.get(id);
                        if (!unit) return null;
                        return (
                          <span
                            key={id}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 text-gray-800 dark:text-gray-200"
                          >
                            <span className="truncate max-w-[200px]">
                              {unit.unit_kerja}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleUnitSelection(id)}
                              className="text-gray-400 hover:text-red-500 cursor-pointer"
                            >
                              <i className="fas fa-times text-sm" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </form>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-xs cursor-pointer disabled:opacity-50"
              >
                {saving && <i className="fas fa-spinner fa-spin text-sm" />}
                <span>
                  {editingKonselor ? "Simpan Perubahan" : "Tetapkan Konselor"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default KonselorManajemenTalenta;
