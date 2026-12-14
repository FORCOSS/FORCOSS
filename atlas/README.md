# A year on the shore

[![Night over an alpine lake](shore.png)](shore.png)

Read the lake from left to right, January through December. Each seven-day stretch starting on January 1 has a permanent spot on the shore.

- An active day adds a small gold star above its spot.
- The first contribution of a week builds a cabin. More contributions light windows and raise the ridge behind it.
- A quiet week leaves the forest alone.

The lake starts fresh each January. The [drawing code](shore.py) uses a seeded landscape, so new contributions only change their neighbourhood. Reflections, snow, trees and the aurora are drawn in Python, down to the last pixel.

[The daily workflow](../.github/workflows/shore.yml) reads the [public calendar](https://github.com/users/FORCOSS/contributions) without signing in. The only input from GitHub is a sequence of daily totals. An incomplete calendar stops the update, leaving the previous picture intact.

Run `python3 atlas/shore.py` from the repository root with Python 3.11 or newer. No packages or API keys required.

[Back to the field notes](../README.md)
