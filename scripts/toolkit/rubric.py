"""Structured Quality Evaluation System for code23d.

Separates objective metrics from subjective visual inspection scores,
applies usage-specific weights, and enforces hard-failure overrides.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

RUBRIC_PATH = Path(__file__).resolve().parents[2] / "assets" / "quality_rubric.json"

OBJECTIVE_CATEGORIES = frozenset({"geometry_integrity", "optimization", "export_integrity"})
VISUAL_CATEGORIES = frozenset(
    {"prompt_alignment", "shape_and_silhouette", "proportions", "materials_and_textures", "detail_quality"}
)


def load_rubric() -> dict[str, Any]:
    return json.loads(RUBRIC_PATH.read_text(encoding="utf-8"))


def evaluate_quality(
    *,
    usage: str = "default",
    objective_scores: dict[str, float],
    visual_scores: dict[str, float] | None = None,
    hard_failures: list[str] | None = None,
) -> dict[str, Any]:
    """Compute weighted quality report without fabricating unperformed visual scores."""
    rubric = load_rubric()
    weights = rubric.get("usage_profiles", {}).get(usage, rubric["default_weights"])
    threshold = float(rubric.get("pass_threshold", 0.75))
    hard_failures = list(hard_failures or [])

    combined: dict[str, float | None] = {}
    for k in weights:
        if k in objective_scores and objective_scores[k] is not None:
            combined[k] = max(0.0, min(1.0, float(objective_scores[k])))
        elif visual_scores and k in visual_scores and visual_scores[k] is not None:
            combined[k] = max(0.0, min(1.0, float(visual_scores[k])))
        else:
            combined[k] = None

    scored_weight = sum(w for k, w in weights.items() if combined[k] is not None)
    weighted_sum = sum(w * combined[k] for k, w in weights.items() if combined[k] is not None)  # type: ignore[operator]
    normalized_score = round(weighted_sum / scored_weight, 4) if scored_weight > 0 else 0.0

    unscored = [k for k, v in combined.items() if v is None and weights.get(k, 0.0) > 0.0]
    visual_performed = visual_scores is not None and any(
        visual_scores.get(k) is not None for k in VISUAL_CATEGORIES
    )

    passed = (len(hard_failures) == 0) and (normalized_score >= threshold)
    return {
        "usage": usage,
        "visual_inspection_performed": visual_performed,
        "hard_failures": hard_failures,
        "hard_failure_triggered": len(hard_failures) > 0,
        "normalized_score": normalized_score,
        "scored_weight_coverage": round(scored_weight, 4),
        "pass_threshold": threshold,
        "passed": passed,
        "scores": combined,
        "unscored_categories": unscored,
    }
