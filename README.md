# Weekend autocross

A 3D autocross game that runs in the browser. Pick a car, pick a cone course, and chase your best time.

![GTI at Devens Airfield](screenshots/devens-gti.jpg)

## Play

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

There is no build step and nothing to install. The page loads [three.js](https://threejs.org) 0.160.0 and two Google Fonts from the web, so it needs an internet connection.

## Cars

| Car | Drive | Power | Weight |
|---|---|---|---|
| 2022 Golf GTI SE | FWD | 241 hp | 3,192 lb |
| 2013 BMW 128i Convertible | RWD | 230 hp | 3,494 lb |
| 2022 Audi A5 Sportback | AWD | 261 hp | 3,781 lb |
| 1999 Miata NB | RWD | 140 hp | 2,299 lb |
| 2025 Miata ND3 Soft Top | RWD | 181 hp | 2,366 lb |
| 2023 718 Cayman GTS 4.0 | RWD | 394 hp | 3,166 lb |
| 2022 911 GT3 | RWD | 502 hp | 3,126 lb |

Grip, suspension and some gear ratios are estimates. The cars are simplified models drawn in code.

## Courses

- **Coffee and Cones**: wide gates and an easy slalom. Start here.
- **Devens Airfield**: long and open, set on an old Massachusetts airfield. The cone layout is original, not a real event's.
- **National Pace**: fast sweepers.
- **Parking Ticket**: tight hairpins and slaloms.

Each cone costs 2 seconds. Missing a gate marks the run DNF, but you can drive on to the finish.

## Controls

| Action | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Gas, brake | Up, Down (or W, S) | Right, left trigger | Pedals on the right |
| Steer | Left, Right (or A, D) | Left stick | Drag on the left |
| Shift up, down (Manual) | E, Q, or 1 to 7 | RB, LB | + and − |
| Clutch (Manual + clutch) | Shift | A | – |
| Handbrake | Space | B | – |
| Camera | C | Y | View |
| Restart | R | Start | Restart |
| Sound | M | – | Sound button |
| Course line | L | – | Settings |
| Menu | Esc | Back | Menu |

In Automatic, hold the brake at a stop to reverse.

## Counting visitors, with a world map (optional)

If you host the game yourself, it can count visitors and runs with [Umami](https://umami.is).

1. Create a free Umami Cloud account and add your site.
2. Put its website ID in `UMAMI_WEBSITE_ID` and your web address in `SITE`, at the top of `analytics.js`.
3. Publish the change, then open your Umami dashboard.

The dashboard shows visits and where they came from. Location is worked out from the visitor's internet address, so it is approximate, and a VPN changes it. The game also records the car and course of each run (`run-devens-gti`) and how runs end (`finish-clean-gates`, `finish-dnf` or `finish-blown-engine`). It sends no lap times or names.

Only visits to `SITE` are counted, so testing on your own computer is not. Empty the ID to switch the counter off. While it is on, the title screen tells visitors. It does not work in the copy shared from Claude. If you copy this project, use your own ID.

## Screenshots

| | |
|---|---|
| ![Title screen](screenshots/title.jpg) | ![Garage](screenshots/garage.jpg) |
| ![Track select](screenshots/tracks.jpg) | ![128i on Coffee and Cones](screenshots/coffee-128i.jpg) |
| ![A5 on National Pace](screenshots/national-a5.jpg) | ![Results](screenshots/results.jpg) |

## Code

| File | What it does |
|---|---|
| `index.html` | Menus, instruments and styles |
| `physics.js` | Car data and the driving model: tires, weight transfer, clutch, gearbox, differentials |
| `courses.js` | The four courses and the ideal line through each |
| `cars3d.js` | Car models and the driver |
| `people.js` | Flaggers, course workers and timing crew |
| `analytics.js` | Optional visit counter, off by default |
| `main.js` | Scene, input, timing, sound and game flow |
| `tools/robot.js` | Runs a robot driver around every course without graphics: `node tools/robot.js` |

To change a car, edit its entry in `CARS` in `physics.js`. To add a course, add an entry to `DEFS` in `courses.js`, then run the robot and put its times in `ROBOT` in `main.js`.

Best times and ghosts are saved in the browser you play in.

Built with Claude.
