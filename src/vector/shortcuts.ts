export type ShortcutScope = 'tools' | 'menu';

export type ShortcutCategory =
  | 'Tools'
  | 'Color & Mode'
  | 'File'
  | 'Edit'
  | 'Object'
  | 'Type'
  | 'Select'
  | 'Effect'
  | 'View'
  | 'Window'
  | 'Help';

export type ShortcutPresetId = 'illustrator_cc' | 'vecta_classic';

export type ShortcutActionId =
  // 50 Vector Tools
  | 'tool_select'
  | 'tool_direct'
  | 'tool_groupSelect'
  | 'tool_magicWand'
  | 'tool_lasso'
  | 'tool_pen'
  | 'tool_addAnchor'
  | 'tool_deleteAnchor'
  | 'tool_anchorPoint'
  | 'tool_curvature'
  | 'tool_text'
  | 'tool_areaType'
  | 'tool_typeOnPath'
  | 'tool_verticalType'
  | 'tool_line'
  | 'tool_arc'
  | 'tool_spiral'
  | 'tool_rectGrid'
  | 'tool_polarGrid'
  | 'tool_rect'
  | 'tool_roundedRect'
  | 'tool_ellipse'
  | 'tool_polygon'
  | 'tool_star'
  | 'tool_brush'
  | 'tool_blobBrush'
  | 'tool_pencil'
  | 'tool_smooth'
  | 'tool_eraser'
  | 'tool_scissors'
  | 'tool_knife'
  | 'tool_rotate'
  | 'tool_reflect'
  | 'tool_scaleTool'
  | 'tool_shear'
  | 'tool_freeTransform'
  | 'tool_liquify'
  | 'tool_width'
  | 'tool_shapeBuilder'
  | 'tool_livePaint'
  | 'tool_gradient'
  | 'tool_gradientMesh'
  | 'tool_eyedropper'
  | 'tool_measure'
  | 'tool_blend'
  | 'tool_symbolSprayer'
  | 'tool_artboard'
  | 'tool_hand'
  | 'tool_rotateView'
  | 'tool_zoom'
  // Tool Rail Color & Mode Actions
  | 'tool_toggleFillStroke'
  | 'tool_swapFillStroke'
  | 'tool_defaultColors'
  | 'tool_applySolid'
  | 'tool_applyGradient'
  | 'tool_clearColor'
  | 'tool_drawMode'
  | 'tool_screenMode'
  // File Menu
  | 'cmd_file_new'
  | 'cmd_file_newTemplate'
  | 'cmd_file_open'
  | 'cmd_file_close'
  | 'cmd_file_save'
  | 'cmd_file_saveAs'
  | 'cmd_file_saveCopy'
  | 'cmd_file_revert'
  | 'cmd_file_place'
  | 'cmd_file_export'
  | 'cmd_file_exportScreens'
  | 'cmd_file_package'
  | 'cmd_file_docSetup'
  | 'cmd_file_fileInfo'
  | 'cmd_file_print'
  // Edit Menu
  | 'cmd_edit_undo'
  | 'cmd_edit_redo'
  | 'cmd_edit_cut'
  | 'cmd_edit_copy'
  | 'cmd_edit_paste'
  | 'cmd_edit_pasteFront'
  | 'cmd_edit_pasteBack'
  | 'cmd_edit_pastePlace'
  | 'cmd_edit_duplicate'
  | 'cmd_edit_clear'
  | 'cmd_edit_findReplace'
  | 'cmd_edit_colorSettings'
  | 'cmd_edit_keyboardShortcuts'
  | 'cmd_edit_preferences'
  // Object Menu
  | 'cmd_object_move'
  | 'cmd_object_transformEach'
  | 'cmd_object_bringFront'
  | 'cmd_object_bringForward'
  | 'cmd_object_sendBackward'
  | 'cmd_object_sendBack'
  | 'cmd_object_group'
  | 'cmd_object_ungroup'
  | 'cmd_object_lock'
  | 'cmd_object_unlockAll'
  | 'cmd_object_hide'
  | 'cmd_object_showAll'
  | 'cmd_object_join'
  | 'cmd_object_average'
  | 'cmd_object_offsetPath'
  | 'cmd_object_blendMake'
  | 'cmd_object_clipMask'
  | 'cmd_object_releaseClipMask'
  | 'cmd_object_compoundMake'
  | 'cmd_object_compoundRelease'
  // Type Menu
  | 'cmd_type_createOutlines'
  | 'cmd_type_character'
  | 'cmd_type_glyphs'
  // Select Menu
  | 'cmd_select_all'
  | 'cmd_select_deselect'
  | 'cmd_select_inverse'
  | 'cmd_select_allText'
  // Effect Menu
  | 'cmd_effect_applyLast'
  | 'cmd_effect_lastDialog'
  // View Menu
  | 'cmd_view_outline'
  | 'cmd_view_overprint'
  | 'cmd_view_pixelPreview'
  | 'cmd_view_presentation'
  | 'cmd_view_zoomIn'
  | 'cmd_view_zoomOut'
  | 'cmd_view_fitArtboard'
  | 'cmd_view_actualSize'
  | 'cmd_view_smartGuides'
  | 'cmd_view_rulers'
  | 'cmd_view_guides'
  | 'cmd_view_lockGuides'
  | 'cmd_view_grid'
  | 'cmd_view_snapGrid'
  | 'cmd_view_snapPoint'
  // Window Menu
  | 'cmd_window_brushes'
  | 'cmd_window_graphicStyles'
  | 'cmd_window_color'
  | 'cmd_window_appearance'
  | 'cmd_window_colorGuide'
  | 'cmd_window_layers'
  | 'cmd_window_align'
  | 'cmd_window_info'
  | 'cmd_window_transform'
  | 'cmd_window_gradient'
  | 'cmd_window_pathfinder'
  | 'cmd_window_stroke'
  | 'cmd_window_symbols'
  // Help / Studio
  | 'cmd_help_search';

