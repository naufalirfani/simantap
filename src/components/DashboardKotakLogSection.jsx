import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchAllPenilaianLogs } from "../services/apiService";

const formatDateTimeIndo = (isoStr) => {
  if (!isoStr) return "-";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatDelta = (oldVal, newVal) => {
  if (oldVal === null || oldVal === undefined || newVal === null || newVal === undefined) {
    return null;
  }
  const diff = Number(newVal) - Number(oldVal);
  if (Math.abs(diff) < 0.005) return null;
  const sign = diff > 0 ? "+" : "";
  return {
    text: `${sign}${diff.toFixed(2)}`,
    positive: diff > 0,
  };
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

const DashboardKotakLogSection = () => {
  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchQ, setSearchQ] = useState("");
  const [kotakFilter, setKotakFilter] = useState("");
  const [modeFilter, setModeFilter] = useState("all"); // 'all' | 'changes' | 'kotak_changed'
  const [page, setPage] = useState(1);

  const [selectedLog, setSelectedLog] = useState(null);

  const loadLogs = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchAllPenilaianLogs({
        q: searchQ,
        kotak_id: kotakFilter,
        only_kotak_changed: modeFilter === "kotak_changed",
        include_initial: modeFilter === "all",
        page,
        per_page: 10,
      });
      setLogs(res?.data || []);
      if (res?.meta) setMeta(res.meta);
    } catch (err) {
      setError(err.message || "Gagal memuat log perubahan kotak talenta");
    } finally {
      setLoading(false);
    }
  }, [searchQ, kotakFilter, modeFilter, page]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="mt-6 bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
      {/* Header */}
      <div className="p-5 md:p-6 border-b border-gray-200 dark:border-gray-700 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-lg md:text-xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
            <i className="fas fa-chart-line text-[#3085d6] dark:text-blue-300" />
            <span>Log Perubahan Kotak Talenta</span>
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Pemantauan riwayat perubahan nilai penilaian dan perpindahan kotak talenta seluruh pegawai
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="inline-flex p-1 rounded-xl bg-gray-100 dark:bg-gray-900/60 self-start lg:self-center">
          {[
            { key: "all", label: "Semua Log" },
            { key: "changes", label: "Perubahan Nilai" },
            { key: "kotak_changed", label: "Pindah Kotak" },
          ].map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => {
                setModeFilter(m.key);
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                modeFilter === m.key
                  ? "bg-white dark:bg-gray-800 text-[#3085d6] dark:text-blue-200 shadow-xs"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="px-5 md:px-6 py-3.5 bg-gray-50/60 dark:bg-gray-900/30 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => {
                setSearchQ(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama pegawai, NIP, atau unit kerja..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <select
            value={kotakFilter}
            onChange={(e) => {
              setKotakFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200"
          >
            <option value="">Semua Kotak (1–9)</option>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => (
              <option key={k} value={k}>
                Kotak {k}
              </option>
            ))}
          </select>
        </div>

        <div className="text-sm text-gray-500 dark:text-gray-400">
          Total: <strong className="text-gray-800 dark:text-white">{meta.total}</strong> catatan
        </div>
      </div>

      {/* Content */}
      {error && !loading ? (
        <div className="p-6 text-sm text-red-600 dark:text-red-300 flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadLogs}
            className="font-semibold hover:underline cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      ) : loading ? (
        <div className="p-6 space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-14 rounded-lg bg-gray-100 dark:bg-gray-700/40 animate-pulse"
            />
          ))}
        </div>
      ) : logs.length === 0 ? (
        <div className="p-10 text-center">
          <p className="text-base font-semibold text-gray-800 dark:text-white">
            Tidak Ada Log Ditemukan
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Ubah filter atau kata kunci pencarian untuk melihat catatan lainnya.
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 font-semibold text-gray-600 dark:text-gray-300">
                  <th className="py-3.5 px-4">Pegawai</th>
                  <th className="py-3.5 px-4">Posisi Kotak Talenta</th>
                  <th className="py-3.5 px-4">Potensial & Kinerja</th>
                  <th className="py-3.5 px-4">Perubahan Subaspek</th>
                  <th className="py-3.5 px-4">Waktu</th>
                  <th className="py-3.5 px-4 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {logs.map((log) => {
                  const emp = log.pegawai || {};
                  const boxChanged =
                    !log.is_initial &&
                    log.prev_kotak_id !== null &&
                    log.kotak_id !== log.prev_kotak_id;
                  const potDelta = !log.is_initial
                    ? formatDelta(log.prev_nilai_potensial, log.nilai_potensial)
                    : null;
                  const kinDelta = !log.is_initial
                    ? formatDelta(log.prev_nilai_kinerja, log.nilai_kinerja)
                    : null;
                  const changedCount = (log.changed_subindikators || []).length;

                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-gray-50/80 dark:hover:bg-gray-700/30 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <Avatar src={emp.avatar} name={emp.name} />
                          <div>
                            {emp.nip ? (
                              <Link
                                to={`/detail-pegawai/${emp.nip}`}
                                className="font-semibold text-gray-900 dark:text-white hover:text-[#3085d6] dark:hover:text-blue-300 hover:underline"
                              >
                                {emp.name || "-"}
                              </Link>
                            ) : (
                              <span className="font-semibold text-gray-900 dark:text-white">
                                {emp.name || "-"}
                              </span>
                            )}
                            <div className="text-sm text-gray-500 dark:text-gray-400">
                              {emp.nip || "-"} • {emp.unit_organisasi_name || "-"}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {boxChanged ? (
                          <div className="inline-flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 font-semibold">
                              Kotak {log.prev_kotak_id}
                            </span>
                            <i className="fas fa-arrow-right text-[#3085d6] dark:text-blue-300" />
                            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 font-semibold">
                              Kotak {log.kotak_id}
                            </span>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <span
                              className={`px-2.5 py-0.5 rounded-full font-semibold ${
                                log.is_initial
                                  ? "bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200"
                                  : "bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200"
                              }`}
                            >
                              {log.kotak_id ? `Kotak ${log.kotak_id}` : "-"}
                            </span>
                            {log.is_initial && (
                              <span className="text-sm text-gray-400">(Awal)</span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="text-gray-700 dark:text-gray-300">
                          Potensial: <strong>{log.nilai_potensial.toFixed(2)}</strong>
                          {potDelta && (
                            <span
                              className={`ml-1.5 font-semibold ${
                                potDelta.positive ? "text-emerald-600" : "text-red-600"
                              }`}
                            >
                              ({potDelta.text})
                            </span>
                          )}
                        </div>
                        <div className="text-gray-700 dark:text-gray-300">
                          Kinerja: <strong>{log.nilai_kinerja.toFixed(2)}</strong>
                          {kinDelta && (
                            <span
                              className={`ml-1.5 font-semibold ${
                                kinDelta.positive ? "text-emerald-600" : "text-red-600"
                              }`}
                            >
                              ({kinDelta.text})
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {log.is_initial ? (
                          <span className="text-gray-500 dark:text-gray-400">
                            Snapshot awal
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 font-semibold">
                            {changedCount} subaspek berubah
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-gray-500 dark:text-gray-400">
                        {formatDateTimeIndo(log.created_at)}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {!log.is_initial && changedCount > 0 && (
                            <button
                              type="button"
                              onClick={() => setSelectedLog(log)}
                              className="px-3 py-1.5 rounded-lg text-sm font-semibold bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors cursor-pointer"
                            >
                              Subaspek
                            </button>
                          )}
                          {emp.nip && (
                            <Link
                              to={`/detail-pegawai/${emp.nip}`}
                              className="px-3 py-1.5 rounded-lg text-sm font-semibold border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                            >
                              Profil
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {meta.last_page > 1 && (
            <div className="px-5 py-3.5 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between text-sm">
              <span className="text-gray-600 dark:text-gray-400">
                Halaman <strong>{meta.current_page}</strong> dari{" "}
                <strong>{meta.last_page}</strong>
              </span>
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  disabled={meta.current_page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3.5 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={meta.current_page >= meta.last_page}
                  onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
                  className="px-3.5 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal Detail Perubahan Subaspek */}
      {selectedLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
          onClick={() => setSelectedLog(null)}
        >
          <div
            className="w-full max-w-2xl bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  Detail Perubahan Subaspek
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {selectedLog.pegawai?.name} ({selectedLog.pegawai?.nip}) •{" "}
                  {formatDateTimeIndo(selectedLog.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="p-2 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
              >
                <i className="fas fa-times" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-3 text-sm">
              {(selectedLog.changed_subindikators || []).map((diff, idx) => {
                const deltaHasil = formatDelta(diff.old_hasil, diff.new_hasil);
                return (
                  <div
                    key={`${diff.subindikator_id}-${idx}`}
                    className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-900/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-gray-900 dark:text-white">
                        {diff.nama}
                      </div>
                      <div className="text-gray-500 dark:text-gray-400">
                        {diff.indikator} • <span className="capitalize">{diff.kategori}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-gray-600 dark:text-gray-300">
                        Nilai: <span className="line-through text-gray-400">{diff.old_nilai ?? "-"}</span> →{" "}
                        <strong className="text-gray-900 dark:text-white">{diff.new_nilai ?? "-"}</strong>
                      </span>
                      <span className="text-gray-600 dark:text-gray-300">
                        Hasil: <span className="line-through text-gray-400">{diff.old_hasil ?? "-"}</span> →{" "}
                        <strong className="text-gray-900 dark:text-white">{diff.new_hasil ?? "-"}</strong>
                      </span>
                      {deltaHasil && (
                        <span
                          className={`px-2 py-0.5 rounded-full font-semibold ${
                            deltaHasil.positive
                              ? "bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300"
                              : "bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300"
                          }`}
                        >
                          {deltaHasil.text}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardKotakLogSection;
