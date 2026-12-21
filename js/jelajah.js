/* Mode "Jelajah jalur": kamera menyusuri jalur alat di dalam point cloud (seperti By Trace di FJD Trion Model).
   Dipanggil dari app.js setelah peta siap. Pengaturan ada di config.js bagian 7. */
function pasangJelajah({ viewer, pohon, el, pesan, aturPanel, tutupPopup, buatShader, aturBanyak }) {
  const $ = (id) => document.getElementById(id);
  const { scene, camera } = viewer;
  const { Cartesian3, Matrix4, Color } = Cesium;
  const rad = Cesium.Math.toRadians;
  const batas = (v, a, b) => Math.max(a, Math.min(v, b));
  const A = CONFIG.jelajah;

  const waktu = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  let aktif = null;                       // plot yang sedang dijelajahi
  let main = false, t = 0, laju = A.kecepatan, ukuran = A.ukuranTitik;
  let toleh = 0, dongak = 0, seret = false;  // arah pandang tambahan dari geseran mouse (derajat)
  let simpan = null;                      // keadaan peta sebelum masuk mode jelajah

  // ---------------------------------------------------------------- Memuat data
  async function siapkan(j) {
    const r = await fetch(j.jalur);
    if (!r.ok) throw new Error(`${j.jalur} tidak ditemukan`);
    const d = j.data = await r.json();

    const pos = Cesium.Cartographic.fromDegrees(d.lon, d.lat);
    if (scene.terrainProvider.availability) {
      try { await Cesium.sampleTerrainMostDetailed(scene.terrainProvider, [pos]); } catch (e) { console.error(e); }
    }
    // koordinat lokal pindaian -> posisi di bumi
    j.matriks = Cesium.Transforms.headingPitchRollToFixedFrame(
      Cartesian3.fromDegrees(d.lon, d.lat, (pos.height || 0) - d.tanah),
      new Cesium.HeadingPitchRoll(rad(d.heading), 0, 0));
    const dunia = (x, y, z) => Matrix4.multiplyByPoint(j.matriks, new Cartesian3(x, y, z), new Cartesian3());

    if (j.awan) {   // awan: null = jalur saja, ditelusuri bersama mesh pohon
    const opsi = { maximumScreenSpaceError: CONFIG.detail };
    j.tileset = typeof j.awan === "string"
      ? await Cesium.Cesium3DTileset.fromUrl(j.awan, opsi)
      : await Cesium.Cesium3DTileset.fromIonAssetId(j.awan, opsi);
    // hanya bila asetnya belum diberi lokasi di ion
    if (Cartesian3.magnitude(j.tileset.boundingSphere.center) < 6e6) j.tileset.modelMatrix = j.matriks;
    j.tileset.customShader = buatShader({ u_ukuran: { type: Cesium.UniformType.FLOAT, value: ukuran } },
      "void vertexMain(VertexInput vsInput, inout czm_modelVertexOutput vsOutput) { vsOutput.pointSize = u_ukuran; }");
    scene.primitives.add(j.tileset);
    }

    j.lapis = new Cesium.CustomDataSource(j.kode);
    j.garis = j.lapis.entities.add({
      polyline: {
        positions: d.titik.map((p) => dunia(p[1], p[2], p[3] - 1.35)),   // digambar dekat tanah, di bawah kamera
        width: 2.5, material: Color.fromCssColorString("#ffc83d"), arcType: Cesium.ArcType.NONE
      }
    });
    j.label = Object.entries(d.batang).map(([id, b]) => {
      const e = j.lapis.entities.add({
        show: false, position: dunia(b[0], b[1], b[2] + 2.6),
        label: {
          text: id, font: '700 18px "Plus Jakarta Sans", sans-serif',
          fillColor: Color.WHITE, outlineColor: Color.fromCssColorString("#16241a"), outlineWidth: 5,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          scaleByDistance: new Cesium.NearFarScalar(4, 1.2, 30, 0.7),
          distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 35),
          disableDepthTestDistance: Number.POSITIVE_INFINITY
        }
      });
      e.kodePohon = `${j.kode}-${id}`;
      return e;
    });
    await viewer.dataSources.add(j.lapis);
    aturUkuran(ukuran, j);
  }

  function muat(j) {
    if (!j.janji) {
      pesan("Memuat point cloud…", true);
      j.janji = siapkan(j).then(() => { $("pesan").hidden = true; }).catch((e) => {
        j.janji = null;
        console.error(e);
        pesan(`Point cloud gagal dimuat: ${e.message || "periksa Asset ID dan token"}`);
        throw e;
      });
    }
    return j.janji;
  }

  async function tampilkan(j, nyala) {
    j.nyala = nyala;
    j.saklar.checked = nyala;
    if (nyala) {
      try { await muat(j); } catch { j.nyala = false; j.saklar.checked = false; return false; }
    }
    if (j.tileset) j.tileset.show = j.nyala;
    if (j.lapis) j.lapis.show = j.nyala;
    return j.nyala;
  }

  function aturUkuran(n, j = aktif) {
    ukuran = n;
    if (j && j.tileset) j.tileset.customShader.setUniform("u_ukuran", n);
  }

  // ---------------------------------------------------------------- Gerak kamera
  function contoh(titik, detik) {
    let a = 0, b = titik.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (titik[m][0] <= detik) a = m; else b = m; }
    const p = titik[a], q = titik[b], f = batas((detik - p[0]) / (q[0] - p[0] || 1), 0, 1);
    return p.map((v, i) => v + (q[i] - v) * f);
  }

  const titikKamera = new Cartesian3();
  function letakkanKamera() {
    const [, x, y, z, yaw] = contoh(aktif.data.titik, t);
    Matrix4.multiplyByPoint(aktif.matriks, Cartesian3.fromElements(x, y, z, titikKamera), titikKamera);
    camera.setView({
      destination: titikKamera,
      orientation: { heading: rad(aktif.data.heading + yaw + toleh), pitch: rad(A.pitch + dongak), roll: 0 }
    });
  }

  let sebelumnya = 0;
  function tiapBingkai() {
    const kini = performance.now(), dt = Math.min((kini - sebelumnya) / 1000, 0.1);
    sebelumnya = kini;
    if (!aktif) return;
    if (main) {
      t += dt * laju;
      if (t >= aktif.akhir) { t = aktif.akhir; aturMain(false); }
      if (!seret) { const k = Math.exp(-dt / 0.8); toleh *= k; dongak *= k; }   // kembali menghadap ke depan
      $("jj-waktu").value = t;
      tulisWaktu();
    }
    letakkanKamera();
  }
  scene.preUpdate.addEventListener(tiapBingkai);

  function tulisWaktu() {
    const teks = `${waktu(t)} / ${waktu(aktif.akhir)}`;
    if ($("jj-jam").textContent !== teks) $("jj-jam").textContent = teks;
  }

  // Seret mouse/jari untuk menoleh
  const tangan = new Cesium.ScreenSpaceEventHandler(scene.canvas);
  const { LEFT_DOWN, LEFT_UP, MOUSE_MOVE } = Cesium.ScreenSpaceEventType;
  tangan.setInputAction(() => { seret = Boolean(aktif); }, LEFT_DOWN);
  tangan.setInputAction(() => { seret = false; }, LEFT_UP);
  window.addEventListener("pointerup", () => { seret = false; });
  tangan.setInputAction((e) => {
    if (!seret) return;
    const perPiksel = Cesium.Math.toDegrees(camera.frustum.fov) / Math.max(scene.canvas.clientWidth, scene.canvas.clientHeight);
    toleh -= (e.endPosition.x - e.startPosition.x) * perPiksel;
    dongak = batas(dongak + (e.endPosition.y - e.startPosition.y) * perPiksel, -80 - A.pitch, 80 - A.pitch);
  }, MOUSE_MOVE);

  // ---------------------------------------------------------------- Masuk dan keluar
  function aturMain(nyala) {
    if (nyala && t >= aktif.akhir) t = 0;
    main = nyala;
    aturDetailMesh(nyala ? CONFIG.detailMeshJalan : CONFIG.detailMesh);
    if (nyala) toleh = ((toleh + 180) % 360 + 360) % 360 - 180;
    $("jj-main").textContent = nyala ? "Jeda" : "Putar";
  }

  function aturDetailMesh(n) {
    for (const p of pohon.values()) if (p.tileset) p.tileset.maximumScreenSpaceError = n;
  }

  function aturPeta(nyala) {
    scene.globe.show = nyala;
    scene.skyAtmosphere.show = nyala;
    scene.backgroundColor = Color.fromCssColorString(nyala ? "#cfdcd6" : A.latar);
    $("jj-peta").setAttribute("aria-pressed", String(nyala));
  }
  function aturJalur(nyala) {
    aktif.garis.show = nyala;
    $("jj-jalur").setAttribute("aria-pressed", String(nyala));
  }
  function aturLabel(nyala) {
    for (const e of aktif.label) e.show = nyala;
    $("jj-label").setAttribute("aria-pressed", String(nyala));
  }

  // Mesh pohon (dari daftar objek) atau point cloud
  const punyaMesh = (j) => [...pohon.values()].some((p) => p.tileset && `${p.blok}-${p.plot}` === j.kode);
  function aturTampilan(nama) {
    aktif.mesh = nama === "mesh";
    if (aktif.tileset) aktif.tileset.show = !aktif.mesh;
    for (const p of pohon.values()) if (p.tileset) p.tileset.show = aktif.mesh && p.on && `${p.blok}-${p.plot}` === aktif.kode;
    document.querySelectorAll("[data-tampilan]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tampilan === nama)));
  }

  async function masuk(j) {
    if (aktif || !(await tampilkan(j, true)) || aktif) return;
    const isi = [...pohon.values()].filter((p) => `${p.blok}-${p.plot}` === j.kode);
    if (!j.tileset) { pesan("Memuat mesh pohon…", true); await aturBanyak(isi, true); if (aktif) return; }
    aktif = j;
    j.akhir = j.data.titik[j.data.titik.length - 1][0];
    const k = scene.screenSpaceCameraController;
    simpan = { fov: camera.frustum.fov, panel: !document.body.classList.contains("panel-tutup"), tabrak: k.enableCollisionDetection };
    camera.cancelFlight();
    tutupPopup();
    k.enableInputs = false;
    k.enableCollisionDetection = false;
    camera.frustum.fov = rad(A.sudutPandang);
    scene.globe.depthTestAgainstTerrain = false;   // titik tanah tidak tertutup permukaan peta
    viewer.entities.show = false;                  // label peta diganti label setinggi batang
    document.body.classList.add("jelajah");
    aturPanel(false);
    $("jj-judul").textContent = j.nama;
    $("jj-waktu").max = j.akhir;
    $("bar-jelajah").hidden = false;
    t = 0; toleh = dongak = 0;
    aturPeta(!j.tileset); aturJalur(false); aturLabel(true); aturTampilan(j.tileset ? "titik" : "mesh");
    document.querySelector('[data-tampilan="titik"]').disabled = !j.tileset;
    document.querySelector('[data-tampilan="mesh"]').disabled = !punyaMesh(j);
    $("jj-waktu").value = 0; tulisWaktu();
    aturMain(false);
    // mulai berjalan setelah titik di sekitar kamera selesai dimuat (paling lama 20 detik)
    pesan(j.tileset ? "Memuat point cloud…" : "Memuat mesh pohon…", true);
    const mulai = performance.now();
    await new Promise((r) => setTimeout(r, 500));
    while (aktif === j && !(j.tileset ? j.tileset.tilesLoaded : isi.every((p) => !p.tileset || p.tileset.tilesLoaded)) && performance.now() - mulai < 20000) await new Promise((r) => setTimeout(r, 200));
    $("pesan").hidden = true;
    if (aktif === j && t === 0) aturMain(true);
  }

  function keluar() {
    if (!aktif) return;
    const j = aktif;
    aturMain(false);
    aturPeta(true); aturJalur(true); aturLabel(false);
    if (j.tileset) j.tileset.show = j.nyala;
    for (const p of pohon.values()) if (p.tileset) p.tileset.show = p.on;
    aktif = null;
    tutupPopup();
    const k = scene.screenSpaceCameraController;
    k.enableInputs = true;
    k.enableCollisionDetection = simpan.tabrak;
    camera.frustum.fov = simpan.fov;
    scene.globe.depthTestAgainstTerrain = true;
    viewer.entities.show = true;
    document.body.classList.remove("jelajah");
    $("bar-jelajah").hidden = true;
    aturPanel(simpan.panel);
    lihatPlot(j, 0);
  }

  function lihatPlot(j, durasi = 1.2) {
    const pusat = Matrix4.multiplyByPoint(j.matriks, new Cartesian3(15, 11, j.data.tanah), new Cartesian3());
    camera.flyToBoundingSphere(new Cesium.BoundingSphere(pusat, 25), {
      duration: durasi, offset: new Cesium.HeadingPitchRange(0, rad(-35), 85)
    });
  }

  // ---------------------------------------------------------------- Tombol
  $("jj-main").onclick = () => aturMain(!main);
  $("jj-keluar").onclick = keluar;
  document.querySelectorAll("[data-tampilan]").forEach((b) => { b.onclick = () => aturTampilan(b.dataset.tampilan); });
  $("jj-waktu").oninput = (e) => { t = Number(e.target.value); tulisWaktu(); };
  $("jj-ukuran").value = ukuran;
  $("jj-ukuran").oninput = (e) => aturUkuran(Number(e.target.value));
  const tekan = (id, fungsi) => { $(id).onclick = (e) => fungsi(e.currentTarget.getAttribute("aria-pressed") !== "true"); };
  tekan("jj-peta", aturPeta); tekan("jj-jalur", aturJalur); tekan("jj-label", aturLabel);

  const tombolLaju = A.pilihanKecepatan.map((n) => el("button", { onclick: () => aturLaju(n) }, `${n}×`));
  function aturLaju(n) {
    laju = n;
    tombolLaju.forEach((b, i) => b.setAttribute("aria-pressed", String(A.pilihanKecepatan[i] === n)));
  }
  $("jj-laju").append(...tombolLaju);
  aturLaju(laju);

  document.addEventListener("keydown", (e) => {
    if (!aktif || e.code !== "Space" || /^(BUTTON|INPUT)$/.test(e.target.tagName)) return;
    e.preventDefault();
    aturMain(!main);
  });

  // Daftar di panel kiri
  for (const j of A.plot) {
    j.saklar = el("input", {
      type: "checkbox", role: "switch", class: "saklar", "aria-label": `Tampilkan ${j.awan ? "point cloud" : "jalur"} ${j.nama}`,
      onchange: async (e) => { if (await tampilkan(j, e.target.checked)) lihatPlot(j); }
    });
    $("daftar-jelajah").append(el("div", { class: "baris" },
      el("span", { class: "isi-jelajah" }, el("span", { class: "nama" }, j.nama), el("span", { class: "ket" }, j.ket)),
      el("button", { class: "tombol-kecil utama", onclick: () => masuk(j) }, "Mulai"), j.saklar));
  }
  $("bagian-jelajah").hidden = !A.plot.length;

  // app.js memanggil ini saat pohon diklik di peta
  return { saatPilih() { if (aktif) aturMain(false); } };
}