export interface ShortcutEntry {
  id: ShortcutActionId;
  label: string;
  combo: string;
  scope: ShortcutScope;
  category: ShortcutCategory;
  description?: string;
}

export type ShortcutMap = Record<ShortcutActionId, string>;

export const SHORTCUT_CATEGORIES: ShortcutCategory[] = [
  'Tools',
  'Color & Mode',
  'File',
  'Edit',
  'Object',
  'Type',
  'Select',
  'Effect',
  'View',
  'Window',
  'Help',
];

export const DEFAULT_SHORTCUTS: ShortcutEntry[] = [
  // =========================================================================
  // TOOLS (Adobe Illustrator CC Defaults)
  // =========================================================================
  { id: 'tool_select', label: 'Selection Tool', combo: 'V', scope: 'tools', category: 'Tools' },
  { id: 'tool_direct', label: 'Direct Selection Tool', combo: 'A', scope: 'tools', category: 'Tools' },
  { id: 'tool_groupSelect', label: 'Group Selection Tool', combo: 'Shift+A', scope: 'tools', category: 'Tools' },
  { id: 'tool_magicWand', label: 'Magic Wand Tool', combo: 'Y', scope: 'tools', category: 'Tools' },
  { id: 'tool_lasso', label: 'Lasso Tool', combo: 'Q', scope: 'tools', category: 'Tools' },
  { id: 'tool_pen', label: 'Pen Tool', combo: 'P', scope: 'tools', category: 'Tools' },
  { id: 'tool_addAnchor', label: 'Add Anchor Point Tool', combo: '=', scope: 'tools', category: 'Tools', description: 'Juga mendukung tombol +' },
  { id: 'tool_deleteAnchor', label: 'Delete Anchor Point Tool', combo: '-', scope: 'tools', category: 'Tools' },
  { id: 'tool_anchorPoint', label: 'Anchor Point Tool', combo: 'Shift+C', scope: 'tools', category: 'Tools' },
  { id: 'tool_curvature', label: 'Curvature Tool', combo: 'Shift+~', scope: 'tools', category: 'Tools' },
  { id: 'tool_text', label: 'Type Tool', combo: 'T', scope: 'tools', category: 'Tools' },
  { id: 'tool_areaType', label: 'Area Type Tool', combo: '', scope: 'tools', category: 'Tools' },
  { id: 'tool_typeOnPath', label: 'Type on a Path Tool', combo: 'Shift+T', scope: 'tools', category: 'Tools' },
  { id: 'tool_verticalType', label: 'Vertical Type Tool', combo: 'Shift+I', scope: 'tools', category: 'Tools' },
  { id: 'tool_line', label: 'Line Segment Tool', combo: '\\', scope: 'tools', category: 'Tools' },
  { id: 'tool_arc', label: 'Arc Tool', combo: 'Shift+J', scope: 'tools', category: 'Tools' },
  { id: 'tool_spiral', label: 'Spiral Tool', combo: 'Shift+P', scope: 'tools', category: 'Tools' },
  { id: 'tool_rectGrid', label: 'Rectangular Grid Tool', combo: 'Shift+G', scope: 'tools', category: 'Tools' },
  { id: 'tool_polarGrid', label: 'Polar Grid Tool', combo: 'Shift+Y', scope: 'tools', category: 'Tools' },
  { id: 'tool_rect', label: 'Rectangle Tool', combo: 'M', scope: 'tools', category: 'Tools' },
  { id: 'tool_roundedRect', label: 'Rounded Rectangle Tool', combo: 'Shift+N', scope: 'tools', category: 'Tools' },
  { id: 'tool_ellipse', label: 'Ellipse Tool', combo: 'L', scope: 'tools', category: 'Tools' },
  { id: 'tool_polygon', label: 'Polygon Tool', combo: '', scope: 'tools', category: 'Tools' },
  { id: 'tool_star', label: 'Star Tool', combo: '', scope: 'tools', category: 'Tools' },
  { id: 'tool_brush', label: 'Paintbrush Tool', combo: 'B', scope: 'tools', category: 'Tools' },
  { id: 'tool_blobBrush', label: 'Blob Brush Tool', combo: 'Shift+B', scope: 'tools', category: 'Tools' },
  { id: 'tool_pencil', label: 'Pencil Tool', combo: 'N', scope: 'tools', category: 'Tools' },
  { id: 'tool_smooth', label: 'Smooth Tool', combo: 'Shift+V', scope: 'tools', category: 'Tools' },
  { id: 'tool_eraser', label: 'Eraser Tool', combo: 'Shift+E', scope: 'tools', category: 'Tools' },
  { id: 'tool_scissors', label: 'Scissors Tool', combo: 'C', scope: 'tools', category: 'Tools' },
  { id: 'tool_knife', label: 'Knife Tool', combo: '', scope: 'tools', category: 'Tools' },
  { id: 'tool_rotate', label: 'Rotate Tool', combo: 'R', scope: 'tools', category: 'Tools' },
  { id: 'tool_reflect', label: 'Reflect Tool', combo: 'O', scope: 'tools', category: 'Tools' },
  { id: 'tool_scaleTool', label: 'Scale Tool', combo: 'S', scope: 'tools', category: 'Tools' },
  { id: 'tool_shear', label: 'Shear Tool', combo: 'Shift+Q', scope: 'tools', category: 'Tools' },
  { id: 'tool_freeTransform', label: 'Free Transform Tool', combo: 'E', scope: 'tools', category: 'Tools' },
  { id: 'tool_liquify', label: 'Warp / Liquify Tool', combo: 'Shift+R', scope: 'tools', category: 'Tools' },
  { id: 'tool_width', label: 'Width Tool', combo: 'Shift+W', scope: 'tools', category: 'Tools' },
  { id: 'tool_shapeBuilder', label: 'Shape Builder Tool', combo: 'Shift+M', scope: 'tools', category: 'Tools' },
  { id: 'tool_livePaint', label: 'Live Paint Bucket', combo: 'K', scope: 'tools', category: 'Tools' },
  { id: 'tool_gradient', label: 'Gradient Tool', combo: 'G', scope: 'tools', category: 'Tools' },
  { id: 'tool_gradientMesh', label: 'Mesh Tool (Gradient Mesh)', combo: 'U', scope: 'tools', category: 'Tools' },
  { id: 'tool_eyedropper', label: 'Eyedropper Tool', combo: 'I', scope: 'tools', category: 'Tools' },
  { id: 'tool_measure', label: 'Measure Tool', combo: '', scope: 'tools', category: 'Tools' },
  { id: 'tool_blend', label: 'Blend Tool', combo: 'W', scope: 'tools', category: 'Tools' },
  { id: 'tool_symbolSprayer', label: 'Symbol Sprayer Tool', combo: 'Shift+S', scope: 'tools', category: 'Tools' },
  { id: 'tool_artboard', label: 'Artboard Tool', combo: 'Shift+O', scope: 'tools', category: 'Tools' },
  { id: 'tool_hand', label: 'Hand Tool', combo: 'H', scope: 'tools', category: 'Tools' },
  { id: 'tool_rotateView', label: 'Rotate View Tool', combo: 'Shift+H', scope: 'tools', category: 'Tools' },
  { id: 'tool_zoom', label: 'Zoom Tool', combo: 'Z', scope: 'tools', category: 'Tools' },

  // =========================================================================
  // COLOR & DRAW MODE (Illustrator Tools Footer)
  // =========================================================================
  { id: 'tool_toggleFillStroke', label: 'Toggle Fill and Stroke', combo: 'X', scope: 'tools', category: 'Color & Mode' },
  { id: 'tool_swapFillStroke', label: 'Swap Fill and Stroke', combo: 'Shift+X', scope: 'tools', category: 'Color & Mode' },
  { id: 'tool_defaultColors', label: 'Default Fill and Stroke (White/Black)', combo: 'D', scope: 'tools', category: 'Color & Mode' },
  { id: 'tool_applySolid', label: 'Apply Solid Color', combo: ',', scope: 'tools', category: 'Color & Mode' },
  { id: 'tool_applyGradient', label: 'Apply Gradient', combo: '.', scope: 'tools', category: 'Color & Mode' },
  { id: 'tool_clearColor', label: 'Apply None (Clear Fill/Stroke)', combo: '/', scope: 'tools', category: 'Color & Mode' },
  { id: 'tool_drawMode', label: 'Switch Drawing Mode (Normal / Behind / Inside)', combo: 'Shift+D', scope: 'tools', category: 'Color & Mode' },
  { id: 'tool_screenMode', label: 'Change Screen Mode', combo: 'F', scope: 'tools', category: 'Color & Mode' },

  // =========================================================================
  // MENU COMMANDS — FILE
  // =========================================================================
  { id: 'cmd_file_new', label: 'File > New...', combo: 'Ctrl+N', scope: 'menu', category: 'File' },
  { id: 'cmd_file_newTemplate', label: 'File > New from Template...', combo: 'Shift+Ctrl+N', scope: 'menu', category: 'File' },
  { id: 'cmd_file_open', label: 'File > Open...', combo: 'Ctrl+O', scope: 'menu', category: 'File' },
  { id: 'cmd_file_close', label: 'File > Close', combo: 'Ctrl+W', scope: 'menu', category: 'File' },
  { id: 'cmd_file_save', label: 'File > Save', combo: 'Ctrl+S', scope: 'menu', category: 'File' },
  { id: 'cmd_file_saveAs', label: 'File > Save As...', combo: 'Shift+Ctrl+S', scope: 'menu', category: 'File' },
  { id: 'cmd_file_saveCopy', label: 'File > Save a Copy...', combo: 'Alt+Ctrl+S', scope: 'menu', category: 'File' },
  { id: 'cmd_file_revert', label: 'File > Revert', combo: 'F12', scope: 'menu', category: 'File' },
  { id: 'cmd_file_place', label: 'File > Place...', combo: 'Shift+Ctrl+P', scope: 'menu', category: 'File' },
  { id: 'cmd_file_export', label: 'File > Export > Export As...', combo: 'Ctrl+E', scope: 'menu', category: 'File' },
  { id: 'cmd_file_exportScreens', label: 'File > Export > Export for Screens...', combo: 'Alt+Ctrl+E', scope: 'menu', category: 'File' },
  { id: 'cmd_file_package', label: 'File > Package...', combo: 'Alt+Shift+Ctrl+P', scope: 'menu', category: 'File' },
  { id: 'cmd_file_docSetup', label: 'File > Document Setup...', combo: 'Alt+Ctrl+P', scope: 'menu', category: 'File' },
  { id: 'cmd_file_fileInfo', label: 'File > File Info...', combo: 'Alt+Shift+Ctrl+I', scope: 'menu', category: 'File' },
  { id: 'cmd_file_print', label: 'File > Print...', combo: 'Ctrl+P', scope: 'menu', category: 'File' },

  // =========================================================================
  // MENU COMMANDS — EDIT
  // =========================================================================
  { id: 'cmd_edit_undo', label: 'Edit > Undo', combo: 'Ctrl+Z', scope: 'menu', category: 'Edit' },
  { id: 'cmd_edit_redo', label: 'Edit > Redo', combo: 'Shift+Ctrl+Z', scope: 'menu', category: 'Edit' },
  { id: 'cmd_edit_cut', label: 'Edit > Cut', combo: 'Ctrl+X', scope: 'menu', category: 'Edit' },
  { id: 'cmd_edit_copy', label: 'Edit > Copy', combo: 'Ctrl+C', scope: 'menu', category: 'Edit' },
  { id: 'cmd_edit_paste', label: 'Edit > Paste', combo: 'Ctrl+V', scope: 'menu', category: 'Edit' },
  { id: 'cmd_edit_pasteFront', label: 'Edit > Paste in Front', combo: 'Ctrl+F', scope: 'menu', category: 'Edit' },
  { id: 'cmd_edit_pasteBack', label: 'Edit > Paste in Back', combo: 'Ctrl+B', scope: 'menu', category: 'Edit' },
  { id: 'cmd_edit_pastePlace', label: 'Edit > Paste in Place', combo: 'Shift+Ctrl+V', scope: 'menu', category: 'Edit' },
  { id: 'cmd_edit_duplicate', label: 'Edit > Duplicate / Transform Again', combo: 'Ctrl+D', scope: 'menu', category: 'Edit' },
  { id: 'cmd_edit_clear', label: 'Edit > Clear', combo: 'Del', scope: 'menu', category: 'Edit' },
  { id: 'cmd_edit_findReplace', label: 'Edit > Find and Replace...', combo: 'Shift+Ctrl+F', scope: 'menu', category: 'Edit' },
  { id: 'cmd_edit_colorSettings', label: 'Edit > Color Settings...', combo: 'Shift+Ctrl+K', scope: 'menu', category: 'Edit' },
  { id: 'cmd_edit_keyboardShortcuts', label: 'Edit > Keyboard Shortcuts...', combo: 'Alt+Shift+Ctrl+K', scope: 'menu', category: 'Edit' },
  { id: 'cmd_edit_preferences', label: 'Edit > Preferences > General & History...', combo: 'Ctrl+,', scope: 'menu', category: 'Edit' },

  // =========================================================================
  // MENU COMMANDS — OBJECT
  // =========================================================================
  { id: 'cmd_object_move', label: 'Object > Transform > Move...', combo: 'Shift+Ctrl+M', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_transformEach', label: 'Object > Transform > Transform Each...', combo: 'Alt+Shift+Ctrl+D', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_bringFront', label: 'Object > Arrange > Bring to Front', combo: 'Shift+Ctrl+]', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_bringForward', label: 'Object > Arrange > Bring Forward', combo: 'Ctrl+]', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_sendBackward', label: 'Object > Arrange > Send Backward', combo: 'Ctrl+[', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_sendBack', label: 'Object > Arrange > Send to Back', combo: 'Shift+Ctrl+[', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_group', label: 'Object > Group', combo: 'Ctrl+G', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_ungroup', label: 'Object > Ungroup', combo: 'Shift+Ctrl+G', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_lock', label: 'Object > Lock > Selection', combo: 'Ctrl+2', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_unlockAll', label: 'Object > Lock > Unlock All', combo: 'Alt+Ctrl+2', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_hide', label: 'Object > Hide > Selection', combo: 'Ctrl+3', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_showAll', label: 'Object > Hide > Show All', combo: 'Alt+Ctrl+3', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_join', label: 'Object > Path > Join', combo: 'Ctrl+J', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_average', label: 'Object > Path > Average...', combo: 'Alt+Ctrl+J', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_offsetPath', label: 'Object > Path > Offset Path...', combo: 'Shift+Ctrl+Q', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_blendMake', label: 'Object > Blend > Make', combo: 'Alt+Ctrl+B', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_clipMask', label: 'Object > Clipping Mask > Make', combo: 'Ctrl+7', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_releaseClipMask', label: 'Object > Clipping Mask > Release', combo: 'Alt+Ctrl+7', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_compoundMake', label: 'Object > Compound Path > Make', combo: 'Ctrl+8', scope: 'menu', category: 'Object' },
  { id: 'cmd_object_compoundRelease', label: 'Object > Compound Path > Release', combo: 'Alt+Shift+Ctrl+8', scope: 'menu', category: 'Object' },

  // =========================================================================
  // MENU COMMANDS — TYPE
  // =========================================================================
  { id: 'cmd_type_createOutlines', label: 'Type > Create Outlines', combo: 'Shift+Ctrl+O', scope: 'menu', category: 'Type' },
  { id: 'cmd_type_character', label: 'Type > Character & Font Manager', combo: 'Ctrl+T', scope: 'menu', category: 'Type' },
  { id: 'cmd_type_glyphs', label: 'Type > Glyphs', combo: 'Alt+Shift+F11', scope: 'menu', category: 'Type' },

  // =========================================================================
  // MENU COMMANDS — SELECT
  // =========================================================================
  { id: 'cmd_select_all', label: 'Select > All', combo: 'Ctrl+A', scope: 'menu', category: 'Select' },
  { id: 'cmd_select_deselect', label: 'Select > Deselect', combo: 'Shift+Ctrl+A', scope: 'menu', category: 'Select' },
  { id: 'cmd_select_inverse', label: 'Select > Inverse', combo: '', scope: 'menu', category: 'Select' },
  { id: 'cmd_select_allText', label: 'Select > Object > All Text Objects', combo: '', scope: 'menu', category: 'Select' },

  // =========================================================================
  // MENU COMMANDS — EFFECT
  // =========================================================================
  { id: 'cmd_effect_applyLast', label: 'Effect > Apply Last Effect', combo: 'Shift+Ctrl+E', scope: 'menu', category: 'Effect' },
  { id: 'cmd_effect_lastDialog', label: 'Effect > Drop Shadow Options...', combo: 'Alt+Shift+Ctrl+E', scope: 'menu', category: 'Effect' },

  // =========================================================================
  // MENU COMMANDS — VIEW
  // =========================================================================
  { id: 'cmd_view_outline', label: 'View > Outline / Preview', combo: 'Ctrl+Y', scope: 'menu', category: 'View' },
  { id: 'cmd_view_overprint', label: 'View > Overprint Preview', combo: 'Alt+Shift+Ctrl+Y', scope: 'menu', category: 'View' },
  { id: 'cmd_view_pixelPreview', label: 'View > Pixel Preview', combo: 'Alt+Ctrl+Y', scope: 'menu', category: 'View' },
  { id: 'cmd_view_presentation', label: 'View > Screen Mode > Presentation Mode', combo: 'Shift+F', scope: 'menu', category: 'View' },
  { id: 'cmd_view_zoomIn', label: 'View > Zoom In', combo: 'Ctrl+=', scope: 'menu', category: 'View', description: 'Juga mendukung Ctrl++' },
  { id: 'cmd_view_zoomOut', label: 'View > Zoom Out', combo: 'Ctrl+-', scope: 'menu', category: 'View' },
  { id: 'cmd_view_fitArtboard', label: 'View > Fit Artboard in Window', combo: 'Ctrl+0', scope: 'menu', category: 'View' },
  { id: 'cmd_view_actualSize', label: 'View > Actual Size (100%)', combo: 'Ctrl+1', scope: 'menu', category: 'View' },
  { id: 'cmd_view_smartGuides', label: 'View > Smart Guides', combo: 'Ctrl+U', scope: 'menu', category: 'View' },
  { id: 'cmd_view_rulers', label: 'View > Rulers > Show/Hide Rulers', combo: 'Ctrl+R', scope: 'menu', category: 'View' },
  { id: 'cmd_view_guides', label: 'View > Guides > Show/Hide Guides', combo: 'Ctrl+;', scope: 'menu', category: 'View' },
  { id: 'cmd_view_lockGuides', label: 'View > Guides > Lock Guides', combo: 'Alt+Ctrl+;', scope: 'menu', category: 'View' },
  { id: 'cmd_view_grid', label: 'View > Show/Hide Grid', combo: "Ctrl+'", scope: 'menu', category: 'View' },
  { id: 'cmd_view_snapGrid', label: 'View > Snap to Grid', combo: "Shift+Ctrl+'", scope: 'menu', category: 'View' },
  { id: 'cmd_view_snapPoint', label: 'View > Snap to Point', combo: "Alt+Ctrl+'", scope: 'menu', category: 'View' },

  // =========================================================================
  // MENU COMMANDS — WINDOW & HELP
  // =========================================================================
  { id: 'cmd_window_brushes', label: 'Window > Brushes', combo: 'F5', scope: 'menu', category: 'Window' },
  { id: 'cmd_window_graphicStyles', label: 'Window > Graphic Styles', combo: 'Shift+F5', scope: 'menu', category: 'Window' },
  { id: 'cmd_window_color', label: 'Window > Color', combo: 'F6', scope: 'menu', category: 'Window' },
  { id: 'cmd_window_appearance', label: 'Window > Appearance', combo: 'Shift+F6', scope: 'menu', category: 'Window' },
  { id: 'cmd_window_colorGuide', label: 'Window > Color Guide', combo: 'Shift+F3', scope: 'menu', category: 'Window' },
  { id: 'cmd_window_layers', label: 'Window > Layers', combo: 'F7', scope: 'menu', category: 'Window' },
  { id: 'cmd_window_align', label: 'Window > Align', combo: 'Shift+F7', scope: 'menu', category: 'Window' },
  { id: 'cmd_window_info', label: 'Window > Info', combo: 'Ctrl+F8', scope: 'menu', category: 'Window' },
  { id: 'cmd_window_transform', label: 'Window > Transform', combo: 'Shift+F8', scope: 'menu', category: 'Window' },
  { id: 'cmd_window_gradient', label: 'Window > Gradient', combo: 'Ctrl+F9', scope: 'menu', category: 'Window' },
  { id: 'cmd_window_pathfinder', label: 'Window > Pathfinder', combo: 'Shift+Ctrl+F9', scope: 'menu', category: 'Window' },
  { id: 'cmd_window_stroke', label: 'Window > Stroke', combo: 'Ctrl+F10', scope: 'menu', category: 'Window' },
  { id: 'cmd_window_symbols', label: 'Window > Symbols', combo: 'Shift+Ctrl+F11', scope: 'menu', category: 'Window' },
  { id: 'cmd_help_search', label: 'Help > Search Tools & Commands...', combo: 'Ctrl+K', scope: 'menu', category: 'Help' },
];

