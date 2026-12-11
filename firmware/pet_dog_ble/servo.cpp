#include "servo.h"
#include <Preferences.h>

// Animations are adapted from TechTalkies/YouTube 100 Pet Dog.
typedef struct { int fl, fr, bl, br; } legs_t;
static legs_t cur = {90, 90, 90, 90};
static const uint8_t pins[4] = {SERVO_FL_GPIO, SERVO_FR_GPIO, SERVO_BL_GPIO, SERVO_BR_GPIO};
static Preferences preferences;
static int trims[4] = {0, 0, 0, 0};
static const char *trim_keys[4] = {"fl_trim", "fr_trim", "bl_trim", "br_trim"};

static uint32_t angle_to_duty(int degrees) {
  int pulse_us = SERVO_MIN_US + (degrees * (SERVO_MAX_US - SERVO_MIN_US)) / 180;
  return (uint32_t)((pulse_us * 16383UL) / 20000UL);
}

static void servo_set_angle(uint8_t channel, int degrees) {
  degrees = constrain(degrees, 0, 180);
  ledcWrite(channel, angle_to_duty(degrees));
}

static void set_fl(int deg) { cur.fl = deg; servo_set_angle(SERVO_FL_CH, deg + trims[LEG_FL]); }
static void set_fr(int deg) { cur.fr = deg; servo_set_angle(SERVO_FR_CH, 180 - deg + trims[LEG_FR]); }
static void set_bl(int deg) { cur.bl = deg; servo_set_angle(SERVO_BL_CH, 180 - deg + trims[LEG_BL]); }
static void set_br(int deg) { cur.br = deg; servo_set_angle(SERVO_BR_CH, deg + trims[LEG_BR]); }

static volatile bool stop_requested = false;

void servo_request_stop() { stop_requested = true; }
void servo_clear_stop() { stop_requested = false; }

static bool ease_to_impl(legs_t to, int duration_ms) {
  legs_t from = cur;
  const int steps = 20;
  for (int i = 0; i <= steps; i++) {
    if (stop_requested) return false;
    float t = (float)i / steps;
    float e = t * t * (3.0f - 2.0f * t);
    set_fl(from.fl + (int)((to.fl - from.fl) * e));
    set_fr(from.fr + (int)((to.fr - from.fr) * e));
    set_bl(from.bl + (int)((to.bl - from.bl) * e));
    set_br(from.br + (int)((to.br - from.br) * e));
    delay(duration_ms / steps);
  }
  return !stop_requested;
}

// Every animation exits immediately at the next interpolation step after stop.
#define ease_to(...) do { if (!ease_to_impl(__VA_ARGS__)) return; } while (0)

static void reset_to_neutral() {
  ease_to({90, 90, 90, 90}, 500);
  delay(150);
}

static void pwm_off_all() {
  for (uint8_t channel = 0; channel < 4; channel++) ledcWrite(channel, 0);
}

void apply_leg_calibration(uint8_t leg) {
  switch (leg) {
    case LEG_FL: set_fl(cur.fl); break;
    case LEG_FR: set_fr(cur.fr); break;
    case LEG_BL: set_bl(cur.bl); break;
    case LEG_BR: set_br(cur.br); break;
  }
}

void servo_init() {
  preferences.begin("petdog", false);
  for (uint8_t channel = 0; channel < 4; channel++) {
    trims[channel] = preferences.getInt(trim_keys[channel], 0);
    ledcSetup(channel, SERVO_FREQ_HZ, 14);
    ledcAttachPin(pins[channel], channel);
  }
  servo_all_neutral();
}

void servo_all_neutral() {
  set_fl(90);
  set_fr(90);
  set_bl(90);
  set_br(90);
  delay(500);
}

int get_leg_trim(uint8_t leg) { return leg < 4 ? trims[leg] : 0; }

void calibrate_leg(uint8_t leg, int delta) {
  if (leg >= 4) return;
  trims[leg] = constrain(trims[leg] + delta, -45, 45);
  preferences.putInt(trim_keys[leg], trims[leg]);
  apply_leg_calibration(leg);
  delay(250);
}

void reset_leg_calibration(uint8_t leg) {
  if (leg >= 4) return;
  trims[leg] = 0;
  preferences.putInt(trim_keys[leg], 0);
  apply_leg_calibration(leg);
  delay(250);
}

void anim_good_boy() {
  reset_to_neutral();
  int wag_angles[] = {75, 105, 70, 110, 75, 105, 82, 98, 90};
  int wag_times[] = {120, 120, 110, 110, 100, 100, 90, 90, 80};
  int n = sizeof(wag_angles) / sizeof(wag_angles[0]);
  for (int i = 0; i < n; i++) {
    set_bl(wag_angles[i]);
    set_br(180 - wag_angles[i]);
    delay(wag_times[i]);
  }
  ease_to({90, 90, 90, 90}, 300);
  delay(100);
  pwm_off_all();
}

void anim_sit_down() {
  reset_to_neutral();
  legs_t lean = {75, 75, 90, 90};
  legs_t sit = {90, 90, 110, 110};
  legs_t bounce = {75, 75, 120, 120};
  legs_t settle = {90, 90, 135, 135};
  ease_to(lean, 600); delay(200);
  ease_to(sit, 700); delay(200);
  ease_to(bounce, 150); delay(80);
  ease_to(settle, 150); delay(400);
  pwm_off_all();
}

