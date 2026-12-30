// 부산라이온스클럽 회원수첩 알림 서버 (Cloudflare Worker)
// 공지를 등록하면 '알림 받기'를 켠 휴대폰에 알림을 보낸다.
//  - 저장하는 것은 알림을 보낼 주소뿐이다. 누구의 휴대폰인지, 공지 내용이 무엇인지는 알지 못한다
//    (공지 제목은 앱이 회원용 키로 암호화해서 넘기고, 휴대폰의 sw.js가 푼다).
//  - 따로 넣을 비밀키가 없다. 알림 서명 키는 처음 쓸 때 스스로 만들어 안에만 보관한다.
//  - 주소 등록은 회원만(MEMBER_GATE), 보내기는 앱 관리자 계정으로 로그인한 사람만 할 수 있다.
import { DurableObject } from 'cloudflare:workers';

const utf8 = s => new TextEncoder().encode(s);
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};
const sha256hex = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', utf8(s)))].map(x => x.toString(16).padStart(2, '0')).join('');

class Refuse extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export default {
  async fetch(req, env) {
    const headers = {
      'Access-Control-Allow-Origin': env.ORIGIN,
      'Access-Control-Allow-Headers': 'authorization,content-type',
      'Access-Control-Max-Age': '86400',
      'Cache-Control': 'no-store'
    };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    try {
      return Response.json(await route(req, env), { headers });
    } catch (e) {
      if (!(e instanceof Refuse)) console.error(e.stack || e);
      return Response.json({ error: e instanceof Refuse ? e.message : 'server' }, { status: e.status || 500, headers });
    }
  }
};

async function route(req, env) {
  const { pathname } = new URL(req.url);
  const box = env.PUSH.get(env.PUSH.idFromName('club'));
  if (req.method === 'GET' && pathname === '/key') return { key: await box.publicKey() };
  if (req.method !== 'POST') throw new Refuse(404, 'not found');

  const text = await req.text();
  if (text.length > 8000) throw new Refuse(413, 'too large');
  let body;
  try { body = JSON.parse(text); } catch (e) {}
  if (!body || typeof body !== 'object') throw new Refuse(400, 'bad json');

  if (pathname === '/on') {
    if (typeof body.token !== 'string' || await sha256hex(body.token) !== env.MEMBER_GATE) throw new Refuse(403, 'members only');
    await box.add(await checkSub(body.sub));
    return { ok: true };
  }
  if (pathname === '/off') {
    await box.drop(String(body.endpoint || ''));
    return { ok: true };
  }
  if (pathname === '/send') {
    await checkAdmin((req.headers.get('authorization') || '').replace(/^Bearer /, ''), env);
    if (!Number.isInteger(body.k) || typeof body.d !== 'string' || body.d.length > 2500) throw new Refuse(400, 'bad message');
    return box.send(JSON.stringify({ k: body.k, d: body.d }), Number(body.from) || 0);
  }
  throw new Refuse(404, 'not found');
}

// ----- 확인 -----
// 휴대폰 회사들의 알림 서버 주소만 받는다
const PUSH_HOSTS = /^(fcm\.googleapis\.com|jmt17\.google\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)$/;
async function checkSub(sub) {
  try {
    const u = new URL(sub.endpoint);
    const p256dh = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
    if (u.protocol !== 'https:' || u.port || !PUSH_HOSTS.test(u.hostname) || u.href.length > 1500 || auth.length !== 16) throw 0;
    await importPoint(p256dh);
    return { endpoint: u.href, p256dh: b64u(p256dh), auth: b64u(auth) };
  } catch (e) {
    throw new Refuse(400, 'bad subscription');
  }
}

// Firebase 로그인 증표가 진짜이고 앱 관리자 계정의 것인지 본다
const JWKS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let certs = { at: 0, keys: [] };
async function checkAdmin(token, env) {
  const no = () => new Refuse(401, 'admin only');
  const [h, p, s] = token.split('.');
  let head, claim, sig;
  try {
    head = JSON.parse(new TextDecoder().decode(unb64u(h)));
    claim = JSON.parse(new TextDecoder().decode(unb64u(p)));
    sig = unb64u(s);
  } catch (e) { throw no(); }
  if (head.alg !== 'RS256') throw no();
  const find = () => certs.keys.find(k => k.kid === head.kid);
  if (Date.now() - certs.at > 3600e3 || (!find() && Date.now() - certs.at > 60e3)) {
    const res = await fetch(JWKS);
    if (!res.ok) throw new Error('jwks ' + res.status);
    certs = { at: Date.now(), keys: (await res.json()).keys };
  }
  const jwk = find();
  if (!jwk) throw no();
  const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, alg, false, ['verify']);
  const now = Date.now() / 1000;
  if (!await crypto.subtle.verify(alg, key, sig, utf8(h + '.' + p))
    || claim.aud !== env.PROJECT || claim.iss !== 'https://securetoken.google.com/' + env.PROJECT
    || !(claim.exp > now) || !(claim.iat < now + 300) || claim.email !== env.ADMIN_EMAIL) throw no();
}

