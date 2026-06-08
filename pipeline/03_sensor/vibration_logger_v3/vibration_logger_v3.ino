/*
 * Yapısal Titreşim Kaydedici v3 — Hızlı Örnekleme
 * 
 * v2'den farklar:
 *   - Float yerine ham integer gönderir → ~200-300 Hz örnekleme
 *   - Dönüşüm Python tarafında yapılır (raw / 16384.0 = g)
 *   - LED güncelleme her 50. örnekte (ana döngüyü yavaşlatmamak için)
 *   - LDR her 500. örnekte okunur
 * 
 * Bağlantılar:
 *   Arduino 5V  → MPU6050 VCC + Breadboard 5V bus
 *   Arduino GND → MPU6050 GND + Breadboard GND bus
 *   Arduino A5  → MPU6050 SCL
 *   Arduino A4  → MPU6050 SDA
 *   Arduino D3  → 330Ω → Yeşil LED → GND
 *   Arduino D4  → 330Ω → Sarı LED  → GND
 *   Arduino D5  → 330Ω → Kırmızı LED → GND
 *   Arduino D7  → Push Button (ortadaki oluğu geçecek şekilde!)
 *                 Buton bir ucu → 5V
 *                 Buton diğer ucu → D7 + 10K direnç → GND
 *   Arduino D8  → Buzzer (+), Buzzer (-) → GND
 *   Arduino A0  → LDR + 10K voltaj bölücü
 * 
 * Serial: 115200 baud
 * Çıktı: timestamp_ms,ax_raw,ay_raw,az_raw,ldr,vib
 *   ax/ay/az_raw: ham 16-bit değer (g = raw / 16384.0)
 *   ldr: 0-1023 analog değer
 *   vib: 0/1/2 (düşük/orta/yüksek)
 */

#include <Wire.h>

// Pin tanımları
const uint8_t LED_GREEN  = 3;
const uint8_t LED_YELLOW = 4;
const uint8_t LED_RED    = 5;
const uint8_t BUTTON_PIN = 7;
const uint8_t BUZZER_PIN = 8;
const uint8_t LDR_PIN    = A0;

// MPU6050
const uint8_t MPU_ADDR     = 0x68;
const uint8_t PWR_MGMT_1   = 0x6B;
const uint8_t ACCEL_CONFIG  = 0x1C;
const uint8_t SMPLRT_DIV    = 0x19;
const uint8_t CONFIG_REG    = 0x1A;
const uint8_t ACCEL_XOUT_H  = 0x3B;

// Ayarlar
const unsigned long RECORD_MS = 120000;  // 2 dakika
const int LED_UPDATE_EVERY = 50;         // Her 50 örnekte LED güncelle
const int LDR_READ_EVERY = 500;          // Her 500 örnekte LDR oku

// Titreşim eşikleri (ham birim, ±2g modda)
// 0.003g * 16384 ≈ 49
// 0.008g * 16384 ≈ 131
// 0.015g * 16384 ≈ 246
const int16_t THRESH_LOW  = 49;
const int16_t THRESH_MED  = 131;
const int16_t THRESH_HIGH = 246;

// Durum
bool recording = false;
bool lastBtn = LOW;
bool headerSent = false;
unsigned long startTime = 0;
unsigned long lastDebounce = 0;
int sampleCount = 0;
int ldrValue = 0;
int16_t baseline_z = 16384;  // ~1g başlangıç

// Basit titreşim ölçümü: son N örneğin max-min farkı
const int VIB_WINDOW = 32;
int16_t vibBuf[VIB_WINDOW];
uint8_t vibIdx = 0;
uint8_t vibLevel = 0;  // 0=düşük, 1=orta, 2=yüksek

void writeReg(uint8_t reg, uint8_t val) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(reg);
  Wire.write(val);
  Wire.endTransmission(true);
}

uint8_t readReg(uint8_t reg) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(reg);
  Wire.endTransmission(false);
  Wire.requestFrom(MPU_ADDR, (uint8_t)1);
  return Wire.read();
}

void setupMPU() {
  writeReg(PWR_MGMT_1, 0x00);   delay(100);
  writeReg(PWR_MGMT_1, 0x01);   delay(10);   // PLL
  writeReg(ACCEL_CONFIG, 0x00);  delay(10);   // ±2g
  writeReg(CONFIG_REG, 0x03);    delay(10);   // DLPF ~44Hz
  writeReg(SMPLRT_DIV, 0x01);   delay(10);   // 500 Hz
}

void readAccel(int16_t &ax, int16_t &ay, int16_t &az) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(ACCEL_XOUT_H);
  Wire.endTransmission(false);
  Wire.requestFrom(MPU_ADDR, (uint8_t)6, (uint8_t)true);
  ax = (Wire.read() << 8) | Wire.read();
  ay = (Wire.read() << 8) | Wire.read();
  az = (Wire.read() << 8) | Wire.read();
}

void ledsOff() {
  digitalWrite(LED_GREEN, LOW);
  digitalWrite(LED_YELLOW, LOW);
  digitalWrite(LED_RED, LOW);
  noTone(BUZZER_PIN);
}

void updateLEDs(uint8_t level) {
  switch (level) {
    case 0:
      digitalWrite(LED_GREEN, HIGH);
      digitalWrite(LED_YELLOW, LOW);
      digitalWrite(LED_RED, LOW);
      noTone(BUZZER_PIN);
      break;
    case 1:
      digitalWrite(LED_GREEN, HIGH);
      digitalWrite(LED_YELLOW, HIGH);
      digitalWrite(LED_RED, LOW);
      noTone(BUZZER_PIN);
      break;
    case 2:
      digitalWrite(LED_GREEN, HIGH);
      digitalWrite(LED_YELLOW, HIGH);
      digitalWrite(LED_RED, HIGH);
      tone(BUZZER_PIN, 2000);
      break;
  }
}

