# VEKTORIS STUDIO — PRIORITY DEVELOPMENT ROADMAP

Roadmap ini disusun berdasarkan dampak terhadap kebutuhan nyata pengguna desain grafis profesional (logo, ilustrasi, poster, stiker/cutting, sablon, kemasan, dan percetakan), tanpa membangun ulang arsitektur React 19 + Vite + Tailwind + Express + TypeScript Engine yang sudah berjalan.

---

## Ringkasan Pengelompokan Prioritas

- **CRITICAL (Wajib — Perbaiki Bug & Celah Inti Produksi):** Perbaikan fungsionalitas inti yang saat ini rusak/hilang data saat produksi (EPS worker bug, PNG transparan, PDF gradient/image/font, Node Editing dasar, Image Trace resolusi layak, Boolean Curve Fitting).
- **HIGH (Sangat Penting — Setara Standar Pro Illustrator/CorelDRAW):** Fitur harian desainer profesional (Isolation Mode, Nested Groups/Layers, Appearance multi-fill/stroke & stroke alignment, Live Corner per-vertex, AI Vectorization via Gemini Vision di server, Lasso/Magic Wand, Zoom ke cursor + Navigator).
- **MEDIUM (Pendukung Produktivitas & Finishing):** Fitur pembeda kualitas (Freeform Gradient, Recolor Artwork, Effect Gallery / Glow / Roughen, Pathfinder Divide/Trim/Merge + Compound Shapes non-destruktif, History Panel, Text Threading & Styles, Modularisasi Monolit UI).
- **LOW (Penyempurnaan & Ekosistem Lanjut):** Efek 3D Extrude/Revolve, Graph Tools, Perspective Grid 2-titik, Repeater Radial/Grid, Actions Macro Recorder, SVG CSS/Use Import penuh.

---

## Matriks Roadmap Terperinci

### FASE A — CRITICAL (Fondasi Produksi & Perbaikan Bug Nyata)

| No | Fitur / Perbaikan | Status Saat Ini | Kompleksitas | Dependency | Bukti & Target File |
|---|---|---|---|---|---|
| **C1** | **Perbaikan Bug Ekspor `.EPS` Worker + PNG Transparan + Custom DPI/Dimensi** | `BROKEN` (EPS) / `PARTIAL` (PNG) | **Rendah** (1–2 hari) | Tidak ada | Perbaiki cek `typeof raw === 'string'` di `src/App.tsx:2601`; tambah opsi `transparentBg` di `exportToSvg` (`fileExporters.ts`), pilih `activeArtboardItem` di raster canvas export, serta input **DPI (72/150/300/600)** & **W×H px** di `FileModals.tsx`. |
| **C2** | **Upgrade Ekspor `.PDF` & `.AI` Sejati (Image XObject, Gradient Shading, Font Unicode/Style, Opacity)** | `PARTIAL` (gambar kotak abu-abu, gradien jadi solid, teks dipaksa Helvetica) | **Tinggi** (5–7 hari) | `fflate` (sudah ada) | Embed JPEG/PNG bytes sebagai PDF `/Image XObject`, tulis `/ShadingType 2` & `3` untuk Linear/Radial Gradient, tulis `/ExtGState /ca /CA /BM`, dan perbaiki pewarnaan/font mapping teks atau opsi *Auto-Outline Text in PDF* via font outlines. (`src/vector/fileExporters.ts`) |
| **C3** | **Upgrade Image Trace Berkualitas Tinggi (Resolusi Penuh + Sub-Pixel + Curve Fitting)** | `PARTIAL` (terkunci downscale **160 px**, tepi bergerigi) | **Tinggi** (5–7 hari) | WebWorker (`workerClient.ts`) | Naikkan batas resolusi ke `800–1200 px` di WebWorker dengan cancelation; tambahkan pre-smoothing *bilateral/edge-preserving*, *sub-pixel boundary refinement*, shared seam agar tidak ada celah putih antar warna, **Schneider cubic Bezier curve fitter** (gantikan polyline RDP), serta mode **Centerline Trace** untuk sketsa/cutting. (`src/vector/imageTrace.ts`) |
| **C4** | **Kurva Bezier Recovery pada Boolean, Shape Builder, Knife & Eraser** | `PARTIAL` (semua kurva berubah jadi garis lurus patah) | **Tinggi** (5–6 hari) | `polygon-clipping`, `boolean.ts`, `pathfinder.ts` | Pertahankan segmen Bezier tidak terpotong atau jalankan **adaptive Bezier re-fitting** pasca-boolean (`fitCubicBeziers` berdasarkan deviasi sudut & error <= 0,5 px) agar hasil Unite/Minus/Shape Builder/Eraser tetap mulus & ringan jumlah anchor-nya! |
| **C5** | **Node Editor Profesional (Multi-Anchor, Arrow Nudge, Independent Handle Break)** | `PARTIAL` (1 anchor saja, arrow geser seluruh objek) | **Sedang** (3–4 hari) | `ArtboardCanvas.tsx`, `App.tsx`, `geometry.ts` | Ganti `selectedAnchor` tunggal -> `selectedAnchors: Array<{objectId, pointIdx}>`; dukung marquee/Shift+klik banyak titik; arahkan `ArrowKeys` menggeser titik terpilih saat Direct tool aktif; dukung `Alt+Drag` memecah `smooth` handle menjadi sudut mandiri; tambah shortcut tool `+`/`-`/`Shift+C`. |

