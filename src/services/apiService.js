import CryptoJS from 'crypto-js';

// CMB API Configuration
const CMB_API_BASE_URL = import.meta.env.VITE_API_CMB_URL;
const CMB_API_TOKEN = import.meta.env.VITE_API_TOKEN;

// Indikator API Configuration
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const API_TOKEN = import.meta.env.VITE_API_TOKEN;

/**
 * Encrypt token for secure header transmission
 * @param {string} token - The token to encrypt
 * @param {Object} opts - Options for encryption
 * @returns {string} Encrypted token with v1.aes: prefix
 */
export async function encryptTokenForHeader(token, opts = {}) {
  try {
    if (!token) return '';

    // Salt (static / env-based, JANGAN dari token itself)
    const saltStr = opts.salt || 'nusa-dpd-salt';

    // 🔑 FAST key derivation (SHA-256)
    // 256-bit key, langsung cocok untuk AES-256
    const key = CryptoJS.SHA256(
      CryptoJS.enc.Utf8.parse(token + saltStr)
    );

    // Random 16-byte IV
    const iv = CryptoJS.lib.WordArray.random(16);

    const encrypted = CryptoJS.AES.encrypt(
      CryptoJS.enc.Utf8.parse(token),
      key,
      {
        iv,
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7,
      }
    );

    // IV + ciphertext → base64
    const combined = iv.concat(encrypted.ciphertext);
    const b64 = CryptoJS.enc.Base64.stringify(combined);

    return 'v1.aes:' + b64;
  } catch (e) {
    console.error('Error encrypting token for header:', e);
    return token;
  }
}

/**
 * Fetch peta jabatan data
 */
export const fetchPetaJabatan = async () => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(
      `${API_BASE_URL}/api/peta-jabatan?with_pagination=false`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-API-TOKEN": encryptedToken,
        },
      }
    );

    if (!response.ok) {
      throw new Error("Failed to fetch peta jabatan");
    }

    const result = await response.json();
    if (result && result.success === false) {
      throw new Error(result.message || "Failed to fetch peta jabatan");
    }

    return result.data || [];
  } catch (error) {
    console.error("Fetch peta jabatan error:", error);
    throw error;
  }
};

/**
 * Fetch peta jabatan by ID
 */
export const fetchPetaJabatanById = async (id) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/peta-jabatan/${id}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    if (!response.ok) return null;
    const result = await response.json();
    return result.data || null;
  } catch (error) {
    console.error("fetchPetaJabatanById error:", error);
    return null;
  }
};

/**
 * Fetch peta jabatan as hierarchical tree (by unit kerja)
 */
export const fetchPetaJabatanTree = async () => {
  try {
    const base = API_BASE_URL || "http://192.168.0.111:8000";
    const url = `${base}/api/peta-jabatan/tree-by-unit-kerja`;
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    const result = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(result?.message || "Failed to fetch peta jabatan tree");
    }

    if (!result || result.success === false) {
      throw new Error(result?.message || "Invalid peta jabatan tree response");
    }

    return result.data || [];
  } catch (error) {
    console.error("fetchPetaJabatanTree error:", error);
    throw error;
  }
};

/**
 * Fetch peta jabatan kosong data for succession planning
 */
export const fetchPetaJabatanKosong = async (kategori = "") => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    let url = `${API_BASE_URL}/api/peta-jabatan?with_pagination=false&jabatan_kosong=true`;
    if (Array.isArray(kategori) && kategori.length > 0) {
      url += `&kategori_jabatan_kosong=${encodeURIComponent(kategori.join(","))}`;
    } else if (typeof kategori === "string" && kategori.trim()) {
      url += `&kategori_jabatan_kosong=${encodeURIComponent(kategori.trim())}`;
    }
    const response = await fetch(
      url,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-API-TOKEN": encryptedToken,
        },
      }
    );

    if (!response.ok) {
      throw new Error("Failed to fetch peta jabatan kosong");
    }

    const result = await response.json();
    if (result && result.success === false) {
      throw new Error(result.message || "Failed to fetch peta jabatan kosong");
    }

    return result.data || [];
  } catch (error) {
    console.error("Fetch peta jabatan kosong error:", error);
    throw error;
  }
};

/**
 * Get unique unit kerja from peta jabatan data
 */
export const getUniqueUnitKerja = (petaJabatanData) => {
  const uniqueUnits = new Map();

  petaJabatanData.forEach((item) => {
    if (item.unit_kerja && !uniqueUnits.has(item.unit_kerja)) {
      uniqueUnits.set(item.unit_kerja, {
        id: item.id,
        unit_kerja: item.unit_kerja,
        slug: item.slug,
        is_pusat: item.is_pusat,
        kelas_jabatan: Number.parseInt(item.kelas_jabatan, 10),
      });
    }
  });

  return Array.from(uniqueUnits.values());
};

/**
 * Get all jabatan from peta jabatan data
 */
export const getUniqueJabatan = (petaJabatanData) => {
  return petaJabatanData.map((item) => ({
    id: item.id,
    nama_jabatan: item.nama_jabatan,
    jenis_jabatan: item.jenis_jabatan,
    kelas_jabatan: Number.parseInt(item.kelas_jabatan, 10),
    unit_kerja: item.unit_kerja,
    kebutuhan_pegawai: item.kebutuhan_pegawai,
    bezetting: item.bezetting,
    selisih: item.kebutuhan_pegawai - item.bezetting,
  }));
};

/**
 * Fetch pegawai data with pagination, search, and filters
 */
export const fetchPegawai = async (params = {}) => {
  try {
    const queryParams = new URLSearchParams();

    // Add pagination params
    if (params.page) queryParams.append("page", params.page);
    if (params.per_page) queryParams.append("per_page", params.per_page);

    // Add search param
    if (params.q) queryParams.append("q", params.q);

    // Add filter params
    if (params.unit_organisasi_name)
      queryParams.append("unit_organisasi_name", params.unit_organisasi_name);
    if (params.jabatan_name)
      queryParams.append("jabatan_name", params.jabatan_name);
    if (params.jenis_jabatan)
      queryParams.append("jenis_jabatan", params.jenis_jabatan);
    if (params.golongan) queryParams.append("golongan", params.golongan);

    // Add sort params
    if (params.sort_by) queryParams.append("sort_by", params.sort_by);
    if (params.sort_order) queryParams.append("sort_order", params.sort_order);

    queryParams.append("include_avatar", true);

    const url = `${CMB_API_BASE_URL}/api/pegawai${
      queryParams.toString() ? "?" + queryParams.toString() : ""
    }`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "x-api-token": CMB_API_TOKEN,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      throw new Error("Failed to fetch pegawai data");
    }

    return await response.json();
  } catch (error) {
    console.error("Fetch pegawai error:", error);
    throw error;
  }
};

/**
 * Fetch single pegawai by NIP from main API
 */
export const fetchPegawaiByNip = async (nip, with_penilaian = false, with_riwayat_asesmen = false) => {
  try {
    const base = API_BASE_URL || "http://192.168.0.111:8000";
    const params = new URLSearchParams();
    if (with_penilaian) params.append("with_penilaian", "true");
    if (with_riwayat_asesmen) params.append("with_riwayat_asesmen", "true");

    const url = `${base}/api/pegawai/${nip}${
      params.toString() ? "?" + params.toString() : ""
    }`;

    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    const result = await response.json();
    if (result && result.success === false) {
      throw new Error(result.message || "Failed to fetch pegawai by NIP");
    }

    return result.data || [];
  } catch (error) {
    console.error("fetchPegawaiByNip error:", error);
    throw error;
  }
};

