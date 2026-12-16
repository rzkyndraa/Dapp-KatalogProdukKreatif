import fs from "fs";
import path from "path";

// Memuat file .env sederhana jika ada (tanpa perlu dependensi tambahan)
function muatDotEnvJikaAda(envPath = path.join(process.cwd(), ".env")) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

muatDotEnvJikaAda();

const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || "").trim();
const PINATA_JWT = (process.env.PINATA_JWT || "").trim();
const CONTRACT_ADDRESS = (
  process.env.CONTRACT_ADDRESS || "0x3C9786b314Ccb5dFC023c89c39C59b07cCF0DA9E"
).trim();
const DATASET_ROOT = (
  process.env.DATASET_ROOT || "D:\\TugasAkhirBlockchain&AI\\Dataset_Katalog"
).trim();
const RIWAYAT_FILE = path.join(process.cwd(), "riwayat_katalog.json");
const REQUEST_TIMEOUT_MS = 30000;

const MIME_TYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

function normalisasiKunci(teks = "") {
  return teks.replace(/[\s()_-]+/g, "").toLowerCase();
}

function deteksiMimeType(filePath, fileBuffer) {
  const ext = path.extname(filePath).toLowerCase();
  if (MIME_TYPES[ext]) return MIME_TYPES[ext];

  if (
    fileBuffer.length >= 3 &&
    fileBuffer[0] === 0xff &&
    fileBuffer[1] === 0xd8 &&
    fileBuffer[2] === 0xff
  ) {
    return "image/jpeg";
  }
  if (
    fileBuffer.length >= 8 &&
    fileBuffer[0] === 0x89 &&
    fileBuffer[1] === 0x50 &&
    fileBuffer[2] === 0x4e &&
    fileBuffer[3] === 0x47
  ) {
    return "image/png";
  }
  return "application/octet-stream";
}

function temukanFolderKategori(targetKategori) {
  if (!fs.existsSync(DATASET_ROOT)) {
    throw new Error(`Folder DATASET_ROOT tidak ditemukan: ${DATASET_ROOT}`);
  }

  const langsung = path.resolve(DATASET_ROOT, targetKategori);
  if (fs.existsSync(langsung) && fs.statSync(langsung).isDirectory()) {
    return { folderPath: langsung, namaFolder: targetKategori };
  }

  const subFolders = fs
    .readdirSync(DATASET_ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  const normalTarget = normalisasiKunci(targetKategori);
  const cocok = subFolders.find(
    (nama) => normalisasiKunci(nama) === normalTarget
  );

  if (cocok) {
    return {
      folderPath: path.resolve(DATASET_ROOT, cocok),
      namaFolder: cocok,
    };
  }

  throw new Error(
    `Folder kategori "${targetKategori}" tidak ditemukan di ${DATASET_ROOT}. Folder tersedia: ${subFolders.join(", ") || "(kosong)"}`
  );
}

function cariFileGambarValid(targetKategori, namaFileTarget) {
  const { folderPath, namaFolder } = temukanFolderKategori(targetKategori);

  const kandidatUtama = path.resolve(folderPath, namaFileTarget);
  if (fs.existsSync(kandidatUtama) && fs.statSync(kandidatUtama).isFile()) {
    return {
      pathGambar: kandidatUtama,
      namaFileTerpakai: namaFileTarget,
      namaFolder,
    };
  }

  const fileGambar = fs
    .readdirSync(folderPath, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((nama) => /\.(jpg|jpeg|png|webp)$/i.test(nama));

  if (fileGambar.length === 0) {
    throw new Error(`Tidak ada file gambar valid di folder: ${folderPath}`);
  }

  const prioritasTenun = fileGambar.find((nama) => /tenun/i.test(nama));
  const normalTarget = normalisasiKunci(namaFileTarget);
  const cocokMirip = fileGambar.find(
    (nama) => normalisasiKunci(nama) === normalTarget
  );

  const pilihanAkhir = prioritasTenun || cocokMirip || fileGambar[0];

  return {
    pathGambar: path.resolve(folderPath, pilihanAkhir),
    namaFileTerpakai: pilihanAkhir,
    namaFolder,
  };
}

function validasiKonfigurasi(filePath) {
  if (!GEMINI_API_KEY || GEMINI_API_KEY.length < 10) {
    throw new Error(
      "GEMINI_API_KEY belum diatur. Isi di environment variable atau file .env."
    );
  }
  if (!PINATA_JWT || !PINATA_JWT.startsWith("eyJ")) {
    throw new Error(
      "PINATA_JWT belum diatur atau bukan format JWT (eyJ...). Isi di environment variable atau file .env."
    );
  }
  if (!CONTRACT_ADDRESS || !/^0x[a-fA-F0-9]{40}$/.test(CONTRACT_ADDRESS)) {
    throw new Error(`CONTRACT_ADDRESS tidak valid: ${CONTRACT_ADDRESS}`);
  }
  if (!fs.existsSync(filePath)) {
    throw new Error(`File gambar tidak ditemukan di: ${filePath}`);
  }
}

async function fetchDenganTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function panggilGeminiModel(modelName, prompt) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
  const res = await fetchDenganTimeout(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
    }),
  });

  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