void anim_lie_down() {
  reset_to_neutral();
  legs_t front = {60, 60, 90, 90};
  legs_t all_down = {80, 80, 60, 60};
  legs_t overshoot = {120, 120, 50, 50};
  legs_t settled = {180, 180, 0, 0};
  ease_to(front, 500); delay(150);
  ease_to(all_down, 500); delay(100);
  ease_to(overshoot, 200); delay(80);
  ease_to(settled, 600); delay(300);
  pwm_off_all();
}

void anim_stretch() {
  reset_to_neutral();
  ease_to({160, 160, 90, 90}, 1000); delay(600);
  ease_to({90, 90, 90, 90}, 800); delay(300);
  ease_to({90, 90, 30, 30}, 1000); delay(600);
  ease_to({90, 90, 90, 90}, 800); delay(200);
  pwm_off_all();
}

void anim_bow() {
  reset_to_neutral();
  ease_to({35, 35, 60, 60}, 700);
  delay(200);
  for (int i = 0; i < 3; i++) {
    ease_to({25, 45, 50, 70}, 300);
    ease_to({45, 25, 70, 50}, 300);
  }
  ease_to({35, 35, 60, 60}, 300);
  delay(300);
  ease_to({35, 35, 90, 90}, 200);
  ease_to({90, 90, 90, 90}, 700);
}

void anim_walk() {
  reset_to_neutral();

  // Safe shuffle: start from a level neutral stance, not a forward lean.
  // More energetic asymmetric shuffle with steering correction.
  for (int i = 0; i < 4; i++) {
    ease_to({108, 112, 108, 112}, 450);  // stronger planted power stroke
    delay(70);
    ease_to({70, 70, 108, 112}, 200);    // fast front recovery, rear supports
    ease_to({70, 70, 70, 70}, 200);      // fast rear recovery, front supports
    delay(70);
  }

  ease_to({90, 90, 90, 90}, 600);
  delay(200);
  // Keep PWM enabled so the dog remains standing after the command.
}

void anim_stand_up() {
  if (cur.bl > 105 && cur.fl < 120) {
    ease_to({90, 90, 45, 135}, 2000);
    delay(200);
    ease_to({90, 90, 45, 45}, 2000);
    delay(300);
    ease_to({90, 90, 90, 90}, 1000);
    return;
  }
  ease_to({90, 90, 90, 90}, 1000);
}

void anim_back_up() {
  reset_to_neutral();
  for (int i = 0; i < 4; i++) {
    ease_to({100, 100, 90, 90}, 450);
    ease_to({100, 100, 80, 80}, 450);
    ease_to({80, 80, 80, 80}, 450);
    ease_to({80, 80, 100, 100}, 450);
  }
  ease_to({90, 90, 90, 90}, 500);
}

void anim_turn_left() {
  reset_to_neutral();
  for (int i = 0; i < 3; i++) {
    ease_to({90, 112, 90, 112}, 450);  // right side drives, left supports
    ease_to({90, 70, 90, 70}, 220);    // right side returns
  }
  ease_to({90, 90, 90, 90}, 500);
}

void anim_turn_right() {
  reset_to_neutral();
  for (int i = 0; i < 3; i++) {
    ease_to({112, 90, 112, 90}, 450);  // left side drives, right supports
    ease_to({70, 90, 70, 90}, 220);    // left side returns
  }
  ease_to({90, 90, 90, 90}, 500);
}

void anim_dance() {
  reset_to_neutral();
  legs_t swagger_a = {60, 90, 90, 60};
  legs_t swagger_b = {90, 60, 60, 90};
  for (int i = 0; i < 4; i++) {
    ease_to(swagger_a, 350); delay(100);
    ease_to(swagger_b, 350); delay(100);
  }
  ease_to({90, 90, 90, 90}, 400); delay(200);
  ease_to({120, 120, 120, 120}, 600); delay(300);
  ease_to({60, 60, 60, 60}, 600); delay(300);
  ease_to({120, 120, 120, 120}, 500); delay(200);
  ease_to({60, 60, 60, 60}, 500); delay(200);
  ease_to({120, 120, 120, 120}, 400); delay(150);
  ease_to({60, 60, 60, 60}, 400); delay(150);
  ease_to({90, 90, 90, 90}, 500); delay(300);
  ease_to({60, 60, 90, 90}, 500); delay(150);
  ease_to({80, 80, 60, 60}, 500); delay(100);
  legs_t flat = {180, 180, 0, 0};
  ease_to(flat, 700); delay(800);
  legs_t shimmy_a = {170, 180, 0, 10};
  legs_t shimmy_b = {180, 170, 10, 0};
  for (int i = 0; i < 5; i++) {
    ease_to(shimmy_a, 250); delay(50);
    ease_to(shimmy_b, 250); delay(50);
  }
  ease_to(flat, 300); delay(400);
  ease_to({80, 80, 60, 60}, 600); delay(150);
  ease_to({60, 60, 90, 90}, 600); delay(150);
  ease_to({90, 90, 90, 90}, 600); delay(300);
  pwm_off_all();
}

void move_test_leg(uint8_t leg, int degrees) {
  switch (leg) {
    case LEG_FL: set_fl(degrees); break;
    case LEG_FR: set_fr(degrees); break;
    case LEG_BL: set_bl(degrees); break;
    case LEG_BR: set_br(degrees); break;
  }
}

void servo_test_leg(uint8_t leg) {
  move_test_leg(leg, 65);
  delay(400);
  move_test_leg(leg, 115);
  delay(400);
  move_test_leg(leg, 90);
  delay(400);
}

void servo_test_sequence() {
  servo_all_neutral();
  const uint8_t order[4] = {LEG_FL, LEG_FR, LEG_BL, LEG_BR};
  for (uint8_t i = 0; i < 4; i++) servo_test_leg(order[i]);
  delay(1000);
}
