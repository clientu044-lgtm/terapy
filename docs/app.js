const el = (id) => document.getElementById(id);
const tombol = document.querySelectorAll('[data-cmd]');
let client = null;
let base = '';
let batasWaktu = null;
let idAlat = '';
let riwayat = [];       // { mulai, akhir, detik }
let terakhir = null;    // waktu data "HIDUP" sebelumnya

const duaAngka = (n) => String(n).padStart(2, '0');
const jamMenit = (t) => new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const lama = (d) => (d < 60 ? `${Math.round(d)} dtk` : `${Math.floor(d / 60)} mnt ${Math.round(d % 60)} dtk`);

function jamBerjalan() {
  const now = new Date();
  el('tanggal').textContent = now.toLocaleDateString('id-ID',
    { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  el('jam').textContent = [now.getHours(), now.getMinutes(), now.getSeconds()].map(duaAngka).join(':');
}

function muatRiwayat() {
  try { riwayat = JSON.parse(localStorage.getItem('riwayat:' + idAlat)) || []; }
  catch (e) { riwayat = []; }
  terakhir = null;
  gambarRiwayat();
}

function simpanRiwayat() {
  try { localStorage.setItem('riwayat:' + idAlat, JSON.stringify(riwayat)); } catch (e) {}
}

function catat() {
  const now = Date.now();
  let sesi = riwayat[riwayat.length - 1];
  // jeda lebih dari 15 detik atau ganti hari = sesi baru
  if (!sesi || now - sesi.akhir > 15000 || new Date(sesi.mulai).toDateString() !== new Date(now).toDateString()) {
    sesi = { mulai: now, akhir: now, detik: 0 };
    riwayat.push(sesi);
    riwayat = riwayat.slice(-500);
    terakhir = null;
  }
  if (terakhir && now - terakhir < 5000) sesi.detik += (now - terakhir) / 1000;
  sesi.akhir = now;
  terakhir = now;
  simpanRiwayat();
  gambarRiwayat();
}

function gambarRiwayat() {
  const hari = [];
  for (let i = 6; i >= 0; i--) {
    const t = new Date();
    t.setDate(t.getDate() - i);
    const detik = riwayat
      .filter((s) => new Date(s.mulai).toDateString() === t.toDateString())
      .reduce((a, s) => a + s.detik, 0);
    hari.push({ t, menit: detik / 60 });
  }
  const maks = Math.max(1, ...hari.map((h) => h.menit));
  const bulat = (m) => (m > 0 && m < 10 ? m.toFixed(1) : Math.round(m));
  el('grafik').innerHTML = hari.map((h) => `
    <div class="kolom">
      <div class="area"><span>${bulat(h.menit)}</span>
        <div class="batang" style="height:${(h.menit / maks) * 82}%"></div></div>
      <span>${h.t.toLocaleDateString('id-ID', { weekday: 'short' })}</span>
      <span>${h.t.getDate()}/${h.t.getMonth() + 1}</span>
    </div>`).join('');
  el('total').textContent = `${bulat(hari[6].menit)} menit`;

  el('riwayat').innerHTML = riwayat.slice(-10).reverse().map((s) => `
    <tr><td>${new Date(s.mulai).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
    <td>${jamMenit(s.mulai)} - ${jamMenit(s.akhir)}</td><td>${lama(s.detik)}</td></tr>`).join('')
    || '<tr><td colspan="3">Belum ada pemakaian</td></tr>';
}

function aktifkan(ya) {
  tombol.forEach((b) => (b.disabled = !ya));
}

function kosongkan(status) {
  ['mode', 'level', 'kipas', 'baterai'].forEach((id) => (el(id).textContent = '-'));
  el('status').textContent = status;
  el('sisa').textContent = '--:--';
  terakhir = null;
  tombol.forEach((b) => b.classList.remove('aktif'));
  aktifkan(false);
}

function tampil(d, tersimpan) {
  clearTimeout(batasWaktu);
  if (d.status === 'OFFLINE') return kosongkan('OFFLINE');

  const menit = String(Math.floor(d.sisa / 60)).padStart(2, '0');
  const detik = String(d.sisa % 60).padStart(2, '0');
  el('status').textContent = d.status;
  el('mode').textContent = d.mode;
  el('level').textContent = d.level + ' / 5';
  el('kipas').textContent = d.kipas ? 'ON' : 'OFF';
  el('baterai').textContent = `${d.baterai}%`;
  tombol.forEach((b) => b.classList.toggle('aktif', b.dataset.cmd === 'mode:' + d.mode));
  // pesan tersimpan di broker bukan data langsung, jadi tidak dicatat
  if (d.status === 'HIDUP' && !tersimpan) catat();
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
  idAlat = id;
  muatRiwayat();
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
  client.on('message', (_topik, pesan, paket) => {
    try {
      tampil(JSON.parse(pesan.toString()), paket && paket.retain);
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

el('hapus').addEventListener('click', () => {
  if (!confirm('Hapus semua riwayat pemakaian?')) return;
  riwayat = [];
  terakhir = null;
  simpanRiwayat();
  gambarRiwayat();
});

jamBerjalan();
setInterval(jamBerjalan, 1000);
gambarRiwayat();

try {
  const simpan = localStorage.getItem('idAlat');
  if (simpan) {
    el('id').value = simpan;
    hubungkan(simpan);
  }
} catch (e) {}
