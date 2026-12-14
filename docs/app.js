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
const lama = (d) => {
  d = Math.round(d);
  if (d < 60) return `${d} dtk`;
  if (d < 3600) return `${Math.floor(d / 60)} mnt ${d % 60} dtk`;
  return `${Math.floor(d / 3600)} jam ${Math.floor((d % 3600) / 60)} mnt`;
};
const tgl = (t) => new Date(t).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
let rentang = 7; // jumlah hari yang ditampilkan, 0 = semua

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
  try { localStorage.setItem('riwayat:' + idAlat, JSON.stringify(riwayat)); } catch (e) { }
}

function catat(d) {
  const now = Date.now();
  let s = riwayat[riwayat.length - 1];
  if (d.jeda) {
    if (s) s.akhir = now; // sesi tetap, waktu jeda tidak dihitung
    terakhir = null;
    return simpanRiwayat();
  }
  // jeda lebih dari 15 detik atau ganti hari = sesi baru
  if (!s || now - s.akhir > 15000 || new Date(s.mulai).toDateString() !== new Date(now).toDateString()) {
    s = { mulai: now, akhir: now, detik: 0 };
    riwayat.push(s);
    riwayat = riwayat.slice(-3000);
    terakhir = null;
  }
  if (terakhir && now - terakhir < 5000) {
    const dt = (now - terakhir) / 1000;
    const tambah = (nama, kunci) => {
      s[nama] = s[nama] || {};
      s[nama][kunci] = (s[nama][kunci] || 0) + dt;
    };
    s.detik += dt;
    tambah('jam', new Date(now).getHours());
    tambah('mode', d.mode);
    tambah('level', d.level);
    tambah('pola', d.pola);
  }
  s.akhir = now;
  terakhir = now;
  simpanRiwayat();
  gambarRiwayat();
}

// kumpulkan semua angka laporan sesuai rentang yang dipilih
function hitung() {
  const awal = new Date();
  awal.setHours(0, 0, 0, 0);
  if (rentang) awal.setDate(awal.getDate() - (rentang - 1));
  else if (riwayat.length) awal.setTime(new Date(riwayat[0].mulai).setHours(0, 0, 0, 0));

  const data = riwayat.filter((s) => s.mulai >= awal.getTime() && s.detik >= 1);
  const total = data.reduce((a, s) => a + s.detik, 0);
  const gabung = (nama, kunci) => data.reduce((a, s) => a + ((s[nama] || {})[kunci] || 0), 0);

  // grafik harian; jika lebih dari 31 hari, dikelompokkan per bulan
  const hariIni = new Date();
  hariIni.setHours(0, 0, 0, 0);
  const jumlahHari = Math.round((hariIni - awal) / 86400000) + 1;
  const perBulan = jumlahHari > 31;
  const label = (t) => (perBulan
    ? t.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' })
    : `${t.getDate()}/${t.getMonth() + 1}`);
  const kelompok = new Map();
  for (let t = new Date(awal); t <= hariIni; t.setDate(t.getDate() + 1)) kelompok.set(label(t), 0);
  data.forEach((s) => {
    const k = label(new Date(s.mulai));
    kelompok.set(k, kelompok.get(k) + s.detik / 60);
  });

  return {
    data,
    total,
    perBulan,
    rata: data.length ? total / data.length : 0,
    terlama: data.reduce((a, s) => Math.max(a, s.detik), 0),
    harian: [...kelompok].map(([l, v]) => ({ l, v })),
    jam: Array.from({ length: 24 }, (_, i) => ({ l: duaAngka(i), v: gabung('jam', i) / 60 })),
    mode: ['BIASA', 'OTOMATIS'].map((m) => ({ l: m, v: gabung('mode', m) })),
    level: [1, 2, 3, 4, 5].map((n) => ({ l: `Level ${n}`, v: gabung('level', n) })),
    pola: NAMA_POLA.map((l, i) => ({ l, v: gabung('pola', i) })),
    awal,
  };
}

const angka = (v) => (v > 0 && v < 10 ? v.toFixed(1) : String(Math.round(v)));

