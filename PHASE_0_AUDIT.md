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

1. **Ukuran Monolit UI (`ArtboardCanvas.tsx` 2435 LOC, `InspectorPanel.tsx` 1958 LOC)**  
   - *Risiko:* Menambahkan logika matematika atau state kompleks di dalam komponen UI akan memperberat render dan memperlambat pemeliharaan.  
   - *Mitigasi:* Semua komputasi geometri fase 1–9 ditempatkan di modul TypeScript murni (`src/vector/*.ts`) yang teruji unit test tanpa DOM.
2. **Penanganan `fill-rule` Tunggal (`holes?.length ? 'evenodd' : undefined`)**  
   - *Risiko:* Compound Path membutuhkan pilihan explicit `evenodd` maupun `nonzero` baik di renderer kanvas maupun pengekspor SVG/PDF.  
   - *Mitigasi:* Menambahkan properti `fillRule?: 'evenodd' | 'nonzero'` di `VectorPath` dan menghormatinya di `ArtboardCanvas.tsx` serta `fileExporters.ts`.
3. **Flattening Kurva untuk Operasi Boolean & Shape Builder**  
   - *Risiko:* Kurva Bezier yang terlalu jarang disampling membuat garis potong agak patah, sedangkan sampling berlebih memperlambat planar overlay.  
   - *Mitigasi:* Gunakan `curveSteps = 20–24` untuk boolean/outline dan toleransi area minimum (`> 4 px²`) agar artefak sliver tidak muncul.
4. **History Snapshot & Live Blend Consistency**  
   - *Risiko:* Jika objek anak Blend disimpan terpisah di luar `doc.objects`, Undo/Redo akan desinkron.  
   - *Mitigasi:* Simpan `blendMeta` pada masing-masing `VectorObject` (role `'start' | 'end' | 'step'`) di dalam `doc.objects`, lalu jalankan `recomputeBlends()` otomatis di `commitObjects` dan `previewObjects` ketika objek awal/akhir dimodifikasi.

---

## 3. BASELINE TEST & PERFORMA

- **Unit Test Baseline (`npx --yes tsx --test src/vector/vector.test.ts`):**
  - **Total:** 17/17 test lulus (0 gagal), waktu eksekusi ~769 ms.
  - Mencakup: Bezier SVG parser, konversi warna CMYK, konversi ke path, alignment, round-trip `.ai` (termasuk FlateDecode PDF stream), parser `.svg`/`.eps`, Pathfinder boolean (`unite`/`minus`), Pencil smoothing, Smart Guides, Flip, manipulasi anchor point, ekspor `.pdf` multi-halaman, Offset Path, dan Clipping Mask.
- **Target Performa Fase 1:**
  - Komputasi planar Shape Builder (2–6 objek): `< 25 ms`.
  - Komputasi Outline Stroke / Knife / Eraser / Blend (<= 30 langkah): `< 15 ms`.
  - Nol error di konsol browser dan 0 pelanggaran TypeScript/ESLint.

---

## 4. BACKLOG PENGEMBANGAN (FASE 1 – FASE 9)

| Fase | Fokus Utama | Status |
|---|---|---|
| **Fase 0** | Audit sumber kode, pemetaan arsitektur, identifikasi technical debt, baseline unit test | **Selesai** |
| **Fase 1** | **Core Vector Engine:** Compound Path (`Ctrl+8`), Outline Stroke, Expand Appearance, Shape Builder (`Shift+M`), Knife (`K`), Eraser (`Shift+E`), Live Blend (`W`), Advanced Path Editing (Simplify, Join, Average, Reverse, Close, Open) | **Selesai** |
| **Fase 2** | **Artistic Vector:** Width Tool (`Shift+W`), Variable Stroke Profiles, Brush Engine (Basic, Calligraphy, Art, Pattern, Scatter), Live Paint Bucket (`Shift+L`) | **Selesai** |
| **Fase 3** | **Distortion & Mesh:** Free Transform (`E`), Perspective/Envelope Distortion (8 Warp presets + Lattice Mesh), Liquify Tools (`Shift+R`: Warp, Twirl, Pucker, Bloat, Scallop, Crystallize, Wrinkle), Gradient Mesh (`Shift+U`) | **Selesai** |
| **Fase 4** | **Typography & Layout:** Text on Path (`Shift+T`), Area Type, Vertical Text, Character & Paragraph Styles, Font Preview & Management, OpenType Case/Tabular Nums, Kerning/Tracking/Scale/Baseline, Find & Replace (`Ctrl+F`), Convert Text to Outlines (`Ctrl+Shift+O`) | **Selesai** |
| **Fase 5** | **Color & Prepress Print:** Kalibrasi ICC Lab/CMYK (`.icc`/`.icm` parser & Rendering Intent), Soft Proofing (`Ctrl+Alt+Y`), Overprint Preview, Separations Preview, Spot Color & Global Swatches (`.ASE`/`.JSON`), Color Harmony, Unit Cetak (`px/mm/cm/in/pt/pc`), Bleed/Safe/Crop/Registration/Color Bars, & Preflight Checker | **Selesai** |
| **Fase 6** | **Asset, Symbol & Image:** Symbol Sprayer/Instances, Graphic Styles, Pattern Maker, Image Trace (bitmap-to-vector) | **Target Berikutnya** |
| **Fase 7** | **Exchange & Production:** Peningkatan parser/exporter `.AI`, `.EPS`, `.SVG`, `.PDF/X`, `.DXF`, `.PLT` | Backlog |
| **Fase 8** | **Performance & Workspace:** Spatial R-Tree/Quadtree indexing, WebWorker boolean/export, Viewport culling, Workspace presets | Backlog |
| **Fase 9** | **Print & Sign Workflow:** Cutting Contour (`CutContour`), Nesting/Step-and-Repeat, Die-line packaging templates, Bleed & Sign layout | Backlog |
