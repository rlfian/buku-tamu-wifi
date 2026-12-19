import fs from 'node:fs'; import path from 'node:path'; import net from 'node:net'; import crypto from 'node:crypto'; import { parseEnv } from 'node:util'; import { fileURLToPath } from 'node:url';
import { Router } from './router.js'; import { Simpan } from './simpan.js'; import { Bot } from './bot.js'; import { jam } from './waktu.js';
const AKAR = fileURLToPath(new URL('..', import.meta.url)), ENV = path.join(AKAR, '.env'), tidur = ms => new Promise(r => setTimeout(r, ms));
const env = () => fs.existsSync(ENV) ? parseEnv(fs.readFileSync(ENV, 'utf8')) : {}, tulis = s => console.log(`[${jam(Date.now())}] ${s}`);

// Dua program sekaligus akan berebut pesan Telegram, jadi hanya satu yang boleh jalan.
await new Promise(r => net.createServer().once('error', () => { console.log('Buku Tamu WiFi sudah berjalan di jendela lain.'); process.exit(1); }).listen(4311, '127.0.0.1', r));
fs.mkdirSync(path.join(AKAR, 'data'), { recursive: true });
const s = new Simpan(path.join(AKAR, 'data', 'buku-tamu.db')), router = new Router(path.resolve(AKAR, env().ROUTER_ENV || '../Denah Hidup/.env'));
const PESAN = { baik: 'Router terbaca, pencatatan berjalan.', kosong: 'Login router belum diisi di berkas .env.', alamat: 'ROUTER_URL harus alamat jaringan rumah.', sandi: 'Login router ditolak. Perbaiki kata sandinya di .env.', dipakai: 'Ada orang lain yang sedang login ke router. Dicoba lagi otomatis.', putus: 'Router tidak terjangkau. Dicoba lagi otomatis.' };
let bot, status;

async function pantau() { for (;;) {
  const d = await router.daftar(); if (router.status !== status && PESAN[router.status]) tulis(PESAN[status = router.status]);
  try { if (d) s.catat(d); if (bot) { await bot.kabari(); await bot.harian(); } } catch (e) { tulis(e.message); }
  await tidur(6e4);
} }
async function telegram() {
  let token; while (!(token = env().TELEGRAM_TOKEN?.trim())) { if (telegram.kabar !== 1) { telegram.kabar = 1; tulis('TELEGRAM_TOKEN di .env masih kosong. Pencatatan tetap jalan; bot menyala sendiri setelah token diisi.'); } await tidur(5000); }
  const kode = s.atur('kode') ?? crypto.randomBytes(12).toString('hex'); s.atur('kode', kode);
  const b = new Bot(s, token, { kode, jamLaporan: env().JAM_LAPORAN || '07.00' });
  for (;;) {
    try { if (!bot) { const me = await b.panggil('getMe'); bot = b; tulis(`Bot @${me.username} menyala.`); if (!b.pemilik) tulis(`Buka tautan ini lalu tekan START:\n\n    https://t.me/${me.username}?start=${kode}\n`); } await b.putaran(); }
    catch (e) { tulis(e.message); if (e.kode === 401 || e.kode === 404) { tulis('Token salah. Perbaiki di .env.'); while (env().TELEGRAM_TOKEN?.trim() === token) await tidur(5000); bot = null; return telegram(); } await tidur((e.tunggu ?? 10) * 1000); }
  }
}
tulis('Buku Tamu WiFi dimulai. Biarkan jendela ini terbuka.');
pantau(); telegram();
