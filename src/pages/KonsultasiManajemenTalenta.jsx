import { useCallback, useEffect, useState } from "react";
import Swal from "sweetalert2";
import Breadcrumb from "../components/Breadcrumb";
import CustomSelect from "../components/CustomSelect";
import IconButton from "../components/IconButton";
import { PRIMARY_COLORS } from "../config/colors";
import {
  adminUpdateKonselingStatus,
  downloadKonselingCatatanAttachment,
  downloadKonselingQuestionAttachment,
  fetchAdminKonselings,
  fetchKonselingDiagnosa,
  fetchKonselingRekamanBlobUrl,
} from "../services/apiService";
import { generateFormulirDiagnosaPdf } from "../utils/diagnosaPdfGenerator";

const STATUS_BADGE = {
  Diajukan:
    "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
  Diterima:
    "bg-blue-50 text-[#3085d6] border border-blue-200 dark:bg-blue-900 dark:text-blue-200 dark:border-blue-800",
  Selesai:
    "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
  Ditolak:
    "bg-red-50 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800",
  Dibatalkan:
    "bg-gray-100 text-gray-600 border border-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:border-gray-600",
};

const formatTanggalIndo = (dateStr) => {
  if (!dateStr) return "-";
  const d = new Date(dateStr + "T00:00:00");
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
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
        className="w-9 h-9 rounded-full object-cover border border-gray-200 dark:border-gray-700 flex-shrink-0"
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
    <div className="w-9 h-9 rounded-full bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 text-sm font-semibold flex items-center justify-center flex-shrink-0">
      {initials || "?"}
    </div>
  );
};

