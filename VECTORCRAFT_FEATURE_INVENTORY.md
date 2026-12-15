# VECTORCRAFT FEATURE INVENTORY

**Repository Referensi:** `https://github.com/storytold/vectorcraft`  
**Bahasa & Stack:** Pure Rust workspace (23+ library crates di `crates/`, 3 aplikasi: Desktop `vectorcraft`, CLI `vectorcraft-cli`, Web WASM `vectorcraft-web`), renderer CPU multithreaded `vello_cpu` + compositing `wgpu` (Metal/DX12/Vulkan/WebGPU/WebGL2), UI `egui` fork (`storytold/egui`), font shaping `harfrust` + `skrifa`, sandbox plugin `wasmi` + `vectorcraft-js`.  
**Catatan Audit:** Dokumen ini membedakan fitur yang **terimplementasi & teruji nyata** vs fitur yang berstatus **parsial / masih terbuka** menurut source code dan `docs/gaps.md` di VectorCraft.

---

## 1. Arsitektur Crate & Modul (`crates/`)

| Layer | Crate | Tanggung Jawab Utama (Terverifikasi Source Code) | Status di VectorCraft |
|---|---|---|---|
| L0 | `geom`, `color`, `affinity` | Kurva `kurbo`, transform 2D, ICC CMS, OKLab, color harmony, WCAG contrast, `.ase`/palette IO, Affinity `.af`/`.afdesign` reader | COMPLETE |
| L1 | `doc` | Model dokumen (`Document`, `Node`, artboard, layer, appearance stack, compound shapes, symbols, perspective, dimension, variables, `MAX_COORD = 4e6`) dengan structural sharing | COMPLETE |
| L2 | `pathops`, `brush`, `trace`, `text`, `effects`, `plugins`, `three-d` | Boolean kurva exact, Image Trace sub-pixel, HarfRust text shaping/layout/outline/retype, live & pixel effects (`effect gallery`), WASM/JS plugin sandbox, 3D Revolve/Extrude/Inflate/Fold | COMPLETE (kecuali beberapa pixel/3D detail di `gaps.md`) |
| L3 | `render`, `svg`, `pdf`, `format`, `eps`, `cad`, `metafile`, `cut` | Renderer `vello_cpu` off-UI-thread, `.ai`/PDF reader-writer + `PDF/X`, EPS/PostScript Level 3 interpreter, DXF/DWG/HPGL, EMF/WMF/PICT, vinyl cutter (`craft-plotter`, Silhouette/Roland/GCC) | COMPLETE |
| L4 | `tools`, `quicklook` | 70+ tool state machines (`catalog.rs` + `addons.rs`), embedded thumbnail extraction | COMPLETE |
| L5 | `engine` | Session, unlimited structural-sharing history, ~710 command registry (`crates/engine/src/cmd/`), autosave/recovery, panic guard, script runner | COMPLETE |
| L6 | `ui-egui`, `mcp` | Dockable desktop/WASM UI (`panels/`, `menus/`, `chrome/`), JSON-RPC MCP server + TCP control channel (`--control 7979`) | COMPLETE |
| L7 | `apps/*` | Desktop (`eframe`), Headless CLI (`vectorcraft-cli`), Web (`WebGPU`/`WebGL2`) | COMPLETE |

---

## 2. Inventaris Tool Menggambar & Editing (`crates/tools/src/catalog.rs` & `addons.rs`)

