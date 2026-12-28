"""Blender-free 3D geometry validation for GLB, glTF, OBJ, STL, and PLY files."""

from __future__ import annotations

import json
import struct
from pathlib import Path
from typing import Dict, List, Optional, Tuple


def inspect_glb(path: Path) -> Dict[str, object]:
    data = path.read_bytes()
    if len(data) < 20 or data[:4] != b"glTF":
        raise ValueError(f"Not a valid GLB file: {path}")
    version, total_len = struct.unpack("<II", data[4:12])
    chunk_len, chunk_type = struct.unpack("<I4s", data[12:20])
    if chunk_type != b"JSON":
        raise ValueError("GLB first chunk is not JSON")
    gltf = json.loads(data[20 : 20 + chunk_len].decode("utf-8"))
    return _summarize_gltf_dict(gltf, path, file_format="glb", version=version, file_bytes=len(data))


def inspect_gltf(path: Path) -> Dict[str, object]:
    gltf = json.loads(path.read_text(encoding="utf-8"))
    return _summarize_gltf_dict(gltf, path, file_format="gltf", version=2, file_bytes=path.stat().st_size)


def _mat4_mul(a: List[float], b: List[float]) -> List[float]:
    """Multiply two column-major 4x4 matrices (glTF convention)."""
    out = [0.0] * 16
    for col in range(4):
        for row in range(4):
            out[col * 4 + row] = (
                a[0 * 4 + row] * b[col * 4 + 0]
                + a[1 * 4 + row] * b[col * 4 + 1]
                + a[2 * 4 + row] * b[col * 4 + 2]
                + a[3 * 4 + row] * b[col * 4 + 3]
            )
    return out