function grafikBatang(isi) {
  const L = 600, T = 220, kiri = 34, bawah = 24;
  const maks = Math.max(1, ...isi.map((x) => x.v));
  const lebar = (L - kiri) / isi.length;
  const lompat = Math.ceil(isi.length / 12);
  const y = (v) => 10 + (1 - v / maks) * (T - bawah - 10);
  let svg = `<svg viewBox="0 0 ${L} ${T}">`;
  [0, 0.5, 1].forEach((f) => {
    svg += `<line x1="${kiri}" x2="${L}" y1="${y(maks * f)}" y2="${y(maks * f)}" stroke="#d9f0ea"/>
      <text x="${kiri - 5}" y="${y(maks * f) + 4}" text-anchor="end">${angka(maks * f)}</text>`;
  });
  isi.forEach((x, i) => {
    const px = kiri + i * lebar;
    svg += `<rect x="${px + lebar * 0.15}" y="${y(x.v)}" width="${lebar * 0.7}" height="${y(0) - y(x.v)}" rx="3" fill="#20a89a"><title>${x.l}: ${angka(x.v)} menit</title></rect>`;
    if (i % lompat === 0) svg += `<text x="${px + lebar / 2}" y="${T - 6}" text-anchor="middle">${x.l}</text>`;
  });
  return svg + '</svg>';
}

function grafikBaris(isi) {
  const total = isi.reduce((a, x) => a + x.v, 0) || 1;
  return isi.map((x) => `<div class="baris"><span>${x.l}</span>
    <i><u style="width:${(x.v / total) * 100}%"></u></i>
    <em>${Math.round((x.v / total) * 100)}%</em></div>`).join('');
}

const utama = (obj) => Object.entries(obj || {}).sort((a, b) => b[1] - a[1]).map((x) => x[0])[0] || '-';

const barisTabel = (s) => [tgl(s.mulai), `${jamMenit(s.mulai)} - ${jamMenit(s.akhir)}`,
lama(s.detik), utama(s.mode), utama(s.level)];

function gambarRiwayat() {
  const r = hitung();
  el('total').textContent = lama(r.total);
  el('sesi').textContent = r.data.length;
  el('rata').textContent = lama(r.rata);
  el('lama').textContent = lama(r.terlama);
  el('judulHarian').textContent = `Pemakaian per ${r.perBulan ? 'bulan' : 'hari'} (menit)`;
  el('gHarian').innerHTML = grafikBatang(r.harian);
  el('gJam').innerHTML = grafikBatang(r.jam);
  el('gMode').innerHTML = grafikBaris(r.mode);
  el('gPola').innerHTML = grafikBaris(r.pola);
  el('gLevel').innerHTML = grafikBaris(r.level);
  el('riwayat').innerHTML = r.data.slice().reverse()
    .map((s) => `<tr>${barisTabel(s).map((v) => `<td>${v}</td>`).join('')}</tr>`).join('')
    || '<tr><td colspan="5">Belum ada pemakaian</td></tr>';
}

