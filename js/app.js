/* WebGIS stok karbon: CesiumJS + aset Cesium ion + data Excel.
   Pengaturan ada di config.js; file ini biasanya tidak perlu diubah. */
(async function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const HP = window.matchMedia("(max-width: 760px)");

  // Membuat elemen HTML. Isi dari Excel selalu masuk sebagai teks biasa.
  function el(tag, attr = {}, ...anak) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attr)) {
      if (k === "onclick" || k === "onchange") e[k] = v;
      else if (v === true) e.setAttribute(k, "");
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    e.append(...anak.filter((a) => a != null));
    return e;
  }

  let jedaPesan;
  function pesan(teks, tetap = false) {
    clearTimeout(jedaPesan);
    $("pesan").textContent = teks;
    $("pesan").hidden = false;
    if (!tetap) jedaPesan = setTimeout(() => { $("pesan").hidden = true; }, 8000);
  }

  $("judul").textContent = document.title = CONFIG.judul;
  $("subjudul").textContent = CONFIG.subjudul;

  if (location.protocol === "file:") {
    pesan("Buka lewat server lokal (Live Server di VS Code), bukan klik dua kali index.html.", true);
    return;
  }
  if (!window.Cesium || !window.XLSX) {
    pesan("Pustaka Cesium atau pembaca Excel gagal dimuat. Pastikan folder lib/ lengkap.", true);
    return;
  }

  // ---------------------------------------------------------------- Excel
  const pohon = new Map(); // "M-A-P1" -> { kode, blok, plot, id, lapangan, lidar, status, conf, ... }

  function ambilPohon(blok, plot, id) {
    const kode = `${blok}-${plot}-${id}`;
    if (!pohon.has(kode)) pohon.set(kode, { kode, blok, plot, id, conf: null, on: false, tileset: null, muat: null, galat: false });
    return pohon.get(kode);
  }

  async function bacaExcel() {
    const r = await fetch(CONFIG.excel, { cache: "no-store" });
    if (!r.ok) throw new Error(`${CONFIG.excel} tidak ditemukan`);
    const wb = XLSX.read(await r.arrayBuffer());
    const kolom = { lapangan: [], lidar: [], status: Object.values(CONFIG.kolomStatus) };
    for (const b of CONFIG.isiPopup) {
      if (b.lapangan) kolom.lapangan.push(b.lapangan);
      if (b.lidar) kolom.lidar.push(b.lidar);
    }
    for (const [bagian, nama] of Object.entries(CONFIG.sheet)) {
      const ws = wb.Sheets[nama];
      if (!ws) throw new Error(`Sheet "${nama}" tidak ada di Excel`);
      const baris = XLSX.utils.sheet_to_json(ws, { defval: null });
      const hilang = ["Blok", "Plot", "ID", ...kolom[bagian]].filter((k) => baris.length && !(k in baris[0]));
      if (hilang.length) throw new Error(`Kolom tidak ada di sheet "${nama}": ${hilang.join(", ")}`);
      for (const b of baris) {
        if (b.Blok && b.Plot && b.ID) ambilPohon(String(b.Blok).trim(), String(b.Plot).trim(), String(b.ID).trim())[bagian] = b;
      }
    }
  }

  try {
    await bacaExcel();
  } catch (e) {
    console.error(e);
    pesan(`Data Excel gagal dibaca: ${e.message}`, true);
  }
  for (const [kode, conf] of Object.entries(CONFIG.aset)) {
    const [blok, plot, ...id] = kode.split("-");
    ambilPohon(blok, plot, id.join("-")).conf = conf;
  }

  if (CONFIG.plotDipakai.length) {
    for (const [kode, p] of pohon) if (!CONFIG.plotDipakai.includes(`${p.blok}-${p.plot}`)) pohon.delete(kode);
  }

  for (const berkas of CONFIG.berkasKeterangan) {
    try {
      for (const f of (await (await fetch(berkas, { cache: "no-store" })).json()).features) {
        const p = pohon.get(f.properties.kode);
        if (p) p.keterangan = f.properties;
      }
    } catch (e) {
      console.error(berkas, e);
      pesan(`Keterangan pohon gagal dibaca: ${berkas}`);
    }
  }

  const punyaAset = (p) => Boolean(p.conf && p.conf.aset);
  const punyaPosisi = (p) => Boolean(p.conf && p.conf.lon != null && p.conf.lat != null);
  const bisaTampil = (p) => punyaAset(p) || punyaPosisi(p);
  const urutan = (p) => (CONFIG.plotDipakai.indexOf(`${p.blok}-${p.plot}`) + 1) || Infinity;
  const semua = [...pohon.values()].sort((a, b) => (urutan(a) === urutan(b) ? 0 : urutan(a) - urutan(b)));

  // ---------------------------------------------------------------- Peta
  const token = CONFIG.tokenIon.trim();
  if (token) Cesium.Ion.defaultAccessToken = token;

  const viewer = new Cesium.Viewer("cesium", {
    baseLayer: false, animation: false, timeline: false, baseLayerPicker: false, geocoder: false,
    homeButton: false, sceneModePicker: false, navigationHelpButton: false, fullscreenButton: false,
    infoBox: false, selectionIndicator: false, skyBox: false
  });
  const { scene, camera } = viewer;
  scene.globe.depthTestAgainstTerrain = true;
  scene.globe.baseColor = Cesium.Color.fromCssColorString("#aebd9c"); // terlihat bila peta jalan tidak termuat (tanpa internet)
  scene.backgroundColor = Cesium.Color.fromCssColorString("#cfdcd6"); // terlihat selama peta dimuat
  viewer.cesiumWidget.screenSpaceEventHandler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);

  const dasar = {}, F = CONFIG.fotoUdara;
  let foto = null;
  // Foto udara hanya menutup kebun, jadi peta jalan (atau satelit bila ada token) tetap tampil di sekelilingnya
  function pilihDasar(pilihan) {
    const nama = pilihan === "foto" ? (token ? "satelit" : "jalan") : pilihan;
    if (!dasar[nama]) {
      const lapis = nama === "satelit"
        ? Cesium.ImageryLayer.fromProviderAsync(Cesium.createWorldImageryAsync())
        : new Cesium.ImageryLayer(new Cesium.OpenStreetMapImageryProvider({ url: "https://tile.openstreetmap.org/", maximumLevel: 19 }));
      lapis.errorEvent.addEventListener(() => pesan("Peta dasar gagal dimuat. Periksa token Cesium ion di js/config.js."));
      viewer.imageryLayers.add(lapis);
      dasar[nama] = lapis;
    }
    if (pilihan === "foto" && !foto) {
      foto = new Cesium.ImageryLayer(new Cesium.UrlTemplateImageryProvider({
        url: F.alamat, minimumLevel: F.zoom[0], maximumLevel: F.zoom[1], rectangle: Cesium.Rectangle.fromDegrees(...F.batas)
      }));
      viewer.imageryLayers.add(foto);
    }
    for (const [n, l] of Object.entries(dasar)) l.show = n === nama;
    if (foto) {
      foto.show = pilihan === "foto";
      viewer.imageryLayers.raiseToTop(foto);
    }
    document.querySelectorAll("[data-dasar]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.dasar === pilihan));
  }
  document.querySelectorAll("[data-dasar]").forEach((b) => { b.onclick = () => pilihDasar(b.dataset.dasar); });
  document.querySelector('[data-dasar="satelit"]').hidden = !token;
  document.querySelector('[data-dasar="foto"]').hidden = !F;
  pilihDasar(F ? "foto" : token ? "satelit" : "jalan");

  if (!token) {
    if (!F) pesan("Token Cesium ion belum diisi di js/config.js, jadi citra satelit dan medan 3D belum aktif.");
  } else if (CONFIG.medan3D) {
    try {
      scene.terrainProvider = await Cesium.createWorldTerrainAsync();
    } catch (e) {
      console.error(e);
      pesan("Medan 3D gagal dimuat. Periksa token Cesium ion.");
    }
  }

  let labelNyala = true;

  // Ketinggian tanah tiap pohon yang posisinya diketahui
  const berposisi = semua.filter(punyaPosisi);
  const titik = berposisi.map((p) => Cesium.Cartographic.fromDegrees(p.conf.lon, p.conf.lat));
  if (titik.length && scene.terrainProvider.availability) {
    try { await Cesium.sampleTerrainMostDetailed(scene.terrainProvider, titik); } catch (e) { console.error(e); }
  }
  berposisi.forEach((p, i) => {
    p.tanah = titik[i].height || 0;
    pasangLabel(p, p.conf.lon, p.conf.lat, p.tanah);
  });

  // ---------------------------------------------------------------- Label
  function pasangLabel(p, lon, lat, tanah) {
    const jauh = new Cesium.DistanceDisplayCondition(0, 5000), dekat = new Cesium.DistanceDisplayCondition(0, 400);
    const atas = Cesium.Cartesian3.fromDegrees(lon, lat, tanah + CONFIG.tinggiLabel);
    const bawah = Cesium.Cartesian3.fromDegrees(lon, lat, tanah);
    p.jangkar = Cesium.Cartesian3.fromDegrees(lon, lat, tanah + CONFIG.tinggiLabel * 0.5);
    if (p.label) viewer.entities.remove(p.label);
    p.label = viewer.entities.add({
      show: p.on && labelNyala,
      position: atas,
      point: {
        pixelSize: 9, color: Cesium.Color.fromCssColorString("#2c5a34"),
        outlineColor: Cesium.Color.WHITE, outlineWidth: 2,
        distanceDisplayCondition: jauh, disableDepthTestDistance: Number.POSITIVE_INFINITY
      },
      polyline: { positions: [bawah, atas], width: 1.5, material: Cesium.Color.WHITE.withAlpha(0.85), distanceDisplayCondition: jauh },
      label: {
        text: p.id, font: '600 14px "Plus Jakarta Sans", sans-serif',
        fillColor: Cesium.Color.WHITE, outlineColor: Cesium.Color.fromCssColorString("#16241a"), outlineWidth: 4,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new Cesium.Cartesian2(0, -18),
        distanceDisplayCondition: dekat, disableDepthTestDistance: Number.POSITIVE_INFINITY
      }
    });
    p.label.kodePohon = p.kode;
  }

  // ---------------------------------------------------------------- Aset 3D
  // Model tanpa lokasi di ion berada di sekitar pusat bumi; pindahkan ke posisi pohonnya.
  function tempatkan(p, ts) {
    const a = { ...CONFIG.penempatan, ...p.conf };
    const { Matrix3, Matrix4, Cartesian3 } = Cesium;
    const putar = Matrix3.fromRotationX(Cesium.Math.toRadians(a.putarX));
    const pusat = Matrix3.multiplyByVector(putar, ts.boundingSphere.center, new Cartesian3());
    // setengah tinggi model dari kotak batasnya (atau jari-jari bola bila tidak ada kotak)
    const kotak = ts.root.boundingVolume && ts.root.boundingVolume.boundingVolume;
    let setengah = ts.boundingSphere.radius;
    if (kotak && kotak.halfAxes) {
      const h = Matrix3.multiply(putar, kotak.halfAxes, new Matrix3());
      setengah = Math.abs(h[2]) + Math.abs(h[5]) + Math.abs(h[8]);
    }
    const lokal = Matrix4.fromRotationTranslation(putar, new Cartesian3(-pusat.x, -pusat.y, setengah - pusat.z));
    const dunia = Cesium.Transforms.headingPitchRollToFixedFrame(
      Cartesian3.fromDegrees(a.lon, a.lat, p.tanah + a.naik),
      new Cesium.HeadingPitchRoll(Cesium.Math.toRadians(a.heading), 0, 0));
    ts.modelMatrix = Matrix4.multiply(dunia, lokal, new Matrix4());
  }

  // Mesh hasil ma_obj_ke_3dtiles.py sudah punya lokasi; hanya tingginya disamakan dengan medan dan point cloud.
  async function turunkanKeTanah(p, ts) {
    const asal = Cesium.Matrix4.getTranslation(ts.root.transform, new Cesium.Cartesian3());
    const letak = CONFIG.letakPlot[`${p.blok}-${p.plot}`];
    const k = Cesium.Cartographic.fromCartesian(asal);
    const medan = letak ? Cesium.Cartographic.fromDegrees(letak.lon, letak.lat) : k.clone();
    medan.height = 0;
    if (scene.terrainProvider.availability) {
      try { await Cesium.sampleTerrainMostDetailed(scene.terrainProvider, [medan]); } catch (e) { console.error(e); }
    }
    if (letak) {
      const baru = Cesium.Transforms.headingPitchRollToFixedFrame(
        Cesium.Cartesian3.fromDegrees(letak.lon, letak.lat, (medan.height || 0) - CONFIG.tanahPlot[`${p.blok}-${p.plot}`]),
        new Cesium.HeadingPitchRoll(Cesium.Math.toRadians(letak.heading), 0, 0));
      ts.modelMatrix = Cesium.Matrix4.multiply(baru, Cesium.Matrix4.inverseTransformation(ts.root.transform, new Cesium.Matrix4()), new Cesium.Matrix4());
      return;
    }
    const geser = (medan.height || 0) - CONFIG.tanahPlot[`${p.blok}-${p.plot}`] - k.height;
    const naik = Cesium.Ellipsoid.WGS84.geodeticSurfaceNormal(asal, new Cesium.Cartesian3());
    ts.modelMatrix = Cesium.Matrix4.fromTranslation(Cesium.Cartesian3.multiplyByScalar(naik, geser, naik));
  }

  // Warna tampilan mesh dan point cloud. Bagian yang kebiruan (biru - hijau > sekitar -13 dari 255) dianggap tercampur
  // warna langit, lalu diganti warna foto udara dengan urutan gelap-terang yang sama. Tanah dan semak tidak berubah.
  function buatShader(uniforms = {}, vertexShaderText) {
    return new Cesium.CustomShader({
      uniforms: { u_pilih: { type: Cesium.UniformType.BOOL, value: false }, ...uniforms },
      vertexShaderText,
      fragmentShaderText: `
        void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
          vec3 c = czm_linearToSrgb(material.diffuse) * 255.0;
          ${CONFIG.hijaukanTajuk ? `
          float t = dot(c, vec3(0.299, 0.587, 0.114));
          vec3 h = mix(vec3(6.3, 10.2, 4.5), vec3(21.0, 34.0, 15.0), clamp(t / 84.0, 0.0, 1.0));
          h = mix(h, vec3(47.0, 67.0, 31.0), clamp((t - 84.0) / 46.0, 0.0, 1.0));
          h = mix(h, vec3(67.0, 92.0, 42.0), clamp((t - 130.0) / 24.0, 0.0, 1.0));
          h = mix(h, vec3(89.0, 117.0, 58.0), clamp((t - 154.0) / 25.0, 0.0, 1.0));
          h = mix(h, vec3(113.0, 142.0, 78.0), clamp((t - 179.0) / 24.0, 0.0, 1.0));
          h = mix(h, vec3(136.0, 165.0, 100.0), clamp((t - 203.0) / 20.0, 0.0, 1.0));
          h = mix(h, vec3(171.0, 200.0, 140.0), clamp((t - 223.0) / 28.0, 0.0, 1.0));
          c = mix(c, h, smoothstep(-20.0, -6.0, c.b - c.g));` : ""}
          if (u_pilih) c *= vec3(1.0, 0.9, 0.54);
          material.diffuse = czm_srgbToLinear(c / 255.0);
        }`
    });
  }

  // Bidang potong tegak di tengah antara dua batang, supaya potongan mesh tetangga tidak bertumpuk.
  // batang_x_lokal dan batang_y_lokal memakai sistem koordinat lokal yang sama dengan mesh.
  function pasangPotongan(p, ts) {
    const a = p.keterangan;
    if (!CONFIG.rapikanTepi || !a || a.batang_x_lokal == null) return;
    const planes = [];
    for (const q of semua) {
      const b = q.keterangan;
      if (q === p || !b || q.blok !== p.blok || q.plot !== p.plot || !punyaAset(q)) continue;
      const dx = a.batang_x_lokal - b.batang_x_lokal, dy = a.batang_y_lokal - b.batang_y_lokal, r = Math.hypot(dx, dy);
      if (r > 19) continue;
      const nx = dx / r, ny = dy / r;
      planes.push(new Cesium.ClippingPlane(new Cesium.Cartesian3(nx, ny, 0),
        -(nx * (a.batang_x_lokal + b.batang_x_lokal) + ny * (a.batang_y_lokal + b.batang_y_lokal)) / 2));
    }
    if (planes.length) ts.clippingPlanes = new Cesium.ClippingPlaneCollection({ planes, unionClippingRegions: true });
  }

  // Bila hanya satu pohon yang tampil, potongannya ditampilkan utuh
  function aturPotongan() {
    const banyak = semua.filter((q) => q.on).length > 1;
    for (const p of semua) if (p.tileset && p.tileset.clippingPlanes) p.tileset.clippingPlanes.enabled = banyak;
  }

  // Satu aset ion berisi satu plot; tiap pohon ada di subfolder P1 sampai P15
  const sumberIon = {};
  async function alamatMesh(p) {
    const kode = `${p.blok}-${p.plot}`, nomor = ION.aset[kode];
    if (!nomor || !ION.token.trim()) {
      pesan("Mesh belum terhubung: isi token dan Asset ID di js/ion.js.");
      throw Object.assign(new Error("js/ion.js belum diisi"), { statusCode: 404 });
    }
    sumberIon[kode] = sumberIon[kode] || Cesium.IonResource.fromAssetId(nomor, { accessToken: ION.token.trim() });
    return (await sumberIon[kode]).getDerivedResource({ url: `${p.id}/tileset.json` });
  }

  async function muatAset(p) {
    const opsi = { maximumScreenSpaceError: CONFIG.detailMesh, show: p.on, backFaceCulling: false };
    // aset berupa angka = Asset ID ion; berupa teks = alamat tileset.json
    const ts = await Cesium.Cesium3DTileset.fromUrl(await alamatMesh(p), opsi);
    const c = ts.boundingSphere.center;
    if (Cesium.Cartesian3.magnitude(c) < 6e6) {
      if (!punyaPosisi(p)) throw new Error("model belum punya lokasi di ion, dan lon/lat belum diisi di config.js");
      tempatkan(p, ts);
    } else if (`${p.blok}-${p.plot}` in CONFIG.tanahPlot && ts.root.transform) {
      await turunkanKeTanah(p, ts);
    } else if (!punyaPosisi(p)) {
      const k = Cesium.Cartographic.fromCartesian(c);
      const dasarModel = k.height - Math.min(ts.boundingSphere.radius, CONFIG.tinggiLabel / 2);
      pasangLabel(p, Cesium.Math.toDegrees(k.longitude), Cesium.Math.toDegrees(k.latitude), dasarModel);
    }
    pasangPotongan(p, ts);
    ts.customShader = buatShader();
    ts.kodePohon = p.kode;
    ts.show = p.on;
    p.tileset = scene.primitives.add(ts);
  }

  function atur(p, nyala) {
    if (!bisaTampil(p)) return Promise.resolve();
    p.on = nyala;
    if (nyala && punyaAset(p) && !p.tileset && !p.muat) {
      p.galat = p.belum = false;
      p.muat = muatAset(p).catch((e) => {
        p.belum = e.statusCode === 404;   // mesh belum selesai dibuat; titiknya tetap tampil
        if (p.belum) return;
        console.error(p.kode, e);
        p.galat = true;
        pesan(`Model ${p.kode} gagal dimuat: ${e.message || "periksa Asset ID dan token"}`);
      }).finally(() => { p.muat = null; segarkan(); });
    }
    if (p.tileset) p.tileset.show = nyala;
    if (p.label) p.label.show = nyala && labelNyala;
    if (!nyala && terpilih === p) tutupPopup();
    return p.muat || Promise.resolve();
  }

  function aturBanyak(daftar, nyala) {
    const tunggu = daftar.map((p) => atur(p, nyala));
    segarkan();
    return Promise.all(tunggu);
  }

  // ---------------------------------------------------------------- Daftar objek
  const angka = (n, d) => n.toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });
  const plot = new Map(); // "M-A" -> { nama, isi: [pohon], saklar, ket }

  for (const p of semua) {
    const k = `${p.blok}-${p.plot}`;
    if (!plot.has(k)) plot.set(k, { nama: `Blok ${p.blok}, Plot ${p.plot}`, isi: [] });
    plot.get(k).isi.push(p);
  }

  function buatSaklar(label, mati, onchange) {
    return el("input", { type: "checkbox", role: "switch", class: "saklar", "aria-label": label, disabled: mati, onchange });
  }

  for (const [k, g] of plot) {
    const ada = g.isi.some(bisaTampil);
    const isi = el("div", { class: "plot-isi", id: `plot-${k}`, hidden: !ada });
    const buka = el("button", {
      class: "plot-buka", "aria-expanded": String(ada), "aria-controls": isi.id,
      onclick: () => { isi.hidden = !isi.hidden; buka.setAttribute("aria-expanded", String(!isi.hidden)); }
    }, el("span", {}, el("span", { class: "nama" }, g.nama), g.ket = el("span", { class: "ket" })));
    g.saklar = buatSaklar(`Tampilkan ${g.nama}`, !ada, (e) => aturBanyak(g.isi, e.target.checked));

    for (const p of g.isi) {
      p.ket = el("span");
      p.saklar = buatSaklar(`Tampilkan ${p.kode}`, !bisaTampil(p), (e) => aturBanyak([p], e.target.checked));
      p.baris = el("div", { class: "baris pohon" },
        el("button", { class: "pohon-pilih", disabled: !bisaTampil(p), onclick: () => tuju(p) }, el("b", {}, p.id), p.ket),
        p.saklar);
      isi.append(p.baris);
    }
    $("daftar").append(el("section", { class: "plot" }, el("div", { class: "baris plot-kepala", hidden: plot.size === 1 }, buka,
      g.isi.some(punyaPosisi) ? el("button", { class: "tombol-kecil", "aria-label": `Lihat ${g.nama}`, onclick: () => lihat(g.isi) }, "Lihat") : null, g.saklar), isi));
  }

  function keterangan(p) {
    if (p.galat) return "gagal dimuat";
    if (p.muat) return "memuat model…";
    if (p.belum) return "mesh belum jadi";
    if (!bisaTampil(p)) return "belum ada model";
    return "";
  }

  function aturInduk(saklar, daftar) {
    const n = daftar.filter((p) => p.on).length;
    const bisa = daftar.filter(bisaTampil).length;
    saklar.checked = bisa > 0 && n === bisa;
    saklar.indeterminate = n > 0 && n < bisa;
    return { n, bisa };
  }

  function segarkan() {
    aturPotongan();
    for (const p of semua) {
      p.saklar.checked = p.on;
      p.ket.textContent = keterangan(p);
      p.ket.classList.toggle("galat", p.galat);
      p.baris.classList.toggle("terpilih", p === terpilih);
    }
    for (const g of plot.values()) {
      const { n, bisa } = aturInduk(g.saklar, g.isi);
      g.ket.textContent = bisa ? `${n} dari ${bisa} tampil` : `${g.isi.length} pohon, belum ada model`;
    }
    const { n, bisa } = aturInduk($("saklar-semua"), semua);
    $("jumlah-tampil").textContent = `${n} dari ${bisa} tampil`;
    $("saklar-semua").disabled = !bisa;
  }
  $("saklar-semua").onchange = (e) => aturBanyak(semua, e.target.checked);

  // ---------------------------------------------------------------- Popup
  let terpilih = null;

  function warnai(p, nyala) {
    if (p && p.tileset) p.tileset.customShader.setUniform("u_pilih", nyala && semua.filter((q) => q.on).length > 1);
  }

  function isiTabel(p) {
    const sel = (v, d, kosong = "–") => typeof v === "number" ? el("td", {}, angka(v, d)) : el("td", { class: "kosong" }, kosong);
    return el("table", {},
      el("thead", {}, el("tr", {}, ...["Parameter", "Lapangan", "LiDAR", "Selisih (m)", "Selisih (%)"].map((t) => el("th", { scope: "col" }, t)))),
      el("tbody", {}, ...CONFIG.isiPopup.map((b) => {
        const l = b.lapangan && p.lapangan ? p.lapangan[b.lapangan] : null;
        const d = b.lidar && p.lidar ? p.lidar[b.lidar] : null;
        // Selisih = LiDAR - lapangan. Judul kolomnya (m), jadi baris bersatuan lain (kg, kg C) menulis satuannya sendiri
        const ada = typeof l === "number" && typeof d === "number";
        const selisih = (n, des, akhir = "") => el("td", {}, `${n > 0 ? "+" : ""}${angka(n, des)}${akhir}`.replace("-", "−"));
        const kosong = () => el("td", { class: "kosong" }, "–");
        return el("tr", {},
          el("th", { scope: "row" }, `${b.label} `, el("small", {}, `(${b.satuan})`)),
          sel(l, b.desimal), sel(d, b.desimal),
          ada ? selisih(d - l, b.desimal, b.satuan === "m" ? "" : ` ${b.satuan}`) : kosong(),
          ada && l !== 0 ? selisih((d - l) / l * 100, 1, "%") : kosong());
      })));
  }

  function isiStatus(p) {
    if (!p.status) return null;
    const k = CONFIG.kolomStatus;
    const dipakai = String(p.status[k.dipakai]).trim() === "Ya";
    return el("p", { class: dipakai ? "status" : "status luar" },
      `${dipakai ? "Dipakai" : "Tidak dipakai"} untuk stok karbon. Tinggi: ${p.status[k.tinggi]}, DBH: ${p.status[k.dbh]}.`);
  }

  function isiKeterangan(p) {
    if (!p.keterangan) return "";
    return el("dl", { class: "keterangan" }, ...CONFIG.isiKeterangan.map((k) => {
      const v = p.conf && p.conf[k.kolom] != null ? p.conf[k.kolom] : p.keterangan[k.kolom];   // lon/lat dari config.js
      return el("div", {}, el("dt", {}, k.label),
        el("dd", {}, v == null ? "–" : k.desimal ? angka(Number(v), k.desimal) : String(v)));
    }));
  }

  function bukaPopup(p) {
    warnai(terpilih, false);
    terpilih = p;
    warnai(p, true);
    $("popup").replaceChildren(
      el("div", { class: "popup-kepala" },
        el("div", {}, el("h2", {}, `Pohon ${p.id}`), el("p", {}, `Kode ${p.kode}, Blok ${p.blok}, Plot ${p.plot}`)),
        el("button", { class: "tutup", "aria-label": "Tutup", onclick: tutupPopup }, "×")),
      p.lapangan || p.lidar ? isiTabel(p) : el("p", { class: "tak-ada" }, `Data ${p.kode} tidak ada di Excel.`),
      isiStatus(p) || "",
      isiKeterangan(p),
      jelajahAktif() ? "" : el("div", { class: "popup-kaki" },
        el("button", { class: "tombol-kecil", onclick: () => { aturBanyak(semua.filter((q) => q !== p), false); tuju(p); } }, "Hanya pohon ini"),
        el("button", { class: "tombol-kecil", onclick: () => aturBanyak(semua.filter((q) => q.blok === p.blok && q.plot === p.plot), true) }, plot.size === 1 ? "Semua pohon" : "Satu plot")));
    $("popup").hidden = false;
    posisikanPopup();
    segarkan();
  }

  function tutupPopup() {
    warnai(terpilih, false);
    terpilih = null;
    $("popup").hidden = true;
    segarkan();
  }

  // Popup mengikuti pohonnya saat peta digeser, tetapi tidak keluar layar
  const jelajahAktif = () => document.body.classList.contains("jelajah");
  const layar = new Cesium.Cartesian2();
  function posisikanPopup() {
    if (!terpilih || !terpilih.jangkar || HP.matches) return;
    const pop = $("popup");
    const c = scene.cartesianToCanvasCoordinates(terpilih.jangkar, layar);
    pop.style.visibility = c ? "" : "hidden";
    if (!c) return;
    const W = scene.canvas.clientWidth, H = scene.canvas.clientHeight, w = pop.offsetWidth, h = pop.offsetHeight;
    const jepit = (v, a, b) => Math.max(a, Math.min(v, b));
    const x = c.x + 110 + w > W - 12 ? c.x - 110 - w : c.x + 110;
    pop.style.transform = `translate(${Math.round(jepit(x, 12, W - w - 12))}px, ${Math.round(jepit(c.y - h / 2, 64, H - h - (jelajahAktif() ? 150 : 32)))}px)`;
  }
  scene.postRender.addEventListener(posisikanPopup);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && terpilih) tutupPopup(); });

  // Klik objek di peta
  function kodeDiklik(posisi, teliti = false) {
    const o = scene.pick(posisi);
    if (!o) return null;
    if (o.id && o.id.kodePohon) return o.id.kodePohon;
    const kode = (o.tileset && o.tileset.kodePohon) || (o.primitive && o.primitive.kodePohon) || null;
    if (!kode) return null;
    // Potongan mesh pohon bersebelahan saling tumpang tindih: pilih batang yang terdekat dengan titik klik
    const p = pohon.get(kode), t = teliti && scene.pickPosition(posisi);
    if (!t || !punyaPosisi(p)) return kode;
    const k = Cesium.Cartographic.fromCartesian(t), d = (q) => Math.hypot(
      (Cesium.Math.toDegrees(k.longitude) - q.conf.lon) * Math.cos(k.latitude), Cesium.Math.toDegrees(k.latitude) - q.conf.lat);
    return semua.filter((q) => q.on && q.blok === p.blok && q.plot === p.plot && punyaPosisi(q)).reduce((a, q) => d(q) < d(a) ? q : a, p).kode;
  }
  viewer.screenSpaceEventHandler.setInputAction((e) => {
    const kode = kodeDiklik(e.position, true);
    if (kode) { jelajah.saatPilih(); bukaPopup(pohon.get(kode)); } else if (terpilih) tutupPopup();
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  let cekKursor = 0;
  viewer.screenSpaceEventHandler.setInputAction((e) => {
    if (performance.now() - cekKursor < 80) return;
    cekKursor = performance.now();
    scene.canvas.style.cursor = kodeDiklik(e.endPosition) ? "pointer" : "";
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

  // ---------------------------------------------------------------- Kamera
  function lihat(daftar, pitch = -35, durasi = 1.2) {
    const t = daftar.filter((p) => p.jangkar).map((p) => p.jangkar);
    if (!t.length) return;
    const bola = Cesium.BoundingSphere.fromPoints(t);
    bola.radius += 8;
    camera.flyToBoundingSphere(bola, {
      duration: durasi,
      offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(pitch), bola.radius * 2.8)
    });
  }
  const sasaran = () => { const a = semua.filter((p) => p.on && p.jangkar); return a.length ? a : semua; };

  async function tuju(p) {
    if (HP.matches) aturPanel(false);
    const tunggu = atur(p, true);
    segarkan();
    if (!p.jangkar) await tunggu;
    if (!p.jangkar || !p.on) return;
    bukaPopup(p);
    lihat([p], -20);
    await tunggu;
    if (terpilih === p) warnai(p, true);
  }

  // ---------------------------------------------------------------- Tombol
  function aturPanel(buka) {
    document.body.classList.toggle("panel-tutup", !buka);
    $("tombol-panel").setAttribute("aria-expanded", String(buka));
    $("tombol-panel").textContent = buka ? "Tutup daftar" : "Daftar objek";
  }
  $("tombol-panel").onclick = () => aturPanel(document.body.classList.contains("panel-tutup"));
  $("tombol-semua").onclick = () => lihat(sasaran());
  // Dari atas: plot yang paling dekat dengan kamera
  $("tombol-atas").onclick = () => {
    const jarak = (p) => Cesium.Cartesian3.distance(p.jangkar, camera.positionWC);
    const s = sasaran().filter((p) => p.jangkar);
    if (!s.length) return;
    const d = s.reduce((a, p) => (jarak(p) < jarak(a) ? p : a));
    lihat(s.filter((p) => p.blok === d.blok && p.plot === d.plot), -90);
  };
  // Kompas: piringannya berputar berlawanan dengan arah kamera, jadi U selalu menunjuk utara
  let arahKompas = null;
  scene.postRender.addEventListener(() => {
    const arah = Math.round(Cesium.Math.toDegrees(camera.heading) * 10) / 10 % 360;
    if (arah === arahKompas) return;
    arahKompas = arah;
    $("kompas-piringan").setAttribute("transform", `rotate(${-arah} 36 36)`);
    $("kompas").setAttribute("aria-label", `Kompas, menghadap ${Math.round(arah) % 360} derajat dari utara. Klik untuk menghadap utara.`);
  });
  $("kompas").onclick = () => {
    if (jelajahAktif()) return;   // arah kamera mengikuti jalur
    const c = scene.canvas, tengah = scene.globe.pick(camera.getPickRay(new Cesium.Cartesian2(c.clientWidth / 2, c.clientHeight / 2)), scene);
    if (!tengah) return camera.flyTo({ destination: camera.positionWC.clone(), orientation: { heading: 0, pitch: camera.pitch, roll: 0 }, duration: 0.6 });
    camera.flyToBoundingSphere(new Cesium.BoundingSphere(tengah, 0), {
      duration: 0.6, offset: new Cesium.HeadingPitchRange(0, camera.pitch, Cesium.Cartesian3.distance(tengah, camera.positionWC))
    });
  };
  $("tombol-label").onclick = (e) => {
    labelNyala = !labelNyala;
    e.currentTarget.setAttribute("aria-pressed", String(labelNyala));
    for (const p of semua) if (p.label) p.label.show = p.on && labelNyala;
  };

  const jelajah = pasangJelajah({ viewer, pohon, el, pesan, aturPanel, tutupPopup, buatShader, aturBanyak });

  // ---------------------------------------------------------------- Mulai
  aturPanel(!HP.matches);
  if (berposisi.length) lihat(berposisi.filter((p) => p.blok === berposisi[0].blok && p.plot === berposisi[0].plot), -35, 0);
  const siap = aturBanyak(semua, CONFIG.tampilSaatAwal);
  if (!berposisi.length) { await siap; lihat(semua, -35, 0); }
})();