/**
 * Fetch rekomendasi pegawai for succession planning
 */
export const fetchRekomendasiPegawai = async (
  petaJabatanId,
  isRotasi = false,
  jenisJabatan = "keduanya",
  all = true
) => {
  try {
    const base = API_BASE_URL || "http://192.168.0.111:8000";
    const queryParams = new URLSearchParams();
    if (isRotasi) {
      queryParams.append("retensi", "true");
    }
    if (jenisJabatan && jenisJabatan !== "keduanya") {
      queryParams.append("jenis_jabatan_kategori", jenisJabatan);
    }
    if (all) {
      queryParams.append("all", "true");
    }
    const queryString = queryParams.toString() ? `?${queryParams.toString()}` : "";
    const url = `${base}/api/pegawai/rekomendasi/${petaJabatanId}${queryString}`;

    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    const result = await response.json();
    if (result && result.success === false) {
      throw new Error(result.message || "Failed to fetch rekomendasi pegawai");
    }

    const data = result.data || [];
    data.pengaturan = result.pengaturan || null;
    data.total_memenuhi_syarat = result.total_memenuhi_syarat ?? data.length;
    return data;
  } catch (error) {
    console.error("fetchRekomendasiPegawai error:", error);
    throw error;
  }
};

/**
 * Export rekomendasi pegawai to Excel spreadsheet
 */
export const exportRekomendasiPegawaiExcel = async (
  petaJabatanId,
  isRotasi = false,
  jenisJabatan = "keduanya"
) => {
  try {
    const base = API_BASE_URL || "http://192.168.0.111:8000";
    const queryParams = new URLSearchParams();
    if (isRotasi) {
      queryParams.append("retensi", "true");
    }
    if (jenisJabatan && jenisJabatan !== "keduanya") {
      queryParams.append("jenis_jabatan_kategori", jenisJabatan);
    }
    const queryString = queryParams.toString() ? `?${queryParams.toString()}` : "";
    const url = `${base}/api/pegawai/rekomendasi/${petaJabatanId}/export${queryString}`;

    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "X-API-TOKEN": encryptedToken,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      let errorMsg = "Gagal mengunduh file Excel";
      try {
        const errorJson = JSON.parse(errorText);
        errorMsg = errorJson.message || errorJson.error || errorMsg;
      } catch (e) {}
      throw new Error(errorMsg);
    }

    const blob = await response.blob();
    const disposition = response.headers.get("content-disposition") || "";
    const utf8NameMatch = disposition.match(/filename\*=UTF-8''([^;]+)/i);
    const plainNameMatch = disposition.match(/filename="?([^";]+)"?/i);
    const rawFilename = utf8NameMatch?.[1] || plainNameMatch?.[1] || "";
    const filename = rawFilename
      ? decodeURIComponent(rawFilename)
      : `Rekomendasi_Suksesor_${petaJabatanId}_${isRotasi ? "Rotasi" : "Promosi"}.xlsx`;

    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
  } catch (error) {
    console.error("exportRekomendasiPegawaiExcel error:", error);
    throw error;
  }
};

// ==================== INDIKATOR API FUNCTIONS ====================

/**
 * Fetch all indikators
 */
export const fetchIndikators = async () => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/indikators`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    if (!response.ok) {
      throw new Error("Failed to fetch indikators");
    }

    const result = await response.json();
    if (result && result.success === false) {
      throw new Error(result.message || "Failed to fetch indikators");
    }

    return result.data || [];
  } catch (error) {
    console.error("Fetch indikators error:", error);
    throw error;
  }
};

/**
 * Fetch statistik pegawai
 * Response expected: { success: true, data: { ... } }
 */
export const fetchStatistik = async () => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/statistik`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    const result = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(result?.message || "Failed to fetch statistik");
    }

    if (!result || result.success === false) {
      throw new Error(result?.message || "Invalid statistik response");
    }

    return result.data || {};
  } catch (error) {
    console.error("Fetch statistik error:", error);
    throw error;
  }
};

/**
 * Fetch statistik pengembangan (kompetensi & potensi breakdown per subindikator, golongan, unit kerja)
 * Endpoint: GET /api/pengembangan/statistik
 * Query params:
 *   - unit_organisasi_name  (optional)
 *   - jabatan_name          (optional)  
 *   - jenis_jabatan         (optional)
 */
export const 


























































fetchPengembanganStatistik = async (params = {}) => {
  try {
    const base = API_BASE_URL || "http://192.168.0.111:8000";
    const urlParams = new URLSearchParams();
    if (params.unit_organisasi_name) urlParams.append("unit_organisasi_name", params.unit_organisasi_name);
    if (params.jabatan_name) urlParams.append("jabatan_name", params.jabatan_name);
    if (params.jenis_jabatan) urlParams.append("jenis_jabatan", params.jenis_jabatan);

    const url = `${base}/api/pengembangan/statistik${urlParams.toString() ? "?" + urlParams.toString() : ""}`;
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    const result = await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.message || "Failed to fetch pengembangan statistik");
    if (!result || result.success === false) throw new Error(result?.message || "Invalid response");

    return result.data || {};
  } catch (error) {
    console.error("fetchPengembanganStatistik error:", error);
    throw error;
  }
};

/**
 * Fetch pegawai list with filter key, pagination and optional search query
 * Returns { data: [...], meta: { current_page, per_page, last_page, total } }
 */
export const fetchPegawaiList = async ({
  filter,
  unit_organisasi_name,
  jabatan_name,
  golongan,
  kuadran,
  page = 1,
  per_page = 20,
  q = "",
  with_penilaian = false,
  with_riwayat_asesmen,
  with_pagination = true,
} = {}) => {
  try {
    const base = API_BASE_URL || "http://192.168.0.111:8000";
    const params = new URLSearchParams();
    if (filter) params.append("jenis_jabatan", filter);
    if (kuadran) params.append("kuadran", kuadran);
    if (with_penilaian) params.append("with_penilaian", "true");
    if (with_riwayat_asesmen !== undefined && with_riwayat_asesmen !== null && with_riwayat_asesmen !== "") {
      params.append("sudah_asesmen", String(with_riwayat_asesmen));
    }
    if (!with_pagination) params.append("with_pagination", "false");
    if (page) params.append("page", page);
    if (per_page) params.append("per_page", per_page);
    if (q) params.append("q", q);
    if (unit_organisasi_name) params.append("unit_organisasi_name", unit_organisasi_name);
    if (jabatan_name) params.append("jabatan_name", jabatan_name);
    if (golongan) params.append("golongan", golongan);

    const url = `${base}/api/pegawai${
      params.toString() ? "?" + params.toString() : ""
    }`;

    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    const result = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(result?.message || "Failed to fetch pegawai list");
    }

    if (!result || result.success === false) {
      throw new Error(result?.message || "Invalid pegawai response");
    }

    return {
      data: result.data || [],
      meta: result.meta || null,
    };
  } catch (error) {
    console.error("fetchPegawaiList error:", error);
    throw error;
  }
};

/**
 * Create a new indikator
 */
