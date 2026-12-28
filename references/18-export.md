# 18 — Multi-Format Export & Cross-Tool Interoperability

## 1. When to Use This Guide
Use this guide when exporting finished assets from Three.js (`source.mjs`) or Python (`pymesh.py`) to downloadable 3D formats: **GLB (default)**, **glTF**, **OBJ**, **STL**, and **PLY**.

## 2. Why GLB Is the Default Format
Binary glTF 2.0 (`.glb`) is the universal interchange standard for modern 3D:
- Packs geometry buffers, scene hierarchy, PBR Metallic-Roughness materials, embedded PNG textures, and keyframe animations into **one self-contained binary file**.
- Opens natively in browsers (Three.js, Babylon.js, `<model-viewer>`), Windows 3D Viewer, macOS Quick Look (via USDZ conversion), Unity, Unreal Engine, Godot, and Blender.

## 3. Format Capability Matrix
| Format | Hierarchy | PBR Materials | Embedded Textures | Animations | Best For |
|---|---|---|---|---|---|
| **`.glb` (default)** | Yes | Yes (PBR) | Yes (PNG) | Yes | Web, AR, games, universal delivery |
| **`.gltf`** | Yes | Yes (PBR) | Data URI / JSON | Yes | Human-inspectable JSON debugging |
| **`.obj`** | Groups | Basic (MTL) | External | No | Legacy DCC interchange |
| **`.stl`** | Flat mesh | No | No | No | 3D printing / CNC slicing |
| **`.ply`** | Flat mesh | Vertex colors | No | No | Point clouds, geometry processing |

## 4. Implementation Details & Working Example
Exporting multiple formats in a single CLI command using `scripts/generate.py` or `scripts/export.py` (powered by `scripts/js_toolkit/exporter.mjs`):

```bash
# Default GLB + interactive viewer.html + texture PNGs
python scripts/generate.py examples/smartphone/source.mjs --output output/smartphone

# Multi-format export (GLB + glTF + OBJ + STL + PLY) without Blender
python scripts/export.py examples/mechanical_gear/source.mjs \
  --output output/mechanical_gear \
  --formats glb gltf obj stl ply
```

Under the hood, `scripts/js_toolkit/exporter.mjs` provides pure-Node.js shims (`FileReader`, `MiniCanvas`, PNG encoder using Node `zlib` + CRC32) so Three.js's official `GLTFExporter`, `OBJExporter`, `STLExporter`, and `PLYExporter` run headlessly in Node.js with **zero browser or Blender dependency**.

## 5. Parameter Selection
- **Binary vs. ASCII**: Always default to binary `.glb` and binary `.stl` for compact size and fast parsing; use `.gltf` only when inspecting JSON structure.
- **Coordinate System**: Export in **right-handed Y-up, meters** (the glTF 2.0 standard). When preparing `.stl` for millimeter-based 3D-printer slicers, note unit scale in `generation-report.json` or scale explicitly by `1000`.

## 6. Quality Improvement Methods
- **Round-Trip Re-Import Test**: Always verify exported `.glb` files by loading them back through an independent parser (`scripts/toolkit/validation.py`) AND Three.js's `GLTFLoader` in headless Chromium (`scripts/verify_outputs.py`).
- **Preserve Source Code**: Always store `source.mjs` (or `source.py`), `specification.json`, `generation-report.json`, and `validation-report.json` alongside `model.glb` for full reproducibility.

## 7. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| `GLTFExporter` throws `FileReader is not defined` in Node | Missing Node DOM shims | Always export via `scripts/js_toolkit/exporter.mjs` which installs the shims automatically |
| Textures disappear in `.glb` | `DataTexture` lacks canvas/PNG image binding | Ensure `prepareTexturesForGLTFExport(scene)` runs before `GLTFExporter.parseAsync()` |
| STL has zero volume / fails slicer | Uncapped shells or inverted faces | Cap all lofts/lathes and use `manifold3d` or verified closed geometry |

## 8. Acceptance Criteria
- Every requested format (`.glb`, `.gltf`, `.obj`, `.stl`, `.ply`) writes a non-empty file verified by `scripts/toolkit/validation.py`.
- `model.glb` re-imports cleanly in `GLTFLoader` with all meshes, materials, textures, and animations intact.
