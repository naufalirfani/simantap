import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
} from "chart.js";
import { Line } from "react-chartjs-2";
import { PRIMARY_COLORS } from "../config/colors";
import { fetchPegawaiPenilaianLogs } from "../services/apiService";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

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

const formatDateShort = (isoStr) => {
  if (!isoStr) return "-";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "2-digit",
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

const PegawaiKotakLogSection = ({
  pegawaiId,
  refreshTrigger = 0,
  embedded = false,
}) => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [chartMode, setChartMode] = useState("scores"); // 'scores' | 'kotak'
  const [selectedLogId, setSelectedLogId] = useState(null);
  const [detailTab, setDetailTab] = useState("changes"); // 'changes' | 'snapshot'

  const loadLogs = useCallback(async () => {
    if (!pegawaiId) return;
    try {
      setLoading(true);
      setError(null);
      const res = await fetchPegawaiPenilaianLogs(pegawaiId);
      const list = res?.data || [];
      setLogs(list);
      if (list.length > 0) {
        setSelectedLogId((prev) =>
          prev && list.some((l) => l.id === prev) ? prev : list[list.length - 1].id
        );
      }
    } catch (err) {
      setError(err.message || "Gagal memuat log perubahan kotak talenta");
    } finally {
      setLoading(false);
    }
  }, [pegawaiId]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs, refreshTrigger]);

  // Reverse list for timeline display (newest first)
  const timelineLogs = useMemo(() => [...logs].reverse(), [logs]);

  const selectedLog = useMemo(
    () => logs.find((l) => l.id === selectedLogId) || logs[logs.length - 1] || null,
    [logs, selectedLogId]
  );

  // Build Chart.js data (chronological order)
  const chartData = useMemo(() => {
    const labels = logs.map((l, idx) =>
      l.is_initial && idx === 0
        ? `Awal (${formatDateShort(l.created_at)})`
        : formatDateShort(l.created_at)
    );

    if (chartMode === "kotak") {
      return {
        labels,
        datasets: [
          {
            label: "Posisi Kotak Talenta (1–9)",
            data: logs.map((l) => l.kotak_id ?? null),
            borderColor: PRIMARY_COLORS.blue,
            backgroundColor: "rgba(48, 133, 214, 0.12)",
            pointBackgroundColor: logs.map((l) => l.kotak_warna || PRIMARY_COLORS.blue),
            pointBorderColor: "#ffffff",
            pointBorderWidth: 2,
            pointRadius: logs.map((l) => (l.id === selectedLog?.id ? 7 : 5)),
            pointHoverRadius: 8,
            tension: 0.25,
            fill: true,
          },
        ],
      };
    }

    return {
      labels,
      datasets: [
        {
          label: "Nilai Potensial",
          data: logs.map((l) => l.nilai_potensial),
          borderColor: PRIMARY_COLORS.blue,
          backgroundColor: "rgba(48, 133, 214, 0.10)",
          pointBackgroundColor: PRIMARY_COLORS.blue,
          pointBorderColor: "#ffffff",
          pointBorderWidth: 2,
          pointRadius: logs.map((l) => (l.id === selectedLog?.id ? 7 : 5)),
          pointHoverRadius: 8,
          tension: 0.3,
          fill: true,
        },
        {
          label: "Nilai Kinerja",
          data: logs.map((l) => l.nilai_kinerja),
          borderColor: PRIMARY_COLORS.teal,
          backgroundColor: "rgba(20, 184, 166, 0.08)",
          pointBackgroundColor: PRIMARY_COLORS.teal,
          pointBorderColor: "#ffffff",
          pointBorderWidth: 2,
          pointRadius: logs.map((l) => (l.id === selectedLog?.id ? 7 : 5)),
          pointHoverRadius: 8,
          tension: 0.3,
          fill: true,
        },
      ],
    };
  }, [logs, chartMode, selectedLog?.id]);

  const chartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      onClick: (_, elements) => {
        if (elements && elements.length > 0) {
          const idx = elements[0].index;
          if (logs[idx]) {
            setSelectedLogId(logs[idx].id);
          }
        }
      },
      plugins: {
        legend: {
          position: "top",
          labels: {
            usePointStyle: true,
            padding: 16,
            font: { size: 13, family: "Poppins, sans-serif" },
          },
        },
        tooltip: {
          padding: 12,
          callbacks: {
            afterBody: (items) => {
              if (!items || items.length === 0) return [];
              const idx = items[0].dataIndex;
              const log = logs[idx];
              if (!log) return [];
              return [
                `Kotak: ${log.kotak_id ? `Kotak ${log.kotak_id}` : "-"}`,
                `Potensial: ${log.nilai_potensial.toFixed(2)} | Kinerja: ${log.nilai_kinerja.toFixed(2)}`,
                `${formatDateTimeIndo(log.created_at)}`,
              ];
            },
          },
        },
      },
      scales: {
        y:
          chartMode === "kotak"
            ? {
                min: 1,
                max: 9,
                ticks: {
                  stepSize: 1,
                  callback: (v) => `Kotak ${v}`,
                  font: { size: 12 },
                },
                grid: { color: "rgba(156, 163, 175, 0.15)" },
              }
            : {
                min: 0,
                max: 100,
                ticks: { stepSize: 20, font: { size: 12 } },
                grid: { color: "rgba(156, 163, 175, 0.15)" },
              },
        x: {
          ticks: { font: { size: 12 } },
          grid: { display: false },
        },
      },
    }),
    [logs, chartMode]
  );

  const wrapperClass = embedded
    ? ""
    : "bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden mb-6";

  const headerClass = embedded
    ? "pb-4 mb-5 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
    : "px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3";

  return (
    <div className={wrapperClass}>
      {/* Header */}
      <div className={headerClass}>
        <div>
          <h2 className="text-lg md:text-xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
            <i className="fas fa-chart-line text-[#3085d6] dark:text-blue-300" />
            <span>Log Perubahan Kotak Talenta</span>
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Rekam jejak perubahan nilai potensial, kinerja, posisi kotak talenta, dan rincian per subaspek
          </p>
        </div>

        {/* Chart Mode Toggle */}
        <div className="inline-flex p-1 rounded-xl bg-gray-100 dark:bg-gray-900/60 self-start sm:self-center">
          <button
            type="button"
            onClick={() => setChartMode("scores")}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              chartMode === "scores"
                ? "bg-white dark:bg-gray-800 text-[#3085d6] dark:text-blue-200 shadow-xs"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            Skor Potensial & Kinerja
          </button>
          <button
            type="button"
            onClick={() => setChartMode("kotak")}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              chartMode === "kotak"
                ? "bg-white dark:bg-gray-800 text-[#3085d6] dark:text-blue-200 shadow-xs"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            Posisi Kotak (1–9)
          </button>
        </div>
      </div>

      <div className={embedded ? "" : "p-6"}>
        {loading ? (
          <div className="space-y-4">
            <div className="h-64 rounded-xl bg-gray-100 dark:bg-gray-700/40 animate-pulse" />
            <div className="h-32 rounded-xl bg-gray-100 dark:bg-gray-700/40 animate-pulse" />
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300 flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={loadLogs}
              className="font-semibold hover:underline cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        ) : logs.length === 0 ? (
          <div className="py-10 text-center">
            <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 flex items-center justify-center mx-auto mb-3">
              <i className="fas fa-history text-lg" />
            </div>
            <p className="text-base font-semibold text-gray-800 dark:text-white">
              Belum Ada Log Perubahan Penilaian
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Log akan tercatat otomatis setiap kali ada data atau perubahan nilai penilaian pegawai.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Line Chart */}
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/40 dark:bg-gray-900/30 p-4">
              <div className="h-64 md:h-72">
                <Line data={chartData} options={chartOptions} />
              </div>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400 text-center">
                Klik titik pada grafik atau pilih catatan pada daftar di bawah untuk melihat detail perubahan subaspek.
              </p>
            </div>

            {/* Split Timeline & Subaspek Detail */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Timeline List */}
              <div className="lg:col-span-5 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col">
                <div className="px-4 py-3 bg-gray-50 dark:bg-gray-900/40 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                  <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                    Riwayat Pencatatan ({logs.length})
                  </span>
                </div>
                <div className="divide-y divide-gray-100 dark:divide-gray-700 max-h-[420px] overflow-y-auto">
                  {timelineLogs.map((log) => {
                    const isSelected = log.id === selectedLog?.id;
                    const boxChanged =
                      !log.is_initial &&
                      log.prev_kotak_id !== null &&
                      log.kotak_id !== log.prev_kotak_id;

                    return (
                      <button
                        key={log.id}
                        type="button"
                        onClick={() => setSelectedLogId(log.id)}
                        className={`w-full text-left p-4 transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-blue-50/80 dark:bg-blue-900/30 border-l-4 border-[#3085d6]"
                            : "hover:bg-gray-50 dark:hover:bg-gray-700/30"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-sm font-semibold ${
                              log.is_initial
                                ? "bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200"
                                : "bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200"
                            }`}
                          >
                            {log.is_initial ? "Log Awal" : "Perubahan Nilai"}
                          </span>
                          <span className="text-sm text-gray-500 dark:text-gray-400">
                            {formatDateTimeIndo(log.created_at)}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {boxChanged ? (
                            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-gray-900 dark:text-white">
                              <span>Kotak {log.prev_kotak_id}</span>
                              <i className="fas fa-arrow-right text-[#3085d6] dark:text-blue-300" />
                              <span>Kotak {log.kotak_id}</span>
                            </span>
                          ) : (
                            <span className="text-sm font-bold text-gray-900 dark:text-white">
                              {log.kotak_id ? `Kotak ${log.kotak_id}` : "Kotak -"}
                            </span>
                          )}
                          {log.kotak_kategori && (
                            <span className="text-sm text-gray-500 dark:text-gray-400">
                              • {log.kotak_kategori}
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-3 text-sm text-gray-600 dark:text-gray-300">
                          <span>Potensial: <strong>{log.nilai_potensial.toFixed(2)}</strong></span>
                          <span>Kinerja: <strong>{log.nilai_kinerja.toFixed(2)}</strong></span>
                          {!log.is_initial && (log.changed_subindikators || []).length > 0 && (
                            <span className="text-[#3085d6] dark:text-blue-300 font-medium">
                              {(log.changed_subindikators || []).length} subaspek berubah
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right: Subaspek Detail Panel */}
              <div className="lg:col-span-7 rounded-xl border border-gray-200 dark:border-gray-700 p-4 md:p-5 flex flex-col">
                {selectedLog && (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3.5 border-b border-gray-200 dark:border-gray-700">
                      <div>
                        <div className="text-base font-bold text-gray-900 dark:text-white">
                          {selectedLog.is_initial
                            ? "Snapshot Awal Penilaian"
                            : "Detail Perubahan Penilaian"}
                        </div>
                        <div className="text-sm text-gray-500 dark:text-gray-400">
                          {formatDateTimeIndo(selectedLog.created_at)}
                        </div>
                      </div>

                      <div className="inline-flex p-1 rounded-lg bg-gray-100 dark:bg-gray-900/60 self-start">
                        <button
                          type="button"
                          onClick={() => setDetailTab("changes")}
                          className={`px-3 py-1 rounded-md text-sm font-semibold cursor-pointer ${
                            detailTab === "changes"
                              ? "bg-white dark:bg-gray-800 text-[#3085d6] dark:text-blue-200 shadow-xs"
                              : "text-gray-600 dark:text-gray-400"
                          }`}
                        >
                          Perubahan ({(selectedLog.changed_subindikators || []).length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setDetailTab("snapshot")}
                          className={`px-3 py-1 rounded-md text-sm font-semibold cursor-pointer ${
                            detailTab === "snapshot"
                              ? "bg-white dark:bg-gray-800 text-[#3085d6] dark:text-blue-200 shadow-xs"
                              : "text-gray-600 dark:text-gray-400"
                          }`}
                        >
                          Semua Subaspek ({(selectedLog.subaspek_snapshot || []).length})
                        </button>
                      </div>
                    </div>

                    {/* Score Summary Pills */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-4">
                      <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-900/40 border border-gray-200 dark:border-gray-700">
                        <div className="text-sm text-gray-500 dark:text-gray-400">Kotak Talenta</div>
                        <div className="mt-0.5 text-base font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                          {selectedLog.kotak_warna && (
                            <span
                              className="w-3 h-3 rounded-sm inline-block"
                              style={{ backgroundColor: selectedLog.kotak_warna }}
                            />
                          )}
                          <span>
                            {selectedLog.kotak_id ? `Kotak ${selectedLog.kotak_id}` : "-"}
                          </span>
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-900/40 border border-gray-200 dark:border-gray-700">
                        <div className="text-sm text-gray-500 dark:text-gray-400">Nilai Potensial</div>
                        <div className="mt-0.5 text-base font-bold text-[#3085d6] dark:text-blue-300 flex items-center gap-2">
                          <span>{selectedLog.nilai_potensial.toFixed(2)}</span>
                          {!selectedLog.is_initial &&
                            (() => {
                              const d = formatDelta(
                                selectedLog.prev_nilai_potensial,
                                selectedLog.nilai_potensial
                              );
                              return d ? (
                                <span
                                  className={`text-sm font-semibold ${
                                    d.positive ? "text-emerald-600" : "text-red-600"
                                  }`}
                                >
                                  ({d.text})
                                </span>
                              ) : null;
                            })()}
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-900/40 border border-gray-200 dark:border-gray-700">
                        <div className="text-sm text-gray-500 dark:text-gray-400">Nilai Kinerja</div>
                        <div className="mt-0.5 text-base font-bold text-teal-600 dark:text-teal-400 flex items-center gap-2">
                          <span>{selectedLog.nilai_kinerja.toFixed(2)}</span>
                          {!selectedLog.is_initial &&
                            (() => {
                              const d = formatDelta(
                                selectedLog.prev_nilai_kinerja,
                                selectedLog.nilai_kinerja
                              );
                              return d ? (
                                <span
                                  className={`text-sm font-semibold ${
                                    d.positive ? "text-emerald-600" : "text-red-600"
                                  }`}
                                >
                                  ({d.text})
                                </span>
                              ) : null;
                            })()}
                        </div>
                      </div>
                    </div>

                    {/* Tab Content */}
                    <div className="flex-1 overflow-y-auto max-h-[290px] space-y-2.5">
                      {detailTab === "changes" ? (
                        selectedLog.is_initial ? (
                          <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 text-sm text-[#3085d6] dark:text-blue-200">
                            Ini adalah log awal pegawai yang diambil dari data tabel penilaian. Buka tab{" "}
                            <strong>Semua Subaspek</strong> untuk melihat nilai awal setiap subaspek.
                          </div>
                        ) : (selectedLog.changed_subindikators || []).length === 0 ? (
                          <p className="text-sm text-gray-500 dark:text-gray-400 py-4 text-center">
                            Tidak ada rincian perubahan subaspek pada catatan ini.
                          </p>
                        ) : (
                          (selectedLog.changed_subindikators || []).map((diff, idx) => {
                            const deltaHasil = formatDelta(diff.old_hasil, diff.new_hasil);
                            return (
                              <div
                                key={`${diff.subindikator_id}-${idx}`}
                                className="p-3.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-900/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                              >
                                <div>
                                  <div className="text-sm font-semibold text-gray-900 dark:text-white">
                                    {diff.nama}
                                  </div>
                                  <div className="text-sm text-gray-500 dark:text-gray-400">
                                    {diff.indikator} •{" "}
                                    <span className="capitalize">{diff.kategori}</span>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-3 text-sm">
                                  <div className="text-gray-600 dark:text-gray-300">
                                    Nilai:{" "}
                                    <span className="line-through text-gray-400">
                                      {diff.old_nilai ?? "-"}
                                    </span>{" "}
                                    →{" "}
                                    <strong className="text-gray-900 dark:text-white">
                                      {diff.new_nilai ?? "-"}
                                    </strong>
                                  </div>
                                  <div className="text-gray-600 dark:text-gray-300">
                                    Hasil:{" "}
                                    <span className="line-through text-gray-400">
                                      {diff.old_hasil ?? "-"}
                                    </span>{" "}
                                    →{" "}
                                    <strong className="text-gray-900 dark:text-white">
                                      {diff.new_hasil ?? "-"}
                                    </strong>
                                  </div>
                                  {deltaHasil && (
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-sm font-semibold ${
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
                          })
                        )
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-sm">
                            <thead>
                              <tr className="border-b border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400">
                                <th className="py-2 pr-3">Subaspek</th>
                                <th className="py-2 px-3">Kategori</th>
                                <th className="py-2 px-3 text-right">Nilai</th>
                                <th className="py-2 pl-3 text-right">Hasil Bobot</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                              {(selectedLog.subaspek_snapshot || []).map((s) => (
                                <tr key={s.subindikator_id}>
                                  <td className="py-2.5 pr-3">
                                    <div className="font-medium text-gray-900 dark:text-white">
                                      {s.nama}
                                    </div>
                                    <div className="text-sm text-gray-500 dark:text-gray-400">
                                      {s.indikator}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 capitalize text-gray-600 dark:text-gray-300">
                                    {s.kategori}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-medium text-gray-900 dark:text-white">
                                    {s.nilai ?? "-"}
                                  </td>
                                  <td className="py-2.5 pl-3 text-right font-semibold text-[#3085d6] dark:text-blue-300">
                                    {s.hasil ?? "-"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PegawaiKotakLogSection;