export const createIndikator = async (data) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/indikators`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error("Failed to create indikator");
    }

    const result = await response.json();
    if (result && result.success === false) {
      throw new Error(result.message || "Failed to create indikator");
    }

    return result;
  } catch (error) {
    console.error("Create indikator error:", error);
    throw error;
  }
};

/**
 * Update an indikator
 */
export const updateIndikator = async (id, data) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/indikators/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
      body: JSON.stringify(data),
    });

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.message || "Failed to update indikator");
    }

    return result;
  } catch (error) {
    console.error("Update indikator error:", error);
    throw error;
  }
};

/**
 * Delete an indikator
 */
export const deleteIndikator = async (id) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/indikators/${id}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.message || "Failed to delete indikator");
    }

    return result;
  } catch (error) {
    console.error("Delete indikator error:", error);
    throw error;
  }
};

/**
 * Create a new subindikator
 */
export const createSubIndikator = async (data) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/subindikators`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error("Failed to create subindikator");
    }

    const result = await response.json();
    if (result && result.success === false) {
      throw new Error(result.message || "Failed to create subindikator");
    }

    return result;
  } catch (error) {
    console.error("Create subindikator error:", error);
    throw error;
  }
};

/**
 * Update a subindikator
 */
export const updateSubIndikator = async (id, data) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/subindikators/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error("Failed to update subindikator");
    }

    const result = await response.json();
    if (result && result.success === false) {
      throw new Error(result.message || "Failed to update subindikator");
    }

    return result;
  } catch (error) {
    console.error("Update subindikator error:", error);
    throw error;
  }
};

/**
 * Delete a subindikator
 */
export const deleteSubIndikator = async (id) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/subindikators/${id}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    if (!response.ok) {
      throw new Error("Failed to delete subindikator");
    }

    const result = await response.json();
    if (result && result.success === false) {
      throw new Error(result.message || "Failed to delete subindikator");
    }

    return result;
  } catch (error) {
    console.error("Delete subindikator error:", error);
    throw error;
  }
};

/**
 * Bulk update bobot for subindikators
 * Expected payload: { subindikators: [{ id, bobot }, ...] }
 */
export const bulkUpdateSubBobot = async (subindikators) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(
      `${API_BASE_URL}/api/subindikators/bulk-bobot`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-TOKEN": encryptedToken,
        },
        body: JSON.stringify({ subindikators }),
      }
    );

    const result = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(
        result?.message || "Failed to bulk update subindikator bobot"
      );
    }

    if (result && result.success === false) {
      throw new Error(
        result.message || "Failed to bulk update subindikator bobot"
      );
    }

    return result;
  } catch (error) {
    console.error("Bulk update subindikator bobot error:", error);
    throw error;
  }
};

/**
 * Fetch all subindikators
 */
export const fetchSubIndikators = async () => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/subindikators`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    if (!response.ok) {
      throw new Error("Failed to fetch subindikators");
    }

    const result = await response.json().catch(() => null);
    if (!result || result.success === false) {
      throw new Error(result?.message || "Invalid subindikator response");
    }

    return result.data || [];
  } catch (error) {
    console.error("fetchSubIndikators error:", error);
    throw error;
  }
};

/**
 * Bulk upload penilaian entries
 * Expected payload: { penilaians: [ { nip, nama, subindikator1: value, ... }, ... ] }
 * Endpoint: VITE_API_BASE_URL/penilaians/bulk
 */
export const bulkUploadPenilaian = async (payload) => {
  try {
    const url = `${API_BASE_URL}/api/penilaians/bulk`;
    // payload can be either an array (penilaians) or an object { penilaians, headers }
    let body = null;
    if (Array.isArray(payload)) {
      body = { penilaians: payload };
    } else if (payload && typeof payload === "object") {
      body = payload;
    } else {
      throw new Error("Invalid payload for bulkUploadPenilaian");
    }

    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
      body: JSON.stringify(body),
    });

    const result = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(result?.message || "Failed to upload penilaian bulk");
    }

    return result;
  } catch (error) {
    console.error("bulkUploadPenilaian error:", error);
    throw error;
  }
};

/**
 * Fetch available assessment names
 * Endpoint: VITE_API_BASE_URL/api/riwayat-asesmens/nama-asesmen
 */
export const fetchNamaAsesmenOptions = async () => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, {
      salt: API_TOKEN,
    });
    const response = await fetch(
      `${API_BASE_URL}/api/riwayat-asesmens/nama-asesmen`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-API-TOKEN": encryptedToken,
        },
      },
    );

    if (!response.ok) {
      const errResp = await response.json().catch(() => null);
      throw new Error(errResp?.message || "Failed to fetch nama asesmen");
    }

    const result = await response.json().catch(() => null);
    const list = Array.isArray(result)
      ? result
      : Array.isArray(result?.data)
      ? result.data
      : [];

    return list
      .map((item) => {
        if (typeof item === "string") return item.trim();
        return String(
          item?.nama_asesmen || item?.nama || item?.name || item?.label || "",
        ).trim();
      })
      .filter(Boolean);
  } catch (error) {
    console.error("fetchNamaAsesmenOptions error:", error);
    throw error;
  }
};

/**
 * Create or update lampiran asesmen by pegawai and nama asesmen
 * Endpoint: VITE_API_BASE_URL/api/lampiran-asesmens/by-pegawai-and-nama
 */
export const updateLampiranAsesmenByPegawaiAndNama = async ({
  pegawai_id,
  nama_asesmen,
  file,
  file_path,
}) => {
  try {
    const formData = new FormData();
    formData.append("pegawai_id", pegawai_id);
    formData.append("nama_asesmen", nama_asesmen);

    if (file) {
      formData.append("file", file);
    }

    if (file_path) {
      formData.append("file_path", file_path);
    }

    const encryptedToken = await encryptTokenForHeader(API_TOKEN, {
      salt: API_TOKEN,
    });

    const response = await fetch(
      `${API_BASE_URL}/api/lampiran-asesmens/by-pegawai-and-nama`,
      {
        method: "POST",
        headers: {
          "X-API-TOKEN": encryptedToken,
        },
        body: formData,
      },
    );

    const result = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(result?.message || "Failed to upload lampiran asesmen");
    }

    return result;
  } catch (error) {
    console.error("updateLampiranAsesmenByPegawaiAndNama error:", error);
    throw error;
  }
};

export const bulkResolveLampiranAsesmen = async (filenames) => {
  const encryptedToken = await encryptTokenForHeader(API_TOKEN, {
    salt: API_TOKEN,
  });
  const response = await fetch(
    `${API_BASE_URL}/api/lampiran-asesmens/bulk-resolve`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-API-TOKEN": encryptedToken,
      },
      body: JSON.stringify({ filenames }),
    },
  );
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new Error(result?.message || "Gagal memetakan nama file lampiran");
  }
  return result;
};

export const bulkUploadLampiranAsesmen = async ({ nama_asesmen, items }) => {
  const encryptedToken = await encryptTokenForHeader(API_TOKEN, {
    salt: API_TOKEN,
  });
  const formData = new FormData();
  formData.append("nama_asesmen", nama_asesmen);
  items.forEach((item, idx) => {
    formData.append(`pegawai_ids[${idx}]`, item.pegawai_id);
    formData.append(`files[${idx}]`, item.file);
  });

  const response = await fetch(
    `${API_BASE_URL}/api/lampiran-asesmens/bulk-upload`,
    {
      method: "POST",
      headers: {
        "X-API-TOKEN": encryptedToken,
      },
      body: formData,
    },
  );
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new Error(result?.message || "Gagal melakukan bulk upload lampiran");
  }
  return result;
};

/**
 * Download lampiran asesmen by id
 * Endpoint: VITE_API_BASE_URL/api/lampiran-asesmens/{id}/download
 */
export const downloadLampiranAsesmenById = async (id) => {
  try {
    if (!id) {
      throw new Error("ID lampiran asesmen tidak valid");
    }

    const encryptedToken = await encryptTokenForHeader(API_TOKEN, {
      salt: API_TOKEN,
    });

    const response = await fetch(
      `${API_BASE_URL}/api/lampiran-asesmens/${id}/download`,
      {
        method: "GET",
        headers: {
          "X-API-TOKEN": encryptedToken,
        },
      },
    );

    if (!response.ok) {
      const errResp = await response.json().catch(() => null);
      throw new Error(errResp?.message || "Gagal mengunduh lampiran asesmen");
    }

    const blob = await response.blob();
    const disposition = response.headers.get("content-disposition") || "";
    const utf8NameMatch = disposition.match(/filename\*=UTF-8''([^;]+)/i);
    const plainNameMatch = disposition.match(/filename="?([^";]+)"?/i);
    const rawFilename = utf8NameMatch?.[1] || plainNameMatch?.[1] || "";
    const filename = rawFilename ? decodeURIComponent(rawFilename) : "";

    return { blob, filename };
  } catch (error) {
    console.error("downloadLampiranAsesmenById error:", error);
    throw error;
  }
};

/**
 * Fetch standar kompetensi MSK
 * Endpoint: VITE_API_BASE_URL/api/standar-kompetensi-msk
 */
export const fetchStandarKompetensiMSK = async (jenisJabatanId = null) => {
  try {
    const url = new URL(`${API_BASE_URL}/api/standar-kompetensi-msk`);
    if (jenisJabatanId)
      url.searchParams.append("jenis_jabatan_id", jenisJabatanId);

    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    if (!response.ok) {
      throw new Error("Failed to fetch standar kompetensi MSK");
    }

    const result = await response.json().catch(() => null);
    if (!result) {
      throw new Error("Invalid standar kompetensi MSK response");
    }

    // Return the data array, handling both { data: [...] } and [...] formats
    return result.data || result;
  } catch (error) {
    console.error("fetchStandarKompetensiMSK error:", error);
    throw error;
  }
};

// ==================== INSTRUMEN API FUNCTIONS ====================

/**
 * Fetch all instrumens
 */
export const fetchInstrumens = async () => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/instrumens`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    if (!response.ok) {
      throw new Error("Failed to fetch instrumens");
    }

    const result = await response.json();
    if (result && result.success === false) {
      throw new Error(result.message || "Failed to fetch instrumens");
    }

    return result.data || [];
  } catch (error) {
    console.error("Fetch instrumens error:", error);
    throw error;
  }
};

