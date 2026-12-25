# Forest workshop

Open **makers-forest-workshop.blend** in Blender 5.2 or newer. The scene has individually named objects, editable materials and modifiers, organized into collections by workstation. All texture images are packed into the file, so it can be moved without breaking material links. The original pass is preserved separately as `makers-forest-workshop-first-pass.blend`.

The overview camera is composed for the project page. Press Numpad 0 to return to that camera, or orbit normally to inspect objects. The saved scene uses Cycles with denoising; F12 renders the overview.

## What is included

- An open timber platform and window walls, with no roof.
- A surrounding forest of layered, scalloped conifers with shared mesh archetypes, a continuous mossy dirt surface, grass, grounded ferns and small yellow flower accents.
- A table saw with moss and roots growing into its timber legs, plus a separate long-bed jointer and enclosed thickness planer.
- Software desk with the supplied Platformer artwork cropped to fill the entire main monitor, a graph display, and a small pixel landscape.
- Electronics workbench with tools, circuit boards, instruments and paired wooden message devices.
- Sewing machine, sculpted burgundy hoodie with real cloth folds, open hood, maroon strings and a circular cream left-chest patch, chair, basket and yarn.
- A widened craft wing on the left, a chair at the software desk, and a resting blue-merle Australian shepherd in a stitched sage bed on the right.

## Website files

The project page is `/engineer/making-things`. It opens directly into a full-screen interactive scene after a text-only loading meter fills from gray to black. Drag to orbit and scroll or pinch to zoom. Hovering any prop or floor in a work area highlights that entire section. Clicking anywhere in it smoothly focuses its interactive workspace:

- `/engineer/making-things/software` — little digital worlds
- `/engineer/making-things/hardware` — true tinkering
- `/engineer/making-things/craft` — sawdust & stitches

The software list is Platformer, Memory Assistant, Velox, FocusCalc, then Know Athens. The table and mallet scene props were removed; their coming-soon project entries remain on the craft page. All three signs sit at the same height on small supports above the rear wall. The standard pixel portrait at the top center returns home. Within a workspace, its physical close control or Escape returns to the exact overview camera you left. Keyboard and screen-reader equivalents are present without additional visible page controls. If WebGL is unavailable, the page offers the three section links.

- `public/assets/workshop/workshop.glb` is the browser model. Its geometry is merged by collection/material/project, with linked conifer meshes preserved and batched into instances at runtime. Contact occlusion is baked into interior vertex colors. Draco compression reduces download size; its decoder is served locally from `public/assets/workshop/draco/`. The Blender file retains detailed editable source and full textures.
- `public/assets/workshop/workshop-preview.png` is an actual Blender overview render for reference; it is not shown during loading.
- `src/components/workshop/categories.js` controls section bounds, colors, labels and category URLs.
- `src/components/workshop/projects.js` holds project content and the woodworking placeholders.
- `src/components/workshop/WorldSigns.jsx` creates the mounted section plaques; `areaInteraction.mjs` resolves physical areas independently of project categories.
- `src/pages/MakingThings.js` owns workspace/project URLs and accessible equivalents. `WorkshopCategory.js` provides the readable fallback when WebGL is unavailable.
- `src/components/workshop/modelInfo.json` records the model byte size, allowing accurate download progress when a streamed response omits Content-Length. The builder regenerates it on export.

After making manual Blender edits, export glTF 2.0 as a binary `.glb` over the website model and render an updated preview. If you export manually, update `modelInfo.json` to the new file size in bytes. Blender uses Z up; glTF export converts this to Y up. If a workstation moves substantially, update its label and clickable region in `categories.js`.

## Procedural source