function unduhPdf() {
  if (!window.jspdf) return alert('Pembuat PDF belum termuat. Cek internet lalu muat ulang halaman.');
  const r = hitung();
  const doc = new window.jspdf.jsPDF();
  const aksen = [36, 86, 106];
  const tabel = (y, head, body) => {
    doc.autoTable({
      startY: y, head: [head], body, theme: 'grid',
      headStyles: { fillColor: aksen }, styles: { fontSize: 9 }, margin: { left: 14, right: 14 }
    });
    return doc.lastAutoTable.finalY + 10;
  };
  const batang = (judul, isi, y) => {
    doc.setFontSize(12).setTextColor(...aksen).text(judul, 14, y);
    const maks = Math.max(1, ...isi.map((x) => x.v));
    const lebar = 182 / isi.length;
    const lompat = Math.ceil(isi.length / 12);
    doc.setFontSize(7).setTextColor(80);
    doc.text(`maks ${angka(maks)} menit`, 196, y, { align: 'right' });
    isi.forEach((x, i) => {
      const t = (x.v / maks) * 45;
      if (t > 0) doc.setFillColor(32, 168, 154).rect(14 + i * lebar + lebar * 0.15, y + 50 - t, lebar * 0.7, t, 'F');
      if (i % lompat === 0) doc.text(x.l, 14 + i * lebar + lebar / 2, y + 55, { align: 'center' });
    });
    doc.setDrawColor(200).line(14, y + 50, 196, y + 50);
    return y + 66;
  };
  const persen = (isi) => {
    const total = isi.reduce((a, x) => a + x.v, 0) || 1;
    return isi.map((x) => [x.l, lama(x.v), `${Math.round((x.v / total) * 100)}%`]);
  };

  doc.setFontSize(18).setTextColor(...aksen).text('Laporan Pemakaian Terapy', 14, 18);
  doc.setFontSize(10).setTextColor(80);
  doc.text(`Periode: ${tgl(r.awal)} - ${tgl(Date.now())}`, 14, 26);
  doc.text(`Dicetak: ${tgl(Date.now())} ${jamMenit(Date.now())}`, 14, 31);

  let y = tabel(36, ['Total pemakaian', 'Jumlah sesi', 'Rata-rata per sesi', 'Sesi terlama'],
    [[lama(r.total), r.data.length, lama(r.rata), lama(r.terlama)]]);
  y = batang(`Pemakaian per ${r.perBulan ? 'bulan' : 'hari'}`, r.harian, y + 4);
  y = batang('Pemakaian per jam', r.jam, y);
  y = tabel(y, ['Mode', 'Durasi', 'Persentase'], persen(r.mode));

  doc.addPage();
  y = tabel(16, ['Level', 'Durasi', 'Persentase'], persen(r.level));
  y = tabel(y, ['Pola getar', 'Durasi', 'Persentase'], persen(r.pola));
  doc.setFontSize(12).setTextColor(...aksen).text('Riwayat lengkap', 14, y);
  tabel(y + 4, ['Tanggal', 'Jam', 'Durasi', 'Mode', 'Level'],
    r.data.length ? r.data.map(barisTabel) : [['-', '-', '-', '-', '-']]);

  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFontSize(8).setTextColor(130).text(`Halaman ${i} / ${n}`, 196, 290, { align: 'right' });
  }
  const d = new Date();
  doc.save(`laporan-terapy-${d.getFullYear()}-${duaAngka(d.getMonth() + 1)}-${duaAngka(d.getDate())}.pdf`);
}

const PRESET = {
  relaks: ['level:1', 'pola:2', 'mode:BIASA', 'timer:10'],
  segar: ['level:3', 'pola:1', 'mode:OTOMATIS', 'timer:10'],
  intens: ['level:5', 'pola:0', 'mode:OTOMATIS', 'timer:5'],
};
const NAMA_POLA = ['Kontinu', 'Denyut', 'Gelombang'];
let live = Array(60).fill(0);
let statusLalu = '';
let sisaLalu = 0;
let sudahIngatBaterai = false;
let sudahIngatLama = false;
let waktuToast = null;
let audio = null;

function beritahu(teks) {
  const t = el('toast');
  t.textContent = teks;
  t.classList.add('tampil');
  clearTimeout(waktuToast);
  waktuToast = setTimeout(() => t.classList.remove('tampil'), 4000);
  if (!el('suara').checked || !audio) return;
  const o = audio.createOscillator();
  const g = audio.createGain();
  g.gain.value = 0.08;
  o.frequency.value = 880;
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + 0.2);
}

function aktifkan(ya) {
  document.querySelectorAll('[data-cmd], [data-preset]').forEach((b) => (b.disabled = !ya));
}

function gambarLive() {
  const titik = live.map((v, i) => `${(i / 59) * 600},${110 - v}`).join(' ');
  el('gLive').innerHTML = `<svg viewBox="0 0 600 120">
    <polygon points="0,110 ${titik} 600,110" fill="#d9f0ea"/>
    <polyline points="${titik}" fill="none" stroke="#24566a" stroke-width="3"/></svg>`;
}