/**
 * Create a new instrumen
 */
export const createInstrumen = async (data) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/instrumens`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const result = await response.json().catch(() => null);
      throw new Error(result?.message || "Failed to create instrumen");
    }

    const result = await response.json();
    if (result && result.success === false) {
      throw new Error(result.message || "Failed to create instrumen");
    }

    return result;
  } catch (error) {
    console.error("Create instrumen error:", error);
    throw error;
  }
};

/**
 * Update an instrumen
 */
export const updateInstrumen = async (id, data) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/instrumens/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const result = await response.json().catch(() => null);
      throw new Error(result?.message || "Failed to update instrumen");
    }

    const result = await response.json();
    if (result && result.success === false) {
      throw new Error(result.message || "Failed to update instrumen");
    }

    return result;
  } catch (error) {
    console.error("Update instrumen error:", error);
    throw error;
  }
};

/**
 * Delete an instrumen
 */
export const deleteInstrumen = async (id) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/instrumens/${id}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    if (!response.ok) {
      const result = await response.json().catch(() => null);
      throw new Error(result?.message || "Failed to delete instrumen");
    }

    const result = await response.json();
    if (result && result.success === false) {
      throw new Error(result.message || "Failed to delete instrumen");
    }

    return result;
  } catch (error) {
    console.error("Delete instrumen error:", error);
    throw error;
  }
};

/**
 * Trigger sync for peta jabatan on the remote service
 */
export const syncPetaJabatan = async () => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/peta-jabatan/sync`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    if (!response.ok) {
      const errResp = await response.json().catch(() => null);
      throw new Error(errResp?.message || "Failed to sync peta jabatan");
    }

    return await response.json().catch(() => ({}));
  } catch (error) {
    console.error("Sync peta jabatan error:", error);
    throw error;
  }
};

/**
 * Trigger sync for pegawai on the remote service
 */
export const syncPegawai = async () => {
  try {
    // This endpoint uses the same API base URL from the main service
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/pegawai/sync`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    if (!response.ok) {
      const errResp = await response.json().catch(() => null);
      throw new Error(errResp?.message || "Failed to sync pegawai");
    }

    return await response.json().catch(() => ({}));
  } catch (error) {
    console.error("Sync pegawai error:", error);
    throw error;
  }
};

/**
 * Trigger sync for umpan balik 360 on the remote service
 */
export const syncUmpanBalik360 = async () => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/umpan-balik-360/sync`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    if (!response.ok) {
      const errResp = await response.json().catch(() => null);
      throw new Error(errResp?.message || "Gagal melakukan sinkronisasi Umpan Balik 360");
    }

    return await response.json().catch(() => ({}));
  } catch (error) {
    console.error("Sync umpan balik 360 error:", error);
    throw error;
  }
};


/**
 * Trigger sync for statistik on the remote service
 */
export const syncStatistik = async () => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/statistik/sync`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    if (!response.ok) {
      const errResp = await response.json().catch(() => null);
      throw new Error(errResp?.message || "Failed to sync statistik");
    }

    return await response.json().catch(() => ({}));
  } catch (error) {
    console.error("Sync statistik error:", error);
    throw error;
  }
};

/**
 * Trigger sync for penilaian on the remote service
 */
export const syncPenilaian = async (nips = null, options = {}) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });

    const body = {};
    if (nips && nips.length > 0) {
      body.nip = nips.length === 1 ? nips[0] : nips;
    }
    if (options?.dbOnly) {
      body.db_only = true;
    }

    const response = await fetch(`${API_BASE_URL}/api/penilaians/sync`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errResp = await response.json().catch(() => null);
      throw new Error(errResp?.message || "Failed to sync penilaian");
    }

    return await response.json().catch(() => ({}));
  } catch (error) {
    console.error("Sync penilaian error:", error);
    throw error;
  }
};

/**
 * Fetch sync status for penilaian jobs
 */
export const fetchSyncPenilaianStatus = async (nips = null) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const params = new URLSearchParams();
    if (nips && nips.length > 0) {
      if (nips.length === 1) {
        params.append("nip", nips[0]);
      } else {
        nips.forEach((n) => params.append("nip[]", n));
      }
    }
    const url = `${API_BASE_URL}/api/penilaians/sync-status${
      params.toString() ? "?" + params.toString() : ""
    }`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });
    if (!response.ok) throw new Error("Failed to fetch sync status");
    return await response.json();
  } catch (error) {
    console.error("fetchSyncPenilaianStatus error:", error);
    throw error;
  }
};

// ==================== PENILAIAN API FUNCTIONS ====================

/**
 * Fetch penilaian data for a specific pegawai
 */
export const fetchPenilaianByNip = async (nip) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/penilaians/${nip}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    if (!response.ok) {
      throw new Error("Failed to fetch penilaian data");
    }

    const result = await response.json();
    if (result && result.success === false) {
      throw new Error(result.message || "Failed to fetch penilaian data");
    }

    return result || null;
  } catch (error) {
    console.error("Fetch penilaian error:", error);
    throw error;
  }
};

/**
 * Submit penilaian data for a pegawai
 */
export const submitPenilaian = async (data) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/penilaians`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const result = await response.json().catch(() => null);
      throw new Error(result?.message || "Failed to submit penilaian");
    }

    const result = await response.json();
    if (result && result.success === false) {
      throw new Error(result.message || "Failed to submit penilaian");
    }

    return result;
  } catch (error) {
    console.error("Submit penilaian error:", error);
    throw error;
  }
};