export const VECTA_CLASSIC_OVERRIDES: Partial<ShortcutMap> = {
  tool_polygon: 'G',
  tool_star: 'S',
  tool_knife: 'K',
  tool_scaleTool: 'Shift+K',
  tool_livePaint: 'Shift+L',
  tool_gradient: 'U',
  tool_gradientMesh: 'Shift+U',
};

const SHORTCUTS_STORAGE_KEY = 'vektorai_custom_shortcuts_v2';
const LEGACY_SHORTCUTS_STORAGE_KEY = 'vektorai_custom_shortcuts_v1';

export function buildShortcutPresetMap(preset: ShortcutPresetId = 'illustrator_cc'): ShortcutMap {
  const map = Object.fromEntries(DEFAULT_SHORTCUTS.map((s) => [s.id, s.combo])) as ShortcutMap;
  if (preset === 'vecta_classic') {
    for (const [k, v] of Object.entries(VECTA_CLASSIC_OVERRIDES)) {
      if (typeof v === 'string') {
        map[k as ShortcutActionId] = v;
      }
    }
  }
  return map;
}

export function detectActivePreset(shortcuts: ShortcutMap): ShortcutPresetId | 'custom' {
  const aiMap = buildShortcutPresetMap('illustrator_cc');
  const isAi = DEFAULT_SHORTCUTS.every(
    (s) => normalizeShortcutCombo(shortcuts[s.id] ?? '') === normalizeShortcutCombo(aiMap[s.id])
  );
  if (isAi) return 'illustrator_cc';

  const classicMap = buildShortcutPresetMap('vecta_classic');
  const isClassic = DEFAULT_SHORTCUTS.every(
    (s) => normalizeShortcutCombo(shortcuts[s.id] ?? '') === normalizeShortcutCombo(classicMap[s.id])
  );
  if (isClassic) return 'vecta_classic';

  return 'custom';
}

