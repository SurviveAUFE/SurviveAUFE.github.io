"""Validate deployed assets using decoded GLB buffer data and independent node ID lists."""
import json
import math
import struct
import subprocess
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parents[1]
PUBLIC = REPO_ROOT / "docs/public"
MODELS = PUBLIC / "models"
IDS = {
    "east": "library mingde guangxue shensi boya bowen art lab training office1 office2 gym north_canteen south_canteen north_dorms south_dorms track_north track_south minghu plaza gate_south gate_west gate_east",
    "west": "tonghui auditorium library siyuan zhiyuan xingzhi office1 office2 guard canteen1 canteen2 supermarket bath meiyuan jingyuan faculty_dorms faculty_home hospital gym track courts lotus_pond gate_east",
}

NODE_DECODE_SCRIPT = r"""
import fs from 'node:fs';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const filePath = process.argv[1];
const raw = fs.readFileSync(filePath);
const magic = raw.toString('ascii', 0, 4);
const version = raw.readUInt32LE(4);
const total = raw.readUInt32LE(8);
const jsonLen = raw.readUInt32LE(12);
const jsonKind = raw.readUInt32LE(16);
if (magic !== 'glTF' || version !== 2 || total !== raw.length || jsonKind !== 0x4e4f534a) {
  throw new Error('Invalid GLB header');
}
const doc = JSON.parse(raw.subarray(20, 20 + jsonLen).toString('utf8'));
const binHeaderOffset = 20 + jsonLen;
const binLen = raw.readUInt32LE(binHeaderOffset);
const binKind = raw.readUInt32LE(binHeaderOffset + 4);
if (binKind !== 0x004e4942) {
  throw new Error('Missing GLB binary chunk');
}
const binary = raw.subarray(binHeaderOffset + 8, binHeaderOffset + 8 + binLen);

await MeshoptDecoder.ready;
const decodedViews = await Promise.all(
  (doc.bufferViews || []).map(async (view) => {
    const ext = view.extensions?.EXT_meshopt_compression;
    if (ext) {
      const start = ext.byteOffset || 0;
      const src = new Uint8Array(binary.buffer, binary.byteOffset + start, ext.byteLength);
      const out = await MeshoptDecoder.decodeGltfBufferAsync(
        ext.count,
        ext.byteStride,
        src,
        ext.mode,
        ext.filter || 'NONE',
      );
      return Buffer.from(out).toString('base64');
    }
    const start = view.byteOffset || 0;
    return Buffer.from(binary.subarray(start, start + view.byteLength)).toString('base64');
  }),
);
process.stdout.write(JSON.stringify(decodedViews));
"""


def decode_buffer_views(path, doc, binary):
    if "EXT_meshopt_compression" not in doc.get("extensionsRequired", []):
        views = []
        for view in doc.get("bufferViews", []):
            start = view.get("byteOffset", 0)
            views.append(bytes(binary[start : start + view["byteLength"]]))
        return views

    import base64

    proc = subprocess.run(
        ["node", "--input-type=module", "-e", NODE_DECODE_SCRIPT, str(path)],
        cwd=str(REPO_ROOT),
        check=True,
        capture_output=True,
        text=True,
    )
    return [base64.b64decode(item) for item in json.loads(proc.stdout)]


def read_meshes(path):
    raw = path.read_bytes()
    magic, version, total, size, kind = struct.unpack_from("<4sIIII", raw)
    assert (magic, version, total, kind) == (b"glTF", 2, len(raw), 0x4E4F534A)
    doc = json.loads(raw[20 : 20 + size])
    assert not doc.get("images")
    exts_req = set(doc.get("extensionsRequired", []))
    assert exts_req == {"EXT_meshopt_compression"}, f"Expected EXT_meshopt_compression, got: {exts_req}"
    assert not doc["buffers"][0].get("uri")
    binary = memoryview(raw)[28 + size :]
    decoded_views = decode_buffer_views(path, doc, binary)

    def values(idx):
        a = doc["accessors"][idx]
        bv_idx = a["bufferView"]
        view = doc["bufferViews"][bv_idx]
        buf = decoded_views[bv_idx]
        comp_type = a["componentType"]
        acc_type = a["type"]
        if acc_type == "VEC3":
            fmt = {5120: "<3b", 5121: "<3B", 5122: "<3h", 5123: "<3H", 5126: "<3f"}[comp_type]
        elif acc_type == "SCALAR":
            fmt = {5121: "<B", 5123: "<H", 5125: "<I"}[comp_type]
        else:
            raise AssertionError(f"Unsupported accessor type: {acc_type}")
        start = a.get("byteOffset", 0)
        stride = view.get("byteStride", struct.calcsize(fmt))
        rows = [struct.unpack_from(fmt, buf, start + i * stride) for i in range(a["count"])]
        if comp_type in (5120, 5121, 5122, 5123) and a.get("normalized"):
            denom = {5120: 127.0, 5121: 255.0, 5122: 32767.0, 5123: 65535.0}[comp_type]
            rows = [tuple(max(-1.0, v / denom) for v in r) for r in rows]
        return rows

    meshes = {}
    tris = 0
    road_triangles = []
    for node in doc["nodes"]:
        assert not {"children", "translation", "rotation", "scale", "matrix"}.intersection(node)
        points = []
        for p in doc["meshes"][node["mesh"]]["primitives"]:
            assert p.get("mode", 4) == 4
            pos = values(p["attributes"]["POSITION"])
            indices = [v[0] for v in values(p["indices"])]
            points.extend(pos[i] for i in indices)
            tris += len(indices) // 3
            if node["name"] == "ENV__streets":
                road_triangles.extend([pos[j] for j in indices[i : i + 3]] for i in range(0, len(indices), 3))
        meshes[node["name"]] = points
    return meshes, tris, road_triangles


