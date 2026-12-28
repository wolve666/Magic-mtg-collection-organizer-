"""Riduce le impronte di archivio.mjs a K numeri l'una (analisi delle componenti principali), un byte per numero.
Uso: python3 comprimi.py <cartella uscita>"""
import json, os, sys, time
import numpy as np

K, SCALA = 160, 500
d = sys.argv[1]
f = lambda n: os.path.join(d, n)
info = json.load(open(f("info.json")))
R = np.memmap(f("righe.bin"), np.int8, "r").reshape(info["n"], info["d"])
med = np.zeros(info["d"])
for i in range(0, len(R), 4096):
    med += R[i:i + 4096].astype(np.float32).sum(0)
med = (med / len(R)).astype(np.float32)
C = np.zeros((info["d"], info["d"]))
for i in range(0, len(R), 4096):
    x = R[i:i + 4096].astype(np.float32) - med
    x /= np.linalg.norm(x, axis=1, keepdims=True) + 1e-6
    C += x.T @ x
w, V = np.linalg.eigh(C)
B = V[:, ::-1][:, :K].T.astype(np.float32)
print("varianza tenuta: %.3f" % (w[::-1][:K].sum() / w.sum()))
out = np.empty((len(R), K), np.int8)
for i in range(0, len(R), 4096):
    y = (R[i:i + 4096].astype(np.float32) - med) @ B.T
    y /= np.linalg.norm(y, axis=1, keepdims=True) + 1e-6
    out[i:i + 4096] = np.clip(np.round(y * SCALA), -127, 127)

v = time.strftime("%Y%m%d%H%M")
with open(f(f"base-{v}.bin"), "wb") as h:
    h.write(med.astype("<f4").tobytes())
    h.write(np.round(B * (32767 / np.abs(B).max())).astype("<i2").tobytes())
out.tofile(f(f"imp-{v}.bin"))
os.rename(f("sid.bin"), f(f"sid-{v}.bin"))
os.rename(f("carte.json"), f(f"carte-{v}.json"))
os.remove(f("righe.bin"))
info.update(k=K, v=v, scala=SCALA)
json.dump(info, open(f("info.json"), "w"))
print(info, sum(os.path.getsize(f(n)) for n in os.listdir(d)) // 1024, "KB")