const SHIFTED_PUNCTUATION_BASE: Record<string, string> = {
  '~': '~',
  '`': '~',
  '"': "'",
  '{': '[',
  '}': ']',
  '+': '=',
  '_': '-',
};

export function normalizeShortcutCombo(combo: string): string {
  const trimmed = combo.trim();
  if (!trimmed) return '';
  const tokens = trimmed
    .split('+')
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.length === 0) return '';

  let hasAlt = false;
  let hasShift = false;
  let hasCtrl = false;
  let keyToken = '';

  for (const tok of tokens) {
    const low = tok.toLowerCase();
    if (low === 'alt' || low === 'option') hasAlt = true;
    else if (low === 'shift') hasShift = true;
    else if (low === 'ctrl' || low === 'control' || low === 'cmd' || low === 'meta') hasCtrl = true;
    else keyToken = tok;
  }

  if (!keyToken) return '';
  if (keyToken.toLowerCase() === 'delete' || keyToken.toLowerCase() === 'del') keyToken = 'Del';
  else if (keyToken.toLowerCase() === 'space' || keyToken === ' ') keyToken = 'Space';
  else if (keyToken.length === 1) {
    const mapped = SHIFTED_PUNCTUATION_BASE[keyToken];
    if (mapped) {
      if (keyToken === '"' || keyToken === '{' || keyToken === '}' || keyToken === '~') {
        hasShift = true;
      }
      keyToken = mapped;
    } else {
      keyToken = keyToken.toUpperCase();
    }
  } else if (/^f\d+$/i.test(keyToken)) {
    keyToken = keyToken.toUpperCase();
  }

  const out: string[] = [];
  if (hasAlt) out.push('Alt');
  if (hasShift) out.push('Shift');
  if (hasCtrl) out.push('Ctrl');
  out.push(keyToken);
  return out.join('+');
}

