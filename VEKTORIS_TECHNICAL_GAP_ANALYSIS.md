# VEKTORIS STUDIO — TECHNICAL GAP ANALYSIS

Dokumen ini menganalisis kesenjangan arsitektur teknis antara **VectorCraft** (Pure Rust + `vello_cpu` + `kurbo` + `harfrust`) dan **Vektoris / VektorAI Studio** (React 19 + TypeScript + SVG DOM + `polygon-clipping` + Express/WebSocket/Firebase) berdasarkan verifikasi langsung pada source code.

---

## 1. Perbandingan Mesin Rendering & Skalabilitas Kanvas

| Aspek Teknis | VectorCraft | Vektoris Studio (Existing) | Gap & Risiko Teknis |
|---|---|---|---|
| **Pipeline Rendering** | Rasterisasi CPU multithreaded (`vello_cpu`) di worker thread + cache pixmap per objek & per efek; GPU (`wgpu` / WebGPU / WebGL2) hanya melakukan compositing layer. Stabil di 120 fps untuk ribuan kurva kompleks. | **SVG DOM langsung di dalam React (`ArtboardCanvas.tsx` 5.461 LOC)**. Setiap perubahan koordinat/drag memicu rekonsiliasi JSX/DOM, `<filter>`, `<clipPath>`, serta perhitungan layout browser. | **Tinggi:** Meski sudah memakai `SpatialQuadtree` + `cullObjectsToViewport` (`spatialIndex.ts`), saat ribuan objek terlihat serentak di zoom-out, browser SVG DOM mengalami bottleneck reflow/paint berat (terutama saat `feGaussianBlur`/`feDropShadow` atau `GradientMesh` ratusan `<polygon>`). |
| **Batas Koordinat & Zoom** | `MAX_COORD = 4.0e6 pt`; zoom `3.13%` (`0.0313`) hingga `64.000%` (`640.0`). | Zoom dibatasi keras `0.15`–`4.0` (`15%–400%`) di `ArtboardCanvas.tsx`; wrapper HTML `<div transform: scale(zoom)>` dengan `viewBox` di artboard aktif saja. | **Sedang:** Memperlebar rentang zoom (`0.05`–`32` atau `64`) + zoom berbasis cursor pivot sangat mudah dan berdampak besar. |

---

## 2. Akurasi Mesin Geometri & Boolean (`pathfinder.ts`, `boolean.ts`, `shapeBuilder.ts`)

1. **Kehilangan Kurva Bezier pada Boolean & Pemotongan (Kritis):**
   - Di `src/vector/pathfinder.ts` (`flattenRingPoints`, baris 50–115), seluruh kurva Bezier kubik dipecah menjadi polyline **20 segmen lurus per kurva** sebelum masuk `polygon-clipping`.
   - Hasil `applyPathfinder` (`unite`, `minus`, `intersect`, `exclude`), `shapeBuilder.ts`, `knifeSliceObjects`, dan `eraseWithBrushStroke` (`boolean.ts`) mengembalikan **titik sudut lurus tanpa `handleIn`/`handleOut`**.
   - **Dampak:** Menggabungkan atau memotong 2 lingkaran menghasilkan 80+ anchor bersudut patah (bukan 4–8 kurva Bezier mulus). VectorCraft (`craft-pathops`) melakukan boolean **kurva-ke-kurva eksak** dengan mempertahankan segmen kubik Bezier.
2. **Struktur Grup & Compound Path Datar (`types.ts`):**
   - `groupId?: string` bersifat datar (1 level), sehingga membuat grup di dalam grup menimpa `groupId` lama.
   - `holes?: AnchorPoint[][]` bersifat 1 tingkat (tidak mendukung pulau di dalam lubang secara hierarkis bertingkat).
3. **Tidak Ada Non-Destructive Compound Shape & Appearance Stack:**
   - VectorCraft memisahkan node geometri dari stack `Appearance` (banyak fill, banyak stroke dengan alignment `Inside/Center/Outside`, dan live effects per layer appearance). Model `VectorObject` Vektoris hanya memiliki 1 `fill`, 1 `stroke` (center-aligned saja), dan 1 objek `effects`.

---

## 3. Kualitas Mesin Image Trace (`src/vector/imageTrace.ts`)

Audit `imageTrace.ts` mengungkap batas kualitas utama:
1. **Resolusi Downscale Maks 160 px (`imageTrace.ts:545`):** `const work = downscaleBuffer(rawBuffer, 160);` menurunkan resolusi gambar apa pun menjadi maksimal 160 px dengan sampling *nearest-neighbor*! Detail logo kecil, teks, maupun foto resolusi tinggi langsung hilang sebelum tracing dimulai.
2. **Staircase Boundary & Fitting Naive (`traceComponentLoops` + `fitAnchorsWithCorners`):** Kontur mengikuti sisi piksel integer (staircase), lalu disederhanakan via RDP tanpa *sub-pixel edge refinement*, tanpa *shared seam boundary* (menyebabkan celah halus antar warna bersebelahan), dan tanpa *Bezier curve fitting* berbasis error (hanya rata-rata vektor tetangga).
3. **Tidak Ada Centerline Tracing:** Mode `lineart` masih memakai deteksi tepi Sobel yang menghasilkan bidang fill tebal, bukan path stroke garis tengah (*single-line centerline*) untuk sketsa/CAD/plotting.

