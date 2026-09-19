# Compass indicator: device test before release

The top-left badge points towards **magnetic north relative to the watch**.
The map and radar remain north-up. This is a wrist compass, not a walking
direction indicator; magnetic north can differ from the map's true north.

A fixed N sits above a black arrow rotating around its centre, with no
background or ring. It shows `...` while heading data is invalid and `?` when
the compass is unavailable. The arrow uses valid readings, including while
calibration is still refining. Move your wrist in different directions to calibrate,
then hold the watch roughly flat to compare directions. The arrow is hidden
while heading data is invalid.

## Local verification

```sh
npm test
npm run test:compass  # needs a host C compiler (cc, or set CC)
pebble build
```

The compass tests exercise the production C module with sensor/timer/drawing
doubles, including cardinal directions, 359°/1° wraparound, event coalescing,
the final reading after movement stops, calibration states, focus changes,
shutdown with a pending timer, allocation failure, and a platform without a
compass. They do not validate real sensor behaviour or screen appearance.

## Watch regression checks

The local bundle is `build/pebble-weather-radar.pbw`. Install a test build with:

```sh
pebble install --phone PHONE_IP build/pebble-weather-radar.pbw
```

- Check that the badge fits and stays readable over both map views, rain,
  loading messages, and the dry-area notice.
- Compare the black arrow with a known magnetic compass away from magnets or
  charging equipment. Facing north: arrow up; east: left; south: down; west:
  right. Turn the wrist through north and check for jumps.
- Confirm calibration does not display a misleading fixed arrow and resolves
  after wrist movement. Compare face-up and raised-wrist behaviour.
- Rotate steadily, then stop. The arrow should settle on the latest reading
  within about half a second; movements smaller than 8° are deliberately ignored.
- Open and dismiss a notification. The compass should resume with a fresh
  reading. Exit/reopen the app and check that it still updates.
- Check radar animation, Up/Down, Standard/Wide, and backlight hold as before.
- Compare responsiveness and battery use with the previous build, especially
  while moving the wrist continuously and while stationary.

## Subscription regression

Do not call `compass_service_peek()` alongside the live subscription: the firmware
arms an unsubscribe timer for 11 seconds, even with a handler registered. The
indicator now waits for live events on startup and focus regain. Verify that
rotation still updates the arrow after at least 30 seconds, and again after a
notification. State transitions are logged through the developer connection.
See the [SDK warning](https://developer.repebble.com/guides/events-and-services/compass/#peeking-at-compass-data).

## Redraw and battery limits

The SDK heading filter is 8°. Sensor events are coalesced over 500 ms and
compared against the displayed heading using the shortest angular distance.
Only a changed heading/status requests a redraw, so a steady calibrated wrist
does not cause periodic compass redraws. Radar animation retains its own timing.

Pebble's `layer_mark_dirty` redraws the whole window, even though the compass
has its own layer. Compass-driven redraw requests are capped at two per second;
each can also decode the existing map/radar RLE data. No tiles or radar are
downloaded for compass updates and no full-size image cache is added. Sensor
subscriptions and pending compass timers are stopped when the app loses focus
or exits. Hardware battery impact has not been quantified.

## Release validation

The final transparent N and bold black arrow design was tested on the owner's
watch and approved for the 4.5.0 store release on 2026-09-19. This approval
does not imply that every regression check above was individually measured.
