#pragma once
#include <Arduino.h>

// XIAO ESP32-C3: FR=D5, FL=D4, BR=D3, BL=D2.
#define SERVO_FL_GPIO 6
#define SERVO_FR_GPIO 7
#define SERVO_BL_GPIO 4
#define SERVO_BR_GPIO 5

#define SERVO_FL_CH 0
#define SERVO_FR_CH 1
#define SERVO_BL_CH 2
#define SERVO_BR_CH 3

#define SERVO_MIN_US 500
#define SERVO_MAX_US 2500
#define SERVO_FREQ_HZ 50
#define SERVO_NEUTRAL 90

enum ServoLeg { LEG_FL = 0, LEG_FR = 1, LEG_BL = 2, LEG_BR = 3 };

void servo_init();
void servo_all_neutral();
void servo_request_stop();
void servo_clear_stop();
void calibrate_leg(uint8_t leg, int delta);
void reset_leg_calibration(uint8_t leg);
int get_leg_trim(uint8_t leg);
void servo_test_leg(uint8_t leg);
void servo_test_sequence();
void anim_good_boy();
void anim_sit_down();
void anim_lie_down();
void anim_stretch();
void anim_bow();
void anim_walk();
void anim_stand_up();
void anim_back_up();
void anim_turn_left();
void anim_turn_right();
void anim_dance();