export function formatEventCombo(
  e: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>
): string | null {
  if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return null;

  const hasAlt = Boolean(e.altKey);
  const hasShift = Boolean(e.shiftKey);
  const hasCtrl = Boolean(e.ctrlKey || e.metaKey);

  let keyPart = '';
  if (e.code === 'Quote') keyPart = "'";
  else if (e.code === 'BracketLeft') keyPart = '[';
  else if (e.code === 'BracketRight') keyPart = ']';
  else if (e.code === 'Equal') keyPart = '=';
  else if (e.code === 'Minus') keyPart = '-';
  else if (e.code === 'Backquote') keyPart = hasShift ? '~' : '`';
  else if (e.code === 'Semicolon') keyPart = ';';
  else if (e.code === 'Comma') keyPart = ',';
  else if (e.code === 'Period') keyPart = '.';
  else if (e.code === 'Slash') keyPart = '/';
  else if (e.code === 'Backslash') keyPart = '\\';
  else if (e.key === ' ') keyPart = 'Space';
  else if (e.key === 'Delete') keyPart = 'Del';
  else if (e.key === '+' && !hasCtrl && !hasAlt) keyPart = '=';
  else if (e.key === '+' && hasCtrl) keyPart = '=';
  else if (/^Key[A-Z]$/.test(e.code) && (hasCtrl || hasAlt)) keyPart = e.code.slice(3);
  else if (/^Digit[0-9]$/.test(e.code) && (hasCtrl || hasAlt)) keyPart = e.code.slice(5);
  else if (e.key.length === 1) keyPart = e.key.toUpperCase();
  else if (/^F\d+$/i.test(e.key)) keyPart = e.key.toUpperCase();
  else keyPart = e.key;

  const parts: string[] = [];
  if (hasAlt) parts.push('Alt');
  // Avoid redundant Shift on '=' when pressing literal '+' without Ctrl/Alt (addAnchor)
  const effectiveShift =
    keyPart === '=' && !hasCtrl && !hasAlt && e.key === '+' ? false : hasShift;
  if (effectiveShift) parts.push('Shift');
  if (hasCtrl) parts.push('Ctrl');
  parts.push(keyPart);
  return parts.join('+');
}