---

### FASE B — HIGH (Kesetaraan Alur Kerja Profesional & AI Vectorization)

| No | Fitur / Perbaikan | Status Saat Ini | Kompleksitas | Dependency | Bukti & Target File |
|---|---|---|---|---|---|
| **H1** | **AI Vectorization & Smart Vector Studio (Aktivasi Nyata `@google/genai`)** | `MISSING` (`@google/genai` terpasang namun 0 kode) | **Sedang** (4–5 hari) | `@google/genai`, proxy endpoint aman di `server.ts` | Buat endpoint `/api/ai/*` di `server.ts` menggunakan `GEMINI_API_KEY` (server-side): (1) **AI Raster Cleanup / Vector-Ready Prep** sebelum Image Trace, (2) **AI SVG Illustration / Logo Concept Generator** (menghasilkan SVG bersih yang langsung diparse `parseSvgDocument` menjadi objek vektor editabel!), (3) **AI Semantic Layer Naming & Color Palette Suggestion**. |
| **H2** | **Zoom ke Cursor Pivot (5%–6400%) + Panel Navigator & Rotate View** | `PARTIAL` (zoom 15%–400% tanpa pivot kursor) | **Rendah–Sedang** (2–3 hari) | `ArtboardCanvas.tsx`, `InspectorPanel.tsx` | Hitung kompensasi `pan` saat `onWheel` / `Zoom Tool` agar zoom selalu terkunci pada posisi mouse; perluas rentang `0.05`–`64.0`; tambah mini-map `Navigator` di panel kanan + `Rotate View`. |
| **H3** | **Nested Groups, Nested Sublayers & Isolation Mode** | `PARTIAL` (group/layer datar 1 tingkat) | **Tinggi** (5–6 hari) | `types.ts`, `documentSerializer.ts` (skema v3) | Ubah struktur grup ke hierarki `GroupNode` / `parentGroupId` bertingkat atau tree-based layer hierarchy; implementasikan double-click **Isolation Mode** (dimming objek luar + breadcrumb bar) untuk mengedit isi Group / Clip Group tanpa `Ungroup`. |
| **H4** | **Appearance Engine (Multi-Fill/Multi-Stroke, Stroke Align Inside/Outside, Arrowheads)** | `MISSING` (1 fill + 1 stroke center saja) | **Tinggi** (5–7 hari) | `types.ts`, `ArtboardCanvas.tsx`, `fileExporters.ts` | Tambah `appearance?: { fills, strokes, order }` & `strokeAlign: 'center' | 'inside' | 'outside'` + generator ujung panah (*Arrowheads*) yang konsisten di SVG/Canvas/PDF/EPS. |
| **H5** | **Per-Vertex Live Corner Widget + Lasso & Magic Wand Selection** | `MISSING` (corner radius hanya di Rect) | **Sedang** (3–4 hari) | `geometry.ts`, `ArtboardCanvas.tsx`, `ToolRail.tsx` | Tambah widget Live Corner radius interaktif di kanvas untuk sembarang `VectorPath` bersudut; tambahkan **Lasso** (`Q`) untuk seleksi titik bebas & **Magic Wand** (`Y`) dengan toleransi warna/stroke/opacity. |
| **H6** | **Unified Document Undo/Redo + Panel History Interaktif** | `PARTIAL` (hanya undo `objects[]`) | **Sedang** (3 hari) | `App.tsx`, `workspaceStorage.ts` | Rekam snapshot `{ objects, layers, artboards, guides, swatches }` dengan deskripsi aksi ("Ubah Warna", "Pathfinder Unite") dan tampilkan **Panel History** agar pengguna bisa melompat antar langkah secara visual. |

---

### FASE C — MEDIUM (Peningkatan Kualitas Warna, Efek, Teks & Stabilitas Kode)

