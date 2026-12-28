# Reference 26 — Competitive Benchmarking Protocol (`code23d` vs. Meshy AI)

## 1. Scientific Integrity Policy (NON-NEGOTIABLE)
- **Never fabricate benchmark results, scores, or third-party outputs.**
- **Never claim superiority over Meshy AI (or any generative 3D system) without actual, side-by-side empirical evidence.**
- All comparisons must use **identical prompts** (and identical reference images where legally and practically available), rendered under the **exact same neutral + studio lighting** in `viewer.html`, and evaluated via **blind human review** whenever possible.

## 2. Eight Mandatory Benchmark Categories
The standardized prompt suite lives in `benchmarks/meshy_comparison/prompts.json` and spans all 8 domains:
1. **Mechanical Assemblies** — e.g., Skeletonized Swiss tourbillon watch movement & chamfered case (`swiss_tourbillon_chronograph`).
2. **Luxury Products** — e.g., Precision rangefinder film camera (`vintage_film_camera`).
3. **Vehicles** — e.g., Aerodynamic electric superbike (`futuristic_motorcycle`).
4. **Furniture** — e.g., Ergonomic executive office chair (`modern_office_chair`).
5. **Architectural Models** — e.g., Medieval fortified keep & curtain wall (`lowpoly_castle`).
6. **Organic Objects** — e.g., Classical sculpted Carrara marble anatomical bust (`sculpted_anatomical_bust`).
7. **Stylized Characters** — e.g., Articulated ceramic-armored humanoid robot (`detailed_robot`).
8. **Complex Environments** — e.g., Modern minimalist furnished bedroom (`modern_bedroom`).

## 3. Eight Evaluation Dimensions (1–10 Rubric)
1. **Visual Craftsmanship**: Overall sculptural quality, silhouette appeal, and artistic polish.
2. **Prompt Adherence**: Fidelity to every explicit structural, functional, and aesthetic requirement in the prompt.
3. **Geometric Accuracy**: Dimensional realism, symmetry where required, clean chamfers, zero melted/hallucinated blobs.
4. **Surface Detail**: Clarity of secondary, tertiary, and micro details without noisy artifacts or baked-in lighting errors.
5. **Material Realism**: Physically plausible PBR roughness, metalness, glass, fabric, and stone under **Neutral Inspect** lighting.
6. **Editability**: Can a developer/artist cleanly change a dimension, tooth count, color, or sub-part without regenerating from scratch?
7. **Structural Integrity**: Watertight/clean manifolds, grounded at `y = 0`, zero floating or accidentally intersecting parts.
8. **Export Compatibility**: Re-imports cleanly in standard glTF 2.0 viewers (Three.js, Blender, Babylon.js, Unreal/Unity) with preserved PBR maps.

## 4. Running a Fair Blind A/B Evaluation
1. Generate `code23d` assets using `python benchmarks/meshy_comparison/run_code23d_suite.py --quality EXTREME`.
2. Export matching Meshy AI `.glb` models using the **exact same prompts** from `benchmarks/meshy_comparison/prompts.json` and place them in `benchmarks/meshy_comparison/external_meshy/<id>/model.glb`.
3. Render both sets using the **exact same** `scripts/render.py --lighting neutral` and `--lighting studio_dark` pipeline so lighting differences cannot bias the comparison.
4. Open `benchmarks/meshy_comparison/blind_eval_template.html` (served via `python -m http.server 8000`). The tool randomizes Model A vs. Model B per category, conceals provenance until submission, and exports a verified JSON scorecard (`blind-evaluation-results.json`).

## 5. Honest Trade-Off Summary (Expected Strengths)
- **Where code-driven `code23d` excels**: Parametric dimensional precision, clean hard-surface chamfers/gears/threads, deterministic reproducibility, 100% editable source code, zero melted-mesh artifacts, and zero paid API costs.
- **Where dedicated generative 3D models (e.g., Meshy AI) often excel**: Rapid freeform organic/character sculpting from single concepts without manually encoding anatomical landmarks in code.
- Bridging that gap is why `code23d v3.0` introduces **Dual Contouring, Catmull-Clark Subdivision, NURBS, Procedural Sculpting (`sculpt.mjs`), 4-Level Detail Intelligence, and 2K/4K Layered PBR**.
