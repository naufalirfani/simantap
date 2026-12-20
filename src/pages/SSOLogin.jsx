import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PRIMARY_COLORS, DARK_COLORS, BG_COLORS } from '../config/colors';

// Helper function to decode JWT and extract NIP from payload
const extractNIPFromToken = (rawToken) => {
  try {
    // JWT format: header.payload.signature
    const parts = rawToken.split('.');

    if (parts.length !== 3) {
      // Not a JWT token, maybe token IS the NIP?
      console.warn('Token is not JWT format');
      return rawToken; // fallback: assume token is NIP itself
    }

    // Decode base64 payload
    const payload = parts[1];
    const decodedPayload = JSON.parse(atob(payload));

    // Extract NIP from payload (adjust field name based on your token structure)
    // Common field names: nip, user_id, sub, id, employee_id
    const nip = decodedPayload.nip ||
                decodedPayload.user_id ||
                decodedPayload.sub ||
                decodedPayload.id ||
                decodedPayload.employee_id;
    return nip;
  } catch (error) {
    console.error('Failed to extract NIP from token:', error);
    return null;
  }
};

const SSOLogin = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { verifyToken, login, selectActiveRole, NUSA_URL } = useAuth();
  const [status, setStatus] = useState('verifying'); // verifying, choose_role, success, failed
  const [loggedNip, setLoggedNip] = useState(null);
  const [roleFlags, setRoleFlags] = useState({
    isKonselor: false,
    isVerifikator: false,
    hasPenempatanAccess: false,
  });
  const hasRun = useRef(false);

  useEffect(() => {
    // Prevent duplicate execution
    if (hasRun.current) return;
    hasRun.current = true;

    const handleSSO = async () => {
      try {
        // Extract NIP from JWT token payload first
        const nip = extractNIPFromToken(token);
        
        if (!nip) {
          console.error('Failed to extract NIP from token');
          setStatus('failed');
          return;
        }

        // Verify token via SSO API
        const verifyData = await verifyToken(token);

        if (!verifyData || verifyData.status !== true) {
          setStatus('failed');
          return;
        }

        // Login with the NIP
        const loginResult = await login(token, nip);

        if (loginResult?.success) {
          // Store SSO token in localStorage for persistence across page loads & tabs
          localStorage.setItem('auth_sso_token', token);
          setLoggedNip(nip);
          setRoleFlags({
            isKonselor: Boolean(loginResult.isKonselor),
            isVerifikator: Boolean(loginResult.isVerifikator),
            hasPenempatanAccess: Boolean(loginResult.hasPenempatanAccess),
          });

          if (
            loginResult.isKonselor ||
            loginResult.isVerifikator ||
            loginResult.hasPenempatanAccess
          ) {
            setStatus('choose_role');
            return;
          }

          selectActiveRole('pegawai');
          setStatus('success');
          // Get redirect parameter from URL query params
          const searchParams = new URLSearchParams(location.search);
          const redirect = searchParams.get('redirect');

          // Redirect to specified URL or dashboard
          const redirectUrl = redirect && redirect.trim() !== '' ? redirect : '/';
          setTimeout(() => {
            navigate(redirectUrl, { replace: true });
          }, 1500);
        } else {
          setStatus('failed');
        }
      } catch (error) {
        console.error('SSO Error:', error);
        setStatus('failed');
      }
    };

    handleSSO();
  }, [token]);

  const handleBackToNUSA = () => {
    window.location.href = `${NUSA_URL}`;
  };

  if (status === 'verifying') {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
        <div className="text-center bg-white dark:bg-gray-800 p-8 rounded-lg shadow-2xl max-w-md">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 mx-auto" style={{ borderColor: PRIMARY_COLORS.teal }}></div>
          <h2 className="mt-6 text-2xl font-bold text-gray-800 dark:text-white">
            Memverifikasi Token
          </h2>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            Mohon tunggu sebentar...
          </p>
        </div>
      </div>
    );
  }

  const handleChooseRole = (role) => {
    selectActiveRole(role);
    if (role === 'konselor') {
      navigate('/konselor', { replace: true });
    } else if (role === 'verifikator') {
      navigate('/verifikator', { replace: true });
    } else if (role === 'penempatan') {
      navigate('/penempatan-portal', { replace: true });
    } else {
      navigate(`/detail-pegawai/${loggedNip}`, { replace: true });
    }
  };

  if (status === 'choose_role') {
    const activeRolesList = ['Pegawai'];
    if (roleFlags.isKonselor) activeRolesList.push('Konselor Manajemen Talenta');
    if (roleFlags.isVerifikator) activeRolesList.push('Verifikator Pengajuan');
    if (roleFlags.hasPenempatanAccess) activeRolesList.push('Pengelola Penempatan Talenta');

    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100 dark:bg-gray-900 p-4">
        <div className="w-full max-w-3xl bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-lg overflow-hidden">
          <div className="px-6 py-5 border-b border-gray-200 dark:border-gray-700">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-semibold bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 mb-2">
              <i className="fas fa-check-circle" />
              <span>Verifikasi SSO Berhasil</span>
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">
              Pilih Peran Masuk
            </h2>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
              Akun Anda terdaftar sebagai {activeRolesList.join(', ')}. Pilih ruang kerja yang ingin dibuka:
            </p>
          </div>

          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => handleChooseRole('pegawai')}
              className="group text-left p-5 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-teal-500 dark:hover:border-teal-500 hover:bg-teal-50/40 dark:hover:bg-teal-900/10 transition-all cursor-pointer flex flex-col justify-between gap-4"
            >
              <div>
                <div className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                  <i className="fas fa-user text-lg" />
                </div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  Sebagai Pegawai
                </h3>
                <p className="mt-1 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                  Akses profil talenta pribadi, riwayat penilaian, dan pengajuan konsultasi.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 dark:text-teal-300">
                <span>Buka Detail Pegawai</span>
                <i className="fas fa-arrow-right text-sm group-hover:translate-x-0.5 transition-transform" />
              </span>
            </button>

            {roleFlags.isKonselor && (
              <button
                type="button"
                onClick={() => handleChooseRole('konselor')}
                className="group text-left p-5 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-[#3085d6] dark:hover:border-blue-500 hover:bg-blue-50/60 dark:hover:bg-blue-900/20 transition-all cursor-pointer flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                    <i className="fas fa-user-tie text-lg" />
                  </div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">
                    Sebagai Konselor
                  </h3>
                  <p className="mt-1 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                    Kelola persetujuan konseling, jawab pertanyaan pegawai, formulir diagnosa, dan jadwal Anda.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3085d6] dark:text-blue-300">
                  <span>Buka Portal Konselor</span>
                  <i className="fas fa-arrow-right text-sm group-hover:translate-x-0.5 transition-transform" />
                </span>
              </button>
            )}

            {roleFlags.isVerifikator && (
              <button
                type="button"
                onClick={() => handleChooseRole('verifikator')}
                className="group text-left p-5 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-[#3085d6] dark:hover:border-blue-500 hover:bg-blue-50/60 dark:hover:bg-blue-900/20 transition-all cursor-pointer flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                    <i className="fas fa-user-check text-lg" />
                  </div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">
                    Sebagai Verifikator Pengajuan
                  </h3>
                  <p className="mt-1 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                    Tinjau dan berikan persetujuan pengajuan penilaian sesuai indikator yang ditugaskan.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3085d6] dark:text-blue-300">
                  <span>Buka Portal Verifikator</span>
                  <i className="fas fa-arrow-right text-sm group-hover:translate-x-0.5 transition-transform" />
                </span>
              </button>
            )}

            {roleFlags.hasPenempatanAccess && (
              <button
                type="button"
                onClick={() => handleChooseRole('penempatan')}
                className="group text-left p-5 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-teal-500 dark:hover:border-teal-500 hover:bg-teal-50/40 dark:hover:bg-teal-900/10 transition-all cursor-pointer flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                    <i className="fas fa-sitemap text-lg" />
                  </div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">
                    Sebagai Pengelola Penempatan Talenta
                  </h3>
                  <p className="mt-1 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                    Akses halaman Rencana Suksesi, Approval Suksesor, atau Penetapan Talenta sesuai wewenang Anda.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 dark:text-teal-300">
                  <span>Buka Portal Penempatan</span>
                  <i className="fas fa-arrow-right text-sm group-hover:translate-x-0.5 transition-transform" />
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 dark:from-gray-900 dark:to-gray-800">
        <div className="text-center bg-white dark:bg-gray-800 p-8 rounded-lg shadow-2xl max-w-md">
          <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full" style={{ backgroundColor: `${PRIMARY_COLORS.green}10` }}>
            <svg
              className="h-10 w-10" style={{ color: PRIMARY_COLORS.green }}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <h2 className="mt-6 text-2xl font-bold text-gray-800 dark:text-white">
            Login Berhasil!
          </h2>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            Anda akan dialihkan ke dashboard...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-red-50 to-pink-100 dark:from-gray-900 dark:to-gray-800">
      <div className="text-center bg-white dark:bg-gray-800 p-8 rounded-lg shadow-2xl max-w-md">
        <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full" style={{ backgroundColor: BG_COLORS.red.light }}>
          <svg
            className="h-10 w-10" style={{ color: PRIMARY_COLORS.red }}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </div>
        <h2 className="mt-6 text-2xl font-bold text-gray-800 dark:text-white">
          Login Gagal
        </h2>
        <p className="mt-2 text-gray-600 dark:text-gray-400">
          Token tidak valid atau telah kadaluarsa
        </p>
        <button
          onClick={handleBackToNUSA}
          className="mt-6 w-full text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200 cursor-pointer"
          style={{ backgroundColor: PRIMARY_COLORS.teal }}
          onMouseEnter={(e) => e.target.style.backgroundColor = DARK_COLORS.blue}
          onMouseLeave={(e) => e.target.style.backgroundColor = PRIMARY_COLORS.teal}
        >
          Kembali ke NUSA
        </button>
      </div>
    </div>
  );
};

export default SSOLogin;
