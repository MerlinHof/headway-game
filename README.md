<div align="center">

<img src="game/docs/images/headway-readme-hero.webp" width="900" alt="Headway 1.0: A game of railway networks. Actual night gameplay from Bracken Ferry.">

Start with three stations. Draw your first line, watch the city grow, and see if everyone makes it home before the evening rush.

[**Play in your browser**](https://metro.merlinhof.de/) · [**Download ZIP**](https://github.com/MerlinHof/headway-game/archive/refs/heads/main.zip) · [Field guide](#field-guide) · [Controls](#controls) · [Gallery](#gallery)

</div>

## Quick start

**Online:** [Open Headway](https://metro.merlinhof.de/), choose a city, and start service.  
**Offline:** [Download the ZIP](https://github.com/MerlinHof/headway-game/archive/refs/heads/main.zip), unzip it, and double-click **`index.html`**. Keep the **`game/`** folder beside it. No install or terminal needed.

<a href="game/docs/images/headway-1-network.webp"><img src="game/docs/images/headway-1-network.webp" width="1040" alt="Four railway lines and trains serving Bracken Ferry in day appearance, with crossings over the estuary."></a>

<sub>BRACKEN FERRY · DESKTOP · DAY APPEARANCE</sub>

## Field guide

| Draw the line | Read the platform |
| :--- | :--- |
| <img src="game/docs/images/headway-guide-draw.svg" width="510" alt="A solid cyan route and a dashed preview extending to the next station."> | <img src="game/docs/images/headway-guide-passengers.svg" width="510" alt="Three small triangle passengers wait at a circle station; their destination is a triangle station."> |
| Drag through stations to connect them. Retrace the drag to remove provisional stops, or pull existing track sideways to change which stops it serves. The route snaps to horizontal, vertical, and 45° track. | Passenger shapes tell you where riders want to go. They weigh time, waits, and transfers. An interchange raises station capacity; it doesn’t add train seats. |

| Choose frequency or capacity | Go around or go across |
| :--- | :--- |
| <img src="game/docs/images/headway-guide-fleet.svg" width="510" alt="Two locomotives increase frequency; a locomotive with carriages adds seats. A tapered express is shown separately."> | <img src="game/docs/images/headway-guide-water.svg" width="510" alt="A solid cyan route skirts a lake; a dashed yellow route crosses it."> |
| Add a train to shorten waits, or attach carriages to move more riders per trip. High-speed trains can appear as daily rewards from **15 stations**; up to two per city. All trains count toward **five per line**. | When a practical dry route exists, the planner prefers it. A water crossing spends a permit automatically. After a drag, the planner looks for cleaner track without changing the stops you selected. |

| Plan for both rushes | Use the journey counter |
| :--- | :--- |
| <img src="game/docs/images/headway-guide-demand.svg" width="510" alt="An illustrative daily demand profile with morning and evening peaks and quieter nights."> | <img src="game/docs/images/headway-guide-stats.svg" width="510" alt="Five days of illustrative boardings, color-coded by line."> |
| Demand follows the in-game clock, not the appearance setting. Growth slows as the city gets bigger and pauses while any station is unconnected. | Tap the counter to see waits, failed trips, daily boardings by line, and network passenger-kilometres. Transfers count as boardings on the next line, not as extra completed journeys. |

## Controls

<img src="game/docs/images/headway-guide-controls.svg" width="510" alt="Pause, pan, and zoom icons.">

| Do this | How |
| :--- | :--- |
| **Pause and edit** | Tap Pause or press <kbd>Space</kbd>. You can still build while paused. Choose <kbd>1</kbd>, <kbd>2</kbd>, or <kbd>4</kbd> to resume at that speed. |
| **Move around** | Drag empty land to pan, scroll or pinch to zoom, or press <kbd>0</kbd> to fit the city. |
| **Move equipment** | Drag the front vehicle to move the train. Drag a carriage onto another train, or drop equipment on the Infrastructure dock to return it. |
| **Edit precisely** | Select an empty route slot before drawing a new line from a shared stop. Option-click or right-click a stop to remove it. With the map focused, use arrow keys to select a station and <kbd>Enter</kbd> to start or commit a route. |

## Pick a mode

- **Standard:** Keep a growing city moving. Keep at least 95% journey success over the last two in-game days.
- **Extreme:** You can extend a route or close a loop, but established track is permanent.
- **Endless:** No minimum success rate. **Creative:** Place your own stations and experiment.
- **Daily:** Play the same seeded city as everyone else for that UTC day.

## Gallery

| City atlas | Ridership by line |
| :---: | :---: |
| <a href="game/docs/images/headway-1-atlas.webp"><img src="game/docs/images/headway-1-atlas.webp" width="480" alt="The city atlas with ten fictional cities and a map of Rainport."></a> | <a href="game/docs/images/headway-1-ridership.webp"><img src="game/docs/images/headway-1-ridership.webp" width="480" alt="Color-coded daily boardings by line and network passenger-kilometres."></a> |
| Ten fictional cities and five ways to play. | Tap the journey counter to see who boards each line and how far the network carries them. |

<a href="game/docs/images/headway-1-night.webp"><img src="game/docs/images/headway-1-night.webp" width="1040" alt="Bracken Ferry in night appearance, with illuminated tracks, trains, and stations against a dark estuary."></a>

<sub>BRACKEN FERRY · DESKTOP · NIGHT APPEARANCE</sub>

<div align="center">

<a href="game/docs/images/headway-1-phone-home.webp"><img src="game/docs/images/headway-1-phone-home.webp" width="232" alt="Headway’s phone main menu with the animated demo network."></a>
<a href="game/docs/images/headway-1-phone-network.webp"><img src="game/docs/images/headway-1-phone-network.webp" width="232" alt="Headway gameplay on a phone, with infrastructure and route controls along the bottom."></a>
<a href="game/docs/images/headway-1-info.webp"><img src="game/docs/images/headway-1-info.webp" width="232" alt="Settings → Info on a phone, showing version 1.0, credits, and the GitHub link."></a>

<sub>PHONE LAYOUT · MENU, GAMEPLAY, AND INFO</sub>

</div>

## Good to know

<details>
<summary>Saves, phone audio, and version</summary>

Progress saves in the same browser and location when browser storage is available. **Start new service** immediately replaces your city, but keeps records and unlocks.

On a phone, audio starts after a tap. If it’s quiet, check the device’s media volume or try **Settings → Game audio → Test sound**. Open **Settings → Info** for the version, credits, and project link.

</details>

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

<sub>Developed by GPT 6.2-Sol in December 2026 under the supervision of Merlin Hof. See [LICENSE](LICENSE) for terms.</sub>

### Journey success

Headway counts arrivals and abandoned trips over a rolling two in-game days; passengers still travelling or waiting do not count yet. After two days of tracking, Standard, Extreme and Daily end below 95%. Riders who join a queue leave after using their personal waiting allowance across all platforms; transferring grants up to 22 extra simulation seconds. At 10 waiting riders (20 at an interchange), each new would-be rider has a 50% chance of turning away immediately and counting as a failed journey. Demand and transfers keep running as usual. A station’s ring shows its current queue pressure. It is not a timer, and a full ring cannot end the run.
