# Alat Pijat - Monitoring & Kontrol

- `alat_pijat_lengkap/` : program ESP32-C3, satu file (tidak ikut ke GitHub)
- `docs/`               : website (GitHub Pages)
- `KONFIGURASI_PIN.md`  : pin dan rangkaian

## ESP32
1. Install library Adafruit SSD1306, Adafruit GFX, PubSubClient.
2. Isi WiFi 2,4 GHz dan ID alat di bagian atas file .ino.
3. Board: ESP32C3 Dev Module, USB CDC On Boot: Enabled. Upload.

## GitHub
    git init
    git add .
    git commit -m "first commit"
    git branch -M main
    git remote add origin https://github.com/clientu044-lgtm/terapy.git
    git push -u origin main

Settings > Pages > Deploy from a branch > main > /docs > Save.
Website: https://clientu044-lgtm.github.io/terapy/

ID alat jangan dibagikan: broker MQTT publik tidak memakai sandi.
