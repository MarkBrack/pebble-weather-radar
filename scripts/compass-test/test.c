#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "../../src/c/compass-indicator.c"

static void draw(void) { line_count = 0; s_compass_layer->draw(s_compass_layer, NULL); }

#ifdef PBL_COMPASS
static void reading(int degrees, CompassStatus status) {
    assert(sensor_handler);
    sensor_handler((CompassHeadingData){ .magnetic_heading = degrees * TRIG_MAX_ANGLE / 360,
        .compass_status = status });
}
static void tick(void) {
    assert(timer.callback);
    void (*callback)(void *) = timer.callback;
    timer.callback = NULL;
    callback(NULL);
}
#endif

int main(void) {
    compass_indicator_init(NULL);
    assert(s_compass_layer);
#ifdef PBL_COMPASS
    assert(sensor_filter == TRIG_MAX_ANGLE * 8 / 360);
    draw(); assert(line_count == 0 && strcmp(last_text, "...") == 0);
    unsigned before = dirty_count;
    reading(0, CompassStatusCalibrated);
    assert(timer_delay == 500 && dirty_count == before);
    reading(90, CompassStatusCalibrated);
    reading(180, CompassStatusCalibrated);
    assert(dirty_count == before); // coalesced; never publish on a sensor event
    tick(); assert(dirty_count == before + 1);
    draw(); assert(first_line_tip.x == 17 && first_line_tip.y == 30);
    // Cardinal directions: north up, west -> north right, east -> north left.
    const int degrees[] = { 0, 90, 270 };
    const GPoint tips[] = { {17, 12}, {26, 21}, {8, 21} };
    for (unsigned i = 0; i < 3; i++) {
        reading(degrees[i], CompassStatusCalibrated); tick(); draw();
        assert(first_line_tip.x == tips[i].x && first_line_tip.y == tips[i].y);
    }
    reading(359, CompassStatusCalibrated); tick();
    before = dirty_count;
    reading(1, CompassStatusCalibrated); // 2 degrees, not 358
    assert(!timer.callback && dirty_count == before);
    reading(12, CompassStatusCalibrated); // pending change returns to deadband
    reading(2, CompassStatusCalibrated); tick();
    assert(dirty_count == before);
    reading(15, CompassStatusCalibrated); tick();
    assert(dirty_count == before + 1); // final movement is not lost
    reading(15, CompassStatusDataInvalid); tick(); draw();
    assert(line_count == 0 && strcmp(last_text, "...") == 0);
    reading(15, CompassStatusCalibrating); tick(); draw();
    assert(line_count == 3); // refining calibration already supplies valid data
    reading(90, CompassStatusCalibrating); tick(); draw();
    assert(first_line_tip.x == 26 && first_line_tip.y == 21);
    reading(15, CompassStatusUnavailable); tick(); draw();
    assert(line_count == 0 && strcmp(last_text, "?") == 0);
    reading(45, CompassStatusCalibrated);
    focus_callback(false);
    assert(!timer.callback && !sensor_handler);
    focus_callback(true); draw(); assert(line_count == 0);
    assert(!timer.callback && peek_calls == 0);
    reading(90, CompassStatusCalibrated);
    tick(); draw(); assert(first_line_tip.x == 26);
    reading(180, CompassStatusCalibrated);
#else
    assert(!sensor_handler && !timer.callback && !focus_callback);
    draw(); assert(line_count == 0 && strcmp(last_text, "?") == 0);
#endif
    compass_indicator_deinit();
    assert(!s_compass_layer && !sensor_handler && !focus_callback && !timer.callback);
    fail_layer = true;
    compass_indicator_init(NULL);
    compass_indicator_deinit();
    assert(!sensor_handler && !timer.callback);
    assert(peek_calls == 0); // peek silently cancels live subscription on firmware
    puts("Compass tests passed");
}
