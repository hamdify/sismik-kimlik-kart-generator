"""
Arduino Serial → CSV Kaydedici
Doğrudan serial port'u dinleyip CSV dosyasına yazar.

Kurulum:
  pip install pyserial

Kullanım:
  python serial_to_csv.py

Otomatik olarak:
  1. Bağlı Arduino'yu bulur
  2. Serial port'u açar (115200 baud)
  3. Gelen verileri ekrana ve dosyaya yazar
  4. Ctrl+C ile durdurunca dosyayı kapatır

Dosya adı otomatik: vibration_2025-04-29_14-30-00.csv
"""

import serial
import serial.tools.list_ports
import sys
import os
from datetime import datetime


def find_arduino():
    """Bağlı Arduino'yu otomatik bul."""
    ports = serial.tools.list_ports.comports()
    
    arduino_keywords = ['Arduino', 'CH340', 'CH341', 'usbserial', 'usbmodem', 'ACM', 'USB']
    
    print("Bağlı portlar:")
    for p in ports:
        marker = ""
        for kw in arduino_keywords:
            if kw.lower() in (p.description + p.device).lower():
                marker = " ← Arduino?"
                break
        print(f"  {p.device} — {p.description}{marker}")
    
    # Otomatik seçim
    for p in ports:
        for kw in arduino_keywords:
            if kw.lower() in (p.description + p.device).lower():
                return p.device
    
    return None


def main():
    baud_rate = 115200
    
    # Arduino'yu bul
    port = find_arduino()
    if not port:
        print("\nArduino bulunamadı! Port adını manuel girin:")
        print("  macOS  : /dev/cu.usbserial-XXXX veya /dev/cu.usbmodem-XXXX")
        print("  Windows: COM3, COM4 vb.")
        print("  Linux  : /dev/ttyUSB0, /dev/ttyACM0 vb.")
        port = input("\nPort: ").strip()
    
    print(f"\nPort: {port}")
    print(f"Baud: {baud_rate}")
    
    # Dosya adı oluştur
    timestamp = datetime.now().strftime('%Y-%m-%d_%H-%M-%S')
    csv_filename = f"vibration_{timestamp}.csv"
    
    # Serial bağlantı aç
    try:
        ser = serial.Serial(port, baud_rate, timeout=1)
    except serial.SerialException as e:
        print(f"\nHATA: Port açılamadı — {e}")
        print("Arduino IDE Serial Monitor açıksa kapatın ve tekrar deneyin.")
        sys.exit(1)
    
    print(f"Bağlantı kuruldu.")
    print(f"Dosya: {csv_filename}")
    print(f"\n{'='*50}")
    print("Arduino'dan veri bekleniyor...")
    print("Kayıt başlatmak için Arduino'daki butona basın")
    print("veya Serial'a 's' gönderin.")
    print("Durdurmak için Ctrl+C basın.")
    print(f"{'='*50}\n")
    
    line_count = 0
    data_count = 0
    header_found = False
    
    try:
        with open(csv_filename, 'w', encoding='utf-8') as f:
            while True:
                if ser.in_waiting > 0:
                    raw = ser.readline()
                    
                    try:
                        line = raw.decode('utf-8').strip()
                    except UnicodeDecodeError:
                        continue
                    
                    if not line:
                        continue
                    
                    line_count += 1
                    
                    # Yorum satırlarını dosyaya yaz ama sayma
                    if line.startswith('#'):
                        f.write(line + '\n')
                        print(f"  {line}")
                        continue
                    
                    # CSV başlığını yakala
                    if not header_found and 'timestamp' in line.lower():
                        header_found = True
                        f.write(line + '\n')
                        print(f"\n  Başlık: {line}")
                        print(f"  Veri akışı başladı...\n")
                        continue
                    
                    # Veri satırı
                    if header_found:
                        f.write(line + '\n')
                        data_count += 1
                        
                        # Her 500 satırda bir durum göster
                        if data_count % 500 == 0:
                            # Satırdan timestamp'i al
                            parts = line.split(',')
                            elapsed_ms = int(parts[0]) if parts[0].isdigit() else 0
                            elapsed_s = elapsed_ms / 1000
                            hz = data_count / elapsed_s if elapsed_s > 0 else 0
                            print(f"  [{data_count:>7} satır] {elapsed_s:>6.1f}s  ~{hz:.0f} Hz")
                    else:
                        # Başlık öncesi bilgi satırları
                        f.write(line + '\n')
                        print(f"  {line}")
                        
    except KeyboardInterrupt:
        print(f"\n\n{'='*50}")
        print(f"  Kayıt durduruldu")
        print(f"  Toplam veri satırı: {data_count}")
        print(f"  Dosya: {csv_filename}")
        
        # Dosya boyutunu göster
        size = os.path.getsize(csv_filename)
        if size > 1024 * 1024:
            print(f"  Boyut: {size / (1024*1024):.1f} MB")
        else:
            print(f"  Boyut: {size / 1024:.1f} KB")
        
        if data_count > 0:
            duration = float(line.split(',')[0]) / 1000 if ',' in line else 0
            if duration > 0:
                print(f"  Süre: {duration:.1f} s")
                print(f"  Ort. örnekleme: {data_count/duration:.1f} Hz")
        
        print(f"{'='*50}")
        
    finally:
        ser.close()
        print("Serial port kapatıldı.")


if __name__ == '__main__':
    main()
