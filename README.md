# Alertness test

A browser version of the Psychomotor Vigilance Task (PVT), the reaction-time test sleep researchers use to measure fatigue. You can take it at [alert.gabrielamsih.com](https://alert.gabrielamsih.com).

## Why I built it

Operator fatigue is a serious problem in defense, and one of the most widely used tools for measuring it is a simple reaction-time test that usually lives in a lab. I built this to learn how that test works, down to how a browser times a key press.

## The test

The screen stays blank for a random few seconds, then a counter appears and starts running. You press the space bar or tap as soon as you see it. The counter stops, shows your time, and the wait starts again.

| | 3-minute (PVT-B) | 10-minute (standard) |
|---|---|---|
| Time between a response and the next counter | 1 to 4 s | 2 to 10 s |
| Lapse | 355 ms or slower | 500 ms or slower |
| False start | No counter showing, or under 100 ms | Same |
| No response | Stops at 30 s and counts as a lapse | Same |

These rules come from the two papers listed below. [PROTOCOL.md](PROTOCOL.md) says where each one is from, how the results are calculated, and what I decided where the papers leave a gap.

At the end you get the median, the mean reciprocal reaction time, lapses, false starts, the fastest and slowest 10%, and a chart of every response. Sessions are saved in your browser. You can compare two of the same length or download them as CSV.

![Six measures and a chart of reaction time across a 10-minute session](docs/screenshot.png)

The screenshot is the site's built-in example, which is simulated data.

## Timing

The counter is drawn inside a `requestAnimationFrame` callback. It can't reach the screen before the next refresh, so the clock starts at the timestamp of the next callback. A response uses the timestamp the browser puts on the key or touch event, so a busy page doesn't add to it.

Leaving the page stops the test, because browsers pause animation in hidden tabs. `public/_headers` turns on cross-origin isolation, which gets finer clock readings from Chrome and Firefox.

`public/js/engine.js` holds the test logic and never reads a clock itself. The unit tests feed it timestamps and check the results against answers worked out by hand. Scripted 3-minute and 10-minute sessions in Chromium and WebKit also matched a separate recording of the reaction times.

## Limits

It isn't calibrated. Displays, keyboards and touchscreens add about 58 to 133 ms on average, depending on the device and browser, and a web page can't see that delay. A research-grade PVT should be within 5 ms. Scores here run slow, so they only compare well with your own earlier scores on the same device and browser.

It hasn't been tested on tired and rested people, so I can't say how well this version detects fatigue. It isn't a medical test and can't tell anyone whether they're safe to drive.

## Running it

It's plain HTML, CSS and JavaScript with no build step or dependencies. The local server needs Node 20 or later.

```
npm start
npm test
```

## Sources

- Basner M, Dinges DF. Maximizing sensitivity of the psychomotor vigilance test (PVT) to sleep loss. *Sleep*. 2011. [doi:10.1093/sleep/34.5.581](https://doi.org/10.1093/sleep/34.5.581)
- Basner M, Mollicone D, Dinges DF. Validity and sensitivity of a brief psychomotor vigilance test (PVT-B) to total and partial sleep deprivation. *Acta Astronautica*. 2011. [doi:10.1016/j.actaastro.2011.07.015](https://doi.org/10.1016/j.actaastro.2011.07.015)

The timing figures and the rest of the sources are in [PROTOCOL.md](PROTOCOL.md).

The fonts are [Archivo](https://github.com/Omnibus-Type/Archivo) and [Newsreader](https://github.com/productiontype/Newsreader), cut down to the characters this site uses. Both are under the SIL Open Font License ([Archivo](public/fonts/OFL-Archivo.txt), [Newsreader](public/fonts/OFL-Newsreader.txt)). The code is under the [MIT license](LICENSE).
