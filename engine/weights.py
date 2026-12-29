"""Takes the numbers out of YuNet (yunet.onnx) in the order face.c reads them.  python3 weights.py yunet.onnx weights.bin"""

import sys, numpy as np, onnx
from onnx import numpy_helper as H

g = onnx.load(sys.argv[1]).graph
I = {i.name: H.to_array(i).astype("f4") for i in g.initializer}
conv = {n.output[0]: n for n in g.node if n.op_type == "Conv"}
L = [n for n in g.node if n.op_type == "Conv"]
out = []
pad = lambda a, ax: np.concatenate(
    [a, np.zeros([(-a.shape[ax]) % 4 if i == ax else s for i, s in enumerate(a.shape)], "f4")], ax
)


def first(n):
    k, b = I[n.input[1]], I[n.input[2]]
    out.extend([k.transpose(2, 3, 1, 0), b])


def unit(p, d):
    k, b, e, c = pad(I[p.input[1]], 0), pad(I[p.input[2]], 0), pad(I[d.input[1]], 0), pad(I[d.input[2]], 0)
    assert d.input[0] == p.output[0]
    out.extend([k[:, :, 0, 0].T, b, e[:, 0].transpose(1, 2, 0), c])


first(L[0])
body = L[1:]
name = lambda n: n.input[1]
heads = {}
rest = []
for p, d in zip(body[::2], body[1::2]):
    if name(p).startswith("bbox_head"):
        _, kind, lvl = name(p).split(".")[:3]
        heads[kind.replace("multi_level_", ""), int(lvl)] = (p, d)
    else:
        rest.append((p, d))
assert len(rest) == 14 - 0 or print(len(rest))
for u in rest:
    unit(*u)
for l in range(3):
    for k in ("cls", "obj", "bbox"):
        unit(*heads[k, l])
b = np.concatenate([a.ravel() for a in out]).astype("f4")
b.tofile(sys.argv[2])
print(len(b), "numbers")
