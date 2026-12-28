"""Blender-free Python 3D geometry & export toolkit (numpy + optional trimesh/manifold3d/scipy)."""

from __future__ import annotations

import json
import math
import struct
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple

import numpy as np


def has_trimesh() -> bool:
    try:
        import trimesh  # noqa: F401
        return True
    except Exception:
        return False


def has_manifold3d() -> bool:
    try:
        import manifold3d  # noqa: F401
        return True
    except Exception:
        return False


class PyMesh:
    """Lightweight indexed triangle mesh backed by numpy arrays."""

    def __init__(
        self,
        vertices: np.ndarray,
        faces: np.ndarray,
        name: str = "mesh",
        color: Tuple[float, float, float, float] = (0.75, 0.77, 0.8, 1.0),
        metallic: float = 0.1,
        roughness: float = 0.5,
    ):
        self.vertices = np.asarray(vertices, dtype=np.float32).reshape(-1, 3)
        self.faces = np.asarray(faces, dtype=np.uint32).reshape(-1, 3)
        self.name = name
        self.color = color
        self.metallic = float(metallic)
        self.roughness = float(roughness)

    def translate(self, dx: float, dy: float, dz: float) -> "PyMesh":
        self.vertices = self.vertices + np.array([dx, dy, dz], dtype=np.float32)
        return self

    def scale(self, sx: float, sy: Optional[float] = None, sz: Optional[float] = None) -> "PyMesh":
        sy = sx if sy is None else sy
        sz = sx if sz is None else sz
        self.vertices = self.vertices * np.array([sx, sy, sz], dtype=np.float32)
        return self

    def ground(self, center_xz: bool = True) -> "PyMesh":
        if len(self.vertices) == 0:
            return self
        mins = self.vertices.min(axis=0)
        maxs = self.vertices.max(axis=0)
        dx = -0.5 * (mins[0] + maxs[0]) if center_xz else 0.0
        dz = -0.5 * (mins[2] + maxs[2]) if center_xz else 0.0
        dy = -mins[1]
        return self.translate(dx, dy, dz)

    def compute_vertex_normals(self) -> np.ndarray:
        normals = np.zeros_like(self.vertices, dtype=np.float32)
        v0 = self.vertices[self.faces[:, 0]]
        v1 = self.vertices[self.faces[:, 1]]
        v2 = self.vertices[self.faces[:, 2]]
        fn = np.cross(v1 - v0, v2 - v0)
        for i in range(3):
            np.add.at(normals, self.faces[:, i], fn)
        lens = np.linalg.norm(normals, axis=1, keepdims=True)
        lens = np.where(lens < 1e-8, 1.0, lens)
        return (normals / lens).astype(np.float32)

    def stats(self) -> Dict[str, object]:
        mins = self.vertices.min(axis=0).tolist() if len(self.vertices) else [0, 0, 0]
        maxs = self.vertices.max(axis=0).tolist() if len(self.vertices) else [0, 0, 0]
        dims = [round(maxs[i] - mins[i], 4) for i in range(3)]
        return {
            "name": self.name,
            "vertex_count": int(len(self.vertices)),
            "triangle_count": int(len(self.faces)),
            "dimensions_m": dims,
            "bbox_min": [round(x, 4) for x in mins],
            "bbox_max": [round(x, 4) for x in maxs],
        }


def merge_meshes(meshes: Sequence[PyMesh], name: str = "merged") -> PyMesh:
    verts_list = []
    faces_list = []
    offset = 0
    for m in meshes:
        verts_list.append(m.vertices)
        faces_list.append(m.faces + offset)
        offset += len(m.vertices)
    if not verts_list:
        return PyMesh(np.zeros((0, 3), dtype=np.float32), np.zeros((0, 3), dtype=np.uint32), name=name)
    first = meshes[0]
    return PyMesh(
        np.vstack(verts_list),
        np.vstack(faces_list),
        name=name,
        color=first.color,
        metallic=first.metallic,
        roughness=first.roughness,
    )


