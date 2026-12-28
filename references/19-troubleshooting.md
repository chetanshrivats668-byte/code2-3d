# 19 — Troubleshooting, Diagnostics & Failure Recovery

## 1. When to Use This Guide
Consult this guide whenever `scripts/doctor.py`, `scripts/generate.py`, `scripts/render.py`, `scripts/validate.py`, or `viewer.html` reports an error, blank render, timeout, or missing dependency.

## 2. Diagnostic Triage First (`scripts/doctor.py`)
Always start with a fast environment check:
```bash
python scripts/doctor.py
```
Verify these three core lines:
- `Node.js` (`>= 18`) and `three` (`node_modules/three`) -> required for primary 3D generation & export.
- `Python` (`>= 3.9`) + `Pillow` + `playwright` + system Chrome/Edge -> required for automated multi-angle PNG rendering.
- `Legacy Blender` -> **optional**; `"not installed (optional)"` is completely normal in v2.0.0.

## 3. Common Failure Modes & Exact Fixes

### A. Node.js / Three.js Generation Failures
- **Error: `Cannot find package 'three'`**
  - *Cause*: `npm install` was not run in the repository root.
  - *Fix*: Run `npm install` (installs only `three@^0.170.0`, ~35 MB, 0 vulnerabilities).
- **Error: `Security pre-flight failed`**
  - *Cause*: Generated `source.mjs` or `source.py` contains forbidden patterns (`child_process`, `fs.rmSync`, `eval`, `os.system`, network calls).
  - *Fix*: Remove side-effectful imports; scene scripts must only construct Three.js geometry/materials/animations and return `{ root, animations, meta }`.
- **Error: `SyntaxError` or runtime exception in `source.mjs`**
  - *Cause*: Invalid JavaScript syntax or undefined helper function.
  - *Fix*: Inspect the line number in `stderr`, fix `source.mjs`, and re-run `scripts/generate.py` (never fabricate a `.glb` when generation exits non-zero).

### B. Playwright / Headless Browser Rendering Failures
- **Error: `Executable doesn't exist at .../ms-playwright/...`**
  - *Cause*: Playwright's bundled Chromium was not downloaded, even though system Chrome or Edge is installed.
  - *Fix*: `scripts/render.py` automatically detects system Chrome/Edge via `doctor.detect_browsers()`. If neither Chrome nor Edge is installed, run `playwright install chromium`.
- **Error: Blank/black WebGL canvas or `WebGL context could not be created`**
  - *Cause*: Headless GPU disabled or unavailable on CPU-only machine.
  - *Fix*: Keep `software_gl=True` (default in `render.py`), which passes `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`.
- **Error: `Timeout 30000ms exceeded` waiting for `window.__CODE23D_READY__`**
  - *Cause*: Opening `viewer.html` via `file://` (CORS blocks ES module imports and `fetch('./model.glb')`) or `/node_modules/` not served.
  - *Fix*: Always serve via `scripts/render.py` or a local HTTP server from the repo root (e.g., `python -m http.server 8000`) so `/node_modules/three/...` resolves cleanly.

### C. Validation & Geometry Failures
- **Error: `spec_scale_match` failed**
  - *Fix*: Check `dimensions_m` in `validation-report.json` against `specification.json`; fix unit scaling (meters vs. mm) or sync the specification.
- **Error: `grounded_at_zero` failed (`bbox_min[1] != 0`)**
  - *Fix*: Call `helpers.groundObject(root, 0)` at the end of `buildScene()`.

## 4. Graceful Degradation & Failure Recovery
- If Playwright or a browser is unavailable on a minimal server, `generate.py`, `export.py`, `validate.py`, `inspect_model.py`, and `viewer.html` generation **still work 100%**—only automated PNG screenshot capture is skipped, and the user can open `viewer.html` locally via any static HTTP server.
- Never silently swallow errors: every CLI script exits with a non-zero exit code on failure and prints actionable diagnostics.

## 5. Acceptance Criteria
- `python scripts/doctor.py` reports `Ready: True`.
- Invalid or unsafe scripts fail cleanly with non-zero exit codes and zero corrupted output files.
- Headless SwiftShader software rendering succeeds reliably on CPU-only machines without a dedicated GPU.