async function buatDeskripsiProduk(kategori, namaProduk, catatanTambahan = "") {
  const prompt = [
    "Kamu adalah asisten katalog produk kreatif.",
    `Kategori hasil klasifikasi CNN: ${kategori}`,
    `Nama produk: ${namaProduk}`,
    `Catatan tambahan: ${catatanTambahan || "-"}`,
    "Buat deskripsi katalog produk yang jelas, menarik, dan informatif dalam bahasa Indonesia (maksimal 3 kalimat), lalu tutup dengan 3 tag singkat.",
  ].join("\n");

  const kandidatModel = [
    "gemini-2.5-flash-lite",
    "gemini-2.5-flash",
    "gemini-flash-latest",
  ];
  let errorTerakhir = "";

  for (const modelName of kandidatModel) {
    try {
      const { ok, status, data } = await panggilGeminiModel(modelName, prompt);
      if (ok) {
        const teks = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (teks) return teks;
        errorTerakhir = `Respons kosong dari ${modelName}`;
        continue;
      }

      const pesan = data?.error?.message || JSON.stringify(data);
      errorTerakhir = `(${modelName}, ${status}): ${pesan}`;
      if (status !== 404 && status !== 429) {
        break;
      }
    } catch (err) {
      errorTerakhir = `(${modelName}): ${err.message}`;
    }
  }

  throw new Error(`Gagal generate deskripsi Gemini ${errorTerakhir}`);
}

async function uploadGambarKePinata(filePath) {
  const fileBuffer = fs.readFileSync(filePath);
  const mimeType = deteksiMimeType(filePath, fileBuffer);
  const baseName = path.basename(filePath);
  const fileName = path.extname(baseName)
    ? baseName
    : `${baseName}${mimeType === "image/png" ? ".png" : ".jpg"}`;

  const formData = new FormData();
  formData.append("file", new Blob([fileBuffer], { type: mimeType }), fileName);
  formData.append("pinataMetadata", JSON.stringify({ name: fileName }));

  const res = await fetchDenganTimeout(
    "https://api.pinata.cloud/pinning/pinFileToIPFS",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${PINATA_JWT}` },
      body: formData,
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.IpfsHash) {
    throw new Error(
      `Gagal upload gambar ke Pinata (${res.status}): ${JSON.stringify(data)}`
    );
  }

  return data.IpfsHash;
}

async function uploadMetadataKePinata(metadataObj) {
  const res = await fetchDenganTimeout(
    "https://api.pinata.cloud/pinning/pinJSONToIPFS",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${PINATA_JWT}`,
      },
      body: JSON.stringify({
        pinataContent: metadataObj,
        pinataMetadata: {
          name: `${metadataObj.name || "produk"}_metadata.json`,
        },
      }),
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.IpfsHash) {
    throw new Error(
      `Gagal upload metadata ke Pinata (${res.status}): ${JSON.stringify(data)}`
    );
  }

  return data.IpfsHash;
}

