import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const KATEGORI_VALID = ["Fashion", "Coffe", "Kerajnan_Tangan"];
const CONTRACT_ADDRESS = "0x3C9786b314Ccb5dFC023c89c39C59b07cCF0DA9E";
const CHAIN_ID_SEPOLIA = 11155111;

function validasiInputProduk(kategori, namaFile, namaProduk) {
  if (!KATEGORI_VALID.includes(kategori)) {
    throw new Error(`Kategori tidak valid: ${kategori}`);
  }
  if (!namaFile || !namaFile.trim()) {
    throw new Error("Nama file gambar wajib diisi");
  }
  if (!namaProduk || !namaProduk.trim()) {
    throw new Error("Nama produk wajib diisi");
  }
  return {
    kategori,
    namaFile: namaFile.trim(),
    namaProduk: namaProduk.trim(),
    contractAddress: CONTRACT_ADDRESS,
    chainId: CHAIN_ID_SEPOLIA,
  };
}

function bangunMetadataIpfs({ namaProduk, kategori, deskripsi, tags, imageCid }) {
  return {
    name: namaProduk,
    description: deskripsi,
    image: `ipfs://${imageCid}`,
    attributes: [
      { trait_type: "Kategori", value: kategori },
      { trait_type: "Jaringan", value: "Sepolia" },
      { trait_type: "Tags", value: Array.isArray(tags) ? tags.join(", ") : String(tags || "") },
    ],
  };
}

test("TC-COV-01: Validasi input untuk ketiga kategori produk berhasil", () => {
  for (const kat of KATEGORI_VALID) {
    const hasil = validasiInputProduk(kat, "sampel.jpg", "Produk Uji");
    assert.equal(hasil.kategori, kat);
    assert.equal(hasil.contractAddress, CONTRACT_ADDRESS);
    assert.equal(hasil.chainId, CHAIN_ID_SEPOLIA);
  }
});

test("TC-COV-02: Validasi input menolak kategori tidak valid atau nama kosong", () => {
  assert.throws(() => validasiInputProduk("Elektronik", "a.jpg", "TV"), /Kategori tidak valid/);
  assert.throws(() => validasiInputProduk("Coffe", "", "Kopi"), /Nama file/);
  assert.throws(() => validasiInputProduk("Fashion", "baju.jpg", "   "), /Nama produk/);
});

test("TC-COV-03: Pembentukan metadata JSON IPFS sesuai format tokenURI", () => {
  const meta = bangunMetadataIpfs({
    namaProduk: "Tenun",
    kategori: "Kerajnan_Tangan",
    deskripsi: "Kain tenun tradisional motif lokal.",
    tags: ["tenun", "kerajinan", "lokal"],
    imageCid: "QmContohImageCid123",
  });

  assert.equal(meta.name, "Tenun");
  assert.equal(meta.image, "ipfs://QmContohImageCid123");
  assert.equal(meta.attributes[0].value, "Kerajnan_Tangan");
});

test("TC-COV-04: File riwayat_katalog.json dan abi.json tersedia di folder proyek", () => {
  const dir = process.cwd();
  assert.equal(fs.existsSync(path.join(dir, "abi.json")), true);
  assert.equal(fs.existsSync(path.join(dir, "riwayat_katalog.json")), true);
});