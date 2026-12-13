# VEKTORAI STUDIO — PHASE 0 TECHNICAL AUDIT & DEVELOPMENT BACKLOG

**Tanggal Audit:** 2026-12-12  
**Cakupan:** Audit Kode Eksisting, Arsitektur Engine Vektor, Technical Debt, Baseline Performa & Test, dan Backlog Pengembangan Fase 1–9  

---

## 1. AUDIT ARSITEKTUR SOURCE CODE EKSISTING

### 1.1 Peta Modul Eksisting
| Modul | File Utama | Tanggung Jawab Saat Ini | Status |
|---|---|---|---|
| **Document & Type System** | `src/vector/types.ts` | Definisi `ToolId` (16 tool), `VectorPath` (`points`, `holes`), `VectorRect`, `VectorEllipse`, `VectorPolygon`, `VectorText`, `VectorLayer`, `ArtboardItem`, `VectorDocument`. | Sehat; siap diperluas dengan `fillRule`, `BlendMeta`, dan `schemaVersion`. |
| **Geometry Engine** | `src/vector/geometry.ts` | Konversi SVG path (`M/L/H/V/C/S/Q/T/A/Z`), transformasi (`translate`, `scale`, `align`, `flip`, `arrange`), editing titik anchor (`toggleAnchorSmooth`, `insertAnchorPoint`, `deleteAnchorPoint`, `splitPathAtSegment`), `createOffsetPath`, konversi warna CMYK/RGB. | Sehat; belum memiliki `simplifyPath`, `joinSelectedPaths`, `averageAnchorPoints`, `reversePathDirection`, `closePath`, `openPath`. |
| **Boolean & Smart Guides** | `src/vector/pathfinder.ts` | Flattening Bezier cubic ke ring polygon, wrapper `polygon-clipping` (`unite`, `minus`, `intersect`, `exclude`) dengan dukungan `holes`, RDP + Catmull-Rom smoothing untuk Pencil, dan `computeSmartGuides`. | Sehat; fondasi langsung untuk **Compound Path**, **Shape Builder**, **Knife**, **Eraser**, dan **Outline Stroke**. |
| **Import / Export Engine** | `src/vector/fileParsers.ts`, `src/vector/fileExporters.ts` | Import `.ai` (PDF stream + FlateDecode via `fflate`), `.svg`, `.eps`, `.pdf`, `.vektor.json`. Ekspor `.ai`, `.svg` (gradients, filter fx, clipPath), `.pdf` (multi-artboard), `.png`, `.json`. | Sehat; perlu penghormatan `fillRule` (`evenodd` vs `nonzero`) saat ekspor SVG/PDF. |
| **State & History** | `src/App.tsx` | Multi-document state (`documents[]`), `HistoryState` (`stack: VectorObject[][]`, max 50 langkah per dokumen) dengan `commitObjects` & `previewObjects`, autosave `localStorage`, keyboard shortcuts. | Menyimpan snapshot penuh array `VectorObject[]`; wajib memastikan metadata baru (seperti `blendMeta`, `holes`, `fillRule`) melekat langsung pada `VectorObject` agar Undo/Redo tetap atomik dan konsisten. |
| **SVG Canvas & UI** | `src/components/ArtboardCanvas.tsx`, `InspectorPanel.tsx`, `TopBar.tsx`, `ToolRail.tsx`, `ControlBar.tsx` | Renderer SVG interaktif, marquee, resize/rotate handles, live corner radius, ruler + draggable guides, context menu, dan inspector properti. | `ArtboardCanvas.tsx` (~2435 baris) dan `InspectorPanel.tsx` (~1958 baris) mulai monolitik; seluruh mesin algoritma baru harus dipisah ke `src/vector/*`. |

### 1.2 Alur Data & History
```
User Action (Tool / Menu / Inspector / Shortcut)
       │
       ├──► Pure Vector Engine (`src/vector/*.ts`)
       │       • geometry.ts (transform, path editing)
       │       • pathfinder.ts (boolean, smart guides)
       │       • boolean.ts [BARU] (compound path, outline stroke, expand, knife, eraser)
       │       • shapeBuilder.ts [BARU] (planar region extraction & merge/erase)
       │       • blend.ts [BARU] (live blend generation & recompute)
       │
       ▼
App.tsx: commitObjects(nextObjects, nextSelected)
       │
       ├──► Live Engine Hooks: `recomputeBlends(nextObjects)` (jika endpoint blend berubah)
       ├──► History Stack (Undo/Redo hingga 50+ langkah)
       ├──► Autosave (`localStorage`)
       ▼
ArtboardCanvas.tsx (SVG DOM) & File Exporters (.AI/.SVG/.PDF/.PNG/.JSON)
```

---

## 2. DAFTAR TECHNICAL DEBT & RISIKO

1. **Ukuran Monolit UI (`ArtboardCanvas.tsx` ~4.806 LOC, `InspectorPanel.tsx` ~5.095 LOC, `App.tsx` ~3.084 LOC)**  
   - *Risiko:* Menambahkan logika matematika atau state kompleks di dalam komponen UI memperberat render dan memperlambat pemeliharaan.  
   - *Mitigasi:* Semua komputasi geometri fase 1–6 ditempatkan di modul TypeScript murni (`src/vector/*.ts`) yang teruji unit test tanpa DOM. Pemecahan panel UI ke modul terpisah (`LayerPanel`, `ColorPanel`, `TypographyPanel`, dll.) dijadwalkan di Fase 7.
2. **Penanganan `fill-rule` Tunggal & Nested Compound Path**  
   - *Status:* `fillRule?: 'evenodd' | 'nonzero'` sudah didukung di renderer kanvas dan pengekspor SVG/PDF. Nested compound path multi-level (pulau di dalam lubang) masih disimpan datar dalam `holes[]`.
3. **ICC Profile LUT vs Model Analitik (`colorManagement.ts`)**  
   - *Status:* Diperbaiki. `parseIccProfileBytes` kini mem-parsing tabel LUT biner penuh (`A2B0` / `B2A0` pada format `mft1` 8-bit, `mft2` 16-bit, serta CLUT `mAB `/`mBA `) beserta interpolasi CLUT multilinear untuk `hexToCmykIcc` & `cmykIccToHex`, dengan fallback analitik CIE Lab + GCR/Neugebauer untuk profil standar.
4. **History Snapshot & Main-Thread Compute (`workspaceStorage.ts` & `vectorWorker.ts`)**  
   - *Status:* Autosave workspace besar telah dipindahkan ke **IndexedDB** (`vektorai_studio_db`) beserta snapshot pemulihan 12 versi dan *crash-guard* sesi, kedalaman Undo/Redo kini dapat dikonfigurasi (`25–500` langkah), dan proses berat (*Image Trace*, *Pathfinder*, serta ekspor `.SVG`/`.PDF`/`.PDF/X`/`.DXF`/`.AI`/`.JSON`) dijalankan di **WebWorker** dengan fallback sinkron otomatis. Kanvas juga memakai **Spatial Quadtree** + **Viewport Culling**.
5. **Document Schema & `.vektor.json` Round-Trip**  
   - *Status:* Diperbaiki melalui `src/vector/documentSerializer.ts` (`schemaVersion: 2`, `colorProfile`, `assetManifest`, dan migrasi otomatis proyek v1 pada `parseVectorFile` & `App.tsx`).

---

## 3. BASELINE TEST & PERFORMA

- **Unit Test Baseline (`npx tsx --test src/vector/vector.test.ts`):**
  - **Total:** 60/60 test lulus (0 gagal).
  - Mencakup: Bezier SVG parser, konversi warna CMYK & ICC Lab/CMYK/LUT `A2B0`/`B2A0`/Soft-Proofing/Separations/.ASE, Pathfinder boolean (`unite`/`minus`), Compound Path (`evenodd`/`nonzero`), Outline Stroke, Expand Appearance, Shape Builder, Knife, Eraser, Live Blend, Advanced Path Editing, Variable Stroke Width, Brush Engine (5 tipe), Live Paint, Free Transform/Envelope/Liquify, Gradient Mesh (termasuk tambah/hapus baris-kolom & Coons Bezier), Tipografi (Area/Type on Path/Outlines/Find-Replace), Prepress & Preflight, Assets (Symbol/Graphic Style/Pattern Maker), Image Trace, `documentSerializer` (`.vektor.json` schema v2), **Fase 7 Exchange & Tools** (`PDF/X-1a:2001` & `PDF/X-4`, DXF R12 round-trip, encoder TIFF 32-bit RGBA, Spiral path, Selection filters), **Fase 8 Performance & Stabilitas** (Quadtree spatial index, viewport culling, benchmark 100–10.000 objek, IndexedDB snapshot recovery, history depth clamping, dan WebWorker handler), **Fase 9 Print, Sign & Platform** (ICC `mft1`/`mft2` CLUT parser, Spot `CutContour` + `DieCut` overprint, Step-and-Repeat & Auto-Nesting 2D shelf bin-packing, 4 template Die-Line kemasan parametrik, dan Plugin API sandbox), serta **Fase 10 Plotter, Barcode/QR & Preflight Hardening** (HPGL `.PLT` export/import + filter `cutOnly`, Barcode `Code 128B`/`EAN-13`, QR Code `ISO/IEC 18004` Reed-Solomon, dan audit overprint `CutContour`).
- **Target Performa Fase 1–6:**
  - Komputasi planar Shape Builder (2–6 objek): `< 25 ms`.
  - Komputasi Outline Stroke / Knife / Eraser / Blend (<= 30 langkah): `< 15 ms`.
  - Nol error di konsol browser dan 0 pelanggaran TypeScript (`tsc --noEmit`).

---

## 4. BACKLOG PENGEMBANGAN (FASE 1 – FASE 11)

| Fase | Fokus Utama | Status |
|---|---|---|
| **Fase 0** | Audit sumber kode, pemetaan arsitektur, identifikasi technical debt, baseline unit test | **Selesai** |
| **Fase 1** | **Core Vector Engine:** Compound Path (`Ctrl+8`), Outline Stroke, Expand Appearance, Shape Builder (`Shift+M`), Knife (`K`), Eraser (`Shift+E`), Live Blend (`W`), Advanced Path Editing (Simplify, Join, Average, Reverse, Close, Open) | **Selesai** |
| **Fase 2** | **Artistic Vector:** Width Tool (`Shift+W`), Variable Stroke Profiles, Brush Engine (Basic, Calligraphy, Art, Pattern, Scatter), Live Paint Bucket (`Shift+L`) | **Selesai** |
| **Fase 3** | **Distortion & Mesh:** Free Transform (`E`), Perspective/Envelope Distortion (8 Warp presets + Lattice Mesh), Liquify Tools (`Shift+R`: Warp, Twirl, Pucker, Bloat, Scallop, Crystallize, Wrinkle), Gradient Mesh (`Shift+U` + +/- Baris/Kolom & Coons Bezier) | **Selesai** |
| **Fase 4** | **Typography & Layout:** Text on Path (`Shift+T`), Area Type, Vertical Text, Character & Paragraph Styles, Font Preview & Management, OpenType Case/Tabular Nums, Kerning/Tracking/Scale/Baseline, Find & Replace (`Ctrl+F`), Convert Text to Outlines (`Ctrl+Shift+O`) | **Selesai** |
| **Fase 5** | **Color & Prepress Print:** Kalibrasi ICC Lab/CMYK (`.icc`/`.icm` parser & Rendering Intent), Soft Proofing (`Ctrl+Alt+Y`), Overprint Preview, Separations Preview, Spot Color & Global Swatches (`.ASE`/`.JSON`), Color Harmony, Unit Cetak (`px/mm/cm/in/pt/pc`), Bleed/Safe/Crop/Registration/Color Bars, & Preflight Checker | **Selesai** |
| **Fase 6** | **Asset, Symbol & File Exchange:** Symbol Sprayer/Instances, Graphic Styles, Pattern Maker, Image Trace (bitmap-to-vector), Raster Embed/Link/Crop/Mask, Schema v2 (`documentSerializer.ts`), ekspor `.EPS`, impor layer `.PSD` & `.CDR` (ZIP/SVG), & Unit Test | **Selesai** |
| **Fase 7** | **UI/UX Profesional & Exchange:** Top Menu 9 kategori (`File/Edit/Objek/Teks/Seleksi/Efek/Tampilan/Jendela/Bantuan`), Command Search (`Ctrl+K`), Panel Inspector collapsible/resizable & tab reorderable, Custom Toolbar, Pixel Preview, Mode Presentasi, Snap to Pixel/Point, Workspace Presets, Dark/Light Theme, `Group Selection`/`Rounded Rect`/`Curvature`/`Blob Brush`/`Spiral`, `PDF/X-1a:2001`/`PDF/X-4`, `.DXF` R12 round-trip, `.JPG/.TIFF` 32-bit RGBA, & Keyboard Shortcuts Settings | **Selesai** |
| **Fase 8** | **Performance & Stabilitas:** IndexedDB Autosave + Crash/Version Recovery (`workspaceStorage.ts`), Configurable History Depth (`25–500`), Spatial Quadtree indexing + WeakMap Bounds Cache (`spatialIndex.ts`), WebWorker ImageTrace/Boolean/Export (`vectorWorker.ts` & `workerClient.ts`), Viewport culling, & Benchmark 100–10.000 objek | **Selesai** |
| **Fase 9** | **Platform, Cloud Sync, Collaboration & Print/Sign:** Firebase Auth + Firestore **Cloud Sync**, **Cloud Backup Version History**, **Shared Cloud Assets Library**, **Real-Time Multi-User WebSocket Collaboration** (`server.ts` `/ws/collab` + live cursors), Plugin API sandbox + Katalog Ekstensi (`pluginApi.ts`), Cutting Contour (`CutContour`), Nesting/Step-and-Repeat, Die-line packaging templates, & ICC LUT `A2B0`/`B2A0` parser | **Selesai** |
| **Fase 10** | **Plotter .PLT, Barcode/QR & Preflight Hardening:** Eksportir & importir HPGL `.PLT` (`SP1/SP2/SP3`, filter `cutOnly`), generator Barcode (`Code 128B`/`EAN-13`) & QR Code (`ISO/IEC 18004` Reed-Solomon) vektor murni, audit overprint `CutContour` di Preflight, & sinkronisasi `FEATURES.md` | **Selesai** |
| **Fase 11** | **Presisi Tata Letak, Transform Each, Power Duplicate & Dimensi CAD:** 8 mode Distribusi Objek + jarak tetap (`px`), dialog **Transform Each (`Ctrl+Alt+Shift+D`)** dengan Randomize & Copy, **Power Duplicate (`Ctrl+D`)**, generator **Kontur Konsentris** multi-langkah, & **Measure & Dimension Tool (`Shift+D`)** (`precisionTools.ts` & `TransformEachModal.tsx`) | **Selesai** |
