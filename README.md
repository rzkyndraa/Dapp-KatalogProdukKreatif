# Katalog Produk Kreatif — Proyek Terpadu AI & Blockchain

## Ringkasan Proyek
Proyek ini menggabungkan klasifikasi citra produk (CNN), pembuatan deskripsi produk otomatis menggunakan Gemini API, penyimpanan gambar dan metadata JSON ke Pinata IPFS, serta pencatatan token di jaringan Ethereum Sepolia melalui smart contract `KatalogProdukKreatif`.

## Informasi Kontrak & Jaringan
- **Jaringan:** Sepolia Testnet
- **Contract Address:** `0x3C9786b314Ccb5dFC023c89c39C59b07cCF0DA9E`
- **Kategori Produk:** `Fashion`, `Coffe`, `Kerajnan_Tangan`

## Cara Menjalankan
1. Pastikan file pendukung berada di folder proyek (`test_llm_ipfs.js`, `abi.json`, dan `riwayat_katalog.json`).
2. Jalankan skrip di terminal VS Code:
   `node test_llm_ipfs.js <Kategori> <NamaFileGambar> "<NamaProduk>" "<CatatanTambahan>"`
3. Gunakan `Token URI` (`ipfs://...`) yang muncul untuk memanggil `mintProduk` di Remix IDE pada jaringan Sepolia, lalu cek hasilnya lewat `tokenURI`.