uint8_t computeVibLevel() {
  int16_t minVal = 32767, maxVal = -32768;
  for (int i = 0; i < VIB_WINDOW; i++) {
    if (vibBuf[i] < minVal) minVal = vibBuf[i];
    if (vibBuf[i] > maxVal) maxVal = vibBuf[i];
  }
  int16_t range = maxVal - minVal;
  
  if (range >= THRESH_HIGH) return 2;
  if (range >= THRESH_MED) return 1;
  return 0;
}

bool checkButton() {
  bool cur = digitalRead(BUTTON_PIN);
  if (cur == HIGH && lastBtn == LOW && millis() - lastDebounce > 300) {
    lastDebounce = millis();
    lastBtn = cur;
    return true;
  }
  lastBtn = cur;
  return false;
}

void startRecording() {
  recording = true;
  headerSent = false;
  startTime = millis();
  sampleCount = 0;
  vibIdx = 0;
  for (int i = 0; i < VIB_WINDOW; i++) vibBuf[i] = 0;
  
  // Kısa bip
  tone(BUZZER_PIN, 1500, 80);
  delay(120);
  tone(BUZZER_PIN, 2000, 80);
  delay(120);
  noTone(BUZZER_PIN);
}

void stopRecording() {
  recording = false;
  tone(BUZZER_PIN, 800, 300);
  delay(400);
  ledsOff();
  
  Serial.println();
  Serial.print("# Bitti. Süre: ");
  Serial.print((millis() - startTime) / 1000);
  Serial.print("s, Örnek: ");
  Serial.print(sampleCount);
  Serial.print(", Hz: ");
  Serial.println((float)sampleCount / ((millis() - startTime) / 1000.0), 1);
}

void setup() {
  Serial.begin(115200);
  
  pinMode(LED_GREEN, OUTPUT);
  pinMode(LED_YELLOW, OUTPUT);
  pinMode(LED_RED, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT);
  
  ledsOff();
  
  Wire.begin();
  Wire.setClock(400000);
  
  // MPU6050 bağlantı testi
  uint8_t who = readReg(0x75);
  if (who != 0x68 && who != 0x98) {
    Serial.println("HATA: MPU6050 bulunamadı!");
    while (1) {
      digitalWrite(LED_RED, HIGH); delay(200);
      digitalWrite(LED_RED, LOW);  delay(200);
    }
  }
  
  setupMPU();
  
  // Kalibrasyon: 200 örnek ortalaması
  int32_t zSum = 0;
  for (int i = 0; i < 200; i++) {
    int16_t ax, ay, az;
    readAccel(ax, ay, az);
    zSum += az;
    delay(2);
  }
  baseline_z = zSum / 200;
  
  // Başlangıç animasyonu
  digitalWrite(LED_GREEN, HIGH); delay(100);
  digitalWrite(LED_GREEN, LOW);
  digitalWrite(LED_YELLOW, HIGH); delay(100);
  digitalWrite(LED_YELLOW, LOW);
  digitalWrite(LED_RED, HIGH); delay(100);
  digitalWrite(LED_RED, LOW);
  tone(BUZZER_PIN, 1000, 100);
  delay(150);
  
  Serial.println("# Titreşim Kaydedici v3 (ham integer)");
  Serial.print("# Baseline Z: ");
  Serial.println(baseline_z);
  Serial.print("# Ölçek: raw / 16384.0 = g");
  Serial.println();
  Serial.println("# BUTON veya 's' → başlat, tekrar BUTON veya 'x' → durdur");
  
  digitalWrite(LED_GREEN, HIGH);
}

void loop() {
  // Buton
  if (checkButton()) {
    if (!recording) startRecording();
    else stopRecording();
  }
  
  // Serial komut
  if (Serial.available()) {
    char c = Serial.read();
    if ((c == 's' || c == 'S') && !recording) startRecording();
    else if ((c == 'x' || c == 'X') && recording) stopRecording();
  }
  
  // Bekleme modu
  if (!recording) {
    digitalWrite(LED_GREEN, (millis() / 800) % 2 ? HIGH : LOW);
    delay(50);
    return;
  }
  
  // CSV başlığı
  if (!headerSent) {
    Serial.println("timestamp_ms,ax,ay,az,ldr,vib");
    headerSent = true;
  }
  
  // Süre kontrolü
  unsigned long elapsed = millis() - startTime;
  if (elapsed >= RECORD_MS) {
    stopRecording();
    return;
  }
  
  // Veri oku
  int16_t ax, ay, az;
  readAccel(ax, ay, az);
  
  // Titreşim buffer (baseline çıkarılmış Z)
  vibBuf[vibIdx] = az - baseline_z;
  vibIdx = (vibIdx + 1) % VIB_WINDOW;
  
  sampleCount++;
  
  // LED güncelle (her 50. örnekte)
  if (sampleCount % LED_UPDATE_EVERY == 0) {
    vibLevel = computeVibLevel();
    updateLEDs(vibLevel);
  }
  
  // LDR oku (her 500. örnekte)
  if (sampleCount % LDR_READ_EVERY == 0) {
    ldrValue = analogRead(LDR_PIN);
  }
  
  // CSV yaz — sadece integer, float yok → çok hızlı
  Serial.print(elapsed);
  Serial.print(',');
  Serial.print(ax);
  Serial.print(',');
  Serial.print(ay);
  Serial.print(',');
  Serial.print(az);
  Serial.print(',');
  Serial.print(ldrValue);
  Serial.print(',');
  Serial.println(vibLevel);
}
