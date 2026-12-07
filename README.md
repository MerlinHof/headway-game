<div align="center">

# Headway

**Three stations. A growing city. How long can you keep it moving?**

Draw a railway across the river. Give the busiest line another carriage. Try to get everyone home before the evening rush catches up with you.

[**Play in your browser**](https://metro.merlinhof.de/) · [Download for offline play](https://github.com/MerlinHof/headway-game/archive/refs/heads/main.zip) · [How to play](#how-to-play) · [Gameplay gallery](#gameplay-gallery) · [Modes](#modes)

<br>

<a href="game/docs/images/headway-v34-desktop.webp"><img src="game/docs/images/headway-v34-desktop.webp" width="960" alt="Four colored railway routes connecting a growing city around a broad, winding river in Bracken Ferry."></a>

<sub>BRACKEN FERRY · DESKTOP · DAY APPEARANCE</sub>

</div>

## Play

[Play Headway online](https://metro.merlinhof.de/) or run it offline:

1. [Download the ZIP](https://github.com/MerlinHof/headway-game/archive/refs/heads/main.zip) and unzip it.
2. Double-click **`index.html`** at the top of the extracted folder. Keep the `game/` folder next to it.

No install, terminal, or internet connection is needed. Progress saves in the browser when local storage is available. Reopen the same file in the same browser to continue. Starting another city while a run is active opens an in-game confirmation.

**Map overhaul:** This edition starts fresh. Saves, scores, and unlocked cities from older builds are not carried forward.

## How to play

1. **Connect the shapes.** Drag through stations to build a line. Each rider’s symbol tells you which shape they need to reach. More than one station can match; riders can also transfer. Rare landmarks, including the crescent, have only one matching station in a new city.
2. **Build the route, not the geometry.** You decide the stops and their order. The planner finds a horizontal, vertical, or 45° alignment, weighing total bends, particularly sharp turns, and unnecessary crossings. The snapped preview uses the same plan the game builds. A viable dry detour saves a crossing permit.
3. **Put capacity where it matters.** Add a train to improve frequency, attach a carriage for more seats, or upgrade a station to an interchange. Drag the locomotive to move the whole train; drag an individual carriage to move just that carriage. When a train reverses, the leading vehicle becomes the locomotive.
4. **Pause and plan.** Tap pause or press **Space** to freeze time without covering the map. You can still build, edit and move equipment. The top-left button saves your city and returns you to the main menu.

### How passengers choose a train

Passengers compare **estimated journey time**, not just the number of stops. The game accounts for track distance, typical time at each stop, expected waits based on train positions and service frequency, and a cost for changing trains. Crowded platforms and nearly full trains make an option less attractive; an upgraded interchange makes a transfer easier. These are estimates, not predictions of every future queue. Riders may take a train that is close enough to the best option instead of waiting for a perfect connection.

Trains normally **pass through** if nobody eligible can board and nobody needs to get off. When there is an exchange, passengers get off first, and moving more people takes longer. Following trains loosely aim for a front-to-front gap of one fifth of the line’s track length, based on the five-train capacity rather than the number of trains currently deployed. Shuttles measure that gap along the out-and-back cycle, so they can spread out around terminal reversals. A follower eases off progressively as the gap shrinks, without adding station holds. Carriages keep a steady distance along the rail and can overlap visually in tight bends; clearance between separate trains is still enforced. Terminals and certain operational moves still require a stop. Trains slow for tight bends; especially sharp turns through a station can require a brief full stop even without an exchange.

### How the city grows

Headway has **ten hand-designed cities**, from Bracken Ferry’s tidal estuary to Rainport’s harbor and canal. Explore winding tributaries, broad estuaries, far-out lakes, forests, and farmland well beyond the starting neighborhoods. There is no fixed station cap. Neighborhoods fill in before the network pushes into outer towns, and each new station takes progressively longer to appear.

Demand grows with the number of stations rather than the age of the run. Dense neighborhoods generate more riders, and new stops build up gradually. Circles are generally the most common destination, followed by triangles and squares. Short trips are more common, and the commuting flow leans toward downtown in the morning and back out in the evening. Morning and evening bring the strongest waves of passengers. Off-peak hours are still busier than in the previous edition. Those patterns follow the city clock regardless of your choice of Day, Night, or system appearance. **1×, 2×, and 4×** speed up the whole simulation together, not just the trains.
New stations arrive more slowly and stop appearing while two or more stations are unconnected. Close pairs can still happen, but three nearby stations of the same shape are much less likely. The outskirts remain less dense than downtown. You receive one locomotive at the end of each service day, never for station growth. Each line can hold five locomotives, for up to 35 across seven lines. Once your fleet reaches five locomotives per unlocked line (including spares), the daily grant is a carriage instead. A service day lasts 154 real seconds at 1× in new games. Sustained overload at any one station ends the run in Standard, Extreme and Daily.

On a phone, sound starts after your first tap if game audio is enabled. If it’s quiet, check media volume or try **Settings → Game audio → Test sound**. On supported iPhones, Headway plays as media even when Silent mode is on.

### Know when it’s working

The map shows completed and failed journeys and the success rate. Journeys in progress don’t count yet. Tap the score to see average queue time, including transfers and journeys passengers gave up on, plus delivery history and route statistics. Waits and round trips use city time; the chart and infrastructure grants follow service days, from 08:00 to 08:00.

## Gameplay gallery

| City atlas | Network performance |
| :---: | :---: |
| <a href="game/docs/images/headway-v34-atlas.webp"><img src="game/docs/images/headway-v34-atlas.webp" width="520" alt="The city atlas with ten maps, a preview of Bracken Ferry, and five modes."></a> | <a href="game/docs/images/headway-v34-statistics.webp"><img src="game/docs/images/headway-v34-statistics.webp" width="520" alt="The statistics panel showing delivery history, completed and failed journeys, and average queue time."></a> |

<div align="center">

<a href="game/docs/images/headway-v34-mobile.webp"><img src="game/docs/images/headway-v34-mobile.webp" width="300" alt="Bracken Ferry in the phone layout, with trains and carriages visible on the dark map."></a>

<sub>BRACKEN FERRY · PHONE VIEW · NIGHT APPEARANCE</sub>

</div>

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
| **Control time** | Tap pause or press <kbd>Space</kbd> to pause in place. Press <kbd>1</kbd>, <kbd>2</kbd> or <kbd>4</kbd> to resume at that speed. |
| **Read the statistics** | Click total journeys to see average waits, intermediate stops, and time stopped along completed trips. |
| **Build by keyboard** | Focus the map, use the arrows to select a station, then press <kbd>Enter</kbd> to start or commit the route. |

<details>
<summary>Development</summary>

The game is HTML, CSS, and JavaScript. Source modules live in `game/src/`. To refresh the separate browser bundle after editing them, run `node game/dev/build.mjs`. Node is only needed for development.

```sh
node --test game/dev/tests/*.mjs
```

Open `?debug=balance` for the developer tuning panel.

</details>

---

<sub>Headway was developed entirely by GPT-6.2 Sol in December 2026. See [LICENSE](LICENSE) for terms.</sub>
