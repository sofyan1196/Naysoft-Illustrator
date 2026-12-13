# Dokumentasi Fitur & Arsitektur — VektorAI Studio

Dokumen ini merangkum seluruh fitur, shortcut, mesin geometri, format file, serta struktur kode yang sudah tertanam di **VektorAI Studio** untuk memudahkan pengembangan tahap berikutnya.

---

## 1. Alat Menggambar & Editing (35 Tool di Left ToolRail)

| Tool | Shortcut | Fungsi Utama |
| --- | --- | --- |
| **Selection Tool** | `V` | Seleksi tunggal/jamak (`Shift+Klik`), marquee drag, pindah, resize 8 arah, rotasi bebas, geser sudut (*Corner Radius* drag widget untuk persegi). |
| **Direct Selection Tool** | `A` | Edit titik *anchor* Bezier, seret *handle* kurva (`handleIn` / `handleOut`), ubah *corner ↔ smooth*, tambah titik di segmen, hapus titik anchor. |
| **Group Selection Tool** | `Shift+A` | Klik pertama memilih objek individu di dalam grup/nested group; klik kedua memilih seluruh anggota grup tanpa memecah grup (*Ungroup*). |
| **Pen Tool (Bezier)** | `P` | Klik untuk segmen lurus, klik-seret untuk kurva Bezier kubik simetris, tutup path di titik awal atau double-click/Enter untuk selesai. |
| **Curvature Tool** | `Shift+\`` | Menempatkan dan menyambung titik kurva Catmull-Rom halus secara instan tanpa menarik handle manual. |
| **Pencil Smooth Tool** | `N` | Gambar bebas lalu disederhanakan & dihaluskan otomatis menjadi kurva Bezier (`simplifyAndSmoothPoints`). |
| **Blob Brush Tool** | `Shift+B` | Menggambar sapuan kuas langsung sebagai bentuk path tertutup yang otomatis digabung (`unite`) dengan bentuk sewarna di sekitarnya. |
| **Brush Tool** | `B` | Sapuan kuas vektor interaktif (`Basic`, `Calligraphy`, `Art Brush`, `Pattern`, dan `Scatter`) dengan kontrol ukuran, sudut, kebulatan, jarak, sebaran, dan simpan preset kustom. |
| **Scissors Tool** | `C` | Klik segmen garis pada path untuk memotongnya (`splitPathAtSegment`): path terbuka terbelah jadi 2 path, path tertutup dibuka di segmen tersebut. |
| **Knife Tool** | `K` | Potong bebas satu atau banyak objek sekaligus dengan garis seret (`knifeSliceObjects`) menjadi bagian-bagian path tertutup maupun terbuka yang siap diedit. |
| **Eraser Tool** | `Shift+E` | Hapus area bentuk secara bebas dengan sapuan brush Bulat/Kotak (`4–60 px`), membuat lubang (*compound holes*) atau membelah objek secara presisi. |
| **Shape Builder Tool** | `Shift+M` | Dekomposisi planar otomatis antar objek terpilih; seret melintasi irisan untuk menggabungkan (*Merge*), atau tahan `Alt+Drag/Klik` untuk menghapus area irisan (*Erase*). |
| **Live Paint Tool** | `Shift+L` | Mewarnai area tertutup antar path dalam *Live Paint Group* secara terpisah (`Alt+Klik` untuk mengosongkan fill) lalu Expand menjadi path mandiri. |
| **Width Tool** | `Shift+W` | Mengatur ketebalan stroke variabel di titik mana saja pada path (simetris atau `Alt+Seret` asimetris), menerapkan preset profil, serta menyimpan profil kustom. |
| **Blend Tool** | `W` | Buat transisi bentuk & warna hidup (*Live Blend*) antar 2 objek dengan mode `Specified Steps`, `Specified Distance`, atau `Smooth Color`, serta recompute otomatis saat endpoint digeser. |
| **Free Transform Tool** | `E` | Kandang 4 sudut & sisi interaktif dengan mode `Free Distort`, `Perspective` (simetris), `Shear`, dan preset cepat Perspektif/Condong. |
| **Liquify Tool** | `Shift+R` | Kuas distorsi vektor 7 mode (`Warp`, `Twirl` + `Alt` balik arah, `Pucker`, `Bloat`, `Scallop`, `Crystallize`, `Wrinkle`) dengan subdivisi kurva otomatis di sekitar kuas. |
| **Gradient Mesh Tool** | `Shift+U` | Membuat kisi gradien 2D (`2×2` hingga `6×6` dengan +/- baris/kolom & kurva Coons Bezier), menggeser titik node di kanvas, serta mengatur warna & opasitas tiap node secara terpisah. |
| **Symbol Sprayer Tool** | `Shift+S` | Menyemprotkan instance simbol vektor dari pustaka **Assets** ke kanvas dengan ukuran, rotasi, dan kepadatan dinamis. |
| **Line Segment Tool** | `\` | Menggambar garis vektor lurus antar dua titik. |
| **Rectangle Tool** | `M` | Membuat kotak/persegi panjang (tahan `Shift` untuk bujur sangkar, `Alt` dari titik tengah) dengan *Corner Radius* (`rx`). |
| **Rounded Rectangle Tool** | `Shift+N` | Membuat persegi panjang sudut membulat instan dengan kalkulasi *Corner Radius* adaptif. |
| **Ellipse Tool** | `L` | Membuat lingkaran/elips (tahan `Shift` untuk lingkaran sempurna). |
| **Polygon Tool** | `G` | Membuat poligon simetris dengan jumlah sisi yang dapat diatur (`3–16` sisi). |
| **Star Tool** | `S` | Membuat bentuk bintang vektor dengan rasio radius dalam & luar. |
| **Spiral Tool** | — | Menggambar kurva spiral logaritmik/Archimedean vektor parameter penuh. |
| **Type Tool** | `T` | Menulis teks vektor (*Point Type*) dan mengedit konten multi-baris (`\n`) langsung di kanvas. |
| **Area Type Tool** | — | Seret bingkai persegi untuk membuat teks paragraf yang membungkus otomatis (*word-wrap*, `Justify`, indentasi, spasi paragraf). |
| **Type on Path Tool** | `Shift+T` | Klik bentuk atau kurva vektor untuk menempelkan teks mengikuti garis path (*Offset*, *Flip Sisi*, *Align*). |
| **Gradient Tool** | `U` | *Gradient Annotator* interaktif di kanvas untuk menggeser arah/sudut gradien langsung pada objek. |
| **Eyedropper Tool** | `I` | Mengambil sampel warna Fill, Stroke, dan ketebalan garis dari objek mana saja di kanvas. |
| **Measure & Dimension Tool** | `Shift+D` | Mengukur jarak, ΔX, ΔY, & sudut antar dua titik dengan *vertex snap* (`Shift` kunci 45°), serta menghasilkan objek garis dimensi CAD permanen sesuai unit dokumen. |
| **Artboard Tool** | `Shift+O` | Menggeser posisi artboard, mengubah ukuran artboard di kanvas, atau menggambar artboard baru pada *pasteboard*. |
| **Hand Tool** | `H` | Menggeser (*pan*) area kerja kanvas. |
| **Zoom Tool** | `Z` | Memperbesar tampilan kanvas (`Klik`) atau memperkecil (`Alt+Klik`), plus zoom via scroll/tombol. |

---

## 2. Mesin Vektor, Geometri, Compound & Live Blend

- **Pathfinder & Boolean Engine (`src/vector/pathfinder.ts` & `src/vector/boolean.ts`)**:
  - Operasi **Unite**, **Minus Front**, **Intersect**, dan **Exclude** berbasis `polygon-clipping`.
  - **Compound Path (`Ctrl+8` / `Ctrl+Alt+8`)**: Menggabungkan banyak bentuk (termasuk nested holes) menjadi satu path dengan opsi `fill-rule` **Even-Odd** atau **Non-Zero** (konsisten di Canvas, SVG, & PDF `f*`/`B*`), plus *Release Compound Path*.
  - **Outline Stroke**: Mengubah garis stroke terbuka maupun tertutup (termasuk *Variable Width Profile*) menjadi path tertutup sejati dengan mempertahankan ujung garis (`butt`, `round`, `square`) dan sambungan sudut (`miter`, `round`, `bevel`).
  - **Expand Appearance**: Mengubah objek *Live Blend*, *Brush Engine* (`Calligraphy`/`Art`/`Pattern`/`Scatter`), *Width Profile*, *Live Paint Group*, efek *Drop Shadow*, serta bentuk *fill+stroke* menjadi objek path vektor mandiri yang dapat diedit penuh.
  - **Advanced Path Editing**: `Simplify Path`, `Join Selected Paths` (`Ctrl+J`), `Average Anchor Points`, `Reverse Path Direction`, `Close Path`, `Open Path`, `Toggle Smooth/Corner`, `Insert/Delete Anchor`.
- **Brush Engine & Variable Stroke (`src/vector/brushEngine.ts` & `src/vector/variableStroke.ts`)**:
  - 5 tipe kuas vektor: **Basic**, **Calligraphy** (proyeksi mata pena elips bersudut), **Art Brush** (pita meruncing organik), **Pattern Brush** (`chevron`, `diamond`, `dots`, `dash`), dan **Scatter Brush** deterministik berbasis *seed*, lengkap dengan penyimpanan preset kustom (`localStorage`).
  - **Width Tool (`Shift+W`)**: Tambah, geser simetris/asimetris (`Alt+Seret`), dan hapus titik ketebalan pada path dengan 6 preset bawaan + simpan profil kustom, serta rendering akurat di Kanvas, `.SVG`, `.PDF`, dan `.AI`.
- **Live Paint Engine (`src/vector/livePaint.ts`)**:
  - Mengubah 2+ objek bertumpuk menjadi *Live Paint Group* berdasar region planar, pewarnaan independen per area, dan *Expand Live Paint* kembali ke path vektor biasa.
- **Distortion, Envelope & Liquify Engine (`src/vector/distortion.ts`)**:
  - **Free Transform (`E`)**: Pemetaan homografi kuadrilateral (*Free Distort*, *Perspective* simetris, *Shear*) lengkap dengan preset 1-klik.
  - **Envelope Distortion**: 8 preset Warp (`Arc`, `Arch`, `Bulge`, `Flag`, `Wave`, `Fish`, `Rise`, `Inflate`) dengan slider *Bend* & *H/V Distort*, kisi *Envelope Mesh* `rows×cols` yang dapat diseret di kanvas, serta *Expand Envelope* & *Release Envelope*.
  - **Liquify Brush (`Shift+R`)**: 7 mode kuas (`Warp`, `Twirl`, `Pucker`, `Bloat`, `Scallop`, `Crystallize`, `Wrinkle`) dengan subdivisi segmen adaptif dan Undo atomik.
- **Gradient Mesh Engine (`src/vector/gradientMesh.ts`)**:
  - Membuat jaringan kisi warna 2D `2×2` hingga `6×6` di dalam kontur objek apa saja (`<clipPath>` di Kanvas & SVG, `W n` di PDF/AI), mendukung drag posisi node, warna & opasitas per node, serta *Expand Mesh* ke path vektor.
- **Live Blend Engine (`src/vector/blend.ts`)**:
  - Mendukung `Specified Steps`, `Specified Distance`, `Smooth Color`, pembalikan arah (`Reverse Spine`), dan pelepasan blend (`Release Blend`).
  - **Live Recomputation**: Menggeser, mengubah ukuran, atau mengganti warna objek awal/akhir secara otomatis memperbarui seluruh langkah blend di antaranya secara real-time dan sinkron dengan Undo/Redo.
- **Clipping Mask (`Ctrl+7` / `Ctrl+Alt+7`)**:
  - Bentuk paling atas menjadi mask pemotong (`isClipMask`, `clipGroupId`) untuk objek-objek terpilih di bawahnya, lengkap dengan `<clipPath>` saat diekspor ke SVG.
- **Offset Path**:
  - Memperbesar atau memperkecil contour objek vektor (`createOffsetPath`) secara simetris (positif/negatif px).
- **Multi-Stop Gradient & Blend Mode**:
  - Dukungan gradien **Solid**, **Linear**, dan **Radial** dengan banyak *color stop* (`stops[]` bisa ditambah/dihapus/diatur `%`-nya + balik arah + atur sudut).
  - **Blend Mode**: `normal`, `multiply`, `screen`, `overlay`, `darken`, `lighten`.
- **Efek Tampilan (`effects`)**:
  - **Drop Shadow** (`dx`, `dy`, `blur`, `color`, `opacity`) dan **Gaussian Blur** (`blur`) via SVG `<filter>`.
- **Tipografi Profesional (`src/vector/typography.ts` & `src/vector/glyphOutlines.ts`)**:
  - **4 Mode Teks**: *Point Type* (`T`), *Area Type* (frame pembungkus otomatis), *Type on Path* (`Shift+T` mengikuti kurva Bezier, oval, atau poligon), dan *Vertical Text*.
  - **Character & Paragraph Panel**: Font Family + **Live Font Preview** dropdown & **Manajemen Font** (Google Fonts / font kustom tersimpan di `localStorage`), ukuran font, ketebalan (`400–800`), *Italic*, *Underline*, *Strikethrough*, *Tracking*, *Kerning*, *Leading*, *Horizontal/Vertical Scale (%)*, *Baseline Shift*, OpenType (`ALL CAPS`, `lowercase`, `Small Caps`, `Tabular 0–9`), perataan `Left / Center / Right / Justify`, *Paragraph Spacing*, dan *First Line Indent*.
  - **Convert Text to Outlines (`Ctrl+Shift+O`)**: Mengonversi teks Point, Area, Vertikal, maupun Type on Path menjadi path Bezier kurva sejati dengan lubang huruf (*compound holes*) serta garis dekorasi.
  - **Cari & Ganti Teks (`Ctrl+F`)**: Modal pencarian lintas dokumen atau objek terpilih dengan opsi *Match Case*, *Whole Word*, *Temukan Berikutnya*, dan *Ganti Semua*.
- **Stroke Styling**:
  - Ketebalan stroke, pola garis (`Solid`, `Dashed`, `Dotted`), ujung garis (`butt`, `round`, `square`), dan sambungan sudut (`miter`, `round`, `bevel`).

---

## 3. Kanvas, Artboard, Layer & Presisi

- **Multi-Artboard Workspace**:
  - Tambah, pilih, ubah nama, geser posisi (`X`, `Y`), ubah ukuran/latar belakang, hapus artboard, dan dropdown switcher di bar bawah.
  - Preset ukuran cepat: Poster `900×640`, IG `1080×1080`, A4 `595×842`, HD `1280×720`, plus tombol Tukar `W/H`.
- **Penggaris & Ruler Guides**:
  - Penggaris atas & kiri (`Top/Left Rulers`); seret langsung dari penggaris untuk menurunkan **Cyan Guide** horizontal/vertikal ke kanvas.
  - Drag guide untuk menggeser, double-click untuk menghapus, atau atur lewat menu **Tampilan** (`Tampilkan Guides Ctrl+;`, `Kunci Guides`, `Hapus Semua Guides`).
- **Smart Guides, Grid & Snap**:
  - Penyelarasan magnetis otomatis ke tepi/tengah objek lain, pusat artboard, grid kanvas, Ruler Guides, **Snap to Pixel** (bulatkan ke kisi piksel penuh), dan **Snap to Point** (indikator *anchor snap* cyan).
- **Mode Outline, Pixel Preview, Mode Presentasi & Kustomisasi Workspace**:
  - Beralih antara pratinjau vektor, wireframe (**Outline**), **Pixel Preview** (`Ctrl+Alt+P`, anti-alias kisi piksel), serta **Mode Presentasi** (`Shift+F` layar penuh kanvas tanpa panel).
  - Toolbar kiri dapat dikustomisasi (tampilkan/sembunyikan tool), tab panel **Inspector** dapat diatur ulang urutannya (drag-and-drop / tombol kiri-kanan) serta bagian-bagiannya bisa dilipat (*collapsible*), dan mendukung multi-dokumen tab.
- **Susunan, Presisi Tata Letak & Transformasi (`src/vector/precisionTools.ts`)**:
  - Tambah layer, ganti nama (klik ganda), sembunyikan/tampilkan, kunci/buka kunci, serta daftar objek di tiap layer (lengkap dengan badge `Mask ·`, `Clip ·`, `Grup ·`).
  - Susunan 4 tingkat (`Paling Depan`, `Majukan +1`, `Mundurkan -1`, `Paling Belakang`), `Group` / `Ungroup`, `Flip Horizontal / Vertical`, `Konversi ke Path Bezier`, serta Perataan (`Align`) dengan opsi **Ke Artboard** atau **Ke Seleksi**.
  - **Distribusi Objek & Jarak (`Distribute`)**: 8 mode distribusi (kiri/tengah/kanan/atas/tengah-V/bawah, jarak sama horizontal/vertikal) lengkap dengan input jarak tetap (*fixed spacing px*).
  - **Transform Each (`Ctrl+Alt+Shift+D`)**: Transformasi skala, geser, rotasi, pantul (*reflect*), variasi acak (*Randomize*), dan duplikasi (*Copy*) secara mandiri di pusat masing-masing objek terpilih.
  - **Power Duplicate (`Ctrl+D`)**: Mengulang delta posisi, skala, dan rotasi dari transformasi terakhir secara berantai saat menggandakan objek.
  - **Kontur Konsentris**: Generator 1–12 lapis kontur keluar/dalam ala CorelDRAW lengkap dengan interpolasi warna akhir.
- **Swatches, Spot Color & Manajemen Warna ICC (`src/vector/colorManagement.ts`)**:
  - Konversi kalibrasi **sRGB ↔ CIE XYZ (Bradford D65↔D50) ↔ CIE Lab ↔ CMYK** dengan profil ICC (`Coated FOGRA39`, `SWOP v2`, `Uncoated FOGRA29`, `Japan Color 2001`, `sRGB`), upload file `.icc`/`.icm` kustom, *Rendering Intent*, peringatan **Out-of-Gamut**, dan **Soft Proofing** (`Ctrl+Alt+Y`).
  - **Model Warna Lengkap**: Slider **CMYK**, **RGB**, **HSB**, **Grayscale**, Hex, plus opsi **Overprint Fill / Overprint Stroke** dengan simulasi *Overprint Preview*.
  - **Global Colors & Spot Colors**: *Global Swatch* tersinkron real-time ke seluruh objek terkait dengan pengaturan *Tint %*, ditambah tinta khusus (*Spot Studio Magenta/Cyan*, *Metallic Gold/Silver*, *CutContour*, *Spot UV Varnish*) serta **Color Harmony Generator** (6 skema harmoni) dan ekspor/impor palet **`.ASE`** / **`.JSON`**.
- **Sistem Produksi Cetak & Preflight (`src/vector/prepress.ts`)**:
  - **Setup Cetak & Unit**: Dukungan penuh unit `px`, `mm`, `cm`, `in`, `pt`, `pica` pada ruler & kanvas, preset ukuran cetak (`A3/A4/A5/A6`, `F4/Folio`, `Spanduk`, `X-Banner`), serta overlay visual **Bleed Box**, **Safe Area**, **Crop Marks**, **Registration Marks**, dan **Color Bars**.
  - **Separations Preview**: Isolasi pelat tinta C, M, Y, K, dan Spot untuk inspeksi cetak per pelat.
  - **Preflight Checker**: Pemeriksaan otomatis teks belum di-outline, bleed < 3 mm, objek di luar trim, warna *out-of-gamut*, kepadatan tinta (`TAC > 295%`), transparansi, efek raster, dan garis *hairline* lengkap dengan perbaikan 1-klik.

---

## 4. Buka File & Ekspor (Kompatibilitas Illustrator)

- **Import / Buka File (`src/vector/fileParsers.ts`)**:
  - `.AI` (PDF-stream terkompresi `FlateDecode` via `fflate`, maupun legacy PostScript + payload VektorAI lossless).
  - `.SVG`, `.EPS`, `.PDF`, `.PSD` (pembaca biner `8BPS` RGB 8-bit berlapis maupun komposit ke gambar tersemat), `.CDR` (unpacking kontainer ZIP CorelDRAW berisi `.svg`/pratinjau serta pesan jujur untuk biner proprietary RIFF), `.DXF` (AutoCAD R12+), `.PLT` (HPGL Cutting Plotter `SP1`/`SP2`), dan `.JSON` skema v2 (*drag-and-drop* ke kanvas atau lewat modal Buka File).
  - Tersedia 3 file contoh bawaan untuk uji coba langsung.
- **Ekspor (`src/vector/fileExporters.ts`)**:
  - **`.AI`**: Format PDF-kompatibel dengan layer, kurva Bezier, teks, opsi `/TrimBox`, `/BleedBox`, *Overprint* (`/GSop`), dan tanda cetak.
  - **`.EPS`**: Eksportir **PostScript Level 2 (`EPSF-3.0`)** sejati dengan `%%BoundingBox`, `%%HiResBoundingBox`, `%AI5_BeginLayer`, kurva Bezier, dash/cap/join, dan teks.
  - **`.SVG`**: Standar vektor dengan `<defs>` gradien, `<filter>` efek, `<clipPath>`, `fill-rule` (`evenodd`/`nonzero`), `<tspan>`, dan `<g id="PrintMarks">` opsional.
  - **`.PDF` & `.PDF/X`**: PDF 1.4 vektor multi-halaman maupun **PDF/X-1a:2001** & **PDF/X-4** dengan *ICC OutputIntent*, `/TrimBox`, `/BleedBox`, dan *Mode Siap Cetak*.
  - **`.DXF` & `.PLT`**: Ekspor AutoCAD **`.dxf`** R12 POLYLINE untuk CNC/Laser, serta **`.plt`** HPGL (`40 unit/mm`, `SP1` CutContour, `SP2` Crease, opsi *CutContour-only*) untuk mesin plotter Roland/Mimaki/Graphtec.
  - **`.PNG`, `.JPG`, & `.TIFF`**: Raster resolusi tinggi (`1x`, `2x`, `3x`) termasuk encoder **TIFF 32-bit RGBA** tanpa kompresi.
  - **`.vektor.json`**: Simpan proyek mentah skema v2; tersimpan otomatis (*autosave*) ke **IndexedDB** (`vektorai_studio_db`) beserta snapshot pemulihan 12 versi dan *crash-guard*.

---

## 5. Daftar Pintasan Keyboard (Shortcuts)

- **File & Edit**: `Ctrl+N` (Baru), `Ctrl+O` (Buka), `Ctrl+E` (Ekspor), `Ctrl+F` (Cari & Ganti Teks), `Ctrl+Z` (Undo), `Ctrl+Y` / `Ctrl+Shift+Z` (Redo), `Ctrl+X/C/V` (Cut/Copy/Paste), `Ctrl+Shift+V` (Paste in Place), `Ctrl+D` (Duplikat / Power Duplicate), `Ctrl+A` (Pilih Semua), `Ctrl+Shift+A` (Batal Pilih), `Del/Backspace` (Hapus), Panah (`+Shift` 10px) geser objek.
- **Tool Lanjutan**: `Shift+M` (Shape Builder), `K` (Knife), `Shift+E` (Eraser), `B` (Brush Tool), `Shift+W` (Width Tool), `Shift+L` (Live Paint Tool), `W` (Blend Tool), `E` (Free Transform), `Shift+R` (Liquify), `Shift+U` (Gradient Mesh), `Shift+T` (Type on Path), `Shift+D` (Measure & Dimension).
- **Objek, Path, Teks & Susunan**: `Ctrl+G` (Group), `Ctrl+Shift+G` (Ungroup), `Ctrl+Alt+Shift+D` (Transform Each), `Ctrl+8` (Make Compound Path), `Ctrl+Alt+8` (Release Compound Path), `Ctrl+Shift+O` (Convert Text to Outlines), `Ctrl+Alt+B` (Make Live Blend), `Ctrl+J` (Join Selected Paths), `Ctrl+7` (Buat Clipping Mask), `Ctrl+Alt+7` (Lepas Clipping Mask), `Ctrl+Shift+]` / `Ctrl+]` / `Ctrl+[` / `Ctrl+Shift+[` (Susunan Z-order), `Ctrl+2` / `Ctrl+Alt+2` (Kunci / Buka Kunci).
- **Tampilan & Warna**: `Ctrl+0` (Sesuaikan Layar), `Ctrl+;` (Tampilkan/Sembunyikan Guides), `Ctrl+Alt+Y` (Toggle Soft Proofing ICC), `X` (Tukar Fill/Stroke), `D` (Reset Hitam/Putih), `/` (Hapus Warna Aktif).

---

## 6. Peta Modul Kode (`src/`)

- `src/App.tsx`: State multi-dokumen, undo/redo history (hingga 50 langkah), keyboard shortcuts, live blend recomputation, preset Brush & Width Profile kustom, orkestrasi TopBar/ControlBar/ToolRail/Canvas/Inspector.
- `src/vector/types.ts`: Definisi seluruh tipe data (`VectorDocument`, `VectorObject`, `StrokeWidthPoint`, `BrushPreset`, `BrushStrokeMeta`, `LivePaintMeta`, `BlendMeta`, `EnvelopeDistortConfig`, `GradientMeshData`, `ArtboardItem`, `RulerGuide`, `EffectsConfig`, `GradientFill`, dll).
- `src/vector/geometry.ts`: Konversi objek ke Bezier, bounding box, transformasi, flip, align, arrange Z-order, `splitPathAtSegment`, `createOffsetPath`, serta path editing (`simplifyPath`, `joinSelectedPaths`, `averageAnchorPoints`, `reversePathDirection`, `closePath`, `openPath`).
- `src/vector/pathfinder.ts`: Operasi boolean (`polygon-clipping`), pelubangan compound path, penyederhanaan kurva pensil, dan kalkulasi Smart Guides.
- `src/vector/boolean.ts`: Engine Compound Path (`makeCompoundPath`, `releaseCompoundPath`), `outlineStroke`, `expandAppearance`, `knifeSliceObjects`, dan `eraseWithBrushStroke`.
- `src/vector/shapeBuilder.ts`: Dekomposisi region planar & aksi `merge` / `erase` untuk Shape Builder Tool.
- `src/vector/blend.ts`: Mesin Live Blend (`createBlendGroup`, `recomputeBlends`, `updateBlendOptions`, `reverseBlendSpine`, `releaseBlendGroup`).
- `src/vector/variableStroke.ts`: Engine Variable Stroke & Width Tool (`buildVariableWidthOutline`, `evaluateWidthAtT`, `upsertWidthPoint`, `removeWidthPoint`, `WIDTH_PROFILE_PRESETS`).
- `src/vector/brushEngine.ts`: Mesin Brush Vektor 5 tipe (`Basic`, `Calligraphy`, `Art`, `Pattern`, `Scatter`) dan preset bawaan.
- `src/vector/livePaint.ts`: Engine Live Paint Group (`buildLivePaintGroup`, `hitTestLivePaintFace`, `paintLivePaintFace`, `expandLivePaintGroup`).
- `src/vector/distortion.ts`: Engine Free Transform homografi kuadrilateral, Envelope Warp (8 preset) & Mesh Lattice, serta 7 mode Liquify Brush.
- `src/vector/gradientMesh.ts`: Engine Gradient Mesh (`createGradientMeshFromObject`, `updateMeshNode`, `generateGradientMeshPatches`, `expandGradientMeshToPaths`).
- `src/vector/typography.ts` & `src/vector/glyphOutlines.ts`: Mesin tipografi profesional (Area wrap, Type on Path glyph placement, OpenType case, Convert Text to Outlines dengan compound holes, dan Find & Replace).
- `src/vector/fileParsers.ts` & `src/vector/fileExporters.ts`: Mesin baca & tulis `.AI`, `.SVG`, `.EPS`, `.PDF`, `.PDF/X`, `.DXF`, `.PLT`, `.PNG/.JPG/.TIFF`, dan `.JSON`.
- `src/vector/colorManagement.ts` & `src/vector/prepress.ts`: Engine manajemen warna ICC Lab/CMYK beserta LUT parser `mft1`/`mft2`/`mAB `, `.icc`/`.icm` & `.ase`, Global/Spot swatches (`CutContour`), Color Harmony, Separations, unit cetak, & Preflight Checker.
- `src/vector/assets.ts`, `src/vector/imageTrace.ts`, & `src/vector/documentSerializer.ts`: Pustaka Symbol/Pattern/Graphic Style, bitmap-to-vector Image Trace, & migrator skema v2.
- `src/vector/spatialIndex.ts`, `src/vector/workspaceStorage.ts`, `src/vector/vectorWorker.ts`, `src/vector/workerClient.ts`, & `src/vector/workerHandler.ts`: Quadtree spatial indexing, Viewport Culling, IndexedDB autosave + snapshot recovery, & WebWorker background pipeline.
- `src/vector/printSign.ts`, `src/vector/barcodeQr.ts`, `src/vector/pluginApi.ts`, & `src/vector/precisionTools.ts`: CutContour Spot Overprint, Step-and-Repeat & Auto-Nesting 2D bin-packing, 4 template Die-Line kemasan parametrik, generator Barcode (`Code 128B` / `EAN-13`) & QR Code (`ISO/IEC 18004` Reed-Solomon) vektor murni, Plugin API + Katalog Ekstensi, serta Presisi Tata Letak (**Distribute**, **Transform Each**, **Power Duplicate**, **Kontur Konsentris**, & **CAD Dimension Callouts**).
- `src/vector/firebaseClient.ts`, `src/vector/cloudWorkspace.ts`, `src/vector/collabSync.ts`, `src/vector/collabClient.ts`, & `server.ts`: Autentikasi Google Firebase, Cloud Sync & Backup Riwayat Versi Firestore, Pustaka Aset Cloud Bersama, serta server Express + WebSocket (`/ws/collab`) untuk kolaborasi live & kursor multi-pengguna.
- `src/vector/samples.ts`: Dokumen pemula (*Poster Geometris Nusantara*) & sampel file uji.
- `src/vector/vector.test.ts` & `firestore.rules.test.ts`: Unit test (`node:test`) menyeluruh untuk seluruh modul vektor & aturan keamanan Firestore.
- `src/components/`: `TopBar.tsx`, `ControlBar.tsx`, `ToolRail.tsx`, `ArtboardCanvas.tsx`, `InspectorPanel.tsx`, `FileModals.tsx`, `TypeModals.tsx`, `PrepressModals.tsx`, `AssetsTraceModal.tsx`, `WorkspaceModals.tsx`, `RecoveryPerformanceModal.tsx`, `PrintSignPluginModals.tsx`, `CloudCollabModal.tsx`, `TransformEachModal.tsx`, dan `ErrorBoundary.tsx`.

---

## 7. Ringkasan Status Implementasi (Fase 0–11 Selesai 100%)

Seluruh **Fase 0 hingga Fase 11** telah selesai diimplementasikan dan terverifikasi unit test (`node:test`), kompilasi `vite build`, `tsc --noEmit`, dan audit ESLint aturan Firestore:
1. **Fase 0–5**: Audit fondasi, Mesin Vektor Inti, Artistic Tools (`Width`/`Brush`/`Live Paint`), Distortion & Gradient Mesh, Tipografi Profesional, serta Color Management & Prepress Print.
2. **Fase 6**: Asset Library (`Symbol`/`Graphic Style`/`Pattern Maker`), Image Trace, Skema Dokumen v2, ekspor `.EPS` PostScript Level 2, serta impor `.PSD` layer (`8BPS`) dan `.CDR` (kontainer ZIP/SVG).
3. **Fase 7**: UI/UX Top Menu 9 Kategori, Command Search (`Ctrl+K`), Workspace Presets, Dark/Light Theme, **Group Selection (`Shift+A`)**, **Rounded Rectangle (`Shift+N`)**, **Pixel Preview**, **Snap to Pixel / Snap to Point**, **Mode Presentasi (`Shift+F`)**, **Custom Toolbar**, Panel Inspector **Reorderable & Collapsible**, serta ekspor `.PDF/X`, `.DXF`, `.JPG`, & `.TIFF`.
4. **Fase 8**: Quadtree Spatial Indexing, Viewport Culling, IndexedDB Snapshot/Crash Recovery, History Depth, & WebWorker compute (termasuk worker `.eps`).
5. **Fase 9 (Platform, Cloud Sync & Kolaborasi Live)**: Autentikasi Google & **Cloud Sync** Firestore (`cloudProjects`), **Version History Backup Cloud** (`/versions`), **Pustaka Aset Cloud Bersama** (`sharedAssets`), **Kolaborasi Live Multi-Pengguna Real-Time** via WebSocket (`server.ts` `/ws/collab` + kursor & seleksi live di kanvas), **Plugin API Sandbox + Katalog Ekstensi**, serta fitur **Print & Sign** (`CutContour`, Step-and-Repeat & Auto-Nesting, 4 Template Die-Line Kemasan, ICC LUT `A2B0`/`B2A0`).
6. **Fase 10**: Ekspor & Impor Plotter HPGL `.PLT`, Generator Barcode (`Code 128B`/`EAN-13`) & QR Code (`ISO/IEC 18004`) Vektor Murni, Audit Overprint `CutContour` di Preflight, & Sinkronisasi Dokumentasi.
7. **Fase 11 (Presisi Tata Letak, Transform Each, Power Duplicate & Dimensi CAD)**: 8 mode **Distribusi Objek** + jarak tetap (`px`), dialog **Transform Each (`Ctrl+Alt+Shift+D`)** dengan Randomize & Copy, **Power Duplicate (`Ctrl+D`)** berantai, generator **Kontur Konsentris** multi-langkah dengan gradasi warna, serta **Measure & Dimension Tool (`Shift+D`)** beserta pembuatan objek Garis Dimensi CAD permanen.
