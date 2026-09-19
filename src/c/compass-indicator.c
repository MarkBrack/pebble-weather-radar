#include "compass-indicator.h"

#define COMPASS_UPDATE_MS 500
#define COMPASS_MIN_CHANGE (TRIG_MAX_ANGLE * 8 / 360)

static Layer *s_compass_layer;
static CompassHeadingData s_display = { .compass_status = CompassStatusUnavailable };

static bool heading_valid(CompassStatus status)
{
	return status == CompassStatusCalibrated || status == CompassStatusCalibrating;
}

#ifdef PBL_COMPASS
static AppTimer *s_timer;
static CompassHeadingData s_pending;
static bool s_active;

static bool heading_changed(void)
{
	if (s_pending.compass_status != s_display.compass_status) {
		return true;
	}
	if (!heading_valid(s_pending.compass_status)) {
		return false;
	}
	int32_t delta = s_pending.magnetic_heading - s_display.magnetic_heading;
	if (delta < 0) {
		delta = -delta;
	}
	if (delta > TRIG_MAX_ANGLE / 2) {
		delta = TRIG_MAX_ANGLE - delta;
	}
	return delta >= COMPASS_MIN_CHANGE;
}

static void publish_heading(void *context)
{
	(void)context;
	s_timer = NULL;
	if (s_active && heading_changed()) {
		s_display = s_pending;
		layer_mark_dirty(s_compass_layer);
	}
}

static void heading_handler(CompassHeadingData heading)
{
	if (!s_active) {
		return;
	}
	if (heading.compass_status != s_pending.compass_status) {
		APP_LOG(APP_LOG_LEVEL_INFO, "Compass status=%d heading=%ld",
			(int)heading.compass_status, (long)heading.magnetic_heading);
	}
	s_pending = heading;
	// Coalesce events to the latest reading, including the final reading after
	// movement stops. Rendering radar frames never bypasses this rate limit.
	if (!s_timer && heading_changed()) {
		s_timer = app_timer_register(COMPASS_UPDATE_MS, publish_heading, NULL);
	}
}

static void focus_handler(bool in_focus)
{
	if (s_active == in_focus) {
		return;
	}
	s_active = in_focus;
	if (!in_focus) {
		compass_service_unsubscribe();
		if (s_timer) {
			app_timer_cancel(s_timer);
			s_timer = NULL;
		}
		// Never show a stale direction when returning from a modal screen.
		s_display.compass_status = CompassStatusUnavailable;
		return;
	}
	s_display.compass_status = CompassStatusDataInvalid;
	s_pending = s_display;
	layer_mark_dirty(s_compass_layer);
	compass_service_set_heading_filter(COMPASS_MIN_CHANGE);
	compass_service_subscribe(heading_handler);
	// Do not peek here: firmware arms an 11-second unsubscribe timer even
	// when a live handler is registered. Wait for subscription events.
	APP_LOG(APP_LOG_LEVEL_INFO, "Compass subscribed");
}
#endif

static GPoint needle_point(int32_t angle, int16_t radius)
{
	return GPoint(17 + sin_lookup(angle) * radius / TRIG_MAX_RATIO,
		21 - cos_lookup(angle) * radius / TRIG_MAX_RATIO);
}

static void compass_update(Layer *layer, GContext *ctx)
{
	(void)layer;
	const bool valid = heading_valid(s_display.compass_status);
	graphics_context_set_text_color(ctx, GColorBlack);
	graphics_draw_text(ctx, "N", fonts_get_system_font(FONT_KEY_GOTHIC_14_BOLD),
		GRect(0, -3, 34, 18), GTextOverflowModeTrailingEllipsis, GTextAlignmentCenter, NULL);
	if (!valid) {
		graphics_draw_text(ctx,
			s_display.compass_status == CompassStatusUnavailable ? "?" : "...",
			fonts_get_system_font(FONT_KEY_GOTHIC_18_BOLD), GRect(0, 10, 34, 23),
			GTextOverflowModeTrailingEllipsis, GTextAlignmentCenter, NULL);
		return;
	}
	// Pebble's heading is already the clockwise screen angle of north:
	// facing west gives +90 degrees, so the north arrow points right.
	const int32_t angle = s_display.magnetic_heading;
	const GPoint tip = needle_point(angle, 9);
	graphics_context_set_stroke_width(ctx, 2);
	graphics_context_set_stroke_color(ctx, GColorBlack);
	graphics_draw_line(ctx, needle_point(angle, -9), tip);
	// A wider, heavier chevron keeps the north end clear at watch scale.
	graphics_context_set_stroke_width(ctx, 3);
	graphics_draw_line(ctx, tip, needle_point(angle + TRIG_MAX_ANGLE / 4, 5));
	graphics_draw_line(ctx, tip, needle_point(angle - TRIG_MAX_ANGLE / 4, 5));
	graphics_context_set_stroke_width(ctx, 1);
}

void compass_indicator_init(Layer *parent)
{
	s_display.compass_status = CompassStatusUnavailable;
	s_compass_layer = layer_create(GRect(4, 4, 34, 34));
	if (!s_compass_layer) {
		return;
	}
	layer_set_update_proc(s_compass_layer, compass_update);
	layer_add_child(parent, s_compass_layer);
#ifdef PBL_COMPASS
	app_focus_service_subscribe(focus_handler);
	focus_handler(true);
#endif
}

void compass_indicator_deinit(void)
{
#ifdef PBL_COMPASS
	app_focus_service_unsubscribe();
	focus_handler(false);
#endif
	if (s_compass_layer) {
		layer_destroy(s_compass_layer);
		s_compass_layer = NULL;
	}
}