const KonsultasiManajemenTalenta = () => {
  const [konselings, setKonselings] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    Diajukan: 0,
    Diterima: 0,
    Selesai: 0,
    Ditolak: 0,
    Dibatalkan: 0,
  });
  const [filterOptions, setFilterOptions] = useState({
    unit_kerjas: [],
    konselors: [],
  });

  const [statusFilter, setStatusFilter] = useState("");
  const [unitFilter, setUnitFilter] = useState("");
  const [konselorFilter, setKonselorFilter] = useState("");
  const [searchQ, setSearchQ] = useState("");
  const [tanggalDari, setTanggalDari] = useState("");
  const [tanggalSampai, setTanggalSampai] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Detail modal/drawer state
  const [selectedItem, setSelectedItem] = useState(null);
  const [adminStatusDraft, setAdminStatusDraft] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);
  const [videoUrl, setVideoUrl] = useState(null);
  const [loadingVideo, setLoadingVideo] = useState(false);
  const [downloadingDiagnosa, setDownloadingDiagnosa] = useState(false);

  useEffect(() => {
    document.title = "Konsultasi Manajemen Talenta | SIMANTAP";
  }, []);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchAdminKonselings({
        q: searchQ,
        status: statusFilter,
        unit_kerja: unitFilter,
        konselor_id: konselorFilter,
        tanggal_dari: tanggalDari,
        tanggal_sampai: tanggalSampai,
      });
      setKonselings(res?.data || []);
      if (res?.stats) setStats(res.stats);
      if (res?.filters) setFilterOptions(res.filters);
    } catch (err) {
      setError(err.message || "Gagal memuat data konsultasi manajemen talenta");
    } finally {
      setLoading(false);
    }
  }, [searchQ, statusFilter, unitFilter, konselorFilter, tanggalDari, tanggalSampai]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOpenDetail = (item) => {
    setSelectedItem(item);
    setAdminStatusDraft(item.status || "Diajukan");
    setVideoUrl(null);
  };

  const handleAdminUpdateStatus = async () => {
    if (!selectedItem || !adminStatusDraft || adminStatusDraft === selectedItem.status) {
      return;
    }

    const confirm = await Swal.fire({
      icon: "question",
      title: "Ubah Status Konsultasi?",
      text: `Status konsultasi akan diubah dari "${selectedItem.status}" menjadi "${adminStatusDraft}".`,
      showCancelButton: true,
      confirmButtonText: "Ya, Ubah Status",
      cancelButtonText: "Batal",
      confirmButtonColor: PRIMARY_COLORS.blue,
      cancelButtonColor: PRIMARY_COLORS.red,
      reverseButtons: true,
    });

    if (!confirm.isConfirmed) return;

    try {
      setSavingStatus(true);
      const res = await adminUpdateKonselingStatus(selectedItem.id, {
        status: adminStatusDraft,
      });
      if (res?.data) {
        setSelectedItem(res.data);
        setAdminStatusDraft(res.data.status);
      }
      await loadData();
      Swal.fire({
        icon: "success",
        title: "Berhasil",
        text: `Status konsultasi berhasil diubah menjadi ${adminStatusDraft}.`,
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Mengubah Status",
        text: err.message || "Terjadi kesalahan saat mengubah status konsultasi.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setSavingStatus(false);
    }
  };

  const handleLoadVideo = async (id) => {
    try {
      setLoadingVideo(true);
      const url = await fetchKonselingRekamanBlobUrl(id);
      setVideoUrl(url);
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Memuat Video",
        text: err.message || "Tidak dapat memutar file rekaman.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setLoadingVideo(false);
    }
  };

  const handleDownloadDiagnosaPdf = async (item) => {
    try {
      setDownloadingDiagnosa(true);
      const res = await fetchKonselingDiagnosa(item.id);
      const payload = res?.data;
      if (!payload?.formulir_diagnosa) {
        Swal.fire({
          icon: "info",
          title: "Belum Tersedia",
          text: "Hasil formulir diagnosa belum tersedia untuk sesi konseling ini.",
          confirmButtonColor: PRIMARY_COLORS.blue,
        });
        return;
      }
      await generateFormulirDiagnosaPdf({
        konseling: payload.konseling || item,
        formulir: payload.formulir_diagnosa,
        ttdDataUrl: payload.ttd_data_url || null,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Gagal Mengunduh PDF",
        text: err.message || "Tidak dapat mengunduh PDF hasil diagnosa.",
        confirmButtonColor: PRIMARY_COLORS.blue,
      });
    } finally {
      setDownloadingDiagnosa(false);
    }
  };

  const handleResetFilters = () => {
    setStatusFilter("");
    setUnitFilter("");
    setKonselorFilter("");
    setSearchQ("");
    setTanggalDari("");
    setTanggalSampai("");
  };

  const hasActiveFilters = Boolean(
    statusFilter || unitFilter || konselorFilter || searchQ || tanggalDari || tanggalSampai
  );

  const summaryItems = [
    { key: "", label: "Total Konsultasi", count: stats.total },
    { key: "Diajukan", label: "Diajukan", count: stats.Diajukan },
    { key: "Diterima", label: "Diterima", count: stats.Diterima },
    { key: "Selesai", label: "Selesai", count: stats.Selesai },
    { key: "Ditolak", label: "Ditolak", count: stats.Ditolak },
    { key: "Dibatalkan", label: "Dibatalkan", count: stats.Dibatalkan },
  ];

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-[1440px] mx-auto">
      <Breadcrumb />

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
            Konsultasi Manajemen Talenta
          </h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Pantau seluruh pengajuan dan pelaksanaan konseling manajemen talenta antara pegawai dan konselor unit kerja.
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <i className={`fas fa-sync ${loading ? "fa-spin" : ""}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* Unified Clickable Status Strip */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xs mb-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-gray-200 dark:divide-gray-700 overflow-hidden">
        {summaryItems.map((item) => {
          const active = statusFilter === item.key;
          return (
            <button
              key={item.key || "all"}
              type="button"
              onClick={() => setStatusFilter(item.key)}
              className={`p-4 text-left transition-colors cursor-pointer ${
                active
                  ? "bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200"
                  : "hover:bg-gray-50 dark:hover:bg-gray-700/40"
              }`}
            >
              <div
                className={`text-sm font-medium ${
                  active
                    ? "text-[#3085d6] dark:text-blue-200"
                    : "text-gray-500 dark:text-gray-400"
                }`}
              >
                {item.label}
              </div>
              <div
                className={`mt-1 text-2xl font-bold ${
                  active
                    ? "text-[#3085d6] dark:text-white"
                    : "text-gray-900 dark:text-white"
                }`}
              >
                {item.count}
              </div>
            </button>
          );
        })}
      </div>

      {/* Error State */}
      {error && !loading && (
        <div className="mb-6 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 p-4 flex items-center justify-between gap-3">
          <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
          <button
            type="button"
            onClick={loadData}
            className="text-sm font-semibold text-red-700 dark:text-red-300 hover:underline cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Main Workspace */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xs overflow-hidden">
        {/* Filter Bar */}
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-3 relative">
            <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Cari pegawai, konselor, atau keperluan..."
              className="w-full pl-9 pr-3 h-[40px] border rounded-lg text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="lg:col-span-3">
            <CustomSelect
              value={unitFilter}
              onChange={(val) => setUnitFilter(val)}
              options={[
                { value: "", label: "Semua Unit Kerja" },
                ...(filterOptions.unit_kerjas || []).map((uk) => ({
                  value: uk,
                  label: uk,
                })),
              ]}
              placeholder="Semua Unit Kerja"
            />
          </div>

          <div className="lg:col-span-2">
            <CustomSelect
              value={konselorFilter}
              onChange={(val) => setKonselorFilter(val)}
              options={[
                { value: "", label: "Semua Konselor" },
                ...(filterOptions.konselors || []).map((k) => ({
                  value: k.id,
                  label: k.name,
                })),
              ]}
              placeholder="Semua Konselor"
            />
          </div>

          <div className="lg:col-span-3 flex items-center gap-2">
            <input
              type="date"
              value={tanggalDari}
              onChange={(e) => setTanggalDari(e.target.value)}
              title="Dari tanggal"
              className="w-full px-2.5 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-200"
            />
            <span className="text-sm text-gray-400">–</span>
            <input
              type="date"
              value={tanggalSampai}
              onChange={(e) => setTanggalSampai(e.target.value)}
              title="Sampai tanggal"
              className="w-full px-2.5 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-200"
            />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                title="Reset filter"
                className="px-3 py-2 rounded-lg text-sm font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer flex-shrink-0"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-16 rounded-lg bg-gray-100 dark:bg-gray-700/40 animate-pulse"
              />
            ))}
          </div>
        ) : konselings.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 flex items-center justify-center mx-auto mb-3">
              <i className="fas fa-comments text-lg" />
            </div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              Belum Ada Data Konsultasi
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {hasActiveFilters
                ? "Tidak ada sesi konsultasi yang sesuai dengan filter pencarian Anda."
                : "Pengajuan dan pelaksanaan konsultasi manajemen talenta akan tampil di sini."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 text-sm font-semibold text-gray-600 dark:text-gray-300">
                  <th className="py-3.5 px-4">Pegawai</th>
                  <th className="py-3.5 px-4">Konselor & Unit</th>
                  <th className="py-3.5 px-4">Jadwal Sesi</th>
                  <th className="py-3.5 px-4">Keperluan</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700 text-sm">
                {konselings.map((item) => {
                  const emp = item.pegawai || {};
                  const kEmp = item.konselor?.pegawai || {};
                  const qCount = (item.pertanyaan || []).length;

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-gray-50/80 dark:hover:bg-gray-700/30 transition-colors align-top"
                    >
                      <td className="py-4 px-4">
                        <div className="flex items-start gap-3">
                          <Avatar src={emp.avatar} name={emp.name} />
                          <div>
                            <div className="font-semibold text-gray-900 dark:text-white">
                              {emp.name || "-"}
                            </div>
                            <div className="text-sm text-gray-500 dark:text-gray-400 font-mono">
                              {emp.nip || "-"}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="font-semibold text-gray-900 dark:text-white">
                          {kEmp.name || "-"}
                        </div>
                        <div className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                          {item.unit_kerja || "-"}
                        </div>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="font-medium text-gray-900 dark:text-white">
                          {formatTanggalIndo(item.tanggal)}
                        </div>
                        <div className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                          {item.jam_mulai} – {item.jam_selesai} WIB
                        </div>
                      </td>

                      <td className="py-4 px-4 max-w-xs">
                        <p className="text-sm text-gray-700 dark:text-gray-300 line-clamp-2">
                          {item.keperluan}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {qCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-sm text-[#3085d6] dark:text-blue-300 font-medium">
                              <i className="fas fa-question-circle" />
                              {qCount} pertanyaan
                            </span>
                          )}
                          {item.rekaman_type && (
                            <span className="inline-flex items-center gap-1 text-sm text-emerald-700 dark:text-emerald-300 font-medium">
                              <i className="fas fa-video" />
                              Ada rekaman
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <span
                          className={`inline-flex px-3 py-1 rounded-full text-sm font-semibold ${
                            STATUS_BADGE[item.status] || STATUS_BADGE.Diajukan
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>

                      <td className="py-4 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer"
                        >
                          <i className="fas fa-eye" />
                          <span>Detail</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
          onClick={() => setSelectedItem(null)}
        >
          <div
            className="w-full max-w-3xl bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                  Detail Konsultasi Talenta
                </h2>
                <span
                  className={`px-3 py-0.5 rounded-full text-sm font-semibold ${
                    STATUS_BADGE[selectedItem.status] || STATUS_BADGE.Diajukan
                  }`}
                >
                  {selectedItem.status}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="p-2 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
              >
                <i className="fas fa-times" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm">
              {/* Pegawai & Konselor */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
                  <div className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-2">
                    Pegawai
                  </div>
                  <div className="flex items-start gap-3">
                    <Avatar
                      src={selectedItem.pegawai?.avatar}
                      name={selectedItem.pegawai?.name}
                    />
                    <div>
                      <div className="font-semibold text-gray-900 dark:text-white">
                        {selectedItem.pegawai?.name || "-"}
                      </div>
                      <div className="text-gray-500 dark:text-gray-400 font-mono">
                        {selectedItem.pegawai?.nip || "-"}
                      </div>
                      <div className="text-gray-600 dark:text-gray-300 mt-0.5">
                        {selectedItem.pegawai?.jabatan_name || "-"}
                      </div>
                      {selectedItem.no_wa && (
                        <div className="mt-1.5">
                          <a
                            href={`https://wa.me/${String(selectedItem.no_wa).replace(/[^0-9]/g, "").replace(/^0/, "62")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                          >
                            <i className="fab fa-whatsapp" />
                            <span>{selectedItem.no_wa}</span>
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
                  <div className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-2">
                    Konselor & Unit Kerja
                  </div>
                  <div className="flex items-start gap-3">
                    <Avatar
                      src={selectedItem.konselor?.pegawai?.avatar}
                      name={selectedItem.konselor?.pegawai?.name}
                    />
                    <div>
                      <div className="font-semibold text-gray-900 dark:text-white">
                        {selectedItem.konselor?.pegawai?.name || "-"}
                      </div>
                      <div className="text-gray-500 dark:text-gray-400 font-mono">
                        {selectedItem.konselor?.pegawai?.nip || "-"}
                      </div>
                      <div className="text-gray-600 dark:text-gray-300 mt-0.5">
                        {selectedItem.unit_kerja || "-"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Jadwal */}
              <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-gray-600 dark:text-gray-300">
                    Jadwal Sesi:{" "}
                  </span>
                  <span className="font-semibold text-gray-900 dark:text-white">
                    {formatTanggalIndo(selectedItem.tanggal)} • {selectedItem.jam_mulai} – {selectedItem.jam_selesai} WIB
                  </span>
                </div>
              </div>

              {/* Keperluan */}
              <div>
                <h3 className="font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
                  Keperluan Konsultasi
                </h3>
                <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-200 whitespace-pre-line">
                  {selectedItem.keperluan}
                </div>
              </div>

              {/* Subindikator yang Ditanyakan & Saran Konselor */}
              {Array.isArray(selectedItem.subindikator_konsultasi) &&
                selectedItem.subindikator_konsultasi.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-gray-700 dark:text-gray-200 mb-2">
                      Subindikator yang Ditanyakan &amp; Saran Konselor ({selectedItem.subindikator_konsultasi.length})
                    </h3>
                    <div className="space-y-2.5">
                      {selectedItem.subindikator_konsultasi.map((sub, idx) => (
                        <div
                          key={sub.subindikator_id || idx}
                          className="p-3.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-900/30 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-full text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200">
                              {sub.indikator_name || "Indikator"}
                            </span>
                            <span className="font-semibold text-gray-900 dark:text-white">
                              {sub.subindikator_name}
                            </span>
                          </div>
                          {sub.saran_konselor ? (
                            <div className="text-gray-700 dark:text-gray-300 pl-3 border-l-2 border-[#3085d6]">
                              <span className="font-semibold text-[#3085d6] dark:text-blue-300">
                                Saran / Catatan Konselor:{" "}
                              </span>
                              <span className="whitespace-pre-line">{sub.saran_konselor}</span>
                            </div>
                          ) : (
                            <div className="text-gray-400 italic">
                              Belum ada saran / catatan konselor.
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {/* Pertanyaan & Jawaban */}
              <div>
                <h3 className="font-semibold text-gray-700 dark:text-gray-200 mb-2">
                  Pertanyaan & Jawaban ({(selectedItem.pertanyaan || []).length})
                </h3>
                {(selectedItem.pertanyaan || []).length === 0 ? (
                  <p className="text-gray-500 dark:text-gray-400 italic">
                    Tidak ada pertanyaan tertulis.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {(selectedItem.pertanyaan || []).map((q, idx) => (
                      <div
                        key={q.id || idx}
                        className="p-3.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-900/30 space-y-1.5"
                      >
                        <div className="font-semibold text-gray-900 dark:text-white">
                          {idx + 1}. {q.pertanyaan}
                        </div>
                        {q.jawaban ? (
                          <div className="text-gray-700 dark:text-gray-300 pl-3 border-l-2 border-[#3085d6]">
                            <span className="font-semibold text-[#3085d6] dark:text-blue-300">
                              Jawaban Konselor:{" "}
                            </span>
                            {q.jawaban}
                          </div>
                        ) : (
                          <div className="italic text-gray-400">
                            Belum dijawab oleh konselor.
                          </div>
                        )}
                        {q.attachment_filename && (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                downloadKonselingQuestionAttachment(
                                  selectedItem.id,
                                  q.id,
                                  q.attachment_filename
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer"
                            >
                              <i className="fas fa-paperclip" />
                              <span>Unduh Lampiran: {q.attachment_filename}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Catatan Konselor */}
              {(selectedItem.catatan_konselor || selectedItem.catatan_attachment_filename) && (
                <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-900 border border-blue-200 dark:border-blue-800 text-[#3085d6] dark:text-blue-200 space-y-2">
                  {selectedItem.catatan_konselor && (
                    <div>
                      <span className="font-semibold">Catatan Konselor: </span>
                      {selectedItem.catatan_konselor}
                    </div>
                  )}
                  {selectedItem.catatan_attachment_filename && (
                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          downloadKonselingCatatanAttachment(
                            selectedItem.id,
                            selectedItem.catatan_attachment_filename
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold bg-white/80 dark:bg-gray-800 text-[#3085d6] dark:text-blue-200 hover:bg-white dark:hover:bg-gray-700 transition-colors cursor-pointer"
                      >
                        <i className="fas fa-paperclip" />
                        <span>Unduh Lampiran Catatan: {selectedItem.catatan_attachment_filename}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Rekaman */}
              {selectedItem.rekaman_type && (
                <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-900/30 space-y-2.5">
                  <div className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                    <i className="fas fa-video text-[#3085d6] dark:text-blue-300" />
                    <span>Rekaman Hasil Konsultasi</span>
                  </div>

                  {selectedItem.rekaman_type === "link" && selectedItem.rekaman_url && (
                    <a
                      href={selectedItem.rekaman_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors"
                    >
                      <i className="fas fa-external-link-alt" />
                      <span>Buka Tautan Rekaman</span>
                    </a>
                  )}

                  {selectedItem.rekaman_type === "file" && (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-gray-700 dark:text-gray-300">
                          {selectedItem.rekaman_filename || "rekaman-konsultasi.mp4"}
                        </span>
                        {!videoUrl && (
                          <button
                            type="button"
                            onClick={() => handleLoadVideo(selectedItem.id)}
                            disabled={loadingVideo}
                            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {loadingVideo ? (
                              <i className="fas fa-spinner fa-spin" />
                            ) : (
                              <i className="fas fa-play" />
                            )}
                            <span>Putar Video</span>
                          </button>
                        )}
                      </div>
                      {videoUrl && (
                        <video
                          controls
                          src={videoUrl}
                          className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-black"
                        />
                      )}
                    </div>
                  )}
                </div>
              )}
              {/* Hasil Formulir Diagnosa Konsultan */}
              {selectedItem.has_formulir_diagnosa && (
                <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-900/30 flex flex-wrap items-center justify-between gap-3">
                  <div className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                    <i className="fas fa-file-medical-alt text-[#3085d6] dark:text-blue-300" />
                    <span>Hasil Formulir Diagnosa Konsultan (PDF)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadDiagnosaPdf(selectedItem)}
                    disabled={downloadingDiagnosa}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {downloadingDiagnosa ? (
                      <i className="fas fa-spinner fa-spin" />
                    ) : (
                      <i className="fas fa-file-pdf" />
                    )}
                    <span>Unduh Hasil Diagnosa (PDF)</span>
                  </button>
                </div>
              )}
              {/* Ubah Status Konsultasi (Admin) */}
              <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-800/60 bg-blue-50/70 dark:bg-blue-900/25 space-y-3">
                <div className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                  <i className="fas fa-exchange-alt text-[#3085d6] dark:text-blue-300" />
                  <span>Ubah Status Konsultasi (Admin)</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <CustomSelect
                    value={adminStatusDraft}
                    onChange={(val) => setAdminStatusDraft(val)}
                    className="sm:w-64"
                    options={[
                      { value: "Diajukan", label: "Diajukan" },
                      { value: "Diterima", label: "Diterima" },
                      { value: "Selesai", label: "Selesai" },
                      { value: "Ditolak", label: "Ditolak" },
                      { value: "Dibatalkan", label: "Dibatalkan" },
                    ]}
                  />
                  <IconButton
                    onClick={handleAdminUpdateStatus}
                    disabled={savingStatus || adminStatusDraft === selectedItem.status}
                    variant="blue"
                    size="lg"
                  >
                    {savingStatus && <i className="fas fa-spinner fa-spin mr-2" />}
                    <span>Simpan Status</span>
                  </IconButton>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 flex justify-end">
              <IconButton
                onClick={() => setSelectedItem(null)}
                variant="default"
                size="lg"
              >
                Tutup
              </IconButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default KonsultasiManajemenTalenta;
