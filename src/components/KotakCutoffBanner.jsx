import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { fetchKotakTalentaCutoff } from "../services/apiService";

const formatDateIndo = (dateStr) => {
  if (!dateStr) return "-";
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

const formatLiveClock = (secondsTotal) => {
  if (secondsTotal === null || secondsTotal === undefined || secondsTotal <= 0) {
    return "00:00:00";
  }
  const hrs = Math.floor(secondsTotal / 3600);
  const mins = Math.floor((secondsTotal % 3600) / 60);
  const secs = secondsTotal % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, "0")).join(":");
};

const KotakCutoffBanner = ({
  refreshKey = 0,
  isAdminView = false,
  className = "",
}) => {
  const [cutoff, setCutoff] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetchKotakTalentaCutoff();
        if (!active) return;
        const data = res?.data || null;
        setCutoff(data);
        setSecondsLeft(
          typeof data?.seconds_remaining === "number"
            ? data.seconds_remaining
            : null
        );
      } catch {
        // silent fail so page stays usable
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [refreshKey]);

  useEffect(() => {
    if (!cutoff?.is_active || cutoff?.is_passed || secondsLeft === null) {
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cutoff?.is_active, cutoff?.is_passed, secondsLeft !== null]);

  if (!cutoff?.is_active || !cutoff?.cutoff_date) {
    return null;
  }

  const isPassed = Boolean(cutoff.is_passed) || secondsLeft === 0;
  const days = typeof cutoff.days_remaining === "number" ? cutoff.days_remaining : 0;
  const isUrgent = !isPassed && days <= 7;

  if (isPassed) {
    const daysAgo = Math.abs(days);
    return (
      <div
        className={`relative overflow-hidden mb-6 rounded-xl border border-red-200 dark:border-red-800/80 bg-red-50/90 dark:bg-red-900/25 p-4 md:p-5 shadow-xs animate-cutoff-enter ${className}`}
      >
        {/* Subtle animated shimmer sweep */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/40 dark:via-red-400/10 to-transparent animate-cutoff-shimmer"
        />

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="relative w-10 h-10 rounded-xl bg-red-100 dark:bg-red-900/50 text-red-600 dark:text-red-300 flex items-center justify-center flex-shrink-0 animate-cutoff-float">
              <i className="fas fa-lock text-base" />
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500" />
              </span>
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm md:text-base font-bold text-red-900 dark:text-red-200">
                  Perhitungan Nilai Kotak Talenta Terkunci (Cut-off Terlewati)
                </h3>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-sm font-semibold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-200">
                  {daysAgo === 0
                    ? "Baru saja berakhir"
                    : `Lewat ${daysAgo} hari`}
                </span>
              </div>
              <p className="text-sm text-red-800/90 dark:text-red-200/90">
                Batas waktu perhitungan berakhir pada{" "}
                <strong>{formatDateIndo(cutoff.cutoff_date)}</strong>. Perubahan
                data atau riwayat pegawai tetap tersimpan, namun perhitungan
                nilai dan kotak talenta tidak berubah.
              </p>
              {cutoff.keterangan && (
                <p className="text-sm text-red-700/80 dark:text-red-300/80 italic">
                  Catatan: {cutoff.keterangan}
                </p>
              )}
            </div>
          </div>

          {isAdminView && (
            <Link
              to="/masterdata/kotak-interval"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-white dark:bg-gray-800 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-700 hover:bg-red-100/60 dark:hover:bg-red-900/40 transition-colors flex-shrink-0 self-start md:self-center"
            >
              <i className="fas fa-cog" />
              <span>Atur Cut-off</span>
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden mb-6 rounded-xl border p-4 md:p-5 shadow-xs animate-cutoff-enter ${
        isUrgent
          ? "border-amber-200 dark:border-amber-800/80 bg-amber-50/90 dark:bg-amber-900/25"
          : "border-blue-200 dark:border-blue-800/80 bg-blue-50 dark:bg-blue-900/40"
      } ${className}`}
    >
      {/* Subtle animated shimmer sweep */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent ${
          isUrgent
            ? "via-white/50 dark:via-amber-300/10"
            : "via-white/55 dark:via-blue-300/10"
        } to-transparent animate-cutoff-shimmer`}
      />

      <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div
            className={`relative w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 animate-cutoff-float ${
              isUrgent
                ? "bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300"
                : "bg-white dark:bg-blue-800/60 text-[#3085d6] dark:text-blue-200"
            }`}
          >
            <i className="fas fa-hourglass-half text-base animate-cutoff-hourglass" />
            <span className="absolute -top-1 -right-1 flex h-3 w-3">
              <span
                className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                  isUrgent ? "bg-amber-400" : "bg-[#3085d6]"
                }`}
              />
              <span
                className={`relative inline-flex rounded-full h-3 w-3 ${
                  isUrgent ? "bg-amber-500" : "bg-[#3085d6]"
                }`}
              />
            </span>
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                className={`text-sm md:text-base font-bold ${
                  isUrgent
                    ? "text-amber-900 dark:text-amber-200"
                    : "text-gray-900 dark:text-white"
                }`}
              >
                Batas Waktu (Cut-off) Perhitungan Nilai Kotak Talenta
              </h3>
            </div>
            <p
              className={`text-sm ${
                isUrgent
                  ? "text-amber-800 dark:text-amber-200/90"
                  : "text-gray-700 dark:text-blue-100"
              }`}
            >
              Perhitungan nilai dapat diperbarui hingga{" "}
              <strong>{formatDateIndo(cutoff.cutoff_date)}</strong> pukul 23:59
              WIB. Setelah tanggal tersebut, perubahan data/riwayat tetap masuk
              namun perhitungan nilai kotak talenta akan terkunci.
            </p>
            {cutoff.keterangan && (
              <p
                className={`text-sm italic ${
                  isUrgent
                    ? "text-amber-700/90 dark:text-amber-300/80"
                    : "text-[#3085d6] dark:text-blue-200"
                }`}
              >
                Catatan: {cutoff.keterangan}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 flex-shrink-0 self-start md:self-center">
          <div
            className={`px-5 py-2.5 rounded-xl border text-center min-w-[140px] transition-transform duration-300 hover:scale-105 ${
              isUrgent
                ? "bg-white dark:bg-gray-800 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 shadow-sm"
                : "bg-white dark:bg-gray-800 border-blue-200 dark:border-blue-700 text-[#3085d6] dark:text-blue-200 shadow-sm"
            }`}
          >
            <div className="text-lg font-extrabold leading-tight tracking-tight">
              {days === 0
                ? "Hari Ini Batas Akhir"
                : `${days} hari lagi`}
            </div>
            {days === 0 && secondsLeft !== null && (
              <div className="text-sm font-mono opacity-85 mt-0.5">
                {`Sisa ${formatLiveClock(secondsLeft)}`}
              </div>
            )}
          </div>

          {isAdminView && (
            <Link
              to="/masterdata/kotak-interval"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-white dark:bg-gray-800 text-[#3085d6] dark:text-blue-200 border border-blue-200 dark:border-blue-700 hover:bg-blue-100/60 dark:hover:bg-blue-800/50 transition-colors"
            >
              <i className="fas fa-cog" />
              <span>Atur Cut-off</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};

KotakCutoffBanner.propTypes = {
  refreshKey: PropTypes.number,
  isAdminView: PropTypes.bool,
  className: PropTypes.string,
};

export default KotakCutoffBanner;