---

## 4. Kualitas Import & Export Engine (`fileParsers.ts` & `fileExporters.ts`)

| Format | Bukti Implementasi di Vektoris | Celah Teknis Kritis |
|---|---|---|
| **`.PDF` & `.AI` Export** | `buildPdfDocument()` (`fileExporters.ts:548–941`) | 1. **Gradien hilang:** `obj.gradient?.stops[0]?.color` (baris 607) membuang warna gradasi dan hanya menulis warna stop ke-1.<br>2. **Font hardcoded:** `/BaseFont /Helvetica` (baris 914) memaksa seluruh teks menjadi Helvetica WinAnsi (karakter non-ASCII/Indonesia tertentu atau gaya font kustom gagal tampil benar).<br>3. **Gambar hilang:** `obj.type === 'image'` (baris 635–640) menggambar kotak abu-abu placeholder, bukan `/XObject /Image` JPEG/PNG!<br>4. **Efek & Opacity:** Tidak menulis `/ExtGState /ca /CA /BM` untuk transparansi/blend mode dan tidak me-rasterize fallback efek blur/shadow. |
| **`.EPS` Export** | `exportToEps()` + `App.tsx:2601` | **BROKEN di UI:** `workerHandler.ts` mengembalikan `string`, namun `App.tsx:2601` menguji `raw instanceof Uint8Array` sehingga ekspor `.eps` lewat Worker tidak mengunduh file apa pun! |
| **`.PNG` / `.JPG` / `.TIFF` Export** | `App.tsx:2656–2699` & `FileModals.tsx:437–489` | 1. **PNG tidak bisa transparan** karena `exportToSvg` selalu menyisipkan `<rect fill="${background}" />` (baris 496).<br>2. Memakai `doc.artboard.width` (artboard ke-1) alih-alih `activeArtboardItem.width` (baris 2662).<br>3. Tidak ada pengaturan **DPI (72/150/300 ppi)** atau dimensi `W × H` kustom. |
| **`.SVG` Import** | `parseSvgDocument()` (`fileParsers.ts:1307–1694`) | Belum mendukung `<clipPath>`, `<mask>`, `<style>` CSS selectors/classes, `<use>`/`<symbol>`, `<pattern>`, dan `<image>`. |
| **`.PDF` / `.AI` Import** | `parsePdfOrAiDocument()` (`fileParsers.ts:214–903`) | Hanya menangani stream konten PDF dasar + `FlateDecode`; belum mendukung `CIDFont`/`ToUnicode` kompleks, `XObject Form` bersarang dalam, shading `/Shading`, atau `AIPDFPrivateData` penuh seperti VectorCraft. |

---

## 5. AI Integration, State, Worker & Testing

1. **AI Integration (`@google/genai`):**
   - Tercantum di `package.json` (`"@google/genai": "^2.4.0"`), namun **tidak di-import maupun dipanggil** di `server.ts` atau `src/`. Jadi fitur **AI Vectorization / Gemini Vision** (seperti *AI Clean Trace / Concept-to-Vector / Smart Layer Naming / AI SVG Illustration*) saat ini berstatus **MISSING**.
2. **State & Undo/Redo (`src/App.tsx`):**
   - `HistoryState` menyimpan `stack: VectorObject[][]`. Mutasi `layers`, `artboards`, `guides`, `swatches`, atau `printSettings` sering tidak tercatat di Undo/Redo.
   - `App.tsx` (4.254 LOC), `ArtboardCanvas.tsx` (5.461 LOC), dan `InspectorPanel.tsx` (5.418 LOC) masih berupa monolit besar yang memperlambat pengembangan fitur baru dan menyulitkan testing UI komponen.
3. **Web Workers (`workerClient.ts` & `vectorWorker.ts`):**
   - Sudah terpasang dengan baik dan memiliki fallback sinkron otomatis untuk `imageTrace`, `pathfinder` (dokumen besar), dan `export`. Namun `shapeBuilderRegions` belum dipanggil lewat worker dari `App.tsx`, dan operasi berat baru (misal multi-step Blend/Contour besar atau Image Trace resolusi tinggi) perlu sepenuhnya dipindahkan ke worker + progress indicator + cancellation token (`AbortController`).
4. **Pengujian (`src/vector/vector.test.ts`):**
   - Memiliki **72 unit test murni** (`node:test`) yang sangat baik untuk engine `src/vector/*.ts`, **namun belum memiliki automated E2E/integration test UI** untuk menguji alur klik kanvas, dialog ekspor (`EPS` bug!), atau regresi visual komponen React.
