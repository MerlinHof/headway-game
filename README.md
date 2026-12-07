<div align="center">

# Headway

**Three stations. A growing city. How long can you keep it moving?**

Draw a railway across the river. Give the busiest line another carriage. Try to get everyone home before the evening rush catches up with you.

[**Download Headway**](https://github.com/MerlinHof/headway-game/archive/refs/heads/main.zip) · [How to play](#how-to-play) · [Gameplay gallery](#gameplay-gallery) · [Modes](#modes)

<br>

<a href="game/docs/images/headway-desktop.png"><img src="game/docs/images/headway-desktop.png" width="960" alt="Four colored railway routes connecting a growing city around a broad, winding river in Bracken Ferry."></a>

<sub>BRACKEN FERRY · DESKTOP · DAY APPEARANCE</sub>

</div>

## Play

1. [Download the ZIP](https://github.com/MerlinHof/headway-game/archive/refs/heads/main.zip) and unzip it.
2. Double-click **`index.html`** at the top of the extracted folder. Keep the `game/` folder next to it.

No install, terminal, or internet connection is needed. Progress saves in the browser when local storage is available. Reopen the same file in the same browser to continue.

## How to play

**Draw between stations.** Drag through stops to lay track. Extend either end, pull a track segment toward a stop to insert it, or join the ends to make a loop. A water crossing costs a permit. The preview and final route use the same plan. Headway favors short 45° alignments, shared corridors with tightly spaced tracks, and straight approaches through interchanges. When two routes are similarly direct, the planner favors the one nearer busier neighborhoods. It never adds a stop for you. At sharp turns through stations, trains brake to a full stop before continuing.

**Read the shapes.** The symbol on each passenger tells you what kind of station they're trying to reach. They can transfer, but they won't wait forever. Give a transfer station enough trains in both directions.

**Move capacity where it matters.** Add a locomotive, snap a carriage onto a train, or make a busy stop an interchange. Drag rolling stock to another route or return it to the infrastructure dock; riders can get off before the move takes effect.

### How the city grows

Headway has **ten hand-designed cities**, from Bracken Ferry’s tidal estuary to Rainport’s harbor and canal. Explore long valleys, coastlines, forests, farmland, and small settlements. The expanded charts support up to **192 stations through natural growth**, with neighborhoods filling in before the outer towns.

**Map redesign:** Previous active cities are cleared on first load because their tracks and stations belonged to different geography. Settings and profile records are kept.

Demand grows with the number of stations rather than the age of the run. Dense neighborhoods generate more riders, and new stops build up gradually. Circle destinations are generally the most common, followed by triangles and squares. Landmark shapes are rare and spawn only once each in new cities. Short trips are more common, and the commuting flow leans toward downtown in the morning and back out in the evening. Morning and evening bring a rush; nights are quieter. Those patterns follow the city clock regardless of your choice of Day, Night, or system appearance. **1×, 2×, and 4×** speed up the whole simulation together, not just the trains.
Auto-placed stations slightly favor roomier spots, but close pairs still happen. Standard-mode balance is checked against the most crowded station, not an average across the map. You receive one locomotive at the end of each service day, never for station growth. Each line can hold five locomotives, for up to 35 across seven lines. Once your fleet reaches five locomotives per unlocked line (including spares), the daily grant is a carriage instead. New games use 154-second days at 1× (10% longer). Demand per station falls as service areas overlap; sustained overload at any one station still ends the run. To replay the Standard-mode calibration, run `node game/dev/calibrate-survival.mjs 0 1 7` (city index, demand multiplier, days).

On a phone, use **Settings → Game audio → Test sound** if you don’t hear music or effects. Check your media volume and Silent mode.

### Know when it’s working

The map shows completed and failed journeys and the success rate. Journeys in progress don’t count yet. Tap the score to see average queue time, including transfers and journeys passengers gave up on, plus delivery history and route statistics. Waits and round trips use city time; the chart and infrastructure grants follow service days, from 08:00 to 08:00.

## Gameplay gallery

| Gull Sound · Night | Rainport · Day |
| :---: | :---: |
| <a href="game/docs/images/headway-gull-sound.webp"><img src="game/docs/images/headway-gull-sound.webp" width="520" alt="Four pastel rail routes weave across two channels in Gull Sound. Trains and carriages are visible on the dark map."></a> | <a href="game/docs/images/headway-rainport.webp"><img src="game/docs/images/headway-rainport.webp" width="520" alt="Four rail routes meet near the center of Rainport between a river and the harbor, with trains and carriages on the tracks."></a> |

<a href="game/docs/images/headway-mobile.png"><img src="game/docs/images/headway-mobile.png" width="265" alt="A portrait view of Siltgate in Night appearance, with a purple shuttle crossing the river to join two lines."></a>

<sub>SILTGATE · PHONE VIEW · NIGHT APPEARANCE</sub>

<details>
<summary>City atlas and network statistics</summary>

| City atlas | Network performance |
| :---: | :---: |
| <a href="game/docs/images/headway-atlas.png"><img src="game/docs/images/headway-atlas.png" width="520" alt="The city atlas with ten maps, a preview of Bracken Ferry, and five modes."></a> | <a href="game/docs/images/headway-statistics.png"><img src="game/docs/images/headway-statistics.png" width="520" alt="The statistics panel showing delivery history, completed and failed journeys, and average queue time."></a> |

</details>

## Modes

| Mode | The challenge |
| :--- | :--- |
| **Standard** | Expand the network before prolonged overcrowding ends the run. |
| **Extreme** | Established track is permanent. You can extend a route or close its loop. |
| **Endless** | Keep refining an expanding network without losing to overcrowding. |
| **Creative** | Build with a generous inventory and place new stations yourself. |
| **Daily** | Play the same seeded scenario throughout the UTC day. Your record stays local. |

## Controls

| Action | How |
| :--- | :--- |
| **Build and extend a route** | Drag through stations. Retrace the drag to remove provisional stops. To start another line at a shared stop, select an empty route slot first. |
| **Edit a route** | Pull track to insert a stop; pull a nearby segment sideways to bypass a stop. Follow your draft back over a stop to undo it. Option-click or right-click a stop to remove it from the route. |
| **Cross or go around** | Headway automatically follows a viable dry route. A bridge uses a permit only when the planner cannot find a dry connection. |
| **Move trains or carriages** | Drag to the receiving route or train. Drop onto the highlighted infrastructure dock to return equipment. |
| **Pan and zoom** | Scroll or pinch to zoom. Drag empty map space with a mouse or one finger to pan, or use two fingers on touch. The zoom-out limit grows with your city. Press <kbd>0</kbd> to fit the city. |
| **Fullscreen** | Use the top-right button on the main menu or the display control in Settings, where supported by your browser. |
| **Control time** | Use the on-screen buttons, <kbd>Space</kbd> to pause, or <kbd>1</kbd>, <kbd>2</kbd>, <kbd>4</kbd> to change speed. <kbd>Esc</kbd> opens the pause menu. |
| **Read the statistics** | Click total journeys to see average waits, intermediate stops, and time stopped along completed trips. |
| **Build by keyboard** | Focus the map, use the arrows to select a station, then press <kbd>Enter</kbd> to start or commit the route. |

<details>
<summary>Development</summary>

The game is HTML, CSS, and JavaScript. Source modules live in `game/src/`. To refresh the separate browser bundle after editing them, run `node game/dev/build.mjs`. Node is only needed for development.

```sh
for test in game/dev/tests/*.mjs; do node "$test" || exit; done
```

Open `?debug=balance` for the developer tuning panel.

</details>

---

<sub>Headway was developed entirely by GPT-6.2 Sol in December 2026. See [LICENSE](LICENSE) for terms.</sub>
