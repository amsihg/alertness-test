# Alertness Test

A browser version of the Psychomotor Vigilance Task, the reaction-time test that researchers, NASA and the military use to measure fatigue.

**Live demo: [alert.gabrielamsih.com](https://alert.gabrielamsih.com)**

![The results page, showing six measures and a chart of reaction time across a 10-minute session](docs/screenshot.png)

The screenshot shows the built-in example, which is simulated data.

## Why I built it

> **PLACEHOLDER: Gabriel to write this section in two or three sentences, then delete this note.**

## How it works

You pick the 3-minute or the 10-minute test. The screen stays blank for a random few seconds, then a counter appears and starts running. You press the space bar or tap as soon as you see it. The counter stops, shows your time, and the wait starts again.

At the end you get six measures and a chart of every response, so you can see whether you slowed down. Your sessions are saved in your browser, where you can compare any two of the same length or download them as CSV. Nothing is sent anywhere.

### The two tests

| | 3-minute (PVT-B) | 10-minute (standard) |
|---|---|---|
| Time between a response and the next counter | 1 to 4 s | 2 to 10 s |
| Lapse | 355 ms or slower | 500 ms or slower |
| False start | No counter showing, or under 100 ms | Same |
| No response | Stops at 30 s and counts as a lapse | Same |

These rules come from the papers that define the two tests. [PROTOCOL.md](PROTOCOL.md) cites each one and lists the decisions I had to make where the papers leave something open.

### The measures

- **Median reaction time:** the middle response.
- **Response speed:** the mean reciprocal reaction time. Each time is converted to 1,000 / RT, then averaged.
- **Lapses:** responses at or above the threshold.
- **False starts:** counted separately, never averaged in.
- **Fastest and slowest 10%:** the average of each end. The slowest 10% is also given as a reciprocal, which is how the papers report it.

### Technical details

It is a static site in plain HTML, CSS and JavaScript modules. It has no build step and no dependencies.

| File | What it does |
|---|---|
| `public/js/protocol.js` | The published settings and the shuffled intervals |
| `public/js/engine.js` | Runs a session from timestamps it is given. It never reads a clock, so tests can replay a session exactly |
| `public/js/score.js` | Every result formula |
| `public/js/stage.js` | The test screen: animation frames, key and touch input, warning tone |
| `public/js/chart.js` | The SVG chart |
| `public/js/compare.js` | The changes between two sessions |
| `public/js/storage.js`, `csv.js` | Browser history and downloads |
| `public/js/example.js` | The simulated example, produced by the real engine |
| `public/js/app.js` | Connects everything to the page |

Timing works like this:

1. The counter is drawn inside a `requestAnimationFrame` callback. It cannot reach the screen before the next refresh, so the clock starts at the timestamp of the next callback.
2. A response uses the timestamp the browser puts on the key or touch event, on the same clock as `performance.now()`. A busy page does not add to it.
3. Touch responds to `pointerdown`, which fires on contact.
4. The site sends cross-origin isolation headers, which let Chrome and Firefox give finer time readings.
5. Leaving the page stops the test, because browsers pause animation in hidden tabs.

To run it locally you need Node 20 or later:

```
npm start
npm test
```

## Results and honest limitations

What I checked:

- Unit tests cover the timing and scoring rules and every formula, with answers worked out by hand.
- I ran complete 3-minute and 10-minute sessions in real time with automated key presses and taps, in Chromium and WebKit. I compared every result with reaction times recorded separately from the app.

What it cannot do:

- **It is not calibrated.** Displays, keyboards and touchscreens add delay that a web page cannot see. Published measurements put the average between about 58 and 133 ms, depending on the device and browser. A research-grade PVT should be within 5 ms. Scores here run slow, and the 3-minute test can count extra lapses.
- **Scores do not compare across devices.** They compare best with your own earlier scores on the same device, browser and input.
- **There are no reference ranges.** I found no published values measured on a comparable setup.
- **The 3-minute test is less sensitive** than the 10-minute test, and the two are not interchangeable.
- **It has not been validated on people.** My checks show that the software measures and calculates correctly. They do not show that this version detects fatigue.
- **It is not a medical or diagnostic tool**, and it cannot tell anyone whether they are safe to drive or work.

## Sources and credits

The protocol:

- Basner M, Dinges DF. Maximizing sensitivity of the psychomotor vigilance test (PVT) to sleep loss. *Sleep*. 2011;34(5):581-591. [doi:10.1093/sleep/34.5.581](https://doi.org/10.1093/sleep/34.5.581)
- Basner M, Mollicone D, Dinges DF. Validity and sensitivity of a brief psychomotor vigilance test (PVT-B) to total and partial sleep deprivation. *Acta Astronautica*. 2011;69(11-12):949-959. [doi:10.1016/j.actaastro.2011.07.015](https://doi.org/10.1016/j.actaastro.2011.07.015)

Timing:

- Pronk T, Wiers RW, Molenkamp B, Murre J. Mental chronometry in the pocket? Timing accuracy of web applications on touchscreen and keyboard devices. *Behavior Research Methods*. 2020;52(3):1371-1382. [doi:10.3758/s13428-019-01321-2](https://doi.org/10.3758/s13428-019-01321-2)
- Basner M, Moore TM, Nasrini J, Gur RC, Dinges DF. Response speed measurements on the psychomotor vigilance test: how precise is precise enough? *Sleep*. 2021;44(1):zsaa121. [doi:10.1093/sleep/zsaa121](https://doi.org/10.1093/sleep/zsaa121)

How the two tests compare:

- Antler CA, Yamazaki EM, Casale CE, Brieva TE, Goel N. The 3-minute psychomotor vigilance test demonstrates inadequate convergent validity relative to the 10-minute psychomotor vigilance test across sleep loss and recovery. *Frontiers in Neuroscience*. 2022;16:815697. [doi:10.3389/fnins.2022.815697](https://doi.org/10.3389/fnins.2022.815697)

The full list is in [PROTOCOL.md](PROTOCOL.md).

Fonts, both under the [SIL Open Font License 1.1](https://openfontlicense.org):

- [Archivo](https://github.com/Omnibus-Type/Archivo), copyright 2020 The Archivo Project Authors. [License](public/fonts/OFL-Archivo.txt)
- [Newsreader](https://github.com/productiontype/Newsreader), copyright 2020 The Newsreader Project Authors. [License](public/fonts/OFL-Newsreader.txt)

Both font files are reduced to the characters and styles this site uses.

## What I'd build next

- Measure the real delay of a few common devices with a high-speed camera and publish the numbers.
- Record hours slept and hours awake with each session, and show them against the results.
- Make the site work offline.

## License

[MIT](LICENSE)
