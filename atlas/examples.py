"""Generate fictional calendars for the comparison view."""
from pathlib import Path
from random import Random

from shore import paint

if __name__ == "__main__":
    rng = Random(23)
    for name, days in [
        ("quiet", []),
        ("bursts", [i for i in range(365) if i % 87 < 21]),
        ("weekly", list(range(2, 365, 7))),
        ("busy", rng.sample(range(365), 216)),
    ]:
        counts = [0] * 365
        for day in days:
            counts[day] = 1 if name == "weekly" else rng.randint(1, 8)
        print(name, len(days), sum(counts), len({d // 7 for d in days}))
        Path(__file__).with_name(name + ".png").write_bytes(paint(counts))