`build_scene.py` rebuilds the model, bakes contact shading into the browser copy, exports it, and renders the preview. `machine_assets.py` contains the detailed saw/jointer/planer factories; `detail_assets.py` contains the sculpted hoodie and layered pine geometry. `forest_floor.py` builds the terrain, moss carpets and grass. `dog_assets.py` builds the resting dog and bed. The texture folder contains the original maps and their reproducible generators. Running the builder replaces the generated `.blend`, `.glb` and preview, so preserve a separate copy of manual Blender edits first.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --python design/makers-workshop/build_scene.py
```

### Resting shepherd and bed

Collection `06b` contains the dog and the stitched sage cushion. Keep that prefix so opening the sewing workspace leaves the dog visible. The bed sits on the oak boards at Blender Z = 0.29. Its footprint falls inside the hardware area, whose click target also covers the dog.

`dog_assets.py` shapes the curled body, folded ears, face and limbs. Its 512 × 512 packed texture contains the saddle, tail and face markings. Edit the pressure points in `dog_bed.py` when changing the pose. The body and limbs use `dog_bed.surface(x, y)` to follow the same triangles that form the cushion. Keep the two forepaw hollows aligned with the feet.

Check the overview and a low side view before export. In the browser, compare the default camera and about 1.6× zoom at 1280 × 720 and 390 × 844. The front toes should remain above the bolster, with no visible gaps under the paws. Check the hardware marker, click the dog and return with Escape to verify camera restoration. The rebuilt dog and bed use 56,416 triangles across 14 material groups. Compare these counts separately from the development canvas counters, which include multiple render passes.

## Parked interaction idea

Revisit the hidden-book easter egg: hovering over a book that has no project highlight should produce a small animation. This is recorded in the Blender scene notes too; it has not been implemented.

## Asset sources

Photographic wood, bark and forest-earth PBR maps are CC0 assets from [Poly Haven](https://polyhaven.com/license). Exact source URLs are recorded in `textures/photographic/sources.json`. The main timber uses [Oak Veneer 02](https://polyhaven.com/a/oak_veneer_02) and [Oak Veneer 03](https://polyhaven.com/a/oak_veneer_03), with a warm stain applied in the material. The dirt uses [Forest Leaves 02](https://polyhaven.com/a/forest_leaves_02), with modeled moss and grass. Conifers and the dog are locally authored geometry. Earlier experimental photographic pine files are retained in `assets/` as design references.

The small potted plants and shrub construction in `botanical/` are adapted from the owner's existing Maryhill Estate model builders. Lighting uses one warm daylight source from the left, restrained neutral forest fill, and task lights positioned at the actual lamps. The website adds soft contact occlusion and multisample antialiasing.

## Interaction verification · November 7, 2026

The production build passes. Native browser checks on the Apple M5 covered wheel zoom with intermediate frames, touch pinch, drag rotation without double zoom, reduced motion, project selection, portrait navigation and clean re-entry. Zoom/orbit averaged about 16–17 ms per frame in the in-app browser (roughly 60 fps). The widest off-center view retained continuous rendered ground. Static shadow caching and shared pine batches reduce repeated rendering work; noninteractive forest geometry is excluded from pointer raycasting. The final source `.blend` opens with all 20 file textures packed.

## Area navigation verification · November 8, 2026

Verified native mouse hover across whole work areas, clicks on open floor and different props, all three category routes, and the exact five-project software order. The loading view contains only the gray-to-black loading word rather than the old preview image and SVG rectangles; actual download progress was observed at 21% between its initial and complete states. Mobile software cards retain the same five-project order without horizontal overflow at 390px. Dragging does not navigate, and wheel zoom remains smooth at about 60 fps on the test Mac. The production build passes and the browser reports no runtime errors. The chair direction, low rooted right-side flowers, removed props/lamp, and exact packed Platformer image were checked against the saved Blender file and exported GLB.

## Scene detail revision · November 8, 2026

Removed the Know Athens scene poster, desktop notebook and pencils. Know Athens and Memory Assistant remain in the software project list. The Platformer display uses a full-size cover crop anchored at the top, without letterboxing. Stored lumber rests on the floor against the rear window frame; the sill has a hidden storage clearance behind it, and both nearby planters retain support and clearance. The top flowering vine has a flat run with individual flower petioles attached above its surface.

## Interactive project workspaces · November 8, 2026

The room remains mounted while entering, browsing and leaving a workspace. URLs such as `/engineer/making-things/software/platformer` are directly loadable and browser Back/Forward work. Camera position, target and zoom are restored on exit. Navigation remains on the physical objects; keyboard and screen-reader equivalents do not add visible page chrome.

- **Little digital worlds:** click an icon on the actual monitor, browse all project text/media/links with in-screen pagination, and use the custom on-screen pointer. The order is Platformer, Memory Assistant, Velox, FocusCalc, Know Athens.
- **True tinkering:** tap Pigeon Post to separate eight aligned parts. Tap a part to inspect it along the same assembly axis and read its physical annotation paper. On narrow screens the paper comes closer; its “back to assembly” link restores the bench. Tap the cutting mat to reassemble. Device claims are sourced from the real firmware, project photograph and enclosure files; this is an illustrative assembly rather than an exact wiring/CAD model.
- **Sawdust & stitches:** a fully overhead, opening cloth-bound sketchbook has seven spreads, real embroidery photographs, clearly labeled detail crops, liftable cloth samples and the two woodworking placeholders. Click or drag a lower page corner to turn it; tap a blank page to focus it, or the photograph link to focus the photo page. Use the physical ribbon to close the book. Reduced-motion preferences use immediate state changes.

Runtime authoring is in `DigitalDesktop.jsx` / `digitalDesktopTexture.js`, `InventionBench.jsx` / `inventionTextures.js` / `inventionData.js`, and `Sketchbook.jsx` / `bookTextures.js`. `ExperienceStage.jsx` places the new objects, while `FocusCameraRig.jsx` defines smooth camera framing. The overview sewing props/device are temporarily hidden only while their replacement workspace is open.

### Editable interactive objects

Open **interactive-workspaces.blend** for the exact new browser geometry and packed page/paper textures. Scene 00 presents both workspaces; scenes 01 and 02 contain their editable collections at the local origin. The invention is saved separated, and the sketchbook is saved open to its sweatshirt material spread. The original forest remains in **makers-forest-workshop.blend**.

This Blender file is an editable snapshot. The website currently animates the JSX geometry and redraws its canvas textures; editing the snapshot does not automatically change the running website. Update the corresponding JSX/texture authoring source to retain those runtime behaviors.

To regenerate the snapshot from the current browser geometry, run the local receiver:

```sh
python3 design/makers-workshop/receive_interactive_assets.py
```

In the development server on port 3002, open a hardware or craft URL with `?authoring=1`. Export each workspace with its temporary authoring control, then stop the receiver. The control and exporter are absent from production builds. Import both saved GLBs into a separate Blender file:

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --python design/makers-workshop/import_interactive_assets.py
```

