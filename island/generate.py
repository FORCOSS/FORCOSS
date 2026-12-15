"""Rebuild the public map and stylized tree sites from Worldgen Core 0.3.0."""

import base64
import gzip
import json
from pathlib import Path

import numpy as np
from worldgen_core.cover_seed import coherent, lattice, uniform
from worldgen_core.world import generate
from worldgen_core.lod import overview, height_scale
from worldgen_core.grid import PARENT_CELL_M


def landscape():
    world = generate("FORCOSS", 193)
    # Display units use 28 units across and a vertical exaggeration for the relief.
    side = len(world.height_m) - 1
    seed = world.structure.seed
    x, y, ids = lattice(np.array([-13000, -11500, 13000, 11500]), 390, seed, 7)
    col = np.clip(np.rint((x / 28000 + 0.5) * side).astype(int), 0, side)
    row = np.clip(np.rint((y / 28000 + 0.5) * side).astype(int), 0, side)
    biome = world.biome[row, col]
    wet = np.clip(world.precipitation_mm[row, col] / 900, 0, 1)
    cluster = coherent(x, y, 2450, seed, 21)
    woodland = np.isin(biome, [4, 5, 6, 7, 10, 11, 12, 16, 17])
    density = (
        np.where(woodland, 0.96, 0.29)
        * (0.42 + 0.58 * wet)
        * np.clip(0.18 + 1.4 * cluster, 0, 1)
    )
    keep = (
        (uniform(ids, 4) < density)
        & (biome > 2)
        & (biome != 15)
        & (world.river_order[row, col] < 3)
    )
    trees = np.stack(
        [
            x,
            y,
            np.rint(400 + uniform(ids, 8) * 820),
            np.rint(uniform(ids, 5) * 6283),
            woodland & (uniform(ids, 9) < 0.39),
        ],
        axis=1,
    )
    high = overview(world, 2)
    # Quarter-metre samples keep the highest grid compact enough to load offline.
    if abs(high).max() >= 8192:
        raise ValueError("Height exceeds signed 16-bit range")
    packed = np.rint(high * 4).astype("<i2").tobytes()
    return {
        "cell_m": PARENT_CELL_M,
        "vertical_scale": height_scale(side + 1, 28, 9),
        "detail": base64.b64encode(gzip.compress(packed, mtime=0)).decode(),
        "height_m": np.round(world.height_m.astype(float), 2).tolist(),
        "trees": trees[keep].astype(int).tolist(),
    }


if __name__ == "__main__":
    Path(__file__).with_name("terrain.json").write_text(
        json.dumps(landscape(), separators=(",", ":"), allow_nan=False) + "\n"
    )