export function matchEventToShortcutAction(
  e: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>,
  shortcuts: ShortcutMap,
  scopeFilter?: ShortcutScope
): ShortcutActionId | null {
  const pressed = formatEventCombo(e);
  if (!pressed) return null;
  const normalizedPressed = normalizeShortcutCombo(pressed);

  // Special Adobe Illustrator alias compatibility:
  // - '+' (Shift+=) activates Add Anchor Point if Add Anchor Point is bound to '='
  // - 'Ctrl++' / 'Ctrl+Shift+=' activates Zoom In if bound to 'Ctrl+='
  const candidates = new Set<string>([normalizedPressed]);
  if (normalizedPressed === 'Shift+=' && e.key === '+') {
    candidates.add('=');
  }
  if (normalizedPressed === 'Shift+Ctrl+=' && (e.key === '+' || e.code === 'Equal')) {
    candidates.add('Ctrl+=');
  }
  if ((e.key === '+' || e.code === 'NumpadAdd') && (e.ctrlKey || e.metaKey) && !e.altKey) {
    candidates.add('Ctrl+=');
  }
  if ((e.key === '-' || e.code === 'NumpadSubtract') && (e.ctrlKey || e.metaKey) && !e.altKey) {
    candidates.add('Ctrl+-');
  }

  for (const entry of DEFAULT_SHORTCUTS) {
    if (scopeFilter && entry.scope !== scopeFilter) continue;
    const assigned = shortcuts[entry.id];
    if (!assigned || !assigned.trim()) continue;
    const normAssigned = normalizeShortcutCombo(assigned);
    if (candidates.has(normAssigned)) {
      return entry.id;
    }
  }
  return null;
}

