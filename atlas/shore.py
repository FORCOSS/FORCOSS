"""Paint a year on the shore. Python 3, no dependencies."""

import json
import random
import zlib
from datetime import UTC, datetime
from math import cos, exp, log2, sin
from pathlib import Path
from struct import pack

from calendar_data import read_public_year

W, H, SEA = 800, 252, 183


def rgb(color):
    return bytes.fromhex(color) if isinstance(color, str) else color


def blend(a, b, t):
    t = min(1, max(0, t))
    return bytes(round(x + (y - x) * t) for x, y in zip(rgb(a), rgb(b)))


def png(rows, scale=2):
    def chunk(name, data):
        return pack(">I", len(data)) + name + data + pack(">I", zlib.crc32(name + data))

    header = pack(">IIBBBBB", W * scale, H * scale, 8, 2, 0, 0, 0)
    data = b"".join(
        (b"\0" + b"".join(pixel * scale for pixel in row)) * scale for row in rows
    )
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(data, 9))
        + chunk(b"IEND", b"")
    )


def paint(counts, login="FORCOSS"):
    r = random.Random(login)
    pixels = [[b""] * W for _ in range(H)]

    def dot(x, y, c):
        if 0 <= x < W and 0 <= y < H:
            pixels[y][x] = rgb(c)

    def bar(x, y, w, h, c):
        for j in range(max(y, 0), min(y + h, H)):
            a, b = max(0, x), min(W, x + w)
            if a < b:
                pixels[j][a:b] = [rgb(c)] * (b - a)

    def tree(x, y, h, shade, light):
        bar(x, y - h, 1, h, shade)
        for k in range(2, h - 1):
            width = int(k * 0.22 * (0.62 + 0.38 * ((k % 5) / 4)))
            for i in range(-width, width + 1):
                if abs(i) < width or r.random() < 0.77:
                    dot(
                        x + i, y - h + k, light if i < 0 and (k + i) % 4 == 0 else shade
                    )

    # Twilight in a glacial valley.
    for y in range(SEA):
        col = (
            blend("101634", "4b5488", y / 99)
            if y < 99
            else blend("4b5488", "ffac80", (y - 99) / 58)
        )
        bar(0, y, W, 1, col)
    for x in range(W):
        arc = 54 + 22 * sin(x / 121) + 9 * sin(x / 53) + 2 * sin(x / 12)
        intensity = 0.7 + 0.23 * sin(x / 7) + 0.07 * sin(x * 2)
        for y in range(int(arc) + 6):
            a = (
                exp(min(0, y - arc) / 16 - max(0, y - arc) / 2.3)
                * (0.56 + 0.31 * cos(x / 41))
                * intensity
            )
            pixels[y][x] = blend(pixels[y][x], "58ffcf", a)
    for _ in range(225):
        x, y = r.randrange(W), r.randrange(113)
        dot(x, y, r.choice(["7375a4", "c8c0cc", "819dba"]))
    for day, n in enumerate(counts):
        if n:
            x, y = 34 + day * 2, 10 + random.Random(day).randrange(49)
            if abs(x - 561) < 21:
                y = 8 + day % 18
            radius = 1 if n < 3 else 2
            for i in range(-radius, radius + 1):
                dot(x + i, y, "ffdf91")
                dot(x, y + i, "ffdf91")
            dot(x, y, "ffffff")
    for j in range(-17, 18):
        for i in range(-17, 18):
            if i * i + j * j <= 17**2 and (i - 7) ** 2 + (j + 6) ** 2 > 16**2:
                dot(561 + i, 51 + j, "fff1c9")
    weeks = [sum(counts[i : i + 7]) for i in range(0, len(counts), 7)]
    sites = [(40 + 14 * i, n) for i, n in enumerate(weeks) if n]
    # Mountain ridges use a stable base and a local lift for active weeks.
    for layer in range(3):
        pts = [(0, 0)]
        while pts[-1][0] < W:
            pts.append((pts[-1][0] + r.randint(26, 79), r.randint(0, 54 - layer * 13)))
        idx = 0
        crag = 0
        for x in range(W):
            if pts[idx + 1][0] < x:
                idx += 1
            a, b = pts[idx : idx + 2]
            slope = (b[1] - a[1]) / (b[0] - a[0])
            crag = crag * 0.87 + r.uniform(-1.7, 1.7)
            lift = max(
                [
                    min(36, 9 * log2(n + 1)) * max(0, 1 - abs(x - u) / 50)
                    for u, n in sites
                ]
                + [0]
            )
            y0 = int(
                139
                + layer * 16
                - bool(layer == 0) * lift
                - a[1]
                - slope * (x - a[0])
                + crag
            )
            base = ["454973", "293857", "152b46"][layer]
            bright = ["7776a0", "45557b", "24475d"][layer]
            for y in range(y0, SEA):
                sun = (
                    slope
                    + 0.42 * sin((x + y * 0.52) / 5)
                    + 0.28 * sin((x - y * 0.45) / 2)
                )
                col = bright if sun > 0.12 else base
                if (
                    layer == 0
                    and y < 102 + 5 * sin(x * 0.13) + 3 * cos(x * 0.5)
                    and y - y0 < 9 + 5 * sin(x * 0.31)
                ):
                    col = "ffe3c3" if sun > 0.12 else "aaa7c8"
                dot(
                    x,
                    y,
                    blend(col, "e19491", max(0, y - y0) * 0.003 if layer == 0 else 0),
                )
            if layer == 2 and r.random() < 0.66:
                tree(x, y0 + 2, r.randint(4, 16), base, bright)
    for x in range(W):
        y = round(174 + 3 * sin(x / 39) + 2 * cos(x / 13))
        bar(x, y, 1, SEA - y, "091c2c")
        if r.random() < 0.6:
            tree(x, y + 3, r.randrange(6, 23), "0a1e2b", "235055")
    # One seven-day lot per week, with lit windows and a pitched roof.
    for x, n in sites:
        for i in range(-16, 17):
            for j in range(-14, 9):
                y = 174 + j
                if 0 <= x + i < W:
                    pixels[y][x + i] = blend(
                        pixels[y][x + i], "ff8930", 0.48 * exp(-(i * i + j * j) / 74)
                    )
        style = random.Random(x)
        h = 8 + min(5, int(log2(n))) + style.choice([0, 0, 2, 4, 7])
        brick = style.choice(["b56848", "9c5437", "725368", "876650"])
        edge = style.choice(["e17446", "62a4ab", "de9e64", "c47565"])
        y = 178 - h
        bar(x - 6, 178, 13, 3, "192034")
        bar(x - 5, y, 11, h, brick)
        bar(x + 1, y, 5, h, "593746")
        for k in range(7):
            bar(x - 7 + k, y - k, 15 - 2 * k, 1, "281e34")
            bar(x - 7 + k, y - k, 3, 1, edge)
        if h >= 14:
            bar(x - 2, y + 1, 3, 2, "ffdc7f")
        bar(x + 3, y - 7, 2, 5, "2b2132")
        for i in range(1, 9):
            dot(x + 3 + i // 3, y - 7 - i, "7b8498")
        for i in range(min(n, 6)):
            bar(x - 4 + (i % 3) * 3, 174 - 4 * (i // 3), 2, 3, "fff392")
        if n >= 4:
            bar(x - 5, 181, 9, 1, "efa463")
    for y in range(SEA, H):
        d = y - SEA
        dx = 0
        for x in range(W):
            if r.random() < 0.19:
                dx = int(r.uniform(-1, 1) * (2 + d * 0.14))
            src = pixels[SEA - 1 - int(d * 0.81)][min(W - 1, max(0, x + dx))]
            col = blend(src, "16516a", 0.43 + d / 142)
            dot(x, y, blend(col, "091c33", d / 106))
    for _ in range(850):
        x, y = r.randrange(W), r.randrange(SEA, H)
        bar(
            x,
            y,
            r.randrange(1, 13),
            1,
            blend(pixels[y][x], "50b9bf", r.random() * 0.38),
        )
    for x, n in sites:
        light = random.Random(login + str(x))
        for d in range(1, min(60, 22 + 5 * n)):
            if light.random() < 0.76:
                a = x + light.randint(-3 - d // 8, 3 + d // 8)
                bar(
                    a,
                    SEA + d,
                    light.randint(1, 6),
                    1,
                    blend("ffbc5d", "295469", d / 50),
                )
    # Frame the lake with two fir-covered headlands.
    for side in [0, 1]:
        for i in range(127):
            x = W - 1 - i if side else i
            y = int(209 + i * 0.34 + 4 * sin(i / 17 + side))
            bar(x, y, 1, H - y, "081423")
            if i % 4 == 0 and i < 104:
                tree(
                    x, y + 4, r.randint(17, 100) * (120 - i) // 110, "081423", "153141"
                )
    return png(pixels)


if __name__ == "__main__":
    today = datetime.now(UTC).date()
    counts = read_public_year("FORCOSS", today)
    print(
        today.year,
        sum(counts),
        "contributions on",
        sum(bool(x) for x in counts),
        "days",
    )
    Path(__file__).with_name("shore.png").write_bytes(paint(counts))

    weeks = [sum(counts[i:i+7]) for i in range(0,len(counts),7)]
    data = {"year": today.year, "weeks": weeks}
    Path(__file__).with_name("weeks.json").write_text(json.dumps(data)+"\n")
