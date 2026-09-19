// Minimal host-side Pebble API double; the production build uses the real SDK.
#pragma once
#include <stdbool.h>
#include <stdint.h>
#include <stdlib.h>
#include <math.h>

#define APP_LOG(...) ((void)0)
#define TRIG_MAX_ANGLE 65536
#define TRIG_MAX_RATIO 65535
typedef enum { CompassStatusUnavailable = -1, CompassStatusDataInvalid,
    CompassStatusCalibrating, CompassStatusCalibrated } CompassStatus;
typedef struct { int32_t magnetic_heading; CompassStatus compass_status; } CompassHeadingData;
typedef struct { int16_t x, y; } GPoint;
typedef struct { int16_t x, y, w, h; } GRect;
#define GPoint(x, y) ((GPoint){(x), (y)})
#define GRect(x, y, w, h) ((GRect){(x), (y), (w), (h)})
typedef int GContext;
typedef int GColor;
enum { GColorWhite, GColorBlack, GColorDarkGray, GColorLightGray, GColorRed, GCornersAll,
    FONT_KEY_GOTHIC_14_BOLD, FONT_KEY_GOTHIC_18_BOLD,
    GTextOverflowModeTrailingEllipsis, GTextAlignmentCenter };
typedef struct Layer { GRect bounds; void (*draw)(struct Layer *, GContext *); } Layer;
typedef struct { void (*callback)(void *); } AppTimer;
static AppTimer timer;
static uint32_t timer_delay;
static unsigned dirty_count, line_count;
static bool fail_layer;
static GPoint first_line_tip;
static const char *last_text;
static void (*sensor_handler)(CompassHeadingData);
static void (*focus_callback)(bool);
static unsigned peek_calls;
static int32_t sensor_filter;

static Layer *layer_create(GRect bounds) {
    if (fail_layer) return NULL;
    Layer *layer = calloc(1, sizeof(*layer)); layer->bounds = bounds; return layer;
}
static void layer_destroy(Layer *layer) { free(layer); }
static GRect layer_get_bounds(Layer *layer) { return layer->bounds; }
static void layer_set_update_proc(Layer *layer, void (*draw)(Layer *, GContext *)) { layer->draw = draw; }
static void layer_add_child(Layer *parent, Layer *child) {}
static void layer_mark_dirty(Layer *layer) { dirty_count++; }
static AppTimer *app_timer_register(uint32_t delay, void (*callback)(void *), void *context) {
    timer_delay = delay; timer.callback = callback; return &timer;
}
static void app_timer_cancel(AppTimer *value) { value->callback = NULL; }
static void compass_service_subscribe(void (*handler)(CompassHeadingData)) { sensor_handler = handler; }
static void compass_service_unsubscribe(void) { sensor_handler = NULL; }
static int compass_service_set_heading_filter(int32_t filter) { sensor_filter = filter; return 0; }
static int compass_service_peek(CompassHeadingData *heading) { peek_calls++; return 0; }
static void app_focus_service_subscribe(void (*callback)(bool)) { focus_callback = callback; }
static void app_focus_service_unsubscribe(void) { focus_callback = NULL; }
static int32_t sin_lookup(int32_t angle) { return lround(sin(angle * 6.283185307179586 / TRIG_MAX_ANGLE) * TRIG_MAX_RATIO); }
static int32_t cos_lookup(int32_t angle) { return lround(cos(angle * 6.283185307179586 / TRIG_MAX_ANGLE) * TRIG_MAX_RATIO); }
static void graphics_context_set_fill_color(GContext *ctx, GColor color) {}
static void graphics_context_set_stroke_color(GContext *ctx, GColor color) {}
static void graphics_context_set_text_color(GContext *ctx, GColor color) {}
static void graphics_context_set_stroke_width(GContext *ctx, int width) {}
static void graphics_fill_rect(GContext *ctx, GRect rect, int radius, int corners) {}
static void graphics_fill_circle(GContext *ctx, GPoint point, int radius) {}
static void graphics_draw_circle(GContext *ctx, GPoint point, int radius) {}
static int fonts_get_system_font(int key) { return key; }
static void graphics_draw_text(GContext *ctx, const char *text, int font, GRect rect,
    int overflow, int alignment, void *attributes) { last_text = text; }
static void graphics_draw_line(GContext *ctx, GPoint start, GPoint end) {
    if (line_count++ == 0) first_line_tip = end;
}
