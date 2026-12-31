"""Convert the Gaz69 GLB from Objaverse into M461 game panels.

    python scripts/import-m461.py "release/GAZ-69 original.glb"
    node scripts/panel-shapes.mjs

Use numpy 2.0.2, trimesh 4.12.2, networkx 3.2.1 and scipy 1.13.1.
The component indices below correspond to the file credited in
public/car/credits.txt. The runtime needs only the baked geometry.
"""

import base64
import hashlib
import sys
from pathlib import Path
import numpy as np, struct, json, trimesh


def read(f):
    b = Path(f).read_bytes()
    if (
        hashlib.sha256(b).hexdigest()
        != "58f00f862ff157f42d2d2f4b6371e0d4d69e4db2596471c5d5eea204f7d26835"
    ):
        raise SystemExit(
            "Expected the original Objaverse Gaz69 GLB. See public/car/credits.txt."
        )
    n = struct.unpack("<I", b[12:16])[0]
    g = json.loads(b[20 : 20 + n])
    buf = b[28 + n :]

    def get(i):
        a = g["accessors"][i]
        v = g["bufferViews"][a["bufferView"]]
        sz = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]
        dt = np.dtype({5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]])
        return np.ndarray(
            (a["count"], sz),
            dt,
            buf,
            a.get("byteOffset", 0) + v.get("byteOffset", 0),
            (v.get("byteStride", sz * dt.itemsize), dt.itemsize),
        ).copy()

    out = []
    for m in g["meshes"]:
        p = m["primitives"][0]
        v = get(p["attributes"]["POSITION"])
        t = trimesh.Trimesh(v, get(p["indices"]).reshape(-1, 3), process=False)
        t.merge_vertices(digits_vertex=4)
        out.append(t)
    return out


root = Path(__file__).resolve().parents[1] / "src/cars/m461"
if len(sys.argv) != 2:
    raise SystemExit(__doc__)
meshes = read(sys.argv[1])


def split(i):
    return sorted(meshes[i].split(only_watertight=False), key=lambda t: -len(t.faces))


# The source is Z-up. Map both axle centres to the playable 2335 mm
# wheelbase and trim the overhangs to fit the damage hull.
def transform(m):
    x, z, y = m.vertices.T.copy()
    m.vertices = np.array(
        [
            -x * 0.2025,
            y * 0.212,
            np.interp(
                z,
                [-9.65, -6.116, 4.91, 8.88, 9.66],
                [-1.925, -1.1675, 1.1675, 1.843, 1.983],
            ),
        ]
    ).T
    return m


out = {}


def bake(name, m, world=True):
    if type(m) == list:
        m = trimesh.util.concatenate(m)
    if world:
        m = transform(m.copy())
    m.merge_vertices(digits_vertex=4)
    m.update_faces(m.nondegenerate_faces())
    m.remove_unreferenced_vertices()
    out[name] = [
        len(m.vertices),
        base64.b64encode(
            np.round(m.vertices * 10000).astype("<i2").tobytes()
            + m.faces.astype("<u2").tobytes()
        ).decode(),
    ]
    print(name, len(m.faces), m.bounds.round(3).flatten())


def clip(m, d, v, s=1):
    a = np.eye(3)[d]
    return m.slice_plane(a * v, a * s)


def cut(m, *planes):
    other = []
    for d, v, s in planes:
        other.append(clip(m, d, v, -s))
        m = clip(m, d, v, s)
    return m, trimesh.util.concatenate(other)


a = split(0)
k = split(1)
f = split(4)
# Split at the scuttle and the bottom lip of the bonnet.
front, tub = cut(a[0], (1, -3.015, -1))
hood, wings = cut(front, (2, 5.419, 1))
bake("wings", [wings, *a[4:6], *a[6:9], *k[9:11]])
bake("hood", hood)
bake("body", [a[1], *a[2:4], *a[9:]])
bake("bumper", k[0])
bake("back", [k[4], *k[13:15]])
bake("hardware", [m for j, m in enumerate(k) if j not in [0, 4, 9, 10, 13, 14]])
bake("tail", meshes[2])
bake("instruments", [meshes[3], meshes[4], meshes[11]])
bake("seats", meshes[5])
bake("padding", meshes[6])
bake("wheelAndKit", meshes[7])
frame = meshes[8].copy()
# Clear moving front hubs inside the donor wheelhouses.
x, z, y = frame.vertices.T
area = (y < 3.1) & (
    (np.abs(x) < 2.56) | (np.abs(z - 4.91) < 0.71) | (np.abs(z + 6.116) < 0.71)
)
frame.vertices[area, 0] = np.clip(x[area], -2.11, 2.11)
bake("frame", frame)
bake("screen", meshes[9])
# The windscreen has two coincident layers. Use the outer glass only.
panes = split(10)
bake("rearGlass", panes[0])
bake(
    "trim",
    [
        *[m for m in panes[5:] if m.centroid[1] > 0],
        meshes[12],
        meshes[13],
        meshes[17],
        meshes[18],
    ],
)
bake("lamps", meshes[14])
bake("cargo", meshes[15])
canvas = meshes[16]
gate, tub = cut(tub, (1, 8.45, 1), (0, -2.75, 1), (0, 2.75, -1), (2, 2.85, 1))
bake("gate", gate)
for i, s in enumerate([1, -1]):
    door, tub = cut(tub, (1, -2.95, 1), (1, 0.41, -1), (0, s * 2.72, s), (2, 2.68, 1))
    flap, canvas = cut(
        canvas, (1, -2.95, 1), (1, 0.41, -1), (0, s * 2.78, s), (2, 7.99, -1)
    )
    bake("door" + str(i), door)
    bake("flap" + str(i), flap)
    for j in [1, 3]:
        t = next(m for m in panes[j : j + 2] if m.centroid[0] * s > 0)
        bake(("quarter" if j == 1 else "glass") + str(i), t)
bake("tub", tub)
bake("canvas", canvas)
# All four animated wheels instance the same front left rim and tyre.
for i, label in [(19, "rim"), (20, "rubber")]:
    m = meshes[i]
    x, z, y = m.vertices.T.copy()
    m.vertices = np.array(
        [(x - 3.475) * 0.155, (y - 1.883) * 0.1547, -(z + 6.115) * 0.1547]
    ).T
    bake(label, m, False)
head = """// Adapted from Gaz69 by Alexander Kamenev (CC BY 4.0). See ASSETS.md.
// Indexed triangles in 0.1 mm units, little endian. Each block starts with
// the vertex count, then signed XYZ triples followed by unsigned indices.
"""
(root / "pressings.js").write_text(
    head
    + "export const pressings={\n"
    + "".join(
        "  " + n + ":[" + str(k) + ",\n    '" + v + "'],\n" for n, (k, v) in out.items()
    )
    + "}\n"
)
