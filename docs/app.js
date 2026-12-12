const el = (id) => document.getElementById(id);
const tombol = document.querySelectorAll('[data-cmd]');
let client = null;
let base = '';
let batasWaktu = null;

function aktifkan(ya) {
  tombol.forEach((b) => (b.disabled = !ya));
}

function kosongkan(status) {
  ['mode', 'level', 'kipas', 'baterai', 'sisa'].forEach((id) => (el(id).textContent = '-'));
  el('status').textContent = status;
  aktifkan(false);
}

function tampil(d) {
  clearTimeout(batasWaktu);
  if (d.status === 'OFFLINE') return kosongkan('OFFLINE');

  const menit = String(Math.floor(d.sisa / 60)).padStart(2, '0');
  const detik = String(d.sisa % 60).padStart(2, '0');
  el('status').textContent = d.status;
  el('mode').textContent = d.mode;
  el('level').textContent = d.level + ' / 5';
  el('kipas').textContent = d.kipas ? 'ON' : 'OFF';
  el('baterai').textContent = `${d.baterai}% (${d.volt.toFixed(2)} V)`;
  el('sisa').textContent = `${menit}:${detik}`;
  aktifkan(d.status === 'HIDUP');

  // tidak ada data 5 detik = dianggap terputus
  batasWaktu = setTimeout(() => kosongkan('OFFLINE'), 5000);
}

function hubungkan(id) {
  if (client) client.end(true);
  clearTimeout(batasWaktu);
  kosongkan('-');
  base = `alatpijat/${id}`;
  el('info').textContent = 'Menghubungkan...';

  client = mqtt.connect('wss://broker.hivemq.com:8884/mqtt');
  client.on('connect', () => {
    el('info').textContent = 'Terhubung ke server';
    client.subscribe(`${base}/data`);
  });
  client.on('close', () => {
    el('info').textContent = 'Koneksi server terputus';
    kosongkan('-');
  });
  client.on('message', (_topik, pesan) => {
    try {
      tampil(JSON.parse(pesan.toString()));
    } catch (e) {
      console.warn('Data tidak valid', e);
    }
  });
}

el('form').addEventListener('submit', (e) => {
  e.preventDefault();
  const id = el('id').value.trim();
  try { localStorage.setItem('idAlat', id); } catch (e) {}
  hubungkan(id);
});

tombol.forEach((b) =>
  b.addEventListener('click', () => client.publish(`${base}/cmd`, b.dataset.cmd))
);

try {
  const simpan = localStorage.getItem('idAlat');
  if (simpan) {
    el('id').value = simpan;
    hubungkan(simpan);
  }
} catch (e) {}