/**
 * Update penilaian data for a pegawai
 */
export const updatePenilaian = async (nip, data) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/penilaians/${nip}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const result = await response.json().catch(() => null);
      throw new Error(result?.message || "Failed to update penilaian");
    }

    const result = await response.json();
    if (result && result.success === false) {
      throw new Error(result.message || "Failed to update penilaian");
    }

    return result;
  } catch (error) {
    console.error("Update penilaian error:", error);
    throw error;
  }
};

/**
 * Fetch syarat suksesi by jabatan ID
 */
export const fetchSyaratSuksesi = async (jabatanId) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(
      `${API_BASE_URL}/api/syarat-suksesi/${jabatanId}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-API-TOKEN": encryptedToken,
        },
      }
    );

    if (!response.ok) {
      return null;
    }

    const result = await response.json();
    return result;
  } catch (error) {
    console.error("Fetch syarat suksesi error:", error);
    return null;
  }
};

/**
 * Create syarat suksesi
 */
export const createSyaratSuksesi = async (data) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(
      `${API_BASE_URL}/api/syarat-suksesi`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-TOKEN": encryptedToken,
        },
        body: JSON.stringify(data),
      }
    );

    if (!response.ok) {
      const result = await response.json().catch(() => null);
      let errMsg = result?.message || "Gagal menyimpan syarat suksesi";
      if (result?.errors) {
        const detailErrors = Object.values(result.errors).flat().join(". ");
        if (detailErrors) errMsg = `${errMsg}: ${detailErrors}`;
      }
      throw new Error(errMsg);
    }

    const result = await response.json();
    return result;
  } catch (error) {
    console.error("Create syarat suksesi error:", error);
    throw error;
  }
};

/**
 * Update syarat suksesi
 */
export const updateSyaratSuksesi = async (id, data) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(
      `${API_BASE_URL}/api/syarat-suksesi/${id}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-API-TOKEN": encryptedToken,
        },
        body: JSON.stringify(data),
      }
    );

    if (!response.ok) {
      const result = await response.json().catch(() => null);
      let errMsg = result?.message || "Gagal mengupdate syarat suksesi";
      if (result?.errors) {
        const detailErrors = Object.values(result.errors).flat().join(". ");
        if (detailErrors) errMsg = `${errMsg}: ${detailErrors}`;
      }
      throw new Error(errMsg);
    }

    const result = await response.json();
    return result;
  } catch (error) {
    console.error("Update syarat suksesi error:", error);
    throw error;
  }
};

/**
 * Create pengajuan penilaian (assessment submission)
 * Endpoint: VITE_API_BASE_URL/api/pengajuan-penilaians
 */
export const createPengajuanPenilaian = async ({
  pegawai_id,
  subindikator_id,
  instrumen_id,
  sertifikasi_id,
  sertifikasi_data,
  bukti_dukung,
  tanggal_sk,
  masa_berlaku_mulai,
  masa_berlaku_selesai,
  institusi_penyelenggara,
  file,
  catatan,
}) => {
  try {
    const formData = new FormData();
    formData.append("pegawai_id", pegawai_id);
    formData.append("subindikator_id", subindikator_id);
    if (instrumen_id) {
      formData.append("instrumen_id", instrumen_id);
    }
    if (sertifikasi_id) {
      formData.append("sertifikasi_id", sertifikasi_id);
    }
    if (sertifikasi_data && typeof sertifikasi_data === "object") {
      Object.entries(sertifikasi_data).forEach(([key, val]) => {
        if (val !== null && val !== undefined && typeof val !== "object") {
          formData.append(`sertifikasi_data[${key}]`, String(val));
        }
      });
    }
    if (bukti_dukung) {
      formData.append("bukti_dukung", bukti_dukung);
    }
    formData.append("status", "Diajukan");
    if (tanggal_sk) {
      formData.append("tanggal_sk", tanggal_sk);
    }
    if (masa_berlaku_mulai) {
      formData.append("masa_berlaku_mulai", masa_berlaku_mulai);
    }
    if (masa_berlaku_selesai) {
      formData.append("masa_berlaku_selesai", masa_berlaku_selesai);
    }
    if (institusi_penyelenggara) {
      formData.append("institusi_penyelenggara", institusi_penyelenggara);
    }

    if (file) {
      formData.append("file", file);
    }

    if (catatan) {
      formData.append("catatan", catatan);
    }

    const encryptedToken = await encryptTokenForHeader(API_TOKEN, {
      salt: API_TOKEN,
    });

    const response = await fetch(
      `${API_BASE_URL}/api/pengajuan-penilaians`,
      {
        method: "POST",
        headers: {
          "X-API-TOKEN": encryptedToken,
        },
        body: formData,
      },
    );

    const result = await response.json().catch(() => null);
    if (!response.ok) {
      const firstError =
        result?.errors?.status?.[0] ||
        result?.errors?.sertifikasi_id?.[0] ||
        (result?.errors ? Object.values(result.errors).flat()[0] : null);
      throw new Error(
        firstError || result?.message || "Gagal mengajukan penilaian",
      );
    }

    return result;
  } catch (error) {
    console.error("createPengajuanPenilaian error:", error);
    throw error;
  }
};

/**
 * Fetch pengajuan penilaian history by pegawai_id
 * Endpoint: VITE_API_BASE_URL/api/pengajuan-penilaians?pegawai_id={pegawai_id}&status={status}
 */
export const fetchPengajuanPenilaianByPegawai = async (pegawai_id, params = {}) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, {
      salt: API_TOKEN,
    });

    const queryParams = new URLSearchParams();
    queryParams.append("pegawai_id", pegawai_id);

    if (params.status) {
      queryParams.append("status", params.status);
    }

    if (params.with_join) {
      queryParams.append("with_join", params.with_join);
    }

    const response = await fetch(
      `${API_BASE_URL}/api/pengajuan-penilaians?${queryParams.toString()}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-API-TOKEN": encryptedToken,
        },
      },
    );

    if (!response.ok) {
      throw new Error("Gagal mengambil data pengajuan penilaian");
    }

    const result = await response.json();
    if (result && result.success === false) {
      throw new Error(result.message || "Gagal mengambil data pengajuan penilaian");
    }

    if (Array.isArray(result?.data)) {
      return result.data;
    }

    if (Array.isArray(result?.data?.data)) {
      return result.data.data;
    }

    return [];
  } catch (error) {
    console.error("fetchPengajuanPenilaianByPegawai error:", error);
    throw error;
  }
};

const toAbsoluteApiUrl = (url) => {
  if (!url) return "";
  if (/^https?:\/\//i.test(url) || /^blob:/i.test(url) || /^data:/i.test(url)) {
    return url;
  }
  if (!API_BASE_URL) return url;

  try {
    return new URL(url, API_BASE_URL).href;
  } catch (error) {
    return url;
  }
};

const normalizePengajuanListResponse = (result, fallbackPerPage = 10) => {
  if (Array.isArray(result?.data)) {
    return {
      data: result.data,
      meta: {
        current_page: 1,
        last_page: 1,
        per_page: fallbackPerPage,
        total: result.data.length,
      },
    };
  }

  const paginated = result?.data || {};
  const rows = Array.isArray(paginated?.data) ? paginated.data : [];
  return {
    data: rows,
    meta: {
      current_page: paginated.current_page || 1,
      last_page: paginated.last_page || 1,
      per_page: paginated.per_page || fallbackPerPage,
      total: paginated.total || rows.length,
    },
  };
};

/**
 * Fetch pengajuan penilaian list for admin with filters, search and pagination.
 */
export const fetchPengajuanPenilaianList = async (params = {}) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, {
      salt: API_TOKEN,
    });

    const queryParams = new URLSearchParams();
    if (params.page) queryParams.append("page", params.page);
    if (params.per_page) queryParams.append("per_page", params.per_page);
    if (params.status) queryParams.append("status", params.status);
    if (params.pegawai_id) queryParams.append("pegawai_id", params.pegawai_id);
    if (params.subindikator_id) {
      queryParams.append("subindikator_id", params.subindikator_id);
    }
    if (params.instrumen_id) queryParams.append("instrumen_id", params.instrumen_id);
    if (params.with_join !== undefined) queryParams.append("with_join", String(params.with_join));
    if (params.with_pagination !== undefined) {
      queryParams.append("with_pagination", String(params.with_pagination));
    }

    const response = await fetch(
      `${API_BASE_URL}/api/pengajuan-penilaians${queryParams.toString() ? `?${queryParams.toString()}` : ""}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-API-TOKEN": encryptedToken,
        },
      },
    );

    const result = await response.json().catch(() => null);
    if (!response.ok || !result || result.success === false) {
      throw new Error(result?.message || "Gagal mengambil daftar pengajuan penilaian");
    }

    return normalizePengajuanListResponse(result, Number(params.per_page) || 10);
  } catch (error) {
    console.error("fetchPengajuanPenilaianList error:", error);
    throw error;
  }
};