// ----- 알림 암호화 (RFC 8291) -----
const EC = { name: 'ECDH', namedCurve: 'P-256' };
const importPoint = raw => crypto.subtle.importKey('raw', raw, EC, false, []);
async function hkdf(salt, ikm, info, len) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, len * 8));
}
async function seal(sub, text) {
  const theirs = unb64u(sub.p256dh), salt = crypto.getRandomValues(new Uint8Array(16));
  const pair = await crypto.subtle.generateKey(EC, true, ['deriveBits']);
  const mine = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await importPoint(theirs) }, pair.privateKey, 256));
  const ikm = await hkdf(unb64u(sub.auth), shared, join(utf8('WebPush: info\0'), theirs, mine), 32);
  const cek = await hkdf(salt, ikm, utf8('Content-Encoding: aes128gcm\0'), 16);
  const iv = await hkdf(salt, ikm, utf8('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(utf8(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, mine.length]), mine, ct);
}

// ----- 주소 보관과 보내기 -----
const CHUNK = 20;      // 무료 요금제는 한 번에 밖으로 50번까지만 요청할 수 있어 나눠 보낸다(다시 보내기 포함 40번)
const MAX_SUBS = 1000;
export class Push extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS subs (n INTEGER PRIMARY KEY AUTOINCREMENT, endpoint TEXT UNIQUE NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL)');
    ctx.blockConcurrencyWhile(async () => {
      this.vapid = await ctx.storage.get('vapid');
      if (this.vapid) return;
      const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      this.vapid = {
        pub: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)),
        jwk: await crypto.subtle.exportKey('jwk', pair.privateKey)
      };
      await ctx.storage.put('vapid', this.vapid);
    });
  }

  publicKey() { return this.vapid.pub; }

  add({ endpoint, p256dh, auth }) {
    // 꽉 차면 가장 오래된 주소부터 지운다
    this.sql.exec('INSERT INTO subs (endpoint, p256dh, auth) VALUES (?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth', endpoint, p256dh, auth);
    this.sql.exec('DELETE FROM subs WHERE n NOT IN (SELECT n FROM subs ORDER BY n DESC LIMIT ?)', MAX_SUBS);
  }

  drop(endpoint) { this.sql.exec('DELETE FROM subs WHERE endpoint = ?', endpoint); }

  // from 다음 주소부터 CHUNK개에 보내고, 남았으면 next를 돌려준다. 앱이 next가 없을 때까지 이어서 부른다
  async send(text, from) {
    const subs = this.sql.exec('SELECT * FROM subs WHERE n > ? ORDER BY n LIMIT ?', from, CHUNK).toArray();
    const key = await crypto.subtle.importKey('jwk', this.vapid.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const passes = {};
    const pass = origin => passes[origin] ||= (async () => {
      const body = b64u(utf8('{"typ":"JWT","alg":"ES256"}')) + '.' + b64u(utf8(JSON.stringify({
        aud: origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: this.env.CONTACT })));
      return `vapid t=${body}.${b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8(body)))}, k=${this.vapid.pub}`;
    })();
    const one = async sub => {
      const body = await seal(sub, text);
      const headers = {
        Authorization: await pass(new URL(sub.endpoint).origin),
        'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
        TTL: '259200', Urgency: 'high' // 휴대폰이 꺼져 있으면 사흘까지 기다렸다가 전한다
      };
      for (let again = 0; ; again++) {
        const status = await fetch(sub.endpoint, { method: 'POST', headers, body, signal: AbortSignal.timeout(8000) }).then(r => r.status, () => 0);
        if (status >= 200 && status < 300) return 'sent';
        // 앱을 지웠거나 알림을 끈 휴대폰
        if (status === 404 || status === 410) { this.drop(sub.endpoint); return 'gone'; }
        if (again || (status && status !== 429 && status < 500)) {
          console.warn('push', new URL(sub.endpoint).hostname, status);
          return 'failed';
        }
        await new Promise(done => setTimeout(done, 1000));
      }
    };
    const out = { sent: 0, gone: 0, failed: 0 };
    for (const r of await Promise.all(subs.map(s => one(s).catch(e => (console.error(e.stack || e), 'failed'))))) out[r]++;
    return { ...out, next: subs.length === CHUNK ? subs.at(-1).n : 0 };
  }
}
