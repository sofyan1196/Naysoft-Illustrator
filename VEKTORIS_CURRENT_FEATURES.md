# VEKTORIS STUDIO (VEKTORAI STUDIO) — INVENTARIS FITUR EXISTING

**Identitas Proyek di Source Code:** `VektorAI Studio` (`metadata.json`, `index.html`, `FEATURES.md`) — dirujuk dalam dokumen audit ini sebagai **Vektoris Studio / VektorAI Studio**.  
**Stack Terverifikasi (`package.json`):** React `19.0.1`, Vite `8.3.0`, Tailwind CSS `4.3.3`, TypeScript `7.0.2`, Express `4.21.2` + `ws` `8.23.2`, `polygon-clipping` `0.15.7`, `fflate` `0.8.4`, `firebase` `13.5.0`, `lucide-react`, `motion`.  
**Ukuran & Pengujian:** ~48.510 LOC (`src/` + `server.ts`), 35 modul vektor (`src/vector/*.ts`), 15 file komponen (`src/components/*.tsx`), **72/72 unit test lulus** (`npx tsx --test src/vector/vector.test.ts`), `tsc --noEmit` lulus, `vite build` lulus.

> **Temuan Penting Awal:** Paket `@google/genai` (`^2.4.0`) tercantum di `package.json`, namun hasil penelusuran seluruh `src/` dan `server.ts` membuktikan **belum ada 1 baris pun import maupun pemanggilan Gemini API / Gemini Vision** di runtime aplikasi.

---

## 1. Struktur Folder & Peta Modul Existing

```
├── server.ts                       # Express + Vite middleware + WebSocket /ws/collab + /api/health
├── src/
│   ├── App.tsx                     # 4.254 LOC — State multi-dokumen, undo/redo, shortcuts, orkestrasi UI
│   ├── index.css                   # Tema studio: Adobe Illustrator Medium Gray (#535353), Dark, Light
│   ├── components/
│   │   ├── ArtboardCanvas.tsx      # 5.461 LOC — Renderer SVG DOM interaktif, seleksi, transform, context menu
│   │   ├── InspectorPanel.tsx      # 5.418 LOC — Panel Properti, Layer, Swatches, Assets (reorderable)
│   │   ├── TopBar.tsx              # 2.104 LOC — Menu Bar 9 kategori, zoom, undo/redo, theme switcher
│   │   ├── ToolRail.tsx            #   253 LOC — 35 tool vektor + switcher Fill/Stroke klasik
│   │   ├── ControlBar.tsx          #   261 LOC — Multi-document tabs & quick properties bar
│   │   ├── FileModals.tsx          #   711 LOC — Buka File, Ekspor (11 format), Dokumen Baru
│   │   ├── PrepressModals.tsx      #   773 LOC — Document Setup Cetak, Separations, Preflight Checker
│   │   ├── PrintSignPluginModals.tsx # 1.277 LOC — Step & Repeat, Auto-Nesting, Die-Line, Barcode/QR, Plugins
│   │   ├── CloudCollabModal.tsx    # 1.102 LOC — Firebase Auth, Cloud Sync, Version History, Shared Assets, WS Collab
│   │   ├── AssetsTraceModal.tsx    #   764 LOC — Image Trace modal & Pattern Maker modal
│   │   ├── WorkspaceModals.tsx     #   680 LOC — Command Search (Ctrl+K), Custom Toolbar, Shortcut Settings
│   │   ├── RecoveryPerformanceModal.tsx # 451 LOC — IndexedDB Snapshots, History Depth, Spatial Benchmark
│   │   ├── TypeModals.tsx          #   448 LOC — Find & Replace Text, Font Manager
│   │   ├── TransformEachModal.tsx  #   224 LOC — Dialog Transform Each (scale/move/rotate/reflect/random)
│   │   └── ErrorBoundary.tsx       #    50 LOC — Fallback UI error
│   └── vector/ (35 modul murni + unit test)
```

---

## 2. Daftar Fitur Terverifikasi & Status Kebenaran Implementasi