### A. Tool Bawaan Toolbar Utama (`TOOL_GROUPS`)
1. **Seleksi & Navigasi:** `Selection` (`V`), `Direct Selection` (`A`), `Group Selection`, `Select by Path`, `Magic Wand` (`Y`), `Lasso` (`Q`), `Enclosing Lasso`, `Polygonal Lasso`, `Artboard` (`Shift+O`), `Slice` (`Shift+K`), `Slice Selection`, `Hand` (`H`), `Rotate View` (`Shift+H`), `Print Tiling`, `Zoom` (`Z` — rentang 3,13%–64.000%).
2. **Pen, Kurva & Gambar Bebas:** `Pen` (`P`), `Add Anchor` (`+`), `Delete Anchor` (`-`), `Anchor Point / Convert` (`Shift+C`), `Curvature` (`Shift+~`), `Smart Pen`, `Paintbrush` (`B`), `Blob Brush` (`Shift+B`), `Shaper` (`Shift+N`), `Pencil` (`N`), `Smooth`, `Path Eraser`, `Join`.
3. **Bentuk Geometris & Garis:** `Line Segment` (`\`), `Arc`, `Spiral`, `Rectangular Grid`, `Polar Grid`, `Rectangle` (`M`), `Rounded Rectangle`, `Ellipse` (`L`), `Polygon`, `Star`, `Flare`.
4. **Potong, Gabung & Pewarnaan Area:** `Scissors` (`C`), `Knife`, `Trim at Crossings`, `Mirror & Cut`, `Line Cut`, `Rectangle Cut`, `Eraser` (`Shift+E`), `Shape Builder` (`Shift+M`), `Live Paint Bucket` (`K`), `Fill Area`, `Live Paint Selection` (`Shift+L`).
5. **Transformasi, Distorsi & Liquify:** `Rotate` (`R`), `Reflect` (`O`), `Scale` (`S`), `Shear`, `Reshape`, `Free Transform` (`E`), `Puppet Warp`, `Width` (`Shift+W`), `Warp` (`Shift+R`), `Twirl`, `Pucker`, `Bloat`, `Scallop`, `Crystallize`, `Wrinkle`.
6. **Tipografi:** `Type` (`T`), `Area Type`, `Type on a Path`, `Vertical Type`, `Vertical Area Type`, `Vertical Type on a Path`, `Touch Type` (`Shift+T`).
7. **Warna, Mesh, Perspektif & Dimensi:** `Gradient` (`G` — linear, radial, dan Freeform Gradient mesh/points), `Mesh` (`U`), `Eyedropper` (`I` — mendukung sampling teks terpilih), `Measure`, `Blend` (`W`), `Objects on Path`, `Dimension` (linear, angular, diameter, radius yang mengikuti objek), `Perspective Grid` (`Shift+P`), `Perspective Selection` (`Shift+V`).
8. **Simbol & Grafik Data:** `Symbol Sprayer` (`Shift+S`) + 7 sub-tool simbol (`Shifter`, `Scruncher`, `Sizer`, `Spinner`, `Stainer`, `Screener`, `Styler`); 9 `Graph` tools (`Column` `J`, `Stacked Column`, `Bar`, `Stacked Bar`, `Line`, `Area`, `Scatter`, `Pie`, `Radar`).

### B. Add-On Tools (`crates/tools/src/addons.rs`)
- **Path Precision Tools:** `Smart Pen`, `Extend Path`, `Anchor Eraser`, `Measure & Inspect`, `Parametric Shape`, `Corner Tool`, `Slide Anchor Along Path`, `Shared Edge Merge`, `Tangent Circle`, `Trim at Crossings`.
- **Live Effects Add-On:** `Contour Tool`, `3D Box Tool`.

---

## 3. Panel Workspace & Kemampuan Engine

- **Panel Docking (`crates/ui-egui/src/panels/`):** `Properties`, `Layers` (hierarki bersarang, sublayer, visibility/lock/print/dim/template flags, mask/compound rows), `Appearance` (multi-fill/multi-stroke/multi-effect stack per objek), `Graphic Styles`, `Color`, `Color Guide`, `Color Themes`, `Color Wheel` (dengan WCAG contrast & simulasi buta warna), `Swatches` (Swatch libraries, Recent Colors, Global/Spot ink), `Gradient` (Linear, Radial, Freeform), `Stroke` (41 arrowhead generator, profiles, align stroke inside/center/outside, dash/gap), `Transparency` (Opacity Masks + Blend Modes), `Pathfinder` (termasuk non-destructive Compound Shapes), `Align`, `Transform`, `Character`, `Paragraph`, `OpenType`, `Glyphs`, `Character/Paragraph Styles`, `Tabs`, `Variables` (data-driven dynamic text/visibility), `Artboards`, `Links` (file watcher live re-link), `Asset Export`, `Actions` (rekam, putar, batch), `History` (panel riwayat interaktif + jump to state), `Image Trace`, `Pattern Options`, `Navigator`, `Info`, `Document Info`, `Flattener Preview`, `Separations Preview`, `Production Preflight`, `Print Tiling`, `3D and Materials`, `CSS Properties`, `SVG Interactivity`, `Script Console` (JS scripting), `Repeater` (Radial/Grid/Mirror), `Retype` (identifikasi font dari gambar raster), `Concept to Vector`, `Libraries`, `Plugins`.
- **Format File (`crates/engine/src/cmd/fileio/formats.rs`):**
  - **Baca & Tulis:** `.vectorcraft`/`.vctemplate`, `.svg`/`.svgz`, `.pdf` (`PDF/X`), `.ai` (PDF-compatible dengan `AIPDFPrivateData` editing tree maupun legacy PostScript v3–v8), `.eps`/`.epsf` (dengan interpreter PostScript Level 3 sendiri), `.dxf` (R12–2018), `.plt`/`.hpgl`, `.emf`/`.wmf`, `.psd` (berlapis), `.png`, `.jpg`, `.gif`, `.webp`, `.tiff`, `.bmp`, `.tga`.
  - **Baca Saja:** `.ait`, `.af`/`.afdesign`/`.afpub` (Affinity), `.psb`, `.ps`, `.dwg` (via konverter).
  - **Tulis Saja:** `.png8` (palette), `.txt`.
- **Automasi & Agen (`crates/mcp/`, `--control`, `crates/plugins/`):**
  - Seluruh ~710 perintah terdaftar di `CommandSpec` (`Command` registry) sehingga UI menu, shortcut, Actions, MCP server (`vectorcraft-cli mcp`), dan TCP JSON channel (`--control 7979`) memakai jalur eksekusi identik.
  - Plugin WASM (`wasmi`) dan JS sandboxed dengan izin granular, `panel`, `importer`, `filter`, `effect`, `exporter`.

---

## 4. Fitur VectorCraft yang Masih Partial / Placeholder / Missing (Berdasarkan `docs/gaps.md`)

VectorCraft bersifat jujur dalam `docs/gaps.md`; beberapa area yang **belum selesai / masih gap** di VectorCraft sendiri:
1. **Generative AI (`G18`):** `Window > Concept to Vector` saat ini **hanya menjalankan provider offline 5 preset Image Trace**. Fitur *Text to Vector Graphic*, *Generative Recolor*, *Generative Shape Fill*, *Generative Expand*, dan *Prompt to Edit* berstatus **MISSING** (belum ada model cloud terpasang).
2. **Cloud Collaboration & Cloud Workspace:** Tidak ada server kolaborasi multi-pengguna real-time (WebSocket live cursors) maupun cloud document sync bawaan (hanya local files & local libraries).
3. **Ekosistem Plugin Pihak Ketiga (`G17`):** Belum mendukung *tool plugin* kustom, *custom canvas panel*, maupun direktori plugin publik (meski sandbox WASM/JS sudah jalan).
4. **Interaction & Type Parity Gaps (`G1`, `G4`, `G11`, `G12`):** Sebagian dialog preferensi/opsi belum sepenuhnya aktif (`G12`), fitur teks lanjutan tertentu (`G4` seperti sebagian aturan komposisi kompleks & Tagged PDF `/MarkInfo` `G19`) masih terbuka, serta beberapa efek Photoshop/3D (`G2`/`G3`) masih berupa aproksimasi visual.
5. **Fitur Produksi Spesifik Vektoris:** Tidak memiliki generator **Barcode (`Code 128B`/`EAN-13`) & QR Code (`ISO/IEC 18004`)** native, serta tidak memiliki template **Die-Line Kemasan parametrik** siap pakai dan **Auto-Nesting 2D bin-packing** interaktif di UI.
