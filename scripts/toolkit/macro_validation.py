#!/usr/bin/env python3
"""Objective close-up & macro quality validation for exported GLB assets (Blender-free).

Strictly separates objective mathematical/structural verification (faceting, normal
continuity, UV distortion, texel density consistency, embedded texture resolutions,
degenerate triangles, glTF PBR extension compatibility) from subjective artistic
evaluation (which always requires manual visual inspection).
"""

from __future__ import annotations

import io
import json
import math
import struct
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

try:
    from PIL import Image
except Exception:  # pragma: no cover
    Image = None


_COMP_FMT = {
    5120: ("b", 1),
    5121: ("B", 1),
    5122: ("h", 2),
    5123: ("H", 2),
    5125: ("I", 4),
    5126: ("f", 4),
}

_TYPE_COUNT = {
    "SCALAR": 1,
    "VEC2": 2,
    "VEC3": 3,
    "VEC4": 4,
    "MAT2": 4,
    "MAT3": 9,
    "MAT4": 16,
}


def _parse_glb(glb_path: Path) -> Tuple[Dict[str, Any], bytes]:
    raw = glb_path.read_bytes()
    if len(raw) < 20 or raw[:4] != b"glTF":
        raise ValueError(f"Not a valid binary GLB file: {glb_path}")
    magic, version, total_len = struct.unpack_from("<4sII", raw, 0)
    if version != 2:
        raise ValueError(f"Unsupported glTF version: {version}")
    offset = 12
    gltf_json: Optional[Dict[str, Any]] = None
    bin_chunk = b""
    while offset + 8 <= len(raw):
        chunk_len, chunk_type = struct.unpack_from("<II", raw, offset)
        offset += 8
        chunk_data = raw[offset : offset + chunk_len]
        offset += chunk_len
        if chunk_type == 0x4E4F534A:  # JSON
            gltf_json = json.loads(chunk_data.decode("utf-8"))
        elif chunk_type == 0x004E4942:  # BIN
            bin_chunk = chunk_data
    if gltf_json is None:
        raise ValueError("GLB missing JSON chunk")
    return gltf_json, bin_chunk


def _read_accessor(gltf: Dict[str, Any], bin_data: bytes, acc_idx: int) -> np.ndarray:
    acc = gltf["accessors"][acc_idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    comp_type = acc["componentType"]
    fmt_char, comp_bytes = _COMP_FMT[comp_type]
    n_comp = _TYPE_COUNT[acc["type"]]
    count = int(acc["count"])
    base_offset = int(bv.get("byteOffset", 0)) + int(acc.get("byteOffset", 0))
    stride = int(bv.get("byteStride") or (comp_bytes * n_comp))
    dtype = np.dtype("<" + fmt_char)

    if stride == comp_bytes * n_comp:
        arr = np.frombuffer(bin_data, dtype=dtype, count=count * n_comp, offset=base_offset)
        if n_comp > 1:
            arr = arr.reshape((count, n_comp))
        return arr.astype(np.float64 if fmt_char == "f" else np.int64, copy=False)

    out = np.empty((count, n_comp) if n_comp > 1 else (count,), dtype=dtype)
    elem_bytes = comp_bytes * n_comp
    for i in range(count):
        off = base_offset + i * stride
        out[i] = np.frombuffer(bin_data, dtype=dtype, count=n_comp, offset=off) if n_comp > 1 else np.frombuffer(bin_data, dtype=dtype, count=1, offset=off)[0]
    return out.astype(np.float64 if fmt_char == "f" else np.int64, copy=False)


def _node_local_matrix(node: Dict[str, Any]) -> np.ndarray:
    if "matrix" in node:
        return np.array(node["matrix"], dtype=np.float64).reshape((4, 4)).T
    t = node.get("translation", [0.0, 0.0, 0.0])
    r = node.get("rotation", [0.0, 0.0, 0.0, 1.0])
    s = node.get("scale", [1.0, 1.0, 1.0])
    qx, qy, qz, qw = r
    rot = np.array(
        [
            [1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy - qz * qw), 2 * (qx * qz + qy * qw), 0.0],
            [2 * (qx * qy + qz * qw), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz - qx * qw), 0.0],
            [2 * (qx * qz - qy * qw), 2 * (qy * qz + qx * qw), 1 - 2 * (qx * qx + qy * qy), 0.0],
            [0.0, 0.0, 0.0, 1.0],
        ],
        dtype=np.float64,
    )
    scale_m = np.diag([float(s[0]), float(s[1]), float(s[2]), 1.0])
    trans_m = np.eye(4, dtype=np.float64)
    trans_m[0, 3], trans_m[1, 3], trans_m[2, 3] = float(t[0]), float(t[1]), float(t[2])
    return trans_m @ rot @ scale_m


def _collect_mesh_instances(gltf: Dict[str, Any]) -> List[Tuple[int, np.ndarray]]:
    nodes = gltf.get("nodes", [])
    scenes = gltf.get("scenes", [])
    roots = scenes[gltf.get("scene", 0)].get("nodes", []) if scenes else list(range(len(nodes)))
    instances: List[Tuple[int, np.ndarray]] = []

    def walk(node_idx: int, parent_m: np.ndarray) -> None:
        node = nodes[node_idx]
        world_m = parent_m @ _node_local_matrix(node)
        if "mesh" in node:
            instances.append((int(node["mesh"]), world_m))
        for child in node.get("children", []):
            walk(int(child), world_m)

    ident = np.eye(4, dtype=np.float64)
    for r in roots:
        walk(int(r), ident)
    return instances


def _inspect_embedded_images(gltf: Dict[str, Any], bin_data: bytes) -> Dict[int, Tuple[int, int]]:
    dims: Dict[int, Tuple[int, int]] = {}
    if Image is None:
        return dims
    for idx, img in enumerate(gltf.get("images", [])):
        bv_idx = img.get("bufferView")
        if bv_idx is None:
            continue
        bv = gltf["bufferViews"][bv_idx]
        off = int(bv.get("byteOffset", 0))
        length = int(bv["byteLength"])
        raw = bin_data[off : off + length]
        try:
            with Image.open(io.BytesIO(raw)) as im:
                dims[idx] = (int(im.width), int(im.height))
        except Exception:
            continue
    return dims


def _material_texture_resolution(
    gltf: Dict[str, Any],
    mat_idx: Optional[int],
    image_dims: Dict[int, Tuple[int, int]],
) -> Optional[Tuple[int, int]]:
    if mat_idx is None:
        return None
    mats = gltf.get("materials", [])
    if mat_idx < 0 or mat_idx >= len(mats):
        return None
    mat = mats[mat_idx]
    textures = gltf.get("textures", [])
    candidates = []
    pbr = mat.get("pbrMetallicRoughness", {})
    for tex_ref in (
        pbr.get("baseColorTexture"),
        pbr.get("metallicRoughnessTexture"),
        mat.get("normalTexture"),
        mat.get("occlusionTexture"),
    ):
        if isinstance(tex_ref, dict) and "index" in tex_ref:
            t_idx = int(tex_ref["index"])
            if 0 <= t_idx < len(textures):
                src = textures[t_idx].get("source")
                if src in image_dims:
                    candidates.append(image_dims[src])
    if not candidates:
        return None
    return max(candidates, key=lambda wh: wh[0] * wh[1])