function simpanRiwayat(itemBaru) {
  let daftar = [];
  if (fs.existsSync(RIWAYAT_FILE)) {
    try {
      const isi = JSON.parse(fs.readFileSync(RIWAYAT_FILE, "utf8"));
      if (Array.isArray(isi)) daftar = isi;
    } catch {
      daftar = [];
    }
  }

  daftar.push(itemBaru);
  fs.writeFileSync(RIWAYAT_FILE, JSON.stringify(daftar, null, 2), "utf8");
}

function parseArgumenCLI(argv) {
  const named = {};
  const positional = [];

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2).toLowerCase();
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        named[key] = next;
        i++;
      } else {
        named[key] = "true";
      }
    } else {
      positional.push(token);
    }
  }

  return { named, positional };
}

function ambilKonfigurasiProduk() {
  const { named, positional } = parseArgumenCLI(process.argv.slice(2));

  const kategoriCNN =
    named.kategori || positional[0] || "Kerajnan_Tangan";
  const targetFile = named.file || positional[1] || "IMG (1).jpg";
  const namaProduk = named.nama || positional[2] || "Tenun";
  const catatanTambahan = named.catatan || positional[3] || "dari china";

  const { pathGambar, namaFileTerpakai, namaFolder } = cariFileGambarValid(
    kategoriCNN,
    targetFile
  );

  return {
    kategoriCNN,
    namaFolder,
    namaFile: namaFileTerpakai,
    namaProduk,
    catatanTambahan,
    pathGambar,
  };
}

async function jalankan() {
  const {
    kategoriCNN,
    namaFolder,
    namaFile,
    namaProduk,
    catatanTambahan,
    pathGambar,
  } = ambilKonfigurasiProduk();

  validasiKonfigurasi(pathGambar);

  console.log(
    `[0/3] Target: ${namaFolder} / ${namaFile} | Kontrak: ${CONTRACT_ADDRESS}\n`
  );

  console.log("[1/3] Membuat deskripsi produk via Gemini LLM...");
  const deskripsi = await buatDeskripsiProduk(
    kategoriCNN,
    namaProduk,
    catatanTambahan
  );
  console.log("Deskripsi:\n" + deskripsi + "\n");

  console.log("[2/3] Mengunggah gambar ke Pinata IPFS...");
  const imageCid = await uploadGambarKePinata(pathGambar);
  const imageUri = `ipfs://${imageCid}`;
  console.log("Image CID :", imageCid);
  console.log("Image URI :", imageUri + "\n");

  console.log("[3/3] Mengunggah metadata JSON ke Pinata IPFS...");
  const metadata = {
    name: namaProduk,
    description: deskripsi,
    image: imageUri,
    attributes: [
      { trait_type: "Kategori CNN", value: kategoriCNN },
      { trait_type: "Folder Sumber", value: namaFolder },
      { trait_type: "File Sumber", value: namaFile },
      { trait_type: "Jaringan", value: "Sepolia" },
    ],
  };

  const metadataCid = await uploadMetadataKePinata(metadata);
  const tokenUri = `ipfs://${metadataCid}`;
  const gatewayUrl = `https://gateway.pinata.cloud/ipfs/${metadataCid}`;

  simpanRiwayat({
    waktu: new Date().toISOString(),
    kontrak: CONTRACT_ADDRESS,
    kategori: kategoriCNN,
    folder: namaFolder,
    file: namaFile,
    namaProduk,
    imageUri,
    tokenUri,
    gatewayUrl,
  });

  console.log("==========================================");
  console.log("SIAP DIPAKAI KE mintProduk()");
  console.log("Kategori  :", kategoriCNN);
  console.log("Token URI :", tokenUri);
  console.log("Gateway   :", gatewayUrl);
  console.log("Riwayat   :", RIWAYAT_FILE);
  console.log("==========================================");
}

jalankan().catch((err) => {
  console.error("\n[ERROR]", err.message);
  process.exit(1);
});