def make_box(width: float = 1.0, height: float = 1.0, depth: float = 1.0, **kwargs) -> PyMesh:
    hx, hy, hz = width / 2.0, height / 2.0, depth / 2.0
    verts = np.array(
        [
            [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
            [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz],
        ],
        dtype=np.float32,
    )
    faces = np.array(
        [
            [0, 2, 1], [0, 3, 2],
            [4, 5, 6], [4, 6, 7],
            [0, 1, 5], [0, 5, 4],
            [2, 3, 7], [2, 7, 6],
            [0, 4, 7], [0, 7, 3],
            [1, 2, 6], [1, 6, 5],
        ],
        dtype=np.uint32,
    )
    return PyMesh(verts, faces, **kwargs)


def make_lathe(profile_ry: Sequence[Tuple[float, float]], segments: int = 32, **kwargs) -> PyMesh:
    n_prof = len(profile_ry)
    verts = []
    for r, y in profile_ry:
        for s in range(segments):
            a = 2.0 * math.pi * s / segments
            verts.append([r * math.cos(a), y, r * math.sin(a)])
    faces = []
    for p in range(n_prof - 1):
        for s in range(segments):
            sn = (s + 1) % segments
            a = p * segments + s
            b = p * segments + sn
            c = (p + 1) * segments + sn
            d = (p + 1) * segments + s
            faces.append([a, b, c])
            faces.append([a, c, d])
    return PyMesh(np.array(verts, dtype=np.float32), np.array(faces, dtype=np.uint32), **kwargs)


def boolean_op(mesh_a: PyMesh, mesh_b: PyMesh, op: str = "difference") -> PyMesh:
    """Boolean CSG using manifold3d or trimesh when installed."""
    if has_manifold3d():
        import manifold3d

        ma = manifold3d.Manifold(manifold3d.Mesh(mesh_a.vertices, mesh_a.faces))
        mb = manifold3d.Manifold(manifold3d.Mesh(mesh_b.vertices, mesh_b.faces))
        if op == "union":
            res = ma + mb
        elif op == "intersect":
            res = ma ^ mb
        else:
            res = ma - mb
        out = res.to_mesh()
        return PyMesh(out.vert_properties[:, :3], out.tri_verts, name=mesh_a.name, color=mesh_a.color)
    if has_trimesh():
        import trimesh

        ta = trimesh.Trimesh(vertices=mesh_a.vertices, faces=mesh_a.faces)
        tb = trimesh.Trimesh(vertices=mesh_b.vertices, faces=mesh_b.faces)
        res = trimesh.boolean.boolean_manifold([ta, tb], operation=op)
        return PyMesh(res.vertices, res.faces, name=mesh_a.name, color=mesh_a.color)
    raise RuntimeError("Python boolean_op requires 'manifold3d' or 'trimesh'. Install via: pip install manifold3d trimesh")


def export_obj(mesh: PyMesh, out_path: Path) -> Path:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    lines = [f"# Exported by code23d pymesh ({mesh.name})"]
    for v in mesh.vertices:
        lines.append(f"v {v[0]:.6f} {v[1]:.6f} {v[2]:.6f}")
    for f in mesh.faces:
        lines.append(f"f {int(f[0]) + 1} {int(f[1]) + 1} {int(f[2]) + 1}")
    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return out_path


def export_stl(mesh: PyMesh, out_path: Path) -> Path:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    header = b"code23d binary STL".ljust(80, b"\x00")
    buf = bytearray(header)
    buf += struct.pack("<I", len(mesh.faces))
    v = mesh.vertices
    for f in mesh.faces:
        p0, p1, p2 = v[f[0]], v[f[1]], v[f[2]]
        n = np.cross(p1 - p0, p2 - p0)
        nl = np.linalg.norm(n)
        if nl > 1e-8:
            n = n / nl
        buf += struct.pack("<12fH", float(n[0]), float(n[1]), float(n[2]),
                           float(p0[0]), float(p0[1]), float(p0[2]),
                           float(p1[0]), float(p1[1]), float(p1[2]),
                           float(p2[0]), float(p2[1]), float(p2[2]), 0)
    out_path.write_bytes(bytes(buf))
    return out_path


def export_ply(mesh: PyMesh, out_path: Path) -> Path:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    header = [
        "ply",
        "format ascii 1.0",
        f"element vertex {len(mesh.vertices)}",
        "property float x",
        "property float y",
        "property float z",
        f"element face {len(mesh.faces)}",
        "property list uchar int vertex_indices",
        "end_header",
    ]
    lines = header + [f"{v[0]:.6f} {v[1]:.6f} {v[2]:.6f}" for v in mesh.vertices]
    lines += [f"3 {int(f[0])} {int(f[1])} {int(f[2])}" for f in mesh.faces]
    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return out_path


def export_glb(meshes: Sequence[PyMesh], out_path: Path) -> Path:
    """Pure-Python glTF 2.0 binary (.glb) writer with PBR materials and normals."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    bin_chunks = bytearray()
    buffer_views = []
    accessors = []
    materials = []
    gltf_meshes = []
    nodes = []

    def append_bytes(raw: bytes, target: int) -> int:
        while len(bin_chunks) % 4 != 0:
            bin_chunks.append(0)
        offset = len(bin_chunks)
        bin_chunks.extend(raw)
        bv_idx = len(buffer_views)
        buffer_views.append({"buffer": 0, "byteOffset": offset, "byteLength": len(raw), "target": target})
        return bv_idx

    for idx, m in enumerate(meshes):
        pos = np.ascontiguousarray(m.vertices, dtype=np.float32)
        nrm = np.ascontiguousarray(m.compute_vertex_normals(), dtype=np.float32)
        ind = np.ascontiguousarray(m.faces.reshape(-1), dtype=np.uint32)

        bv_pos = append_bytes(pos.tobytes(), 34962)
        bv_nrm = append_bytes(nrm.tobytes(), 34962)
        bv_ind = append_bytes(ind.tobytes(), 34963)

        acc_pos = len(accessors)
        accessors.append({
            "bufferView": bv_pos,
            "componentType": 5126,
            "count": int(len(pos)),
            "type": "VEC3",
            "min": [float(x) for x in pos.min(axis=0)] if len(pos) else [0.0, 0.0, 0.0],
            "max": [float(x) for x in pos.max(axis=0)] if len(pos) else [0.0, 0.0, 0.0],
        })
        acc_nrm = len(accessors)
        accessors.append({
            "bufferView": bv_nrm,
            "componentType": 5126,
            "count": int(len(nrm)),
            "type": "VEC3",
        })
        acc_ind = len(accessors)
        accessors.append({
            "bufferView": bv_ind,
            "componentType": 5125,
            "count": int(len(ind)),
            "type": "SCALAR",
        })

        mat_idx = len(materials)
        materials.append({
            "name": f"{m.name}_mat",
            "pbrMetallicRoughness": {
                "baseColorFactor": [float(c) for c in m.color],
                "metallicFactor": m.metallic,
                "roughnessFactor": m.roughness,
            },
        })
        gltf_meshes.append({
            "name": m.name,
            "primitives": [{"attributes": {"POSITION": acc_pos, "NORMAL": acc_nrm}, "indices": acc_ind, "material": mat_idx}],
        })
        nodes.append({"name": m.name, "mesh": idx})

    while len(bin_chunks) % 4 != 0:
        bin_chunks.append(0)

    gltf = {
        "asset": {"version": "2.0", "generator": "code23d pymesh"},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes,
        "meshes": gltf_meshes,
        "materials": materials,
        "buffers": [{"byteLength": len(bin_chunks)}],
        "bufferViews": buffer_views,
        "accessors": accessors,
    }
    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_chunks)
    glb = bytearray()
    glb += struct.pack("<4sII", b"glTF", 2, total_len)
    glb += struct.pack("<I4s", len(json_bytes), b"JSON")
    glb += json_bytes
    glb += struct.pack("<I4s", len(bin_chunks), b"BIN\x00")
    glb += bin_chunks
    out_path.write_bytes(bytes(glb))
    return out_path