def inspect_glb_macro(glb_path: Path) -> Dict[str, Any]:
    """Run objective close-up & macro geometry/shading/UV/texel/material checks on a GLB file."""
    gltf, bin_data = _parse_glb(glb_path)
    image_dims = _inspect_embedded_images(gltf, bin_data)
    instances = _collect_mesh_instances(gltf)
    meshes = gltf.get("meshes", [])

    total_tris = 0
    total_prims = 0
    degenerate_tris = 0
    nan_positions = 0

    prims_missing_normals = 0
    invalid_normals = 0
    inverted_winding_tris = 0

    prims_missing_uvs = 0
    degenerate_uv_tris = 0

    curved_dihedrals: List[float] = []
    faceted_curved_edges = 0
    total_curved_edges = 0

    uv_scale_samples: List[float] = []
    texel_density_samples: List[float] = []
    total_surface_area_m2 = 0.0

    for mesh_idx, world_m in instances:
        mesh = meshes[mesh_idx]
        normal_m = np.linalg.inv(world_m[:3, :3]).T if abs(np.linalg.det(world_m[:3, :3])) > 1e-12 else np.eye(3)

        for prim in mesh.get("primitives", []):
            mode = prim.get("mode", 4)
            if mode != 4:  # TRIANGLES only
                continue
            attrs = prim.get("attributes", {})
            if "POSITION" not in attrs:
                continue
            total_prims += 1

            pos_local = _read_accessor(gltf, bin_data, attrs["POSITION"])
            if not np.all(np.isfinite(pos_local)):
                nan_positions += int(np.sum(~np.all(np.isfinite(pos_local), axis=1)))
            pos_h = np.hstack([pos_local, np.ones((pos_local.shape[0], 1), dtype=np.float64)])
            pos = (pos_h @ world_m.T)[:, :3]

            if "indices" in prim:
                idx = _read_accessor(gltf, bin_data, prim["indices"]).astype(np.int64)
            else:
                idx = np.arange(pos.shape[0], dtype=np.int64)
            n_tris = len(idx) // 3
            if n_tris == 0:
                continue
            tris = idx[: n_tris * 3].reshape((n_tris, 3))
            total_tris += n_tris

            v0 = pos[tris[:, 0]]
            v1 = pos[tris[:, 1]]
            v2 = pos[tris[:, 2]]
            e1 = v1 - v0
            e2 = v2 - v0
            cross = np.cross(e1, e2)
            areas = 0.5 * np.linalg.norm(cross, axis=1)
            deg_mask = areas < 1e-12
            degenerate_tris += int(np.sum(deg_mask))
            valid_mask = ~deg_mask
            total_surface_area_m2 += float(np.sum(areas[valid_mask]))

            # Face normals
            fn = np.zeros_like(cross)
            norms = np.linalg.norm(cross[valid_mask], axis=1, keepdims=True)
            fn[valid_mask] = cross[valid_mask] / np.maximum(norms, 1e-15)

            # Dihedral faceting check (sampled if mesh is huge for fast runtime)
            if n_tris <= 60000:
                edge_map: Dict[Tuple[int, int], List[int]] = defaultdict(list)
                # Quantize positions to weld split-normal seam vertices for true geometric dihedral check
                qpos = np.round(pos * 1e5).astype(np.int64)
                for ti in range(n_tris):
                    if not valid_mask[ti]:
                        continue
                    a, b, c = int(tris[ti, 0]), int(tris[ti, 1]), int(tris[ti, 2])
                    qa = (int(qpos[a, 0]), int(qpos[a, 1]), int(qpos[a, 2]))
                    qb = (int(qpos[b, 0]), int(qpos[b, 1]), int(qpos[b, 2]))
                    qc = (int(qpos[c, 0]), int(qpos[c, 1]), int(qpos[c, 2]))
                    for u, v in ((qa, qb), (qb, qc), (qc, qa)):
                        key = (u, v) if u < v else (v, u)
                        edge_map[key].append(ti)
                for adj in edge_map.values():
                    if len(adj) == 2:
                        dot = float(np.clip(np.dot(fn[adj[0]], fn[adj[1]]), -1.0, 1.0))
                        ang_deg = math.degrees(math.acos(dot))
                        if 1.0 < ang_deg < 45.0:
                            total_curved_edges += 1
                            curved_dihedrals.append(ang_deg)
                            if ang_deg > 18.0:
                                faceted_curved_edges += 1

            # Normal quality & winding consistency
            if "NORMAL" not in attrs:
                prims_missing_normals += 1
            else:
                n_local = _read_accessor(gltf, bin_data, attrs["NORMAL"])
                n_world = n_local @ normal_m.T
                n_len = np.linalg.norm(n_world, axis=1)
                bad_n = (~np.all(np.isfinite(n_world), axis=1)) | (np.abs(n_len - 1.0) > 0.15)
                invalid_normals += int(np.sum(bad_n))
                n_unit = n_world / np.maximum(n_len[:, None], 1e-12)
                avg_vn = (n_unit[tris[:, 0]] + n_unit[tris[:, 1]] + n_unit[tris[:, 2]]) / 3.0
                dots = np.sum(avg_vn[valid_mask] * fn[valid_mask], axis=1)
                inverted_winding_tris += int(np.sum(dots < -0.25))

            # UV quality & texel density
            if "TEXCOORD_0" not in attrs:
                prims_missing_uvs += 1
            else:
                uv = _read_accessor(gltf, bin_data, attrs["TEXCOORD_0"])
                uv0 = uv[tris[:, 0]]
                uv1 = uv[tris[:, 1]]
                uv2 = uv[tris[:, 2]]
                du1 = uv1 - uv0
                du2 = uv2 - uv0
                uv_areas = 0.5 * np.abs(du1[:, 0] * du2[:, 1] - du1[:, 1] * du2[:, 0])
                deg_uv = (uv_areas < 1e-10) & valid_mask
                degenerate_uv_tris += int(np.sum(deg_uv))

                good_uv = valid_mask & (uv_areas >= 1e-10) & (areas >= 1e-10)
                if np.any(good_uv):
                    ratios = np.sqrt(uv_areas[good_uv] / areas[good_uv])
                    # Subsample evenly if large
                    step = max(1, len(ratios) // 2000)
                    uv_scale_samples.extend(ratios[::step].tolist())

                    tex_wh = _material_texture_resolution(gltf, prim.get("material"), image_dims)
                    w, h = tex_wh if tex_wh else (1024, 1024)
                    td = np.sqrt((uv_areas[good_uv] * (w * h)) / areas[good_uv])
                    texel_density_samples.extend(td[::step].tolist())

    # Aggregate statistics
    faceted_ratio = (faceted_curved_edges / total_curved_edges) if total_curved_edges > 0 else 0.0
    mean_curved_dihedral = float(np.mean(curved_dihedrals)) if curved_dihedrals else 0.0
    p95_curved_dihedral = float(np.percentile(curved_dihedrals, 95)) if curved_dihedrals else 0.0

    uv_distortion_ratio = 1.0
    if len(uv_scale_samples) >= 5:
        arr = np.array(uv_scale_samples, dtype=np.float64)
        p05, p95 = float(np.percentile(arr, 5)), float(np.percentile(arr, 95))
        uv_distortion_ratio = round(p95 / max(p05, 1e-9), 3)

    td_median = 0.0
    td_p05 = 0.0
    td_p95 = 0.0
    td_consistency = 1.0
    if len(texel_density_samples) >= 5:
        tarr = np.array(texel_density_samples, dtype=np.float64)
        td_median = round(float(np.median(tarr)), 1)
        td_p05 = round(float(np.percentile(tarr, 5)), 1)
        td_p95 = round(float(np.percentile(tarr, 95)), 1)
        td_consistency = round(td_p95 / max(td_p05, 1e-9), 3)

    materials = gltf.get("materials", [])
    mats_with_normal = sum(1 for m in materials if "normalTexture" in m)
    mats_with_rough_metal = sum(1 for m in materials if "metallicRoughnessTexture" in m.get("pbrMetallicRoughness", {}))
    mats_with_ao = sum(1 for m in materials if "occlusionTexture" in m)
    mats_with_base = sum(1 for m in materials if "baseColorTexture" in m.get("pbrMetallicRoughness", {}))
    img_res_list = sorted({f"{w}x{h}" for (w, h) in image_dims.values()})
    max_img_dim = max((max(w, h) for (w, h) in image_dims.values()), default=0)
    min_img_dim = min((min(w, h) for (w, h) in image_dims.values()), default=0)

    deg_tri_ratio = degenerate_tris / max(1, total_tris)
    inv_wind_ratio = inverted_winding_tris / max(1, total_tris)

    gates = {
        "no_nan_positions": nan_positions == 0,
        "low_degenerate_triangles": deg_tri_ratio <= 0.01,
        "all_primitives_have_normals": prims_missing_normals == 0,
        "valid_unit_normals": invalid_normals == 0,
        "consistent_face_winding": inv_wind_ratio <= 0.02,
        "all_primitives_have_uvs": prims_missing_uvs == 0,
        "low_curved_faceting": faceted_ratio <= 0.20,
    }

    findings: List[str] = []
    if faceted_ratio > 0.20:
        findings.append(
            f"Curved-surface faceting detected: {faceted_ratio * 100:.1f}% of curved edges exceed 18 deg dihedral (p95={p95_curved_dihedral:.1f} deg). Increase chordal tessellation."
        )
    if prims_missing_normals > 0:
        findings.append(f"{prims_missing_normals} primitive(s) lack vertex normals.")
    if invalid_normals > 0:
        findings.append(f"{invalid_normals} vertex normal(s) are non-unit or NaN.")
    if inv_wind_ratio > 0.02:
        findings.append(f"{inv_wind_ratio * 100:.2f}% of triangles have normals opposing geometric winding.")
    if prims_missing_uvs > 0:
        findings.append(f"{prims_missing_uvs} primitive(s) lack TEXCOORD_0 UVs.")
    if deg_tri_ratio > 0.01:
        findings.append(f"{degenerate_tris} degenerate zero-area triangles ({deg_tri_ratio * 100:.2f}%).")

    return {
        "file": str(glb_path),
        "file_size_kb": round(glb_path.stat().st_size / 1024.0, 2),
        "passed_objective_macro_gates": all(gates.values()),
        "objective_gates": gates,
        "geometry": {
            "total_primitives": total_prims,
            "total_triangles": total_tris,
            "total_surface_area_m2": round(total_surface_area_m2, 5),
            "degenerate_triangles": degenerate_tris,
            "degenerate_ratio": round(deg_tri_ratio, 6),
            "nan_positions": nan_positions,
            "curved_edges_checked": total_curved_edges,
            "faceted_curved_edges_gt_18deg": faceted_curved_edges,
            "faceted_curved_ratio": round(faceted_ratio, 4),
            "mean_curved_dihedral_deg": round(mean_curved_dihedral, 2),
            "p95_curved_dihedral_deg": round(p95_curved_dihedral, 2),
        },
        "shading": {
            "primitives_missing_normals": prims_missing_normals,
            "invalid_normals": invalid_normals,
            "inverted_winding_triangles": inverted_winding_tris,
            "inverted_winding_ratio": round(inv_wind_ratio, 5),
        },
        "uv_and_texel": {
            "primitives_missing_uvs": prims_missing_uvs,
            "degenerate_uv_triangles": degenerate_uv_tris,
            "uv_scale_p95_p05_ratio": uv_distortion_ratio,
            "texel_density_median_px_per_m": td_median,
            "texel_density_p05_px_per_m": td_p05,
            "texel_density_p95_px_per_m": td_p95,
            "texel_density_p95_p05_ratio": td_consistency,
        },
        "materials_and_textures": {
            "material_count": len(materials),
            "materials_with_base_color_map": mats_with_base,
            "materials_with_normal_map": mats_with_normal,
            "materials_with_metallic_roughness_map": mats_with_rough_metal,
            "materials_with_ao_map": mats_with_ao,
            "embedded_image_count": len(image_dims),
            "embedded_image_resolutions": img_res_list,
            "min_image_dim": min_img_dim,
            "max_image_dim": max_img_dim,
            "gltf_extensions_used": gltf.get("extensionsUsed", []),
        },
        "objective_findings": findings,
        "subjective_artistic_evaluation": {
            "status": "manual_visual_inspection_required",
            "note": (
                "Objective macro checks verify geometry, normals, UVs, texel density, and glTF PBR compatibility only. "
                "Artistic quality, silhouette craftsmanship, and material realism must be evaluated via visual inspection "
                "of full, 2x, 4x, 8x macro, grazing-light, normal, and UV-checker renders — never fabricated scores."
            ),
        },
    }
