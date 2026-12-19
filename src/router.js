// Membaca daftar perangkat Wi-Fi dari router FiberHome HG6045F3 (diambil dari proyek Denah Hidup). Hanya membaca, tidak mengubah pengaturan.
import fs from 'node:fs'; import crypto from 'node:crypto'; import { parseEnv } from 'node:util';
const LOKAL = /^http:\/\/(192\.168|10\.\d{1,3}|172\.(1[6-9]|2\d|3[01])|127\.0)\.\d{1,3}\.\d{1,3}(:\d+)?$/;
const urai = s => String(s ?? '').replaceAll('_point_', '.');
const sandi = (teks, acak) => { const k = acak.slice(6, 22), c = crypto.createCipheriv('aes-128-cbc', k, k); return (c.update(teks, 'utf8', 'hex') + c.final('hex')).toUpperCase(); };

export class Router {
  constructor(env) { this.env = env; this.status = 'kosong'; this.cap = null; this.tunggu = 0; }
  // dibaca ulang kalau berkasnya berubah
  segar() {
    const cap = fs.statSync(this.env, { throwIfNoEntry: false })?.mtimeMs ?? 0; if (cap === this.cap) return; this.cap = cap;
    const e = cap ? parseEnv(fs.readFileSync(this.env, 'utf8')) : {};
    this.url = (e.ROUTER_URL || 'http://192.168.1.1').replace(/\/+$/, ''); this.user = e.ROUTER_USER?.trim(); this.pass = e.ROUTER_PASS; this.tunggu = 0;
    this.status = !this.user || !this.pass ? 'kosong' : LOKAL.test(this.url) ? 'mulai' : 'alamat';
  }
  async panggil(metode, data) {
    const q = new URLSearchParams({ ...data, ajaxmethod: metode, _: Math.random() });
    const r = await fetch(this.url + '/cgi-bin/ajax' + (data ? '' : '?' + q), { ...(data && { method: 'POST', body: q.toString(), headers: { 'content-type': 'application/x-www-form-urlencoded' } }), redirect: 'error', signal: AbortSignal.timeout(8000) });
    const s = await r.text(); return JSON.parse(s.slice(Math.max(0, s.indexOf('{'))));
  }
  async masuk() {
    const { acsRandom } = await this.panggil('get_acs_random'), { sessionid } = await this.panggil('get_refresh_sessionid');
    if (!acsRandom || acsRandom.length < 22) throw new Error('jenis router tidak didukung');
    const hasil = +(await this.panggil('do_login', { username: this.user, loginpd: sandi(this.pass, acsRandom), port: 0, sessionid })).login_result;
    if (hasil === 0) return true;
    // 2/3/4/9: sandi salah atau akun dikunci. Berhenti sampai berkas .env diubah supaya akun tidak terkunci.
    if ([2, 3, 4, 9].includes(hasil)) { this.status = 'sandi'; return false; }
    this.status = hasil === 1 ? 'dipakai' : 'putus'; this.tunggu = Date.now() + 6e4; return false;
  }
  // null = tidak terbaca (bukan berarti kosong)
  async daftar() {
    this.segar(); if (['kosong', 'alamat', 'sandi'].includes(this.status) || Date.now() < this.tunggu) return null;
    try {
      let j = await this.panggil('get_lan_status');
      if (!Array.isArray(j.lan_status?.data)) { if (!await this.masuk()) return null; j = await this.panggil('get_lan_status'); }
      if (!Array.isArray(j.lan_status?.data)) throw new Error('daftar kosong');
      this.status = 'baik';
      return j.lan_status.data.filter(d => +d.Active === 1 && /^(5|2\.4)G$/.test(urai(d.AccessType)) && /^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(d.MACAddress))
        .map(d => ({ mac: d.MACAddress.toLowerCase().replaceAll('-', ':'), host: urai(d.HostName).slice(0, 40), sejak: +d.ClientUpTime > 0 ? +d.ClientUpTime : 0 }));
    } catch { this.status = 'putus'; this.tunggu = Date.now() + 3e4; return null; }
  }
}