def bounds(vertices):
    return [[f(col) for col in zip(*vertices)] for f in (min, max)]


def close(a, b, tol=0.025):
    return len(a) == len(b) and all(abs(x - y) <= tol for x, y in zip(a, b))


def on_street(point, tri):
    x, y, z = point
    if not 0.04 < y - max(v[1] for v in tri) < 0.17:
        return False
    cross = []
    for a, b in zip(tri, tri[1:] + tri[:1]):
        cross.append((b[0] - a[0]) * (z - a[2]) - (b[2] - a[2]) * (x - a[0]))
    return min(cross) >= -0.001 or max(cross) <= 0.001


def check():
    manifest = MODELS / "campus_metadata.json"
    meta = json.loads(manifest.read_text(encoding="utf8"))
    assert meta["version"] == 1 and meta["coordinateSystem"] == "gltf-y-up"
    for path in [manifest, *HERE.glob("*.py")]:
        assert not set(path.read_text(encoding="utf8")).intersection(map(chr, (8211, 8212)))
    for key, expected in IDS.items():
        path = MODELS / (key + "_campus.glb")
        assert path.stat().st_size <= 250000
        meshes, tris, roads = read_meshes(path)
        c = meta["campuses"][key]
        ids = {key + "_" + i for i in expected.split()}
        assert set(c["buildings"]) == ids
        assert {k[6:] for k in meshes if k.startswith("BLDG__")} == ids
        for ident, b in c["buildings"].items():
            assert b["id"] == ident and b["nodeName"] == "BLDG__" + ident and b["name"]
            lo, hi = bounds(meshes[b["nodeName"]])
            assert close(lo, b["bounds"]["min"]) and close(hi, b["bounds"]["max"])
            assert close([(x + y) / 2 for x, y in zip(lo, hi)], b["center"])
            assert b["labelAnchor"][1] > hi[1] and close(b["cameraTarget"], b["center"])
            assert math.dist(b["cameraPos"], b["center"]) > math.dist(lo, hi)
        lo, hi = bounds([v for vs in meshes.values() for v in vs])
        box = c["bounds"]
        assert close(lo, box["min"]) and close(hi, box["max"])
        assert close([b - a for a, b in zip(lo, hi)], box["size"])
        assert close([(a + b) / 2 for a, b in zip(lo, hi)], box["center"])
        for name in ("overview", "topdown"):
            cam = c["cameras"][name]
            assert cam["fov"] == 38 and close(cam["target"], box["center"])
            assert math.dist(cam["position"], cam["target"]) > box["size"][0]
        assert len(c["routes"]) == (3 if key == "east" else 2)
        for route in c["routes"]:
            assert all(route[k] for k in ("id", "name", "description", "color", "points"))
            for a, b in zip(route["points"], route["points"][1:]):
                for i in range(21):
                    p = [x + (y - x) * i / 20 for x, y in zip(a, b)]
                    assert any(on_street(p, t) for t in roads), (route["id"], p)
        hero = PUBLIC / "images" / (key + "_campus_3d.webp")
        with Image.open(hero) as im:
            assert im.format == "WEBP" and im.size == (1600, 1000) and not im.getexif()
        assert hero.stat().st_size <= 240000
        print(key, len(ids), "buildings,", len(meshes), "nodes,", tris, "triangles,", path.stat().st_size, "GLB bytes,", hero.stat().st_size, "WebP bytes")


if __name__ == "__main__":
    check()
