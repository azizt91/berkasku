// BerkasKu — panduan perpanjangan per jenis dokumen.
// Biaya PNBP mengikuti PP 76/2020 (SIM A Rp80.000, SIM C Rp75.000).
// Periksa kembali tarif & syarat terbaru di kanal resmi sebelum mengurus.

export interface GuideLink {
  label: string;
  url: string;
}

export interface Guide {
  title: string;
  steps: string[];
  notes: string[];
  links: GuideLink[];
}

const DIGITAL_KORLANTAS: GuideLink = {
  label: "Digital Korlantas POLRI — digitalkorlantas.id",
  url: "https://digitalkorlantas.id",
};
const SIGNAL: GuideLink = {
  label: "SIGNAL — Samsat Digital Nasional, samsatdigital.id",
  url: "https://samsatdigital.id",
};

export const GUIDES: Record<string, Guide> = {
  "SIM A": {
    title: "Perpanjang SIM A",
    steps: [
      "Ajukan paling lambat 30 hari sebelum habis — SINAR menerima pengajuan sejak H-90.",
      "Selesaikan tes kesehatan di erikkes.id dan tes psikologi di app.eppsi.id.",
      "Buka menu SINAR di aplikasi Digital Korlantas POLRI, pilih Perpanjangan SIM A.",
      "Unggah foto e-KTP, foto SIM lama, tanda tangan, dan pas foto latar biru.",
      "Pilih Satpas penerbit, bayar PNBP, lalu tunggu verifikasi dan pengiriman.",
    ],
    notes: [
      "PNBP perpanjangan SIM A: Rp80.000 (PP 76/2020), di luar tes kesehatan & psikologi.",
      "SIM yang sudah lewat 1 hari tidak bisa diperpanjang — harus buat SIM baru lengkap dengan ujian.",
    ],
    links: [DIGITAL_KORLANTAS],
  },
  "SIM C": {
    title: "Perpanjang SIM C",
    steps: [
      "Ajukan paling lambat 30 hari sebelum habis — SINAR menerima pengajuan sejak H-90.",
      "Selesaikan tes kesehatan di erikkes.id dan tes psikologi di app.eppsi.id.",
      "Buka menu SINAR di aplikasi Digital Korlantas POLRI, pilih Perpanjangan SIM C.",
      "Unggah foto e-KTP, foto SIM lama, tanda tangan, dan pas foto latar biru.",
      "Pilih Satpas penerbit, bayar PNBP, lalu tunggu verifikasi dan pengiriman.",
    ],
    notes: [
      "PNBP perpanjangan SIM C: Rp75.000 (PP 76/2020), di luar tes kesehatan & psikologi.",
      "SIM yang sudah lewat 1 hari tidak bisa diperpanjang — harus buat SIM baru lengkap dengan ujian.",
    ],
    links: [DIGITAL_KORLANTAS],
  },
  STNK: {
    title: "Perpanjang / Sahkan STNK",
    steps: [
      "Pengesahan tahunan: buka aplikasi SIGNAL, daftar kendaraan dengan nomor polisi dan 5 digit terakhir nomor rangka.",
      "Bayar PKB + SWDKLLJ lewat kode bayar, lalu unduh e-Pengesahan, e-TBPKP, dan e-KD.",
      "STNK 5 tahunan (ganti pelat) tetap harus datang ke Samsat — ada cek fisik kendaraan.",
    ],
    notes: [
      "SIGNAL hanya untuk pengesahan tahunan, bukan 5 tahunan, balik nama, atau mutasi.",
      "Biaya layanan SIGNAL sekitar Rp10.000 per transaksi, di luar PKB dan SWDKLLJ.",
    ],
    links: [SIGNAL],
  },
  Paspor: {
    title: "Perpanjang Paspor",
    steps: [
      "Daftar antrean lewat aplikasi M-Paspor, pilih kantor imigrasi dan jadwal.",
      "Bawa KTP, KK, akta kelahiran / buku nikah, dan paspor lama.",
      "Foto dan wawancara di kantor imigrasi, bayar, lalu paspor dikirim / diambil.",
    ],
    notes: ["Paspor biasa 48 halaman berlaku 10 tahun untuk dewasa."],
    links: [],
  },
  KTP: {
    title: "KTP (e-KTP)",
    steps: [
      "e-KTP berlaku seumur hidup selama tidak ada perubahan data.",
      "Bila rusak atau hilang, urus penggantian di Dinas Dukcapil dengan surat kehilangan dari kepolisian bila hilang.",
    ],
    notes: ["Bawa KK asli dan KTP lama / surat kehilangan saat mengurus."],
    links: [],
  },
  Paklaring: {
    title: "Paklaring (Surat Keterangan Kerja)",
    steps: [
      "Minta ke HRD / bagian personalia perusahaan tempat bekerja dulu.",
      "Pastikan tercantum nama, jabatan, masa kerja, dan kop serta stempel perusahaan.",
      "Simpan aslinya dan foto/scan di BerkasKu sebagai cadangan saat melamar kerja.",
    ],
    notes: [
      "Paklaring tidak punya tanggal habis, tapi penting sebagai bukti pengalaman kerja.",
      "Bila perusahaan sudah tutup, paklaring lama tetap berlaku sebagai arsip.",
    ],
    links: [],
  },
  "Sertifikat Pelatihan": {
    title: "Sertifikat Pelatihan",
    steps: [
      "Cek masa berlaku di sertifikat — sebagian sertifikat pelatihan berlaku 2–3 tahun.",
      "Bila hampir habis, daftar pelatihan penyegaran / re-sertifikasi ke penyelenggara yang sama.",
      "Simpan sertifikat baru dan perbarui tanggal habis di BerkasKu.",
    ],
    notes: ["Sertifikat yang sudah habis biasanya tidak bisa diperpanjang, harus ikut pelatihan lagi."],
    links: [],
  },
  "Sertifikat Keahlian": {
    title: "Sertifikat Keahlian",
    steps: [
      "Cek masa berlaku dan lembaga penerbit di sertifikat.",
      "Urus perpanjangan / uji kompetensi ulang ke lembaga penerbit sebelum habis.",
      "Perbarui tanggal habis di BerkasKu setelah sertifikat baru terbit.",
    ],
    notes: ["Bawa sertifikat lama dan identitas saat uji kompetensi ulang."],
    links: [],
  },
};

export function guideFor(type: string): Guide | null {
  return GUIDES[type] ?? null;
}