/**
 * Fetch pengajuan penilaian detail by id.
 */
export const fetchPengajuanPenilaianDetail = async (id) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, {
      salt: API_TOKEN,
    });

    const response = await fetch(`${API_BASE_URL}/api/pengajuan-penilaians/${id}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    const result = await response.json().catch(() => null);
    if (!response.ok || !result || result.success === false) {
      throw new Error(result?.message || "Gagal mengambil detail pengajuan");
    }

    return result.data;
  } catch (error) {
    console.error("fetchPengajuanPenilaianDetail error:", error);
    throw error;
  }
};

/**
 * Approve pengajuan penilaian by id.
 */
export const approvePengajuanPenilaian = async (id, payload = {}) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, {
      salt: API_TOKEN,
    });

    const response = await fetch(`${API_BASE_URL}/api/pengajuan-penilaians/${id}/approve`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json().catch(() => null);
    if (!response.ok || !result || result.success === false) {
      throw new Error(result?.message || "Gagal menyetujui pengajuan");
    }

    return result.data;
  } catch (error) {
    console.error("approvePengajuanPenilaian error:", error);
    throw error;
  }
};

/**
 * Delete pengajuan penilaian by id (hanya status Diajukan).
 */
export const deletePengajuanPenilaian = async (id) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, {
      salt: API_TOKEN,
    });

    const response = await fetch(`${API_BASE_URL}/api/pengajuan-penilaians/${id}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    const result = await response.json().catch(() => null);
    if (!response.ok || !result || result.success === false) {
      throw new Error(result?.message || "Gagal menghapus pengajuan penilaian");
    }

    return result;
  } catch (error) {
    console.error("deletePengajuanPenilaian error:", error);
    throw error;
  }
};

/**
 * Reject pengajuan penilaian by id.
 */
export const rejectPengajuanPenilaian = async (id, payload) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, {
      salt: API_TOKEN,
    });

    const response = await fetch(`${API_BASE_URL}/api/pengajuan-penilaians/${id}/reject`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json().catch(() => null);
    if (!response.ok || !result || result.success === false) {
      throw new Error(result?.message || "Gagal menolak pengajuan");
    }

    return result.data;
  } catch (error) {
    console.error("rejectPengajuanPenilaian error:", error);
    throw error;
  }
};

/**
 * Download attachment by using API token and save to local disk via browser.
 */
export const downloadPengajuanPenilaianFile = async (pengajuan) => {
  const fallbackDownloadUrl = pengajuan?.id
    ? `${API_BASE_URL}/api/pengajuan-penilaians/${pengajuan.id}/download`
    : "";
  const downloadUrl = toAbsoluteApiUrl(pengajuan?.download_url || fallbackDownloadUrl);
  if (!downloadUrl) {
    throw new Error("URL download tidak tersedia");
  }

  const encryptedToken = await encryptTokenForHeader(API_TOKEN, {
    salt: API_TOKEN,
  });

  const response = await fetch(downloadUrl, {
    method: "GET",
    headers: {
      "X-API-TOKEN": encryptedToken,
    },
  });

  if (!response.ok) {
    throw new Error("Gagal mengunduh berkas");
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download =
    pengajuan?.original_filename ||
    pengajuan?.bukti_dukung?.split("/").pop() ||
    `pengajuan-${pengajuan?.id || "berkas"}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
};

export const fetchPengajuanPenilaianPreviewBlob = async (pengajuan) => {
  const fallbackPreviewUrl = pengajuan?.id
    ? `${API_BASE_URL}/api/pengajuan-penilaians/${pengajuan.id}/preview`
    : "";
  const previewUrl = toAbsoluteApiUrl(pengajuan?.preview_url || fallbackPreviewUrl);

  if (!previewUrl) {
    throw new Error("URL preview tidak tersedia");
  }

  const encryptedToken = await encryptTokenForHeader(API_TOKEN, {
    salt: API_TOKEN,
  });

  const response = await fetch(previewUrl, {
    method: "GET",
    headers: {
      "X-API-TOKEN": encryptedToken,
    },
  });

  if (!response.ok) {
    throw new Error("Gagal memuat preview berkas");
  }

  return response.blob();
};

export const getPengajuanPenilaianPreviewUrl = (pengajuan) =>
  toAbsoluteApiUrl(
    pengajuan?.preview_url ||
      (pengajuan?.id
        ? `${API_BASE_URL}/api/pengajuan-penilaians/${pengajuan.id}/preview`
        : ""),
  );

/**
 * Fetch bobot 360 settings
 */
export const fetchBobot360 = async () => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/settings/bobot-360`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    if (!response.ok) {
      throw new Error("Failed to fetch bobot 360 settings");
    }

    return await response.json();
  } catch (error) {
    console.error("fetchBobot360 error:", error);
    throw error;
  }
};

/**
 * Store bobot 360 settings
 */
export const storeBobot360 = async (data) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/settings/bobot-360`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || "Failed to save bobot 360 settings");
    }

    return await response.json();
  } catch (error) {
    console.error("storeBobot360 error:", error);
    throw error;
  }
};

/**
 * Fetch all suksesor list
 */
export const fetchSuksesorList = async () => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/suksesor`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    if (!response.ok) {
      throw new Error("Failed to fetch suksesor list");
    }

    const result = await response.json();
    return result.data || [];
  } catch (error) {
    console.error("fetchSuksesorList error:", error);
    throw error;
  }
};

/**
 * Fetch suksesor for a specific jabatan
 */
export const fetchSuksesorByJabatan = async (petaJabatanId) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/suksesor/${petaJabatanId}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    if (!response.ok) {
      throw new Error("Failed to fetch suksesor");
    }

    const result = await response.json();
    return result.data || null;
  } catch (error) {
    console.error("fetchSuksesorByJabatan error:", error);
    throw error;
  }
};

/**
 * Assign or update a suksesor for a jabatan
 */
