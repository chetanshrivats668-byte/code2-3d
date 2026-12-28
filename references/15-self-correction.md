# 15 — Iterative Self-Correction & Regression Control

## 1. When to Use This Guide
Follow this closed-loop protocol whenever `scripts/validate.py`, `scripts/verify_outputs.py`, or visual inspection detects a defect in scale, grounding, silhouette, materials, textures, or triangle budget.

## 2. Why Targeted Source Edits Beat Full Rewrites
The core advantage of `code23d` is that **3D geometry is clean, modular source code** (`source.mjs` or `source.py`). Instead of regenerating an asset from scratch when an armrest is too low or a gear spec drifts, make a surgical parametric edit, preserve the iteration snapshot, re-export, re-render, and diff metrics.

## 3. The 8-Stage Refinement Loop
$$\text{Plan} \to \text{Construct} \to \text{Render} \to \text{Inspect} \to \text{Validate} \to \text{Correct} \to \text{Compare} \to \text{Export}$$
1. **Snapshot First**: Copy the current `source.mjs` and `validation-report.json` before editing (e.g., `iterations/v1/`).
2. **Diagnose Root Cause**: Map every failed check or visual flaw to the exact builder function or `PARAMS` constant.
3. **Apply Minimal Fix**: Change only the offending parameter, curve profile, material slot, or transform.
4. **Re-Run & Compare**: Run `scripts/generate.py` -> `scripts/render.py` -> `scripts/validate.py` -> `scripts/compare.py`.
5. **Stop Condition**: Terminate when validation score reaches `100.0%` (all checks passing), all 8 previews pass verification, and no critical silhouette/material defects remain (typically 1–3 iterations).

## 4. Defect-to-Fix Playbook
| Detected Issue | Exact Code Fix in `source.mjs` |
|---|---|
| `spec_scale_match` failed | Align `PARAMS` dimensions with `specification.json` (or update `specification.json` if the design scope intentionally expanded) |
| `grounded_at_zero` failed (`minY != 0`) | Call `helpers.groundObject(root, 0)` as the final step before returning `{ root }` |
| `triangle_budget` exceeded | Lower `radialSegments` on small parts (`16 -> 10`) or switch repeated details to `createInstancedMeshes` |
| `has_materials` / `has_textures` low | Replace bare `MeshBasicMaterial` with `helpers.createMaterial("wood" / "brushed_metal" / "fabric")` and call `generateBoxUVs` |
| Silhouette looks blocky | Replace `BoxGeometry` with `createRoundedBox`, `createBeveledExtrusion`, or multi-ring `createLoft` |
| Floating sub-part | Compute child `position.y` directly from parent top coordinate minus `0.002 m` overlap |

## 5. Implementation Details & Working Example
```bash
# Re-generate, render, validate, and compare against previous iteration
python scripts/generate.py examples/mechanical_gear/source.mjs --output output/mechanical_gear
python scripts/render.py output/mechanical_gear
python scripts/validate.py output/mechanical_gear/model.glb --spec examples/mechanical_gear/specification.json --output output/mechanical_gear/validation-report.json
python scripts/compare.py output/mechanical_gear/validation-report-v1.json output/mechanical_gear/validation-report.json
```

## 6. Parameter Selection
- **Max Autonomous Iterations**: Cap automatic refinement loops at `3` iterations per asset so agents do not spin indefinitely on marginal tweaks.
- **Deterministic Seed Lock**: Keep `seed` constant during refinement so diffs isolate your structural fix rather than random noise shifts.

## 7. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| Fix breaks another sub-part | Hardcoded sibling coordinates instead of shared `PARAMS` | Refactor shared anchor coordinates into `PARAMS` once |
| Regression in texture count | Accidentally overwriting a textured material with a plain color | Run `compare.py` after every iteration and verify `texture_count` did not drop |

## 8. Acceptance Criteria
- Every refinement pass produces a measurable improvement in `validation-report.json` or visual framing without regressing passing checks.
- Final `source.mjs` is clean, readable, and reproduces the verified `.glb` deterministically.