### A. Tools Menggambar & Editing (35 Tool di `ToolRail.tsx` & `types.ts`)
1. **Seleksi:** `select` (`V` — marquee, klik tunggal/jamak, resize 8 arah, rotasi, corner radius widget), `direct` (`A` — klik 1 anchor, geser point & handle, double-click segment sisip anchor, double-click anchor toggle smooth/corner, `Del` hapus 1 anchor), `groupSelect` (`Shift+A` — klik pertama elemen dalam grup, klik kedua seluruh grup).
2. **Gambar & Kurva:** `pen` (`P` — klik lurus, drag simetris kurva), `curvature` (`Shift+~`), `pencil` (`N` — RDP + Catmull-Rom `simplifyAndSmoothPoints`), `brush` (`B` — 5 tipe: Basic, Calligraphy, Art, Pattern, Scatter + preset kustom `localStorage`), `blobBrush` (`Shift+B` — gabung bentuk sewarna).
3. **Bentuk & Garis:** `line` (`\`), `rect` (`M`), `roundedRect` (`Shift+N`), `ellipse` (`L`), `polygon` (`G`), `star` (`S`), `spiral` (`Shift+P`).
4. **Pemotong & Boolean:** `scissors` (`C` — belah path di segmen), `knife` (`K` — iris bebas 1/banyak objek via `knifeSliceObjects`), `eraser` (`Shift+E` — kuas bulat/kotak via `eraseWithBrushStroke`), `shapeBuilder` (`Shift+M` — dekomposisi planar + merge / Alt-erase), `livePaint` (`Shift+L` — `LivePaintGroup` + Expand).
5. **Transformasi & Distorsi:** `width` (`Shift+W` — variable stroke profile simetris/Alt-asimetris + preset), `blend` (`W` — live blend `steps`/`distance`/`smooth` dengan recompute otomatis), `freeTransform` (`E` — homografi kuadrilateral `free`/`distort`/`perspective`/`shear`), `liquify` (`Shift+R` — 7 mode: `warp`, `twirl`, `pucker`, `bloat`, `scallop`, `crystallize`, `wrinkle`).
6. **Tipografi:** `text` (`T` — Point Type & inline canvas edit), `areaType` (paragraf word-wrap + justify/indent), `typeOnPath` (`Shift+T` — tempel teks ke kurva/bentuk, flip sisi, startOffset).
7. **Warna, Mesh, Utilitas & Navigasi:** `gradient` (`U` — annotator arah gradien), `gradientMesh` (`Shift+U` — grid 2×2–6×6 + drag node & warna per node), `eyedropper` (`I`), `symbolSprayer` (`Shift+S`), `measure` (`Shift+D` — ukur jarak/sudut + buat garis dimensi CAD), `artboard` (`Shift+O`), `hand` (`H`), `zoom` (`Z`).

### B. Mesin Geometri, Warna, Tipografi & Prepress (`src/vector/*.ts`)
- **Boolean & Path (`pathfinder.ts`, `boolean.ts`, `geometry.ts`):** `unite`, `minus`, `intersect`, `exclude` (via `polygon-clipping`), `makeCompoundPath` (`Ctrl+8`), `releaseCompoundPath`, `outlineStroke`, `expandAppearance`, `createOffsetPath`, `simplifyPath`, `joinSelectedPaths` (`Ctrl+J`), `averageAnchorPoints`, `reversePathDirection`, `closePath`, `openPath`. *(Catatan kualitas: operasi boolean & knife/eraser/shapeBuilder meratakan kurva Bezier menjadi poligon 20 segmen per kurva).*
- **Presisi Tata Letak (`precisionTools.ts`):** 8 mode distribusi + fixed spacing, `Transform Each` (`Ctrl+Alt+Shift+D`), `Power Duplicate` (`Ctrl+D`), generator Kontur Konsentris 1–12 lapis, objek Garis Dimensi CAD.
- **Tipografi (`typography.ts`, `glyphOutlines.ts`):** Point/Area/Vertical/Type on Path, Tracking, Kerning, Leading, Horizontal/Vertical Scale, Baseline Shift, OpenType case (`ALL CAPS`, `lowercase`, `Small Caps`, `Tabular Nums`), Font Manager (`localStorage` + Google Fonts link), **Convert Text to Outlines (`Ctrl+Shift+O`)** menggunakan tabel glyph internal `glyphOutlines.ts` (~set karakter ASCII dasar), dan **Find & Replace (`Ctrl+F`)**.
- **Color Management (`colorManagement.ts`):** sRGB ↔ CIE XYZ (Bradford D65↔D50) ↔ CIE Lab ↔ CMYK, 5 profil ICC bawaan + parser file `.icc`/`.icm` (`mft1`/`mft2`/`mAB`/`mBA`), Rendering Intent, Soft Proofing (`Ctrl+Alt+Y`), Out-of-Gamut check, Global & Spot Colors (`CutContour`), Color Harmony (6 skema), import/export `.ase` & `.json`, Separations Preview.
- **Prepress & Print/Sign (`prepress.ts`, `printSign.ts`, `barcodeQr.ts`):** Unit `px/mm/cm/in/pt/pc`, paper presets, Bleed/Safe/Crop/Registration/Color Bars overlay, Preflight Checker + auto-fix 1-klik, `CutContour` spot overprint, Step & Repeat, Auto-Nesting 2D shelf bin-packing, 4 template Die-Line kemasan parametrik, generator vektor murni **Barcode (`Code 128B`, `EAN-13`)** & **QR Code (`ISO/IEC 18004`)**.
- **Assets & Image Trace (`assets.ts`, `imageTrace.ts`):** Symbol definitions & instances, Graphic Styles, Pattern Maker, Image Trace 6 preset (K-means / Sobel / threshold). *(Catatan kualitas: input gambar di-downscale ke maks 160 px).*
- **File Import & Export (`fileParsers.ts`, `fileExporters.ts`):**
  - **Import:** `.AI` (PDF stream + FlateDecode / legacy PostScript), `.SVG`, `.EPS`, `.PDF`, `.DXF` (ASCII), `.PLT` (HPGL), `.PSD` (biner `8BPS` RGB 8-bit), `.CDR` (hanya ZIP/SVG package; biner RIFF menolak dengan pesan informatif), `.JSON`.
  - **Export:** `.AI`, `.PDF` (1.4), `.PDF/X-1a:2001` & `.PDF/X-4`, `.SVG`, `.EPS` (PostScript Level 2), `.DXF` (R12), `.PLT` (HPGL), `.PNG`/`.JPG`/`.TIFF` (1x/2x/3x), `.vektor.json`. *(Catatan bug & batas: ekspor `.EPS` lewat WebWorker mengalami bug pengecekan `raw instanceof Uint8Array` padahal output berupa `string`; ekspor PDF/AI meratakan gradien ke warna stop pertama, memakai font Helvetica saja, dan menggambar kotak abu-abu placeholder untuk raster image; ekspor PNG tidak memiliki opsi background transparan).*
- **Platform, Performa & Kolaborasi (`spatialIndex.ts`, `workspaceStorage.ts`, `workerClient.ts`, `cloudWorkspace.ts`, `collabClient.ts`, `pluginApi.ts`, `server.ts`):**
  - Spatial Quadtree + Viewport Culling + `WeakMap` Bounds Cache aktif di `ArtboardCanvas.tsx`.
  - WebWorker aktif untuk `imageTrace`, `pathfinder` (>=120 objek / >=80 titik), dan ekspor.
  - IndexedDB (`vektorai_studio_db`) autosave + 12 snapshot pemulihan + crash guard + history depth 25–500.
  - Firebase Auth + Firestore Cloud Sync, Cloud Version Backup, Shared Cloud Assets (`firebaseClient.ts` + `cloudWorkspace.ts`).
  - Live Multi-User Collaboration via Express WebSocket `/ws/collab` (`server.ts`) dengan kursor & highlight seleksi real-time.
  - Plugin API (`pluginApi.ts`) + katalog ekstensi bawaan (`runFilter`, `generate`).
