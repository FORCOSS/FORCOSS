### Field note 01 &nbsp; / &nbsp; Same angles, smaller steps

![The two lines nearly overlap, but the gold line still has sharp corners.](fine.svg)

[36 units](../README.md) &nbsp; · &nbsp; [18 units](medium.md) &nbsp; · &nbsp; **9 units**

Now there are **67 turns of 45°**. Zoom out and the two lines almost agree. Zoom in and the path is still a staircase.

Each point can step to one of eight neighbours. Making the cells smaller gives the path more places to turn, but exactly the same directions to choose from.

For a game, I’d keep the grid for tracking which cells contain water and use a separate curve to draw the banks.

<details>
<summary>How this sketch works</summary>

The turquoise line is a sum of three waves. At each grid column, I round the height to the nearest row and connect the samples with neighbouring steps. I count heading changes at nodes strictly inside the horizontal frame. The contour lines are decorative. This is a geometry experiment, not a drainage model.

[Open the interactive sketch](https://forcoss.github.io/FORCOSS/river/) to vary the cell size and toggle the two paths. The file is self-contained.

</details>

[← Back to the first bend](../README.md)