| No | Fitur / Perbaikan | Status Saat Ini | Kompleksitas | Dependency | Bukti & Target File |
|---|---|---|---|---|---|
| **M1** | **Pathfinder Lengkap (Divide, Trim, Merge, Crop, Outline, Minus Back) + Live Compound Shapes** | `PARTIAL` (4 mode saja) | **Sedang** (3–4 hari) | C4 (`boolean.ts`, `pathfinder.ts`) | Tambahkan mode `Divide` (sangat krusial untuk cutting sticker & logo), `Trim`, `Merge`, `Crop`, `Minus Back`, serta non-destructive Compound Shape (`Alt+Klik` Pathfinder + tombol *Expand*). |
| **M2** | **Recolor Artwork, Freeform Gradient & Gradient on Stroke** | `MISSING` | **Tinggi** (5–6 hari) | `colorManagement.ts`, `InspectorPanel.tsx` | Modal **Recolor Artwork** untuk mengganti & mengunci harmoni palet massal pada logo/ilustrasi; **Freeform Gradient** (titik warna interpolasi IDW/Delaunay di dalam shape); dukungan gradient pada garis stroke. |
| **M3** | **Live Vector & Raster Effects (Outer/Inner Glow, Roughen, ZigZag, Offset Path Live)** | `MISSING` (hanya Blur & Drop Shadow) | **Sedang** (3–4 hari) | `types.ts`, `ArtboardCanvas.tsx`, `boolean.ts` | Tambah efek non-destruktif berbasis pipeline `expandAppearance` sehingga efek bisa diubah parameter kapan saja sebelum di-expand. |
| **M4** | **SVG Import Lengkap (`<clipPath>`, `<mask>`, `<style>` CSS, `<use>`, `<image>`)** | `PARTIAL` | **Sedang** (3–4 hari) | `fileParsers.ts` | Penting agar file SVG dari Figma/Illustrator/Inkscape serta hasil AI SVG dapat dibuka sempurna tanpa kehilangan clipping/styling. |
| **M5** | **Typography Pro Upgrade (True Font Outline via OpenType Parser, Character/Paragraph Styles, Tabs, Text Threading)** | `PARTIAL` (`glyphOutlines.ts` hanya font statis) | **Tinggi** (5–7 hari) | Library ringan `opentype.js` (bisa dievaluasi saat fase ini) | Konversi teks ke kurva menggunakan file `.ttf`/`.otf`/Google Font yang sedang dipakai (bukan font built-in statis), dukung penuh aksara/simbol Unicode, plus Text Frame Threading. |
| **M6** | **Modularisasi UI Monolit & Automated E2E Browser Tests** | Debt UI (`~15.000 LOC` di 3 file) | **Sedang** (4 hari) | Playwright / Vitest | Pecah `InspectorPanel.tsx` (5.418 LOC) & `ArtboardCanvas.tsx` (5.461 LOC) menjadi sub-komponen terisolasi (`LayerTreePanel`, `ColorPanel`, `CanvasOverlays`, `CanvasPathHandlers`) dan pasang smoke test Playwright untuk dialog Buka/Ekspor/Tool. |

---

### FASE D — LOW (Fitur Lanjutan & Diferensiasi Masa Depan)

| No | Fitur / Perbaikan | Status Saat Ini | Kompleksitas | Dependency |
|---|---|---|---|---|
| **L1** | **Repeater Live (Radial, Grid, Mirror) & Symmetrical Drawing** | `MISSING` | **Sedang** (3 hari) | H3 (Nested Groups) |
| **L2** | **Perspective Grid (1/2/3-Point) & Perspective Selection** | `MISSING` | **Tinggi** (5–6 hari) | `distortion.ts` |
| **L3** | **3D Effects Dasar (Extrude & Bevel / Revolve Vector Shading)** | `MISSING` | **Sangat Tinggi** (7–10 hari) | H4 + Canvas mesh shading |
| **L4** | **Data-Driven Graph Tools & Variable Data Merge (Batch Name/QR Card)** | `MISSING` | **Sedang** (4 hari) | `barcodeQr.ts`, CSV/JSON parser |
| **L5** | **Actions Macro Recorder & Print Tiling / Flattener Preview** | `MISSING` | **Sedang** (4 hari) | H6 (Unified History/Command Dispatch) |
| **L6** | **Canvas2D / OffscreenCanvas Hybrid Renderer** (untuk dokumen >3.000 objek) | `PARTIAL` (SVG DOM + Quadtree culling) | **Sangat Tinggi** (10+ hari) | C4, M6 |

---

## Rekomendasi Urutan Eksekusi Terdekat

1. **Sprint 1 (Stabilisasi & Output Cetak Nyata):** Kerjakan **C1** (perbaiki bug `.EPS` worker, tambah PNG transparan + DPI/W×H) + **C2** (perbaiki `.PDF`/`.AI` export agar gambar, gradien, dan font ikut terekspor benar).
2. **Sprint 2 (Kualitas Inti Editor & Trace):** Kerjakan **C5** (Node Editor multi-anchor & handle break), **C4** (Bezier curve fitting pasca-boolean/shapeBuilder/knife), dan **C3** (Image Trace resolusi tinggi + curve fitting).
3. **Sprint 3 (Keunggulan AI & Alur Kerja Illustrator):** Kerjakan **H1** (aktifkan `@google/genai` via `/api/ai/*` untuk AI Clean Vectorization & Prompt-to-Editable-SVG), **H2** (Zoom cursor pivot + Navigator), dan **H3** (Isolation Mode + Nested Groups).
