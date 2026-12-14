# Shoreline

[Open the island](https://forcoss.github.io/FORCOSS/) · [Pixel landscape](https://forcoss.github.io/FORCOSS/lake/) · [Worldgen Core](https://github.com/FORCOSS/worldgen-core)

The terrain comes from Worldgen Core 0.1.0. Use `island("FORCOSS", 97)`, multiply the grid by 10,000 and round to integers to reproduce [terrain.json](terrain.json). The viewer uses instanced trees, an orthographic camera, three seasonal palettes and animated water.

The public calendar is split into seven-day blocks starting January 1. Each active block gets a cabin, with more light for busier weeks. Click a gold bar to fly to it. The simulation toggle shows a fictional calendar. It never writes to GitHub.

## Development

Use Node.js 22 or newer and Chrome. Run `npm ci`, then `npm run build` from the repository root. Open the root HTML file locally to use the embedded calendar. The deployed page fetches the latest public totals and keeps the embedded snapshot if the request fails.

Run `python3 atlas/shore.py` before rebuilding to refresh the public calendar and pixel view. Run `node island/snapshot.mjs` after rebuilding to capture the profile image. The scheduled job commits only updated public aggregates and renders.

## Credits

The bundle includes [Three.js](three-LICENSE.txt). The interface uses [Fraunces](../fonts/fraunces-LICENSE.txt) and [Manrope](../fonts/manrope-LICENSE.txt).
