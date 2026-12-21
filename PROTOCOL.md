# Protocol

These are the rules my version of the Psychomotor Vigilance Task (PVT) follows, where each one comes from, and where I had to decide something the papers leave open.

The two main sources are the papers that define the tests:

- **[1]** Basner M, Dinges DF. Maximizing sensitivity of the psychomotor vigilance test (PVT) to sleep loss. *Sleep*. 2011;34(5):581-591. [doi:10.1093/sleep/34.5.581](https://doi.org/10.1093/sleep/34.5.581). The rules are in Table 3 and the Methods section.
- **[2]** Basner M, Mollicone D, Dinges DF. Validity and sensitivity of a brief psychomotor vigilance test (PVT-B) to total and partial sleep deprivation. *Acta Astronautica*. 2011;69(11-12):949-959. [doi:10.1016/j.actaastro.2011.07.015](https://doi.org/10.1016/j.actaastro.2011.07.015). The rules are in the Methods section.

## Rules taken from the papers

| Rule | 10-minute PVT | 3-minute PVT-B | Source |
|---|---|---|---|
| Length | 10 min | 3 min | [1], [2] |
| Interval from a response to the next counter | 2 to 10 s | 1 to 4 s | [1], [2] |
| Feedback after each response | 1 s, counted as part of the interval | 1 s, counted as part of the interval | [1], [2] |
| Lapse | 500 ms or slower | 355 ms or slower | [1], [2] |
| False start | Response with no counter showing, or faster than 100 ms | Same | [1], [2] |
| No response | Counter stops at 30 s, a sound plays, scored as a 30,000 ms lapse | Same | [1], [2] |
| Button held for 3 s | Response excluded, warning and sound until release, new interval starts on release | Response excluded | [1], [2] |

## How the results are calculated

- **Valid responses** are reaction times of 100 ms or more, plus time-outs at 30,000 ms. False starts and held presses are left out of every reaction time result [1], [2].
- **Median reaction time** is the middle value, or the average of the two middle values.
- **Mean reciprocal reaction time** (response speed) is the average of 1,000 / RT over all valid responses, in responses per second. Each time is converted first and the converted values are averaged [1]. This is not the same as 1,000 divided by the average time.
- **Lapses** are valid responses at or above the lapse threshold for that test.
- **False starts** are counted separately and never enter the averages.
- **Fastest 10%** is the average reaction time of the fastest tenth of valid responses, in milliseconds [1], [2].
- **Slowest 10%** is the average of 1,000 / RT over the slowest tenth, which is how both papers report it. I also show the plain average in milliseconds because it is easier to read.

## Why the 3-minute interval is 1 to 4 seconds

Some later descriptions give the PVT-B interval as 2 to 5 seconds. The original paper says 1 to 4 seconds "including a 1 s RT feedback interval" [2]. The numbers in the paper support that. With an average reaction time near 0.27 s, a 1 to 4 s interval gives about 180 / (2.5 + 0.27) = 65 counters in 3 minutes. A 2 to 5 s interval gives about 48. The paper reports 62.3 on average, and some of its sessions were run on sleep-deprived people, who respond more slowly.

One result is that a 1 second interval brings the next counter up as soon as the feedback ends.

## Decisions I made

The papers do not settle these points, or a browser forces a choice.

1. **Whole-second intervals in shuffled blocks.** The 10-minute data in [1] used whole-second intervals, and the authors describe a revised version that shuffles them in blocks so that every session has a similar number of counters. I use blocks for both tests. A block holds each interval once in the 10-minute test (9 intervals) and twice in the 3-minute test (8 intervals), so the last interval in a block is harder to predict. The papers do not give block sizes. Whole seconds in the 3-minute test are my assumption.
2. **When the test ends.** Paper [1] says the test stops with the last response after 10 minutes have passed. I read that as: if time runs out while you are waiting, you still get the next counter, and the first response, false start or time-out after the limit ends the test. A session therefore runs a few seconds long. I apply the same rule to the 3-minute test.
3. **A false start begins a new interval.** Paper [1] measures the interval from the last response and shows the false start message during the next one. A second press while feedback is showing is also a response with no counter, so it counts as a false start.
4. **Whole milliseconds.** I round each reaction time to the nearest millisecond before scoring, so the number on the screen is the number that gets scored.
5. **Size of the 10% groups.** I take 10% of the valid responses, round to the nearest whole number, and use at least one.
6. **One response button.** The original device could register the wrong button. Here the space bar, a tap and a mouse click all count as the response. Other keys are ignored, and Escape stops the test.
7. **Holding the button through an interval.** If you are still pressing when the next counter is due, the counter waits and a new interval starts when you let go. Without this the counter would appear while you could not respond to it.
8. **Held button in the 3-minute test.** Paper [2] says only that the response is excluded. I use the warning, sound and restart from [1] in both tests.
9. **Interrupted tests are thrown away.** Browsers pause animation in hidden tabs, so leaving the page or switching windows stops the test and saves nothing.
10. **Look of the display.** The lab version shows a yellow counter in a red box. Mine is light text in an outlined box on black. I kept the counter, the box and the feedback, and changed only the colors.

## Timing

**Start of the clock.** The counter is drawn inside a `requestAnimationFrame` callback. What is drawn in one callback cannot reach the screen before the next refresh, so I start the clock at the timestamp of the following callback. I save the gap between the two for each trial, and the results show how many counters arrived late.

**Response.** I use the timestamp the browser puts on the key or touch event, on the same clock as `performance.now()`, so a busy page does not lengthen the reaction time. Touch uses `pointerdown`, which fires on contact.

**What I cannot measure.** Displays, keyboards and touchscreens add delay that a web page has no way to see. Published tests with robotic presses found that browsers overstate reaction times by about 58 to 133 ms on average, depending on the device and browser [3]. Phones alone add roughly 35 to 140 ms [4]. A calibrated PVT should be within 5 ms [5]. This one is not calibrated, so its scores run slower than laboratory scores and it can count more lapses, especially at the 355 ms threshold.

**Why I do not subtract a correction.** The delay varies by device, and the authors of [4] warn against subtracting their figures as a constant. The delay stays fairly steady on a single device, so the fair comparison is with your own earlier sessions on the same device.

## Why there are no reference ranges

I looked for published values that a visitor could fairly compare with.

- For the 10-minute test, Barateau and colleagues tested 127 healthy adults on a tablet and found 1.8 lapses on average, with a median of 1 and a range of 0 to 11 [6].
- For the 3-minute test I found no usable reference values.

I do not show the 10-minute figures as a range. They come from different software and hardware, the delay in this test is not calibrated, and their purpose is to identify abnormal results in clinical work, which this site does not do. The results page shows your own numbers and your own history.

## Known limits of the 3-minute test

The 3-minute test is less sensitive than the 10-minute test. Its effect sizes were 22.7% smaller on average in the original study [2]. A later study of 83 adults found that the two tests often did not track each other closely and concluded that they are not interchangeable [7]. The history table labels each session with its length, and the page says to compare only sessions of the same length.

## Other sources

- **[3]** Pronk T, Wiers RW, Molenkamp B, Murre J. Mental chronometry in the pocket? Timing accuracy of web applications on touchscreen and keyboard devices. *Behavior Research Methods*. 2020;52(3):1371-1382. [doi:10.3758/s13428-019-01321-2](https://doi.org/10.3758/s13428-019-01321-2)
- **[4]** Nicosia J, Wang B, Aschenbrenner AJ, et al. To BYOD or not: Are device latencies important for bring-your-own-device (BYOD) smartphone cognitive testing? *Behavior Research Methods*. 2023;55(6):2800-2812. [doi:10.3758/s13428-022-01925-1](https://doi.org/10.3758/s13428-022-01925-1)
- **[5]** Basner M, Moore TM, Nasrini J, Gur RC, Dinges DF. Response speed measurements on the psychomotor vigilance test: how precise is precise enough? *Sleep*. 2021;44(1):zsaa121. [doi:10.1093/sleep/zsaa121](https://doi.org/10.1093/sleep/zsaa121)
- **[6]** Barateau L, Pietrzak RH, Dauvilliers Y, et al. A neuropsychological battery for use in sleep disorders: establishment of normative data and potential clinical thresholds. *Frontiers in Neurology*. 2026;17:1911230. [doi:10.3389/fneur.2026.1911230](https://doi.org/10.3389/fneur.2026.1911230)
- **[7]** Antler CA, Yamazaki EM, Casale CE, Brieva TE, Goel N. The 3-minute psychomotor vigilance test demonstrates inadequate convergent validity relative to the 10-minute psychomotor vigilance test across sleep loss and recovery. *Frontiers in Neuroscience*. 2022;16:815697. [doi:10.3389/fnins.2022.815697](https://doi.org/10.3389/fnins.2022.815697)