export function findShortcutConflicts(
  shortcuts: ShortcutMap
): Record<string, ShortcutActionId[]> {
  const byCombo = new Map<string, ShortcutActionId[]>();
  for (const entry of DEFAULT_SHORTCUTS) {
    const raw = shortcuts[entry.id];
    if (!raw || !raw.trim()) continue;
    const norm = normalizeShortcutCombo(raw);
    if (!norm) continue;
    const list = byCombo.get(norm) ?? [];
    list.push(entry.id);
    byCombo.set(norm, list);
  }

  const conflicts: Record<string, ShortcutActionId[]> = {};
  for (const [combo, ids] of byCombo.entries()) {
    if (ids.length > 1) {
      conflicts[combo] = ids;
    }
  }
  return conflicts;
}

export function formatShortcutCheatSheetText(shortcuts: ShortcutMap): string {
  const lines: string[] = [
    'NAYSOFT VECTA — Daftar Pintasan Keyboard (Adobe Illustrator CC Parity)',
    '======================================================================',
    '',
  ];
  for (const cat of SHORTCUT_CATEGORIES) {
    const items = DEFAULT_SHORTCUTS.filter((s) => s.category === cat);
    if (items.length === 0) continue;
    lines.push(`[${cat.toUpperCase()}]`);
    for (const item of items) {
      const activeCombo = shortcuts[item.id] ?? '';
      lines.push(`  ${item.label.padEnd(46, ' ')} ${activeCombo || '(Belum diatur)'}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function loadCustomShortcuts(): ShortcutMap {
  const map = buildShortcutPresetMap('illustrator_cc');
  if (typeof window === 'undefined' || !window.localStorage) return map;
  try {
    const rawV2 = window.localStorage.getItem(SHORTCUTS_STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Record<string, unknown>;
      for (const def of DEFAULT_SHORTCUTS) {
        if (typeof parsed[def.id] === 'string') {
          const val = (parsed[def.id] as string).trim();
          // Shift+D is reserved for Draw Mode cycling
          if (def.id === 'tool_measure' && val.toLowerCase() === 'shift+d') continue;
          map[def.id] = val;
        }
      }
      return map;
    }

    // Migrate v1 user overrides gently while adopting new menu commands & Illustrator defaults
    const rawV1 = window.localStorage.getItem(LEGACY_SHORTCUTS_STORAGE_KEY);
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1) as Record<string, string>;
      for (const def of DEFAULT_SHORTCUTS) {
        if (def.scope === 'tools' && typeof parsedV1[def.id] === 'string' && parsedV1[def.id].trim()) {
          const val = parsedV1[def.id].trim();
          if (def.id === 'tool_measure' && val.toLowerCase() === 'shift+d') continue;
          map[def.id] = val;
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return map;
}

export function saveCustomShortcuts(map: ShortcutMap): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}
