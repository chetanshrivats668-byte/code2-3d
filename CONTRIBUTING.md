# Contributing to code23d

Thank you for helping turn coding agents into stronger 3D technical artists.

## Core Principles

1. **Actionable Engineering Over Generic Advice**: Never write vague instructions like *"make it realistic"* or *"optimize the mesh"*. Specify exact parameters, Blender 4.x+ API calls, inspection criteria, and concrete recovery steps.
2. **Real Execution Only**: Never commit fabricated benchmark numbers, synthetic renders, or untested CLI flags.
3. **Platform Independence**: Core scripts must work on Windows, Linux, and macOS using Python 3.10+ standard library wherever possible.
4. **Graceful Degradation**: Optional engines (CadQuery, OpenSCAD, Three.js, trimesh) and optional Python packages (`Pillow`, `numpy`) must never break core CLI execution when absent.

## Adding or Editing Reference Documents

Every file in `references/` must maintain the 14-section structure:
1. Objective
2. Required Inputs
3. Relevant Concepts
4. Technique Selection Guide
5. Detailed Implementation Workflow
6. Working Code Examples
7. Advanced Techniques
8. Quality Improvement Methods
9. Common Mistakes
10. Failure Detection
11. Correction Strategies
12. Quality Checklist
13. Acceptance Criteria
14. Relevant Cross-References

## Adding Knowledge Guides

Files in `knowledge/` must cover:
- Typical component structures
- Real-world proportions (in meters)
- Construction techniques (non-primitive-only)
- Common PBR materials
- Primary / secondary / tertiary detail distribution
- Common modelling mistakes
- Recommended validation checks & usage profile
- Suitable export formats

## Running Tests

```bash
# Run all unit tests (no Blender required)
python -m unittest discover -s tests -v

# Or with pytest if installed
pytest -v
```

Blender integration tests in `tests/test_blender_integration.py` automatically run when `blender` is detected and skip cleanly with an explanation when absent.

## Pull Request Checklist

- [ ] `SKILL.md` frontmatter validates against the Agent Skills specification (`name`, `description`).
- [ ] All unit tests pass (`python -m unittest discover -s tests -v`).
- [ ] No absolute user paths or hardcoded secrets in scripts or examples.
- [ ] New CLI flags are documented in `README.md` and covered by `tests/test_cli_and_security.py`.
