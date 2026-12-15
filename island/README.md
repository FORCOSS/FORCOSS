# Shoreline

[Open the island](https://forcoss.github.io/FORCOSS/) · [Pixel landscape](https://forcoss.github.io/FORCOSS/lake/) · [Worldgen Core](https://github.com/FORCOSS/worldgen-core)

The island uses [Worldgen Core 0.3.0](https://github.com/FORCOSS/worldgen-core/tree/v0.3.0). The [map builder](generate.py) runs the full 193 × 193 public recipe with seed `FORCOSS`. It stores height in metres to two decimal places. The viewer uses a fixed 9× vertical scale derived from the distance between adjacent height samples. Zooming switches between 193, 385 and 769 samples across the same island. Terrain detail uses the core bedrock model. The two higher levels are stored as a compressed quarter-metre grid with shared samples restored from the base. Tree sites use the core lattice, precipitation, biome and stream order. The tree geometry, building placement and lighting belong to this viewer.

The public calendar is split into seven-day blocks starting January 1. Each active block gets a cabin, with more light for busier weeks. Click a gold bar to fly to it. The simulation toggle shows a fictional calendar. It never writes to GitHub.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="cover.png">
  <img src="preview.webp" width="800" alt="Orbiting the island, switching palettes and flying to a cabin in the busy-year simulation.">
</picture>

[Watch the tour](https://forcoss.github.io/FORCOSS/island/demo.mp4) · [Island overview](cover.png) · [Cabin visit](cabin.png)

## Development

To regenerate the terrain, install the wheel from the [release](https://github.com/FORCOSS/worldgen-core/releases/tag/v0.3.0) into a Python 3.11+ environment, then run `python island/generate.py` from the repository root. The public map uses a separate layout and no private game data. Calendar updates leave that geometry fixed.

Use Node.js 22 or newer and Chrome. Run `npm ci`, then `npm run build` from the repository root. Open the root HTML file locally to use the embedded calendar. The deployed page fetches the latest public totals and keeps the embedded snapshot if the request fails.

Run `npm test` to check the 53 cabin locations, shared samples and zoom controls at two viewport sizes. Run `python3 atlas/shore.py` before rebuilding to refresh the public calendar and pixel view. Run `node island/snapshot.mjs` after rebuilding to capture the profile image. The scheduled job commits only updated public aggregates and renders.

## Credits

The bundle includes [Three.js](three-LICENSE.txt). The interface uses [Fraunces](../fonts/fraunces-LICENSE.txt) and [Manrope](../fonts/manrope-LICENSE.txt).
