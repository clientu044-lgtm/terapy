# Konfigurasi Pin (ESP32-C3 Super Mini)

| Pin ESP32 | Fungsi        | Sambungan |
|-----------|---------------|-----------|
| GPIO0     | Cek baterai   | tengah pembagi 100k/100k (B+ ke GND) |
| GPIO1     | Tombol -      | tombol ke GND |
| GPIO3     | Tombol +      | tombol ke GND |
| GPIO4     | Tombol Power  | tombol ke GND |
| GPIO5     | Motor pijat   | 220 ohm ke Gate AO3400 |
| GPIO6     | OLED SDA      | SDA |
| GPIO7     | OLED SCL      | SCL |
| GPIO10    | Tombol Mode   | tombol ke GND |
| GPIO20    | Kipas         | 220 ohm ke Gate AO3400 |
| 3V3       | OLED VCC      | |
| 5V        | Daya ESP32    | dari TP4056 OUT+ lewat dioda 1N5819 |
| GND       | GND bersama   | |

## Daya (2 baterai PARALEL)

    Baterai 1 (+) dan 2 (+) -> TP4056 B+
    Baterai 1 (-) dan 2 (-) -> TP4056 B-

    TP4056 OUT+ -> IN+ boost MT3608 (setel 5,0V) -> motor (+)
    Output boost 5,0V -> kipas 5V (+)   (kipas 3,7V: ke TP4056 OUT+)
    TP4056 OUT+ -> dioda 1N5819 -> pin 5V ESP32
    TP4056 OUT- -> GND semua

## MOSFET (motor dan kipas, masing-masing satu)

    GPIO -> 220 ohm -> Gate, dan 10k dari Gate ke GND
    Drain  -> kabel (-) motor/kipas
    Source -> GND
    Dioda 1N5819 paralel motor/kipas, garis ke sisi (+)

Elko 1000uF/16V dipasang di output boost.

## Peringatan
- Setel boost ke 5,0V sebelum motor disambung.
- Samakan tegangan kedua baterai sebelum diparalel.
- Jangan pakai alat saat dicas.

## Kaki MOSFET AO3400 (SOT-23)
Tulisan menghadap Anda, dua kaki di bawah:
kiri bawah = Gate, kanan bawah = Source, atas = Drain.
