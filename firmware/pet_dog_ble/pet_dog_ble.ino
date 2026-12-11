#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>
#include <WiFi.h>
#include <WebServer.h>
#include <HTTPUpdateServer.h>
#include "secrets.h"
#include "servo.h"

#define DEVICE_NAME "PetDog-C3"
#define SERVICE_UUID "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
#define RX_UUID "6e400002-b5a3-f393-e0a9-e50e24dcca9e"
#define TX_UUID "6e400003-b5a3-f393-e0a9-e50e24dcca9e"

BLECharacteristic *txCharacteristic = nullptr;
bool deviceConnected = false;
bool commandPending = false;
String pendingCommand;
WebServer httpServer(80);
HTTPUpdateServer httpUpdater;

class ServerCallbacks : public BLEServerCallbacks {
  void onConnect(BLEServer *server) override {
    deviceConnected = true;
  }
  void onDisconnect(BLEServer *server) override {
    deviceConnected = false;
    server->startAdvertising();
  }
};

class RxCallbacks : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic *characteristic) override {
    String value = characteristic->getValue().c_str();
    value.trim();
    if (value.length() > 0) {
      if (value.equalsIgnoreCase("stop")) servo_request_stop();
      pendingCommand = value;
      commandPending = true;
    }
  }
};

void bleSend(const String &message) {
  Serial.println(message);
  if (deviceConnected && txCharacteristic) {
    txCharacteristic->setValue(message.c_str());
    txCharacteristic->notify();
  }
}

void printCommands() {
  bleSend("READY: good, sit, stand, lie, stretch, bow, walk, back, left, right, dance, stop, neutral");
}

void setup() {
  Serial.begin(115200);
  delay(500);
  servo_init();
  servo_all_neutral();

  BLEDevice::init(DEVICE_NAME);
  BLEServer *server = BLEDevice::createServer();
  server->setCallbacks(new ServerCallbacks());
  BLEService *service = server->createService(SERVICE_UUID);

  txCharacteristic = service->createCharacteristic(
    TX_UUID, BLECharacteristic::PROPERTY_NOTIFY | BLECharacteristic::PROPERTY_READ);
  txCharacteristic->addDescriptor(new BLE2902());

  BLECharacteristic *rxCharacteristic = service->createCharacteristic(
    RX_UUID, BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR);
  rxCharacteristic->setCallbacks(new RxCallbacks());

  service->start();
  BLEAdvertising *advertising = BLEDevice::getAdvertising();
  advertising->addServiceUUID(SERVICE_UUID);
  advertising->setScanResponse(true);
  advertising->setMinPreferred(0x06);
  advertising->setMinPreferred(0x12);
  BLEDevice::startAdvertising();

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  httpServer.on("/", []() {
    String page = "<h1>PetDog-C3 · SERVO TEST v2</h1><p>Firmware: bow-forward-v31</p><p>Wi-Fi: " + WiFi.localIP().toString() +
                  "</p><p><a href='/test'>Запустить FL → FR → BL → BR</a></p>" +
                  "<p><a href='/update'>OTA firmware update</a></p>";
    httpServer.send(200, "text/html; charset=utf-8", page);
  });
  httpServer.on("/test", []() {
    servo_test_sequence();
    httpServer.send(200, "text/plain; charset=utf-8", "Test finished: FL, FR, BL, BR");
  });
  httpUpdater.setup(&httpServer, "/update", OTA_USER, OTA_PASSWORD);
  httpServer.begin();

  printCommands();
}

void loop() {
  httpServer.handleClient();
  if (!commandPending) {
    delay(20);
    return;
  }

  noInterrupts();
  String command = pendingCommand;
  commandPending = false;
  pendingCommand = "";
  interrupts();
  command.toLowerCase();
  command.trim();

  servo_clear_stop();
  bleSend("RUN: " + command);
  if (command == "stop") {
    // The interpolation loop has already exited; keep holding the current pose.
  } else if (command == "good" || command == "good boy") {
    anim_good_boy();
  } else if (command == "sit" || command == "sit down") {
    anim_sit_down();
  } else if (command == "stand" || command == "stand up") {
    anim_stand_up();
  } else if (command == "lie" || command == "lie down") {
    anim_lie_down();
  } else if (command == "stretch") {
    anim_stretch();
  } else if (command == "bow") {
    anim_bow();
  } else if (command == "walk") {
    anim_walk();
  } else if (command == "back") {
    anim_back_up();
  } else if (command == "left") {
    anim_turn_left();
  } else if (command == "right") {
    anim_turn_right();
  } else if (command == "dance") {
    anim_dance();
  } else if (command == "neutral") {
    servo_all_neutral();
  } else if (command == "testfl") {
    servo_test_leg(LEG_FL);
  } else if (command == "testfr") {
    servo_test_leg(LEG_FR);
  } else if (command == "testbl") {
    servo_test_leg(LEG_BL);
  } else if (command == "testbr") {
    servo_test_leg(LEG_BR);
  } else if (command.length() >= 5 && (command.startsWith("fl") || command.startsWith("fr") || command.startsWith("bl") || command.startsWith("br"))) {
    String leg_name = command.substring(0, 2);
    uint8_t leg = leg_name == "fl" ? LEG_FL : leg_name == "fr" ? LEG_FR : leg_name == "bl" ? LEG_BL : LEG_BR;
    if (command.endsWith("zero")) {
      reset_leg_calibration(leg);
    } else if (command.endsWith("forward") || command.endsWith("back")) {
      int direction = command.endsWith("forward") ? 1 : -1;
      int mounting_direction = (leg == LEG_FR || leg == LEG_BR) ? 1 : -1;
      calibrate_leg(leg, 3 * direction * mounting_direction);
    } else {
      bleSend("ERROR: unknown calibration command");
      return;
    }
    String response = leg_name + "_TRIM: " + String(get_leg_trim(leg)) + " deg";
    response.toUpperCase();
    bleSend(response);
  } else if (command == "help") {
    printCommands();
    return;
  } else {
    bleSend("ERROR: unknown command");
    return;
  }
  bleSend("DONE: " + command);
}