export const assignSuksesor = async ({ peta_jabatan_id, pegawai_id }) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/suksesor`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
      body: JSON.stringify({ peta_jabatan_id, pegawai_id }),
    });

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.message || "Failed to assign suksesor");
    }

    return result;
  } catch (error) {
    console.error("assignSuksesor error:", error);
    throw error;
  }
};

/**
 * Cancel suksesor for a jabatan
 */
export const cancelSuksesor = async (petaJabatanId) => {
  try {
    const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
    const response = await fetch(`${API_BASE_URL}/api/suksesor/${petaJabatanId}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "X-API-TOKEN": encryptedToken,
      },
    });

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.message || "Failed to cancel suksesor");
    }

    return result;
  } catch (error) {
    console.error("cancelSuksesor error:", error);
    throw error;
  }
};

/**
 * Shared request helper for Konselor Manajemen Talenta endpoints
 */
const konselorRequest = async (path, options = {}) => {
  const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-API-TOKEN": encryptedToken,
      ...(options.headers || {}),
    },
  });

  const result = await response.json();
  if (!response.ok || result?.success === false) {
    throw new Error(result?.message || "Permintaan ke server gagal");
  }
  return result;
};

/**
 * Fetch all talent management counselors and coverage stats
 */
export const fetchKonselors = async ({ q = "", status = "" } = {}) => {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  const qs = params.toString();
  return konselorRequest(`/api/konselors${qs ? `?${qs}` : ""}`, { method: "GET" });
};

/**
 * Fetch eligible unit kerja (Eselon II & Kantor Daerah) with current counselor coverage
 */
export const fetchKonselorUnitKerjaOptions = async () => {
  return konselorRequest("/api/konselors/unit-kerja-options", { method: "GET" });
};

/**
 * Create a new talent management counselor assignment
 */
export const createKonselor = async (payload) => {
  return konselorRequest("/api/konselors", {
    method: "POST",
    body: JSON.stringify(payload),
  });
};

/**
 * Update an existing talent management counselor assignment
 */