def _node_local_matrix(node: Dict[str, object]) -> List[float]:
    if "matrix" in node and len(node["matrix"]) == 16:
        return [float(v) for v in node["matrix"]]
    tx, ty, tz = [float(v) for v in node.get("translation", [0.0, 0.0, 0.0])]
    qx, qy, qz, qw = [float(v) for v in node.get("rotation", [0.0, 0.0, 0.0, 1.0])]
    sx, sy, sz = [float(v) for v in node.get("scale", [1.0, 1.0, 1.0])]

    x2, y2, z2 = qx + qx, qy + qy, qz + qz
    xx, xy, xz = qx * x2, qx * y2, qx * z2
    yy, yz, zz = qy * y2, qy * z2, qz * z2
    wx, wy, wz = qw * x2, qw * y2, qw * z2

    return [
        (1.0 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0.0,
        (xy - wz) * sy, (1.0 - (xx + zz)) * sy, (yz + wx) * sy, 0.0,
        (xz + wy) * sz, (yz - wx) * sz, (1.0 - (xx + yy)) * sz, 0.0,
        tx, ty, tz, 1.0,
    ]


def _transform_point(m: List[float], x: float, y: float, z: float) -> Tuple[float, float, float]:
    return (
        m[0] * x + m[4] * y + m[8] * z + m[12],
        m[1] * x + m[5] * y + m[9] * z + m[13],
        m[2] * x + m[6] * y + m[10] * z + m[14],
    )


def _summarize_gltf_dict(
    gltf: Dict[str, object], path: Path, file_format: str, version: int, file_bytes: int
) -> Dict[str, object]:
    accessors = gltf.get("accessors", [])
    meshes = gltf.get("meshes", [])
    nodes = gltf.get("nodes", [])
    scenes = gltf.get("scenes", [])
    materials = gltf.get("materials", [])
    textures = gltf.get("textures", [])
    images = gltf.get("images", [])
    animations = gltf.get("animations", [])

    total_verts = 0
    total_tris = 0
    mesh_bboxes: Dict[int, Tuple[List[float], List[float]]] = {}

    for m_idx, mesh in enumerate(meshes):
        m_min = [float("inf")] * 3
        m_max = [float("-inf")] * 3
        for prim in mesh.get("primitives", []):
            attrs = prim.get("attributes", {})
            pos_idx = attrs.get("POSITION")
            if pos_idx is not None and pos_idx < len(accessors):
                acc = accessors[pos_idx]
                v_count = int(acc.get("count", 0))
                total_verts += v_count
                if "min" in acc and "max" in acc and len(acc["min"]) == 3:
                    for i in range(3):
                        m_min[i] = min(m_min[i], float(acc["min"][i]))
                        m_max[i] = max(m_max[i], float(acc["max"][i]))
            ind_idx = prim.get("indices")
            if ind_idx is not None and ind_idx < len(accessors):
                total_tris += int(accessors[ind_idx].get("count", 0)) // 3
            elif pos_idx is not None and pos_idx < len(accessors):
                total_tris += int(accessors[pos_idx].get("count", 0)) // 3
        if m_min[0] != float("inf"):
            mesh_bboxes[m_idx] = (m_min, m_max)

    min_pt = [float("inf")] * 3
    max_pt = [float("-inf")] * 3

    def _expand_box_with_matrix(bmin: List[float], bmax: List[float], mat: List[float]) -> None:
        for cx in (bmin[0], bmax[0]):
            for cy in (bmin[1], bmax[1]):
                for cz in (bmin[2], bmax[2]):
                    wx, wy, wz = _transform_point(mat, cx, cy, cz)
                    min_pt[0] = min(min_pt[0], wx); max_pt[0] = max(max_pt[0], wx)
                    min_pt[1] = min(min_pt[1], wy); max_pt[1] = max(max_pt[1], wy)
                    min_pt[2] = min(min_pt[2], wz); max_pt[2] = max(max_pt[2], wz)

    if nodes:
        ident = [
            1.0, 0.0, 0.0, 0.0,
            0.0, 1.0, 0.0, 0.0,
            0.0, 0.0, 1.0, 0.0,
            0.0, 0.0, 0.0, 1.0,
        ]
        child_set = set()
        for n in nodes:
            for c in n.get("children", []):
                child_set.add(c)
        if scenes:
            scene_idx = int(gltf.get("scene", 0))
            root_nodes = scenes[scene_idx].get("nodes", []) if scene_idx < len(scenes) else []
        else:
            root_nodes = [i for i in range(len(nodes)) if i not in child_set]

        def _walk(node_idx: int, parent_mat: List[float]) -> None:
            if node_idx < 0 or node_idx >= len(nodes):
                return
            node = nodes[node_idx]
            world = _mat4_mul(parent_mat, _node_local_matrix(node))
            m_idx = node.get("mesh")
            if m_idx is not None and m_idx in mesh_bboxes:
                bmin, bmax = mesh_bboxes[m_idx]
                _expand_box_with_matrix(bmin, bmax, world)
            for c in node.get("children", []):
                _walk(c, world)

        for r in root_nodes:
            _walk(r, ident)

    if min_pt[0] == float("inf"):
        for bmin, bmax in mesh_bboxes.values():
            for i in range(3):
                min_pt[i] = min(min_pt[i], bmin[i])
                max_pt[i] = max(max_pt[i], bmax[i])

    if min_pt[0] == float("inf"):
        min_pt = [0.0, 0.0, 0.0]
        max_pt = [0.0, 0.0, 0.0]

    dims = [round(max_pt[i] - min_pt[i], 4) for i in range(3)]
    return {
        "file": str(path),
        "format": file_format,
        "gltf_version": version,
        "file_size_bytes": file_bytes,
        "mesh_count": len(meshes),
        "material_count": len(materials),
        "texture_count": len(textures),
        "image_count": len(images),
        "animation_count": len(animations),
        "vertex_count": total_verts,
        "triangle_count": total_tris,
        "bbox_min": [round(x, 4) for x in min_pt],
        "bbox_max": [round(x, 4) for x in max_pt],
        "dimensions_m": dims,
    }


def inspect_obj(path: Path) -> Dict[str, object]:
    verts: List[Tuple[float, float, float]] = []
    tris = 0
    for line in path.read_text(encoding="utf-8", errors="ignore").splitlines():
        if line.startswith("v "):
            parts = line.split()
            if len(parts) >= 4:
                verts.append((float(parts[1]), float(parts[2]), float(parts[3])))
        elif line.startswith("f "):
            parts = line.split()[1:]
            if len(parts) >= 3:
                tris += len(parts) - 2
    if verts:
        min_pt = [min(v[i] for v in verts) for i in range(3)]
        max_pt = [max(v[i] for v in verts) for i in range(3)]
    else:
        min_pt = [0.0, 0.0, 0.0]
        max_pt = [0.0, 0.0, 0.0]
    dims = [round(max_pt[i] - min_pt[i], 4) for i in range(3)]
    return {
        "file": str(path),
        "format": "obj",
        "file_size_bytes": path.stat().st_size,
        "mesh_count": 1 if verts else 0,
        "vertex_count": len(verts),
        "triangle_count": tris,
        "bbox_min": [round(x, 4) for x in min_pt],
        "bbox_max": [round(x, 4) for x in max_pt],
        "dimensions_m": dims,
    }


def inspect_stl(path: Path) -> Dict[str, object]:
    data = path.read_bytes()
    if len(data) >= 84:
        tri_count = struct.unpack("<I", data[80:84])[0]
        if 84 + tri_count * 50 == len(data):
            min_pt = [float("inf")] * 3
            max_pt = [float("-inf")] * 3
            offset = 84
            for _ in range(tri_count):
                vals = struct.unpack("<12f", data[offset : offset + 48])
                for vi in range(3):
                    vx, vy, vz = vals[3 + vi * 3 : 6 + vi * 3]
                    min_pt[0] = min(min_pt[0], vx); max_pt[0] = max(max_pt[0], vx)
                    min_pt[1] = min(min_pt[1], vy); max_pt[1] = max(max_pt[1], vy)
                    min_pt[2] = min(min_pt[2], vz); max_pt[2] = max(max_pt[2], vz)
                offset += 50
            if min_pt[0] == float("inf"):
                min_pt = [0.0, 0.0, 0.0]
                max_pt = [0.0, 0.0, 0.0]
            dims = [round(max_pt[i] - min_pt[i], 4) for i in range(3)]
            return {
                "file": str(path),
                "format": "stl_binary",
                "file_size_bytes": len(data),
                "mesh_count": 1 if tri_count else 0,
                "vertex_count": tri_count * 3,
                "triangle_count": tri_count,
                "bbox_min": [round(x, 4) for x in min_pt],
                "bbox_max": [round(x, 4) for x in max_pt],
                "dimensions_m": dims,
            }
    # ASCII STL fallback
    verts = []
    for line in data.decode("utf-8", errors="ignore").splitlines():
        s = line.strip()
        if s.startswith("vertex "):
            parts = s.split()
            if len(parts) >= 4:
                verts.append((float(parts[1]), float(parts[2]), float(parts[3])))
    min_pt = [min(v[i] for v in verts) for i in range(3)] if verts else [0.0, 0.0, 0.0]
    max_pt = [max(v[i] for v in verts) for i in range(3)] if verts else [0.0, 0.0, 0.0]
    return {
        "file": str(path),
        "format": "stl_ascii",
        "file_size_bytes": len(data),
        "mesh_count": 1 if verts else 0,
        "vertex_count": len(verts),
        "triangle_count": len(verts) // 3,
        "bbox_min": [round(x, 4) for x in min_pt],
        "bbox_max": [round(x, 4) for x in max_pt],
        "dimensions_m": [round(max_pt[i] - min_pt[i], 4) for i in range(3)],
    }


def inspect_ply(path: Path) -> Dict[str, object]:
    lines = path.read_text(encoding="utf-8", errors="ignore").splitlines()
    v_count = 0
    f_count = 0
    header_end = 0
    is_ascii = True
    for i, line in enumerate(lines):
        if line.startswith("format ") and "binary" in line:
            is_ascii = False
        elif line.startswith("element vertex "):
            v_count = int(line.split()[-1])
        elif line.startswith("element face "):
            f_count = int(line.split()[-1])
        elif line.strip() == "end_header":
            header_end = i + 1
            break

    min_pt = [float("inf")] * 3
    max_pt = [float("-inf")] * 3
    if is_ascii and v_count > 0:
        for line in lines[header_end : header_end + v_count]:
            parts = line.split()
            if len(parts) >= 3:
                for k in range(3):
                    val = float(parts[k])
                    min_pt[k] = min(min_pt[k], val)
                    max_pt[k] = max(max_pt[k], val)
    if min_pt[0] == float("inf"):
        min_pt = [0.0, 0.0, 0.0]
        max_pt = [0.0, 0.0, 0.0]
    return {
        "file": str(path),
        "format": "ply",
        "file_size_bytes": path.stat().st_size,
        "mesh_count": 1 if v_count > 0 else 0,
        "vertex_count": v_count,
        "triangle_count": f_count,
        "bbox_min": [round(x, 4) for x in min_pt],
        "bbox_max": [round(x, 4) for x in max_pt],
        "dimensions_m": [round(max_pt[i] - min_pt[i], 4) for i in range(3)],
    }


def inspect_mesh_file(path: Path) -> Dict[str, object]:
    ext = path.suffix.lower()
    if ext == ".glb":
        return inspect_glb(path)
    if ext == ".gltf":
        return inspect_gltf(path)
    if ext == ".obj":
        return inspect_obj(path)
    if ext == ".stl":
        return inspect_stl(path)
    if ext == ".ply":
        return inspect_ply(path)
    raise ValueError(f"Unsupported mesh format for Blender-free inspection: {ext}")


def validate_metrics(
    metrics: Dict[str, object],
    spec: Optional[Dict[str, object]] = None,
    max_triangles: Optional[int] = None,
    min_triangles: int = 12,
    scale_tolerance: float = 0.15,
    ground_tolerance_m: float = 0.01,
) -> Dict[str, object]:
    """Validate inspected mesh metrics against geometry and specification checks.

    High-poly and ultra-high-poly meshes (including millions of triangles in
    EXTREME mode) are permitted by default when max_triangles is None or <= 0.
    Critical failures (empty geometry, collapsed bbox, missing materials in GLB,
    grounding error, or spec dimension mismatch beyond tolerance) always force
    passed=False and cap the numeric score at 49.0 so severe defects cannot hide
    behind a high average score.
    """
    checks: List[Dict[str, object]] = []
    tris = int(metrics.get("triangle_count", 0))
    verts = int(metrics.get("vertex_count", 0))
    dims = [float(d) for d in metrics.get("dimensions_m", [0.0, 0.0, 0.0])]
    bbox_min = [float(x) for x in metrics.get("bbox_min", [0.0, 0.0, 0.0])]

    checks.append({
        "name": "non_empty_geometry",
        "critical": True,
        "passed": tris >= min_triangles and verts >= 4,
        "detail": f"vertices={verts}, triangles={tris} (min={min_triangles})",
    })
    if max_triangles is not None and max_triangles > 0:
        checks.append({
            "name": "triangle_budget",
            "critical": False,
            "passed": tris <= max_triangles,
            "detail": f"triangles={tris} <= budget={max_triangles}",
        })
    else:
        checks.append({
            "name": "triangle_budget",
            "critical": False,
            "passed": True,
            "detail": f"triangles={tris} (unrestricted high-poly mode)",
        })
    checks.append({
        "name": "nonzero_bounding_box",
        "critical": True,
        "passed": all(d > 1e-4 for d in dims),
        "detail": f"dimensions_m={dims}",
    })
    checks.append({
        "name": "reasonable_scale",
        "critical": True,
        "passed": max(dims) <= 200.0 and max(dims) >= 0.01,
        "detail": f"max_dimension={max(dims):.4f}m",
    })
    if metrics.get("format") in ("glb", "gltf"):
        mat_count = int(metrics.get("material_count", 0))
        checks.append({
            "name": "materials_present",
            "critical": True,
            "passed": mat_count >= 1,
            "detail": f"material_count={mat_count}",
        })
        ground_y = bbox_min[1] if len(bbox_min) >= 2 else 0.0
        checks.append({
            "name": "grounded_at_zero",
            "critical": True,
            "passed": abs(ground_y) <= ground_tolerance_m,
            "detail": f"bbox_min_y={ground_y:.4f}m (tolerance=+/-{ground_tolerance_m:.3f}m)",
        })

    # Per-axis & max-dimension specification check
    if spec and isinstance(spec.get("dimensions_m"), dict):
        expected = spec["dimensions_m"]
        lo = 1.0 - scale_tolerance
        hi = 1.0 + scale_tolerance
        exp_max = max(float(v) for v in expected.values() if isinstance(v, (int, float)))
        act_max = max(dims)
        ratio = act_max / exp_max if exp_max > 0 else 1.0
        checks.append({
            "name": "spec_scale_match",
            "critical": True,
            "passed": lo <= ratio <= hi,
            "detail": f"actual_max={act_max:.3f}m vs spec_max={exp_max:.3f}m (ratio={ratio:.2f}, allowed={lo:.2f}..{hi:.2f})",
        })

        axis_map = [("x", 0), ("y", 1), ("z", 2)]
        axis_failures: List[str] = []
        axis_details: List[str] = []
        for key, idx in axis_map:
            if key in expected and isinstance(expected[key], (int, float)) and float(expected[key]) > 0:
                exp_v = float(expected[key])
                act_v = dims[idx]
                r = act_v / exp_v
                axis_details.append(f"{key}:{act_v:.3f}/{exp_v:.3f}m({r:.2f})")
                if not (lo <= r <= hi):
                    axis_failures.append(f"{key} ratio={r:.2f}")
        if axis_details:
            checks.append({
                "name": "spec_axis_dimensions_match",
                "critical": True,
                "passed": len(axis_failures) == 0,
                "detail": ", ".join(axis_details) + (f" [MISMATCH: {'; '.join(axis_failures)}]" if axis_failures else ""),
            })

    passed_count = sum(1 for c in checks if c["passed"])
    critical_failures = [c["name"] for c in checks if c.get("critical") and not c["passed"]]
    raw_score = round(100.0 * passed_count / max(1, len(checks)), 1)
    score = min(raw_score, 49.0) if critical_failures else raw_score
    return {
        "passed": all(c["passed"] for c in checks),
        "score": score,
        "raw_score": raw_score,
        "critical_failures": critical_failures,
        "checks": checks,
        "metrics": metrics,
        "bbox_min_y": bbox_min[1] if len(bbox_min) >= 2 else 0.0,
    }
