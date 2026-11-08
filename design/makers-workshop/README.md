# Forest workshop

Open **makers-forest-workshop.blend** in Blender 5.2 or newer. The scene has individually named objects, editable materials and modifiers, organized into collections by workstation. All texture images are packed into the file, so it can be moved without breaking material links. The original pass is preserved separately as `makers-forest-workshop-first-pass.blend`.

The overview camera is composed for the project page. Press Numpad 0 to return to that camera, or orbit normally to inspect objects. The saved scene uses Cycles with denoising; F12 renders the overview.

## What is included

- An open timber platform and window walls, with no roof.
- A surrounding pine forest with detailed needle geometry and linked photographic foreground pines, moss, ferns and small yellow flower accents.
- A table saw with moss and roots growing into its timber legs, plus a separate long-bed jointer and enclosed thickness planer.
- Software desk with two monitor artworks, a notebook and a small pixel landscape.
- Electronics workbench with tools, circuit boards, instruments and paired wooden message devices.
- Sewing machine, sculpted burgundy hoodie with real cloth folds, open hood, maroon strings and a circular cream left-chest patch, chair, basket and yarn.
- A wooden mallet and small joinery/table study.

## Website files

The project page is `/engineer/making-things`. It opens directly into a full-screen interactive scene. Drag to orbit, scroll or pinch to zoom, and click a project object or a physical wooden section sign. Project images and stories appear on a reading board in the scene. Click the clearing or press Escape to close it. A small physical home sign returns to the home page. Keyboard and screen-reader equivalents are present without visible page chrome.

- `public/assets/workshop/workshop.glb` is the browser model. Its geometry is merged by collection/material/project to reduce draw calls, with linked foreground trees preserved. Soft ambient occlusion is baked into interior vertex colors. Draco compression reduces download size; its decoder is served locally from `public/assets/workshop/draco/`. The Blender file retains the detailed editable source and full textures.
- `public/assets/workshop/workshop-preview.png` is the actual Blender render used during loading and as the WebGL fallback.
- `src/components/workshop/categories.js` controls section colors, clickable regions and labels.
- `src/components/workshop/projects.js` holds project content and the woodworking placeholders.
- `src/components/workshop/WorldSigns.jsx`, `WorldReader.jsx` and `worldPanelTexture.js` create the physical section plaques and interactive reading board.

After making manual Blender edits, export glTF 2.0 as a binary `.glb` over the website model and render an updated preview. Blender uses Z up; glTF export converts this to Y up. If a workstation moves substantially, update its label and clickable region in `categories.js`.

## Procedural source

`build_scene.py` rebuilds the model, bakes contact shading into the browser copy, exports it, and renders the preview. `machine_assets.py` contains the detailed saw/jointer/planer factories; `detail_assets.py` contains the sculpted hoodie and procedural pine geometry. The texture folder contains the original maps and their reproducible generators. Running the builder replaces the generated `.blend`, `.glb` and preview, so preserve a separate copy of manual Blender edits first.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --python design/makers-workshop/build_scene.py
```

## Parked interaction idea

Revisit the hidden-book easter egg: hovering over a book that has no project highlight should produce a small animation. This is recorded in the Blender scene notes too; it has not been implemented.

## Asset sources

Photographic wood, bark and forest-earth PBR maps and the small foreground pine model are CC0 assets from [Poly Haven](https://polyhaven.com/license). Exact source URLs are recorded in `textures/photographic/sources.json` and `assets/pine_sapling_small/SOURCE.json`. The main timber uses [Oak Veneer 02](https://polyhaven.com/a/oak_veneer_02) and [Oak Veneer 03](https://polyhaven.com/a/oak_veneer_03), with a warm stain applied in the material. Foreground trees use [Pine Sapling Small](https://polyhaven.com/a/pine_sapling_small).

The small potted plants and shrub construction in `botanical/` are adapted from the owner's existing Maryhill Estate model builders. Lighting was reviewed alongside that scene: one coherent daylight key, restrained cool ambient fill and task lights positioned at the actual lamps. The website adds soft contact occlusion and multisample antialiasing.