export const updateKonselor = async (id, payload) => {
  return konselorRequest(`/api/konselors/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
};

/**
 * Delete a talent management counselor assignment
 */
export const deleteKonselor = async (id) => {
  return konselorRequest(`/api/konselors/${id}`, {
    method: "DELETE",
  });
};

/**
 * Check if a given NIP is an active talent management counselor
 */
export const checkKonselorByNip = async (nip) => {
  return konselorRequest(`/api/konselors/by-nip/${encodeURIComponent(nip)}`, {
    method: "GET",
  });
};

/**
 * Counselor Portal APIs (scoped strictly to logged-in counselor via X-User-Nip)
 */
const portalRequest = async (path, nip, options = {}) => {
  return konselorRequest(path, {
    ...options,
    headers: {
      "X-User-Nip": nip || "",
      ...(options.headers || {}),
    },
  });
};

export const fetchPortalJadwals = async (nip) =>
  portalRequest("/api/konselor-portal/jadwals", nip, { method: "GET" });

export const syncPortalJadwals = async (nip, slots) =>
  portalRequest("/api/konselor-portal/jadwals/sync", nip, {
    method: "POST",
    body: JSON.stringify({ slots }),
  });

export const addPortalUnavailableDate = async (nip, payload) =>
  portalRequest("/api/konselor-portal/unavailable-dates", nip, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const deletePortalUnavailableDate = async (nip, id) =>
  portalRequest(`/api/konselor-portal/unavailable-dates/${id}`, nip, {
    method: "DELETE",
  });

export const fetchPortalKonselings = async (nip, { status = "", q = "" } = {}) => {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (q) params.set("q", q);
  const qs = params.toString();
  return portalRequest(`/api/konselor-portal/konselings${qs ? `?${qs}` : ""}`, nip, {
    method: "GET",
  });
};

export const fetchPortalUnitPegawais = async (
  nip,
  { q = "", unit_id = "", kotak_talenta = "" } = {}
) => {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (unit_id) params.set("unit_id", unit_id);
  if (kotak_talenta) params.set("kotak_talenta", kotak_talenta);
  const qs = params.toString();
  return portalRequest(`/api/konselor-portal/pegawais${qs ? `?${qs}` : ""}`, nip, {
    method: "GET",
  });
};

export const checkPortalPegawaiAccess = async (counselorNip, targetPegawaiNip) =>
  portalRequest(
    `/api/konselor-portal/pegawai/${encodeURIComponent(targetPegawaiNip)}/access`,
    counselorNip,
    { method: "GET" }
  );

export const updatePortalKonselingStatus = async (nip, id, payload) =>
  portalRequest(`/api/konselor-portal/konselings/${id}/status`, nip, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const answerPortalKonselingQuestions = async (nip, id, payload) =>
  portalRequest(`/api/konselor-portal/konselings/${id}/answer-questions`, nip, {
    method: "POST",
    body: JSON.stringify(payload),
  });

/**
 * Admin Monitoring: Fetch all counseling sessions with filters and stats
 */
export const fetchAdminKonselings = async ({
  q = "",
  status = "",
  unit_kerja = "",
  konselor_id = "",
  tanggal_dari = "",
  tanggal_sampai = "",
} = {}) => {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  if (unit_kerja) params.set("unit_kerja", unit_kerja);
  if (konselor_id) params.set("konselor_id", konselor_id);
  if (tanggal_dari) params.set("tanggal_dari", tanggal_dari);
  if (tanggal_sampai) params.set("tanggal_sampai", tanggal_sampai);
  const qs = params.toString();
  return konselorRequest(`/api/konselings${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
};

/**
 * Employee Counseling APIs (DetailPegawai)
 */
export const fetchKonselingAvailableInfo = async (pegawaiId) =>
  konselorRequest(`/api/konselings/pegawai/${pegawaiId}/available-info`, {
    method: "GET",
  });

export const fetchPegawaiKonselings = async (pegawaiId) =>
  konselorRequest(`/api/konselings/pegawai/${pegawaiId}`, {
    method: "GET",
  });

export const submitKonseling = async (payload) =>
  konselorRequest("/api/konselings", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const deleteKonseling = async (id, pegawaiId) =>
  konselorRequest(`/api/konselings/${id}?pegawai_id=${encodeURIComponent(pegawaiId)}`, {
    method: "DELETE",
  });

export const uploadPortalKonselingRekaman = async (nip, id, { rekaman_type, rekaman_url, rekaman_file }) => {
  const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
  const formData = new FormData();
  formData.append("rekaman_type", rekaman_type);
  if (rekaman_type === "link") {
    formData.append("rekaman_url", rekaman_url);
  } else if (rekaman_file) {
    formData.append("rekaman_file", rekaman_file);
  }

  const response = await fetch(`${API_BASE_URL}/api/konselor-portal/konselings/${id}/rekaman`, {
    method: "POST",
    headers: {
      "X-API-TOKEN": encryptedToken,
      "X-User-Nip": nip || "",
    },
    body: formData,
  });

  const result = await response.json();
  if (!response.ok || result?.success === false) {
    throw new Error(result?.message || "Gagal mengunggah rekaman konsultasi");
  }
  return result;
};

export const deletePortalKonselingRekaman = async (nip, id) =>
  portalRequest(`/api/konselor-portal/konselings/${id}/rekaman`, nip, {
    method: "DELETE",
  });

export const fetchKonselingRekamanBlobUrl = async (id) => {
  const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
  const response = await fetch(`${API_BASE_URL}/api/konselings/${id}/rekaman`, {
    method: "GET",
    headers: {
      "X-API-TOKEN": encryptedToken,
    },
  });
  if (!response.ok) {
    throw new Error("Gagal memuat file rekaman konsultasi");
  }
  const blob = await response.blob();
  return URL.createObjectURL(blob);
};

export const savePortalKonselingDiagnosa = async (nip, id, payload) =>
  portalRequest(`/api/konselor-portal/konselings/${id}/diagnosa`, nip, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const fetchKonselingDiagnosa = async (id) =>
  konselorRequest(`/api/konselings/${id}/diagnosa`, {
    method: "GET",
  });

export const uploadPortalQuestionAttachment = async (nip, konselingId, questionId, file) => {
  const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
  const formData = new FormData();
  formData.append("attachment", file);

  const response = await fetch(
    `${API_BASE_URL}/api/konselor-portal/konselings/${konselingId}/questions/${questionId}/attachment`,
    {
      method: "POST",
      headers: {
        "X-API-TOKEN": encryptedToken,
        "X-User-Nip": String(nip || ""),
      },
      body: formData,
    }
  );
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new Error(result?.message || "Gagal mengunggah lampiran jawaban");
  }
  return result;
};

export const deletePortalQuestionAttachment = async (nip, konselingId, questionId) =>
  portalRequest(
    `/api/konselor-portal/konselings/${konselingId}/questions/${questionId}/attachment`,
    nip,
    { method: "DELETE" }
  );

export const downloadKonselingQuestionAttachment = async (konselingId, questionId, fallbackFilename = "lampiran") => {
  const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
  const response = await fetch(
    `${API_BASE_URL}/api/konselings/${konselingId}/questions/${questionId}/attachment`,
    {
      method: "GET",
      headers: {
        "X-API-TOKEN": encryptedToken,
      },
    }
  );
  if (!response.ok) {
    throw new Error("Gagal mengunduh lampiran pertanyaan");
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fallbackFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

export const uploadPortalCatatanAttachment = async (nip, konselingId, file) => {
  const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
  const formData = new FormData();
  formData.append("attachment", file);

  const response = await fetch(
    `${API_BASE_URL}/api/konselor-portal/konselings/${konselingId}/catatan-attachment`,
    {
      method: "POST",
      headers: {
        "X-API-TOKEN": encryptedToken,
        "X-User-Nip": String(nip || ""),
      },
      body: formData,
    }
  );
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new Error(result?.message || "Gagal mengunggah lampiran catatan konselor");
  }
  return result;
};

export const deletePortalCatatanAttachment = async (nip, konselingId) =>
  portalRequest(
    `/api/konselor-portal/konselings/${konselingId}/catatan-attachment`,
    nip,
    { method: "DELETE" }
  );

export const downloadKonselingCatatanAttachment = async (konselingId, fallbackFilename = "lampiran-catatan") => {
  const encryptedToken = await encryptTokenForHeader(API_TOKEN, { salt: API_TOKEN });
  const response = await fetch(
    `${API_BASE_URL}/api/konselings/${konselingId}/catatan-attachment`,
    {
      method: "GET",
      headers: {
        "X-API-TOKEN": encryptedToken,
      },
    }
  );
  if (!response.ok) {
    throw new Error("Gagal mengunduh lampiran catatan konselor");
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fallbackFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

/**
 * Talent Box Change Log APIs
 */
export const fetchPegawaiPenilaianLogs = async (pegawaiIdOrNip) =>
  konselorRequest(`/api/penilaian-logs/pegawai/${encodeURIComponent(pegawaiIdOrNip)}`, {
    method: "GET",
  });

export const fetchAllPenilaianLogs = async ({
  q = "",
  kotak_id = "",
  only_kotak_changed = false,
  include_initial = true,
  page = 1,
  per_page = 10,
} = {}) => {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (kotak_id) params.set("kotak_id", String(kotak_id));
  if (only_kotak_changed) params.set("only_kotak_changed", "true");
  if (!include_initial) params.set("include_initial", "false");
  if (page) params.set("page", String(page));
  if (per_page) params.set("per_page", String(per_page));
  const qs = params.toString();
  return konselorRequest(`/api/penilaian-logs${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
};

/**
 * Rencana Suksesi & Penempatan Talenta Pipeline APIs
 */
export const fetchPenempatanCounts = async () =>
  konselorRequest("/api/rencana-suksesi/counts", { method: "GET" });

export const fetchRencanaSuksesiList = async ({
  status = "",
  stage = "",
  peta_jabatan_id = "",
  q = "",
} = {}) => {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (stage) params.set("stage", stage);
  if (peta_jabatan_id) params.set("peta_jabatan_id", peta_jabatan_id);
  if (q) params.set("q", q);
  const qs = params.toString();
  return konselorRequest(`/api/rencana-suksesi${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
};

export const submitRencanaSuksesi = async (payload) =>
  konselorRequest("/api/rencana-suksesi", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const forwardRencanaSuksesi = async (id, payload) =>
  konselorRequest(`/api/rencana-suksesi/${id}/forward`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const approveRencanaSuksesi = async (id, payload) =>
  konselorRequest(`/api/rencana-suksesi/${id}/approve`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const rejectRencanaSuksesi = async (id, payload) =>
  konselorRequest(`/api/rencana-suksesi/${id}/reject`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const tetapkanRencanaSuksesi = async (id, payload) =>
  konselorRequest(`/api/rencana-suksesi/${id}/tetapkan`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const deleteRencanaSuksesi = async (id) =>
  konselorRequest(`/api/rencana-suksesi/${id}`, {
    method: "DELETE",
  });

/**
 * Verifikator Pengajuan & Akses Penempatan Talenta APIs
 */
export const fetchVerifikatorPengajuans = async ({ q = "", status = "" } = {}) => {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  const qs = params.toString();
  return konselorRequest(`/api/verifikator-pengajuans${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
};

export const fetchVerifikatorIndikatorOptions = async () =>
  konselorRequest("/api/verifikator-pengajuans/indikator-options", {
    method: "GET",
  });

export const checkVerifikatorByNip = async (nip) =>
  konselorRequest(`/api/verifikator-pengajuans/by-nip/${encodeURIComponent(nip)}`, {
    method: "GET",
  });

export const createVerifikatorPengajuan = async (payload) =>
  konselorRequest("/api/verifikator-pengajuans", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateVerifikatorPengajuan = async (id, payload) =>
  konselorRequest(`/api/verifikator-pengajuans/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });

export const deleteVerifikatorPengajuan = async (id) =>
  konselorRequest(`/api/verifikator-pengajuans/${id}`, {
    method: "DELETE",
  });

export const fetchVerifikatorPortalPengajuans = async (nip, { status = "", indikator_id = "", q = "" } = {}) => {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (indikator_id) params.set("indikator_id", indikator_id);
  if (q) params.set("q", q);
  const qs = params.toString();
  return portalRequest(`/api/verifikator-portal/pengajuans${qs ? `?${qs}` : ""}`, nip, {
    method: "GET",
  });
};

export const approveVerifikatorPortalPengajuan = async (nip, id, payload = {}) =>
  portalRequest(`/api/verifikator-portal/pengajuans/${id}/approve`, nip, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const rejectVerifikatorPortalPengajuan = async (nip, id, payload = {}) =>
  portalRequest(`/api/verifikator-portal/pengajuans/${id}/reject`, nip, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const fetchKotakTalentaCutoff = async () =>
  konselorRequest("/api/kotak-talenta/cutoff", { method: "GET" });

export const updateKotakTalentaCutoff = async (payload) =>
  konselorRequest("/api/kotak-talenta/cutoff", {
    method: "PUT",
    body: JSON.stringify(payload),
  });

export const updatePengajuanPenilaianStatus = async (id, payload) =>
  konselorRequest(`/api/pengajuan-penilaians/${id}/status`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const adminUpdateKonselingStatus = async (id, payload) =>
  konselorRequest(`/api/konselings/${id}/status`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