function kosongkan(status) {
  ['motor', 'kipas', 'baterai', 'volt', 'rssi'].forEach((id) => (el(id).textContent = '-'));
  el('status').textContent = status;
  el('sisa').textContent = '--:--';
  el('cincin').style.setProperty('--p', 0);
  terakhir = null;
  tombol.forEach((b) => b.classList.remove('aktif'));
  document.body.classList.remove('bergetar');
  aktifkan(false);
}

function tampil(d, tersimpan) {
  clearTimeout(batasWaktu);
  if (d.status === 'OFFLINE') {
    if (statusLalu === 'HIDUP') beritahu(sisaLalu <= 3 ? 'Sesi selesai. Alat mati.' : 'Alat dimatikan.');
    statusLalu = d.status;
    return kosongkan('OFFLINE');
  }
  if (statusLalu !== 'HIDUP' && d.status === 'HIDUP') beritahu('Alat terhubung');
  statusLalu = d.status;
  sisaLalu = d.sisa;

  el('status').textContent = d.jeda ? 'JEDA' : d.status;
  el('sisa').textContent = `${duaAngka(Math.floor(d.sisa / 60))}:${duaAngka(d.sisa % 60)}`;
  el('cincin').style.setProperty('--p', d.durasi ? (d.sisa / (d.durasi * 60)) * 100 : 0);
  el('motor').textContent = `${d.motor}%`;
  el('kipas').textContent = d.kipas ? 'ON' : 'OFF';
  el('baterai').textContent = `${d.baterai}%`;
  el('volt').textContent = `${d.volt.toFixed(2)} V`;
  el('rssi').textContent = d.rssi > -60 ? 'Kuat' : d.rssi > -75 ? 'Sedang' : 'Lemah';
  el('update').textContent = new Date().toLocaleTimeString('id-ID');
  el('jeda').textContent = d.jeda ? 'Lanjutkan' : 'Jeda';
  el('jeda').dataset.cmd = d.jeda ? 'lanjut' : 'jeda';

  const dipilih = ['level:' + d.level, 'pola:' + d.pola, 'mode:' + d.mode, 'timer:' + d.durasi];
  tombol.forEach((b) => b.classList.toggle('aktif', dipilih.includes(b.dataset.cmd)));
  aktifkan(d.status === 'HIDUP');
  document.body.classList.toggle('bergetar', d.status === 'HIDUP' && !d.jeda);

  live = [...live.slice(1), d.motor];
  gambarLive();

  // pesan tersimpan di broker bukan data langsung, jadi tidak dicatat
  if (d.status === 'HIDUP' && !tersimpan) {
    catat(d);
    if (d.baterai <= 20 && !sudahIngatBaterai) {
      sudahIngatBaterai = true;
      beritahu('Baterai tinggal sedikit, segera dicas');
    }
    const hariIni = riwayat
      .filter((s) => new Date(s.mulai).toDateString() === new Date().toDateString())
      .reduce((a, s) => a + s.detik, 0);
    if (hariIni > 1800 && !sudahIngatLama) {
      sudahIngatLama = true;
      beritahu('Hari ini sudah lebih dari 30 menit. Istirahatkan dulu ototnya.');
    }
  }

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
  try { localStorage.setItem('idAlat', id); } catch (e) { }
  hubungkan(id);
});

const kirim = (cmd) => client.publish(`${base}/cmd`, cmd);
tombol.forEach((b) => b.addEventListener('click', () => kirim(b.dataset.cmd)));
document.querySelectorAll('[data-preset]').forEach((b) =>
  b.addEventListener('click', () => {
    PRESET[b.dataset.preset].forEach(kirim);
    beritahu('Mode cepat dipilih');
  })
);
// browser hanya mengizinkan bunyi setelah halaman disentuh
document.addEventListener('click', () => {
  if (!audio && window.AudioContext) audio = new AudioContext();
});
gambarLive();

el('pdf').addEventListener('click', unduhPdf);
document.querySelectorAll('[data-hari]').forEach((b) =>
  b.addEventListener('click', () => {
    rentang = Number(b.dataset.hari);
    document.querySelectorAll('[data-hari]').forEach((x) => x.classList.toggle('aktif', x === b));
    gambarRiwayat();
  })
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
} catch (e) { }
