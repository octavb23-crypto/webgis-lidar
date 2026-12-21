/* ============================================================
   PENGATURAN WEBGIS: umumnya hanya file ini yang perlu diubah
   ============================================================ */
const CONFIG = {

  judul: "Visualisasi Data Handheld LiDAR",
  subjudul: "Blok P dan Blok M, Plot A, B, C",

  // PLOT YANG DITAMPILKAN. Contoh dua plot: ["P-A", "M-A"]. Kosongkan [] untuk semua plot di Excel.
  plotDipakai: ["P-A", "P-B", "P-C", "M-A", "M-B", "M-C"],

  // 1. TOKEN CESIUM ION
  //    ion.cesium.com > Access Tokens > Create token.
  //    Cukup centang "assets:read". Token ini terlihat oleh pengunjung web,
  //    jadi jangan pakai token yang punya izin tulis/hapus.
  tokenIon: "",

  // 2. FILE EXCEL (disimpan di folder data/)
  //    Setelah Excel diubah: simpan di Excel, lalu muat ulang halaman web.
  excel: "data/stok_karbon.xlsx",
  sheet: { lapangan: "Lapangan", lidar: "LiDAR", status: "Outlier" },

  // 3. ISI POPUP. Teks kolom harus sama dengan judul kolom (baris 1) di Excel.
  //    Hapus atau tambah baris sesuai kebutuhan. null = tidak ada datanya.
  isiPopup: [
    { label: "Tinggi batang", satuan: "m",    desimal: 3, lapangan: "Tinggi batang H (m)", lidar: "Tinggi batang H (m)" },
    { label: "DBH",           satuan: "m",    desimal: 3, lapangan: "DBH = K/π (m)",       lidar: "DBH = 2R (m)" },
    { label: "Biomassa",      satuan: "kg",   desimal: 2, lapangan: "Biomassa (kg)",       lidar: "Biomassa (kg)" },
    { label: "Stok karbon",   satuan: "kg C", desimal: 2, lapangan: "Stok karbon (kg C)",  lidar: "Stok karbon (kg C)" }
  ],
  kolomStatus: { tinggi: "Keterangan H", dbh: "Keterangan DBH", dipakai: "Dipakai untuk stok karbon?" },

  // Keterangan tambahan per pohon (dibuat oleh ma_atribut_cesium.py), dicocokkan lewat "kode", mis. P-A-P1.
  berkasKeterangan: ["data/atribut_PA.geojson", "data/atribut_PB.geojson", "data/atribut_PC.geojson", "data/atribut_MA.geojson", "data/atribut_MB.geojson", "data/atribut_MC.geojson"],
  isiKeterangan: [
    { label: "Tahun tanam", kolom: "tahun_tanam" },
    { label: "File mesh", kolom: "file_obj" },
    { label: "Bujur", kolom: "lon", desimal: 6 },
    { label: "Lintang", kolom: "lat", desimal: 6 }
  ],

  // 4. ASET 3D. Kunci = Blok-Plot-ID, sama dengan kolom A, B, C di Excel.
  //    aset     : alamat tileset.json lokal, atau nomor Asset ID Cesium ion (mis. 1234567, tanpa tanda kutip).
  //               Folder model/ adalah tautan ke cesium_MA/tiles dan cesium_PA/tiles (hasil ma_obj_ke_3dtiles.py).
  //    lon, lat : posisi pohon, dipakai untuk label dan untuk menempatkan model
  //               yang belum diberi lokasi di Cesium ion.
  //    Koordinat di bawah: posisi batang dari LiDAR yang dicocokkan ke geotag (selisih rata-rata 0,7 m untuk P-A).
  //    M-A lalu digeser 3,0 m ke timur, 0,6 m ke utara, dan diputar 3 derajat supaya tajuknya pas dengan foto udara.
  //    Plot lain: tambahkan baris baru, mis.  "M-B-P1": { aset: 1234567 },
  aset: {
    "M-A-P1":  { aset: "model/M-A/P1/tileset.json", lon: 98.9547248, lat: 3.6271009 },
    "M-A-P2":  { aset: "model/M-A/P2/tileset.json", lon: 98.9547243, lat: 3.6271827 },
    "M-A-P3":  { aset: "model/M-A/P3/tileset.json", lon: 98.9547262, lat: 3.6272592 },
    "M-A-P4":  { aset: "model/M-A/P4/tileset.json", lon: 98.9547980, lat: 3.6272205 },
    "M-A-P5":  { aset: "model/M-A/P5/tileset.json", lon: 98.9547973, lat: 3.6271396 },
    "M-A-P6":  { aset: "model/M-A/P6/tileset.json", lon: 98.9547953, lat: 3.6270611 },
    "M-A-P7":  { aset: "model/M-A/P7/tileset.json", lon: 98.9548672, lat: 3.6271012 },
    "M-A-P8":  { aset: "model/M-A/P8/tileset.json", lon: 98.9548631, lat: 3.6271785 },
    "M-A-P9":  { aset: "model/M-A/P9/tileset.json", lon: 98.9548655, lat: 3.6272555 },
    "M-A-P10": { aset: "model/M-A/P10/tileset.json", lon: 98.9549362, lat: 3.6272188 },
    "M-A-P11": { aset: "model/M-A/P11/tileset.json", lon: 98.9549331, lat: 3.6271387 },
    "M-A-P12": { aset: "model/M-A/P12/tileset.json", lon: 98.9549317, lat: 3.6270555 },
    "M-A-P13": { aset: "model/M-A/P13/tileset.json", lon: 98.9550018, lat: 3.6270165 },
    "M-A-P14": { aset: "model/M-A/P14/tileset.json", lon: 98.9550045, lat: 3.6270979 },
    "M-A-P15": { aset: "model/M-A/P15/tileset.json", lon: 98.9550050, lat: 3.6271761 },

    "P-A-P1":  { aset: "model/P-A/P1/tileset.json", lon: 98.9544321, lat: 3.6201517 },
    "P-A-P2":  { aset: "model/P-A/P2/tileset.json", lon: 98.9544312, lat: 3.6200704 },
    "P-A-P3":  { aset: "model/P-A/P3/tileset.json", lon: 98.9544316, lat: 3.6199877 },
    "P-A-P4":  { aset: "model/P-A/P4/tileset.json", lon: 98.9544939, lat: 3.6199451 },
    "P-A-P5":  { aset: "model/P-A/P5/tileset.json", lon: 98.9544959, lat: 3.6200299 },
    "P-A-P6":  { aset: "model/P-A/P6/tileset.json", lon: 98.9544988, lat: 3.6201103 },
    "P-A-P7":  { aset: "model/P-A/P7/tileset.json", lon: 98.9545700, lat: 3.6201497 },
    "P-A-P8":  { aset: "model/P-A/P8/tileset.json", lon: 98.9545694, lat: 3.6200680 },
    "P-A-P9":  { aset: "model/P-A/P9/tileset.json", lon: 98.9545668, lat: 3.6199858 },
    "P-A-P10": { aset: "model/P-A/P10/tileset.json", lon: 98.9546378, lat: 3.6199426 },
    "P-A-P11": { aset: "model/P-A/P11/tileset.json", lon: 98.9546406, lat: 3.6200259 },
    "P-A-P12": { aset: "model/P-A/P12/tileset.json", lon: 98.9546364, lat: 3.6201047 },
    "P-A-P13": { aset: "model/P-A/P13/tileset.json", lon: 98.9547104, lat: 3.6201432 },
    "P-A-P14": { aset: "model/P-A/P14/tileset.json", lon: 98.9547059, lat: 3.6200640 },
    "P-A-P15": { aset: "model/P-A/P15/tileset.json", lon: 98.9547088, lat: 3.6199793 },

    "M-B-P1": { aset: "model/M-B/P1/tileset.json", lon: 98.9546320, lat: 3.6259182 },
    "M-B-P2": { aset: "model/M-B/P2/tileset.json", lon: 98.9547669, lat: 3.6259146 },
    "M-B-P3": { aset: "model/M-B/P3/tileset.json", lon: 98.9549070, lat: 3.6259155 },
    "M-B-P4": { aset: "model/M-B/P4/tileset.json", lon: 98.9548405, lat: 3.6258759 },
    "M-B-P5": { aset: "model/M-B/P5/tileset.json", lon: 98.9546975, lat: 3.6258795 },
    "M-B-P6": { aset: "model/M-B/P6/tileset.json", lon: 98.9546977, lat: 3.6257976 },
    "M-B-P7": { aset: "model/M-B/P7/tileset.json", lon: 98.9547666, lat: 3.6257530 },
    "M-B-P8": { aset: "model/M-B/P8/tileset.json", lon: 98.9548394, lat: 3.6257138 },
    "M-B-P9": { aset: "model/M-B/P9/tileset.json", lon: 98.9549079, lat: 3.6257507 },
    "M-B-P10": { aset: "model/M-B/P10/tileset.json", lon: 98.9549069, lat: 3.6256711 },
    "M-B-P11": { aset: "model/M-B/P11/tileset.json", lon: 98.9548406, lat: 3.6256321 },
    "M-B-P12": { aset: "model/M-B/P12/tileset.json", lon: 98.9546960, lat: 3.6256340 },
    "M-B-P13": { aset: "model/M-B/P13/tileset.json", lon: 98.9546976, lat: 3.6255510 },
    "M-B-P14": { aset: "model/M-B/P14/tileset.json", lon: 98.9547658, lat: 3.6255886 },
    "M-B-P15": { aset: "model/M-B/P15/tileset.json", lon: 98.9548393, lat: 3.6255539 },

    "M-C-P1": { aset: "model/M-C/P1/tileset.json", lon: 98.9545293, lat: 3.6233791 },
    "M-C-P2": { aset: "model/M-C/P2/tileset.json", lon: 98.9545267, lat: 3.6232974 },
    "M-C-P3": { aset: "model/M-C/P3/tileset.json", lon: 98.9545271, lat: 3.6232141 },
    "M-C-P4": { aset: "model/M-C/P4/tileset.json", lon: 98.9545964, lat: 3.6231710 },
    "M-C-P5": { aset: "model/M-C/P5/tileset.json", lon: 98.9545990, lat: 3.6232475 },
    "M-C-P6": { aset: "model/M-C/P6/tileset.json", lon: 98.9545974, lat: 3.6233327 },
    "M-C-P7": { aset: "model/M-C/P7/tileset.json", lon: 98.9546722, lat: 3.6233727 },
    "M-C-P8": { aset: "model/M-C/P8/tileset.json", lon: 98.9546700, lat: 3.6232895 },
    "M-C-P9": { aset: "model/M-C/P9/tileset.json", lon: 98.9546698, lat: 3.6232093 },
    "M-C-P10": { aset: "model/M-C/P10/tileset.json", lon: 98.9546705, lat: 3.6231273 },
    "M-C-P11": { aset: "model/M-C/P11/tileset.json", lon: 98.9546634, lat: 3.6230493 },
    "M-C-P12": { aset: "model/M-C/P12/tileset.json", lon: 98.9545929, lat: 3.6230891 },
    "M-C-P13": { aset: "model/M-C/P13/tileset.json", lon: 98.9545275, lat: 3.6231327 },
    "M-C-P14": { aset: "model/M-C/P14/tileset.json", lon: 98.9545256, lat: 3.6230501 },
    "M-C-P15": { aset: "model/M-C/P15/tileset.json", lon: 98.9545938, lat: 3.6230101 },

    "P-B-P1": { aset: "model/P-B/P1/tileset.json", lon: 98.9546213, lat: 3.6180688 },
    "P-B-P2": { aset: "model/P-B/P2/tileset.json", lon: 98.9546904, lat: 3.6181077 },
    "P-B-P3": { aset: "model/P-B/P3/tileset.json", lon: 98.9547620, lat: 3.6181426 },
    "P-B-P4": { aset: "model/P-B/P4/tileset.json", lon: 98.9547616, lat: 3.6182282 },
    "P-B-P5": { aset: "model/P-B/P5/tileset.json", lon: 98.9546913, lat: 3.6181918 },
    "P-B-P6": { aset: "model/P-B/P6/tileset.json", lon: 98.9546192, lat: 3.6181536 },
    "P-B-P7": { aset: "model/P-B/P7/tileset.json", lon: 98.9546220, lat: 3.6182366 },
    "P-B-P8": { aset: "model/P-B/P8/tileset.json", lon: 98.9546927, lat: 3.6182701 },
    "P-B-P9": { aset: "model/P-B/P9/tileset.json", lon: 98.9547615, lat: 3.6183024 },
    "P-B-P10": { aset: "model/P-B/P10/tileset.json", lon: 98.9547631, lat: 3.6183867 },
    "P-B-P11": { aset: "model/P-B/P11/tileset.json", lon: 98.9546952, lat: 3.6183530 },
    "P-B-P12": { aset: "model/P-B/P12/tileset.json", lon: 98.9546227, lat: 3.6183146 },
    "P-B-P13": { aset: "model/P-B/P13/tileset.json", lon: 98.9546229, lat: 3.6183925 },
    "P-B-P14": { aset: "model/P-B/P14/tileset.json", lon: 98.9546921, lat: 3.6184340 },
    "P-B-P15": { aset: "model/P-B/P15/tileset.json", lon: 98.9547601, lat: 3.6184721 },

    "P-C-P1": { aset: "model/P-C/P1/tileset.json", lon: 98.9546238, lat: 3.6191257 },
    "P-C-P2": { aset: "model/P-C/P2/tileset.json", lon: 98.9546954, lat: 3.6191640 },
    "P-C-P3": { aset: "model/P-C/P3/tileset.json", lon: 98.9547708, lat: 3.6192019 },
    "P-C-P4": { aset: "model/P-C/P4/tileset.json", lon: 98.9547708, lat: 3.6192823 },
    "P-C-P5": { aset: "model/P-C/P5/tileset.json", lon: 98.9547005, lat: 3.6192445 },
    "P-C-P6": { aset: "model/P-C/P6/tileset.json", lon: 98.9546290, lat: 3.6192045 },
    "P-C-P7": { aset: "model/P-C/P7/tileset.json", lon: 98.9546316, lat: 3.6192881 },
    "P-C-P8": { aset: "model/P-C/P8/tileset.json", lon: 98.9547012, lat: 3.6193254 },
    "P-C-P9": { aset: "model/P-C/P9/tileset.json", lon: 98.9547702, lat: 3.6193619 },
    "P-C-P10": { aset: "model/P-C/P10/tileset.json", lon: 98.9547742, lat: 3.6194453 },
    "P-C-P11": { aset: "model/P-C/P11/tileset.json", lon: 98.9547052, lat: 3.6194069 },
    "P-C-P12": { aset: "model/P-C/P12/tileset.json", lon: 98.9546353, lat: 3.6193693 },
    "P-C-P13": { aset: "model/P-C/P13/tileset.json", lon: 98.9546356, lat: 3.6194471 },
    "P-C-P14": { aset: "model/P-C/P14/tileset.json", lon: 98.9547039, lat: 3.6194882 },
    "P-C-P15": { aset: "model/P-C/P15/tileset.json", lon: 98.9547766, lat: 3.6195246 }
  },

  // Tinggi tanah rata-rata tiap plot di koordinat lokal pindaian (dari penempatan_*.json),
  // supaya mesh dan point cloud berdiri tepat di permukaan tanah yang sama.
  // Letak titik (0,0) lokal mesh yang sudah dikoreksi ke foto udara. Plot yang tidak ditulis memakai letak dari tileset-nya.
  letakPlot: { "M-A": { lon: 98.95471314, lat: 3.62690193, heading: 63.20 } },
  tanahPlot: { "M-A": -5.855, "P-A": -1.421, "M-B": -3.613, "M-C": -0.528, "P-B": -0.274, "P-C": -1.627 },

  // 5. PENEMPATAN OTOMATIS, hanya untuk model yang belum diberi lokasi di ion.
  //    heading : putaran searah jarum jam dari utara (derajat), hasil pencocokan plot M-A
  //    putarX  : ubah ke 90 atau -90 bila pohon tampil rebah
  //    naik    : geser naik/turun terhadap permukaan tanah (meter)
  //    Bisa juga ditulis per pohon, mis. { aset: 123, lon: .., lat: .., heading: 10 }
  penempatan: { heading: 62.9, putarX: 0, naik: 0 },

  // 6. TAMPILAN
  tampilSaatAwal: true,     // false = semua objek mati saat web dibuka (lebih ringan)
  tinggiLabel: 10,          // tinggi label di atas tanah (meter)
  medan3D: false,            // Cesium World Terrain (butuh token)
  detail: 16,               // ketajaman point cloud; makin kecil makin tajam, tetapi makin berat
  detailMesh: 8,            // ketajaman mesh pohon
  detailMeshJalan: 16,      // ketajaman mesh saat Jelajah jalur berjalan (dibuat lebih ringan supaya lancar)

  // WARNA TAJUK. Warna langit dari kamera pemindai ikut terekam di tajuk, jadi pelepah tampak kebiruan.
  //    true  = bagian yang kebiruan diganti warna hijau yang diukur dari foto udara Plot P-A.
  //    false = warna asli dari data LAS.
  //    Hanya tampilan; file mesh dan point cloud tidak diubah.
  hijaukanTajuk: true,

  // Potongan mesh yang bertumpuk dipotong di tengah antara dua batang. false = tampilkan potongan utuh.
  rapikanTepi: true,

  // FOTO UDARA sebagai peta dasar, dibuat dari dom.tif (Blok M dan P) dengan alat/tiff_ke_tile.ps1.
  //    batas: [barat, selatan, timur, utara] dalam derajat. Ganti seluruh isinya dengan null bila tidak dipakai.
  fotoUdara: {
    alamat: "data/foto_udara/{z}/{x}/{y}.webp",
    batas: [98.9514631, 3.6153805, 98.9623130, 3.6314603], zoom: [14, 22]
  },

  // 7. JELAJAH JALUR (seperti By Trace di FJD Trion Model)
  //    awan  : alamat tileset.json lokal, atau nomor Asset ID ion (tanpa tanda kutip) untuk point cloud penuh.
  //            Bila memakai ion, jangan beri lokasi di ion; lokasinya sudah diatur di jalur.json.
  //    jalur : dibuat dengan alat/siapkan_jelajah.py
  jelajah: {
    plot: [
      { kode: "P-A", nama: "Blok P, Plot A", ket: "Durasi 12,8 menit",
        awan: "data/jelajah/P-A/tileset.json", jalur: "data/jelajah/P-A/jalur.json" },
      { kode: "P-B", nama: "Blok P, Plot B", ket: "Durasi 12,2 menit",
        awan: "data/jelajah/P-B/tileset.json", jalur: "data/jelajah/P-B/jalur.json" },
      { kode: "P-C", nama: "Blok P, Plot C", ket: "Durasi 17,6 menit",
        awan: "data/jelajah/P-C/tileset.json", jalur: "data/jelajah/P-C/jalur.json" },
      { kode: "M-A", nama: "Blok M, Plot A", ket: "Durasi 12,7 menit",
        awan: "data/jelajah/M-A/tileset.json", jalur: "data/jelajah/M-A/jalur.json" },
      { kode: "M-B", nama: "Blok M, Plot B", ket: "Durasi 15,2 menit",
        awan: "data/jelajah/M-B/tileset.json", jalur: "data/jelajah/M-B/jalur.json" },
      { kode: "M-C", nama: "Blok M, Plot C", ket: "Durasi 13,0 menit",
        awan: "data/jelajah/M-C/tileset.json", jalur: "data/jelajah/M-C/jalur.json" }
    ],
    kecepatan: 6,                     // kali kecepatan jalan asli
    pilihanKecepatan: [1, 3, 6, 10],
    ukuranTitik: 1.5,                 // piksel
    sudutPandang: 100,                // derajat, makin besar makin lebar
    pitch: 0,                         // derajat, negatif = agak menunduk
    latar: "#7d6850"                  // warna latar saat peta dimatikan
  }
};
