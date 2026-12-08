<div align="center">

# Headway

**A railway network game for your browser.**

Start with three stations. Draw your first line, watch the city grow, and see if your network can get everyone home before the evening rush.

[**▶ Play Headway**](https://metro.merlinhof.de/) · [**↓ Download ZIP**](https://github.com/MerlinHof/headway-game/archive/refs/heads/main.zip) · [Quick start](#quick-start) · [Gallery](#gallery) · [Controls](#controls)

<a href="game/docs/images/headway-v45-network.webp"><img src="game/docs/images/headway-v45-network.webp" width="1040" alt="Bracken Ferry in day appearance: four railway lines connect stations on both sides of a wide estuary."></a>

<sub>BRACKEN FERRY · DESKTOP · DAY APPEARANCE</sub>

</div>

## Quick start

**Online:** [Open Headway](https://metro.merlinhof.de/), choose a city, and start service.  
**Offline:** [Download the ZIP](https://github.com/MerlinHof/headway-game/archive/refs/heads/main.zip), unzip it, then double-click **`index.html`**. Keep the **`game/`** folder beside it. No install, terminal, or internet connection is needed to play offline.

Route edits normally replan just the changed stretch and its neighboring sections. At interchanges, rails can meet the station symbol off-center. After you let go, Headway looks for a cleaner network layout without changing your stations, lines or crossing permits.

Your city saves in the browser when local storage is available. Reopen it in the same browser and in the same place (online or the same local file) to resume. **Start new service** immediately replaces the saved run. Records and unlocks stay.

| 1 · Connect | 2 · Keep up | 3 · Rethink |
| :--- | :--- | :--- |
| Drag through stations to lay a line. Each passenger’s shape is the kind of station they’re trying to reach. | Add a train for more frequent service, a carriage for more seats, or an interchange to help riders transfer. | Pause without leaving the map. Reroute a crowded line, rebalance your fleet, and resume when ready. |

## Gallery

| **City atlas** | **Network performance** |
| :---: | :---: |
| <a href="game/docs/images/headway-v45-atlas.webp"><img src="game/docs/images/headway-v45-atlas.webp" width="480" alt="The city atlas with ten cities and a preview of Rainport."></a> | <a href="game/docs/images/headway-v45-statistics.webp"><img src="game/docs/images/headway-v45-statistics.webp" width="480" alt="The statistics panel showing deliveries, waiting times, and service performance."></a> |
| Ten fictional cities, with seeded variations in river bends, islands, lakes, and shoreline. | Tap the journey counter to see how your network is doing. |

<p align="center">
  <img src="game/docs/images/headway-v47-ridership.webp" width="520" alt="Seven in-game days of color-coded passenger boardings by line and passenger-kilometres for the whole network.">
</p>

<div align="center">

<a href="game/docs/images/headway-v45-phone-home.webp"><img src="game/docs/images/headway-v45-phone-home.webp" width="255" alt="Headway’s phone menu in night appearance, with the demo railway framed below the controls."></a>
<a href="game/docs/images/headway-v45-phone-network.webp"><img src="game/docs/images/headway-v45-phone-network.webp" width="255" alt="Bracken Ferry’s live network in the phone layout, with touch controls at the bottom."></a>

<sub>PHONE LAYOUT · MENU AND GAMEPLAY · NIGHT APPEARANCE</sub>

</div>

## What makes a line work?

- **Direct routes beat clever-looking ones.** Pick the stops; the planner draws horizontal, vertical, and 45° track. The snapped preview shows what will be built. A workable dry route goes around water before the planner spends a crossing permit.
- **Passengers care about time.** Riders weigh expected journey time, waits, transfers, and crowding. They can board a regular train now or wait for an approaching high-speed train on the same line if it gets them there sooner. Trains can skip a stop nobody needs, and busy platforms take longer to board. A trailing train eases off when it gets too close, including on routes that reverse at the terminals.
- **Growth isn’t a countdown.** Early stations arrive faster; new stations become less frequent as the network grows, without a fixed cap. Growth pauses while two or more stations are unconnected. Close pairs can happen, but three stations of the same shape in one small area are deliberately uncommon.
- **The commute has a rhythm.** Morning and evening bring the strongest waves; nights are quieter. Those waves follow the city clock, not the Day or Night theme. The 1×, 2×, and 4× controls scale the whole simulation together.

**High-speed trains** appear greyed out in Infrastructure. Once your city has at least 15 stations, a high-speed train can appear as one of the two random daily rewards. You can own at most two per city. Drag them onto lines like regular locomotives. They reach up to **4×** normal speed on long straights, and maintain speed through gentle curves. Both train types slow to 80% for turns of 90° or tighter, and still brake for stops and traffic. They count toward the same five-train line limit.

New cities generate a fresh variation of the selected map, with wider channels, dry islands you can build on, and terrain that continues beyond the early network. Daily Challenge still has a shared layout.

At the end of each service day, you get a locomotive while there’s room in your fleet, then carriages instead. A line holds up to **five trains**; seven unlocked lines make **35** the fleet ceiling. Tap the journey counter to see completed and failed trips, success rate, average waiting time, time spent at intermediate stops, color-coded daily boardings and totals by line, and passenger-kilometres traveled across the network. A transfer counts as a boarding on the next line, but not as a second completed journey.

## Modes

| Mode | Pick it for… |
| :--- | :--- |
| **Standard** | The main challenge: keep a growing city moving before sustained overcrowding ends the run. |
| **Extreme** | Permanent track. Extend your routes or close a loop, but commit to what you build. |
| **Endless** | A growing city without the risk of losing to overcrowding. |
| **Creative** | Manually place stations and experiment with a generous inventory. |
| **Daily** | A shared seeded scenario for the UTC day, with your record saved locally. |

## Controls

| Action | Mouse, touch, or keyboard |
| :--- | :--- |
| **Draw or extend a route** | Drag through stations. Retrace the drag to remove provisional stops. To start another line at a shared stop, select an empty route slot first. |
| **Edit a route** | Pull track to insert a stop, or pull it sideways to bypass one. Option-click or right-click a stop to remove it from the route. |
| **Move equipment** | Drag the front vehicle to move the whole train. Drag a carriage onto another train or drop equipment on the infrastructure dock to return it. |
| **Move around the map** | Drag empty space to pan. Scroll or pinch to zoom. Press <kbd>0</kbd> to fit the city. |
| **Pause or change speed** | Tap Pause or press <kbd>Space</kbd>. Use <kbd>1</kbd>, <kbd>2</kbd>, or <kbd>4</kbd> for speed. |
| **Build with a keyboard** | Focus the map, use the arrows to select a station, then press <kbd>Enter</kbd> to start or commit the route. |

**Phone audio:** Sound starts after a tap when game audio is enabled. If it’s quiet, check the device’s media volume or try **Settings → Game audio → Test sound**. Fullscreen is available from the menu where the browser supports it.

<details>
<summary>Development and benchmarking</summary>

Headway ships as HTML, CSS, and JavaScript. Source modules live in `game/src/`. The compiled classic script lets the game run straight from a local file. Node is only needed for development.

```sh
node game/dev/build.mjs
node --test game/dev/tests/*.mjs
node game/dev/bench-runtime.mjs
```

Open `?debug=balance` for the developer tuning panel.

</details>

---

<sub>Headway was developed entirely by GPT-6.2 Sol in December 2026. See [LICENSE](LICENSE) for terms.</sub>