The importer preserves the forest file, packs all textures, namespaces the objects and creates camera/light collections for each workspace.

### Workspace verification

The November 8 integration passed the production build and native browser checks at 1280×720 and 390×844: scene entry/exit, icon selection, screen pagination, browser Back, Escape, device explosion/part selection/reassembly, mobile annotation focus, real corner dragging, liftable cloth and both woodworking placeholders. Overview zoom/orbit averaged about 16.8 ms per frame on the test Mac. A Blender reopen/render verified three scenes, 141 meshes, six named invention groups and all 13 image textures packed. The development-only authoring exporter is absent from production output.

### Close-up refinement

The Pigeon Post model now shows its LCD face and adjacent illuminated door/window facade. Eight plywood panels and components keep their assembled orientations while translating outward along their assembly axes, with faint alignment guides. The original overview devices are scaled to 60% around their supported table contacts; the detailed close-up stays full size. Loose bench hookup leads were removed from both source and browser model.

The sketchbook camera is exactly overhead with a stable page-up direction; its camera position, target and up vector blend smoothly on entry/exit. The task-lamp head swivels right of the book while its base stays supported. Book, monitor and annotation print uses darker ink, clearer Arial body type and supersampled canvases; focused rendering permits native resolution up to 2×. The provided landscape photograph of the Pigeon Post pair is included in the annotation.
