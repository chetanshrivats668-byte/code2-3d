# 14 — Visual Inspection & Programmatic Render Verification

## 1. When to Use This Guide
Run visual inspection **after every generation or refinement iteration**, using the multi-angle previews produced by `scripts/render.py` (`output/<model>/previews/*.png` and `contact_sheet.png`).

## 2. Honesty & Verification Contract
- **Never fabricate visual inspection.** If the agent environment can attach and view rendered PNGs as images, perform a structured human-style multi-angle visual critique across all 8 views.
- **If the agent environment cannot display binary PNGs multimodally**, state that limitation explicitly and run automated pixel + browser verification (`scripts/verify_outputs.py`) to confirm:
  1. Every PNG exists at full target resolution (`>= 800x600`).
  2. Pixel standard deviation (`std > 5.0`) confirms non-blank, non-uniform renders across all views.
  3. Foreground coverage confirms the model is visible and neither microscopic nor clipping out of frame.
  4. Independent `GLTFLoader` re-import in Chromium loads `model.glb` with zero page/console errors and matching mesh/material counts.

## 3. Seven-Dimension Inspection Rubric
Evaluate every asset systematically across seven dimensions:
1. **Silhouette & Recognizability**: Is the object instantly identifiable from `perspective`, `front`, `side`, and `top`?
2. **Proportions & Scale**: Do part-to-part ratios and real-world dimensions (`dimensions_m`) match `specification.json`?
3. **Structural Integrity & Grounding**: Are all parts firmly attached with zero floating gaps, and does the asset rest cleanly on `y = 0.0`?
4. **Geometric Craft**: Are edges beveled, curves smooth, and sub-assemblies detailed beyond stacked boxes/cylinders?
5. **Materials & Textures**: Do albedo, roughness, metalness, and procedural normal/color maps differentiate every surface zone?
6. **Topology & Shading**: Are normals outward-facing, free of dark pinching bands, z-fighting, or hollow un-capped openings?
7. **Framing & Export Fidelity**: Does the independently loaded `model.glb` match the source scene without missing textures or broken transforms?

## 4. Implementation Details & Working Example
Automated render + pixel + independent viewer verification workflow:

```bash
# 1. Render all 8 views + labeled contact sheet via headless Chromium
python scripts/render.py output/modern_office_chair --views perspective front back left right top wireframe closeup

# 2. Run automated GLB + pixel + GLTFLoader verification
python scripts/verify_outputs.py
```

## 5. Parameter Selection
- **Resolution**: `800x600` for fast iteration loops (~8–15s per 8-view asset on SwiftShader CPU); `1280x960` or `1600x1200` for final showcase hero stills.
- **Wireframe & Closeup Views**: Always include `wireframe` (reveals triangle distribution and overly dense primitives) and `closeup` (reveals bevel quality and texture resolution).

## 6. Quality Improvement Methods
- **Side-by-Side Regression Comparison**: Use `scripts/compare.py` after each refinement pass to diff `validation-report.json` metrics and preview renders against the prior snapshot.
- **Neutral vs. Studio Check**: Inspect under `lighting=neutral` whenever colors look unexpectedly warm or washed out to separate material albedo issues from lighting color temperature.

## 7. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| Blank or single-color PNG (`std < 5`) | WebGL context failed or model scaled to `0` | Verify `--use-angle=swiftshader --enable-unsafe-swiftshader` and check `bbox` dimensions |
| Only bottom or back visible | Model authored facing `-Z` or inverted Y | Orient hero front toward `+Z` and ground with `helpers.groundObject(root, 0)` |
| Claims of "looks great" without viewing pixels | Hallucinated visual critique | Always tie claims strictly to verified tool outputs or actual viewed images |

## 8. Acceptance Criteria
- All 8 views and `contact_sheet.png` are generated and verified non-blank.
- Independent `GLTFLoader` verification reports `viewer_loaded: true` and `page_errors: 0`.
- Any identified visual or geometric defect is logged and addressed in the self-correction loop.
