#!/usr/bin/env node
// 회원 정보 암호화 + 로그인 계정 관리 도구. 평문 자료(회원정보·사진·키)는 절대 저장소에 커밋하지 말 것.
//   node tools/handbook.mjs unpack <작업폴더> <관리자 생년월일 8자리> <관리자 비밀번호>
//   node tools/handbook.mjs pack   <작업폴더> [비밀번호를 처음 번호로 되돌릴 회원 번호 ...]
// (프록시를 쓰는 환경에서는 NODE_USE_ENV_PROXY=1)
// 로그인: 생년월일 + 비밀번호(처음에는 휴대폰 뒤 4자리, 회원이 앱에서 바꿀 수 있음). 회원마다 Firebase 계정이 있고, 명부 키는 본인 계정 프로필에만 들어 있다(index.html의 loginEmail과 같은 규칙).
// 앱에서 관리자가 고친 내용은 Firestore(암호문)에 있고 명부 위에 덮어쓴다. pack은 그 내용까지 반영해 계정을 맞춘다.
// 회원이 빠지면(members.json에서 삭제하거나 앱에서 탈퇴) 다음 pack 때 키를 새로 만들어 모두 다시 로그인하게 한다.
// 회원이 직접 정한 비밀번호는 알 수 없다. 평소 pack은 그 계정을 그대로 두고, 키를 새로 만들 때만 처음 번호로 되돌린다.
// 작업폴더: members.json, accounts.json(선택: 명부에 없는 관리자 [{id:'admin1', name, b:'YYYY.M.D', f:'전화번호', admin:true}]),
//           key.json·cloud.json(자동 생성·유지), photos/<id>.jpg, photos/spouse_<id>.jpg
import { webcrypto as wc, randomBytes, createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const KEYS = path.join(ROOT, 'data/keys.json'), BIN = path.join(ROOT, 'data/handbook.bin');
const PROJECT = 'sucheub-6607b', DOMAIN = PROJECT + '.firebaseapp.com';
const ADMIN_EMAIL = 'admin@' + DOMAIN; // firestore.rules와 같아야 한다
const API_KEY = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/apiKey: "([^"]+)"/)[1];
const emu = process.env.FIREBASE_AUTH_EMULATOR_HOST, emuDb = process.env.FIRESTORE_EMULATOR_HOST;
const AUTH = (emu ? `http://${emu}/` : 'https://') + 'identitytoolkit.googleapis.com/v1/accounts:';
const DOCS = (emuDb ? `http://${emuDb}` : 'https://firestore.googleapis.com') + `/v1/projects/${PROJECT}/databases/(default)/documents/`;
const b64 = b => Buffer.from(b).toString('base64');
const birth8 = b => { const p = (b || '').split('.'); return p.length === 3 ? p[0] + p[1].padStart(2, '0') + p[2].padStart(2, '0') : ''; };
const aes = raw => wc.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function seal(key, bytes) {
  const iv = randomBytes(12);
  return Buffer.concat([iv, Buffer.from(await wc.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes))]);
}
const open = async (key, buf) => Buffer.from(await wc.subtle.decrypt({ name: 'AES-GCM', iv: buf.subarray(0, 12) }, key, buf.subarray(12)));

// ---- Firebase 로그인 계정 ----
const cred = m => { const b = birth8(m.b), p = (m.f || '').replace(/\D/g, '').slice(-4); return b.length === 8 && p.length === 4 ? { b, p } : null; };
const email = ({ b }, n) => createHash('sha256').update(`lions:${b}:${n}`).digest('hex').slice(0, 32) + '@' + DOMAIN;
async function call(method, body) {
  const res = await fetch(AUTH + method + '?key=' + API_KEY, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, returnSecureToken: true }) });
  const x = await res.json();
  return res.ok ? x : { err: x.error?.message || String(res.status) };
}
const SLOTS = [0, 1, 2, 3, 4]; // index.html의 LOGIN_SLOTS와 같아야 한다
async function findLogin(c, id) {
  for (const n of SLOTS) {
    const x = await call('signInWithPassword', { email: email(c, n), password: c.b + c.p });
    if (x.err) {
      if (/INVALID_LOGIN_CREDENTIALS|EMAIL_NOT_FOUND|INVALID_PASSWORD/.test(x.err)) continue;
      throw new Error('로그인 확인 실패: ' + x.err);
    }
    const info = await call('lookup', { idToken: x.idToken });
    if (info.err) throw new Error('프로필 조회 실패: ' + info.err);
    const profile = info.users[0].displayName;
    // 프로필이 없는 계정은 만들다 만 것이므로 이어서 쓴다
    const slot = profile ? JSON.parse(profile) : null;
    if (id === undefined || !slot || slot.id === id) return { token: x.idToken, slot, profile };
  }
  return null;
}
// was: 지난번 로그인 정보(생년월일이 같을 때만), own: 이미 계정이 있어 못 찾으면 직접 바꾼 것으로 볼지
async function ensureLogin(c, id, profile, was, own) {
  let u = await findLogin(c, id), made = false;
  if (!u && own) {
    const old = was && was.p !== c.p && await findLogin(was, id);
    if (!old) return 'own';
    const x = await call('update', { idToken: old.token, password: c.b + c.p });
    if (x.err) throw new Error('비밀번호 변경 실패: ' + x.err);
    u = { ...old, token: x.idToken };
  }
  for (const n of SLOTS) {
    if (u) break;
    const x = await call('signUp', { email: email(c, n), password: c.b + c.p });
    if (x.err && x.err !== 'EMAIL_EXISTS') throw new Error('계정 만들기 실패: ' + x.err);
    if (!x.err) { u = { token: x.idToken }; made = true; }
  }
  if (!u) throw new Error(`${id}번 회원: 이 생년월일로 더 만들 수 있는 계정이 없습니다`);
  if (u.profile !== profile) {
    const x = await call('update', { idToken: u.token, displayName: profile });
    if (x.err || x.displayName !== profile) throw new Error('프로필 저장 실패: ' + x.err);
  }
  return made;
}
async function removeLogin(c, id) {
  const u = await findLogin(c, id);
  if (u) await call('delete', { idToken: u.token });
}
async function readOverlay(keys) {
  const out = {};
  let page = '';
  do {
    const res = await fetch(DOCS + 'members?pageSize=300' + (page && '&pageToken=' + page));
    if (!res.ok) throw new Error('앱에서 고친 내용을 읽지 못했습니다: ' + res.status);
    const x = await res.json();
    for (const d of x.documents || []) out[d.name.split('/').pop()] = JSON.parse(await open(await aes(Buffer.from(keys[+d.fields.k.integerValue], 'base64')), Buffer.from(d.fields.d.bytesValue, 'base64')));
    page = x.nextPageToken || '';
  } while (page);
  return out;
}

async function pack(dir, reset) {
  if (!path.relative(ROOT, path.resolve(dir)).startsWith('..')) throw new Error('작업폴더는 저장소 밖에 두어야 합니다');
  const members = JSON.parse(fs.readFileSync(path.join(dir, 'members.json'), 'utf8'));
  const accFile = path.join(dir, 'accounts.json');
  const accounts = fs.existsSync(accFile) ? JSON.parse(fs.readFileSync(accFile, 'utf8')) : [];
  const users = [...members, ...accounts];
  const photos = {};
  for (const f of fs.readdirSync(path.join(dir, 'photos'))) if (f.endsWith('.jpg')) photos[f.slice(0, -4)] = b64(fs.readFileSync(path.join(dir, 'photos', f)));

  const read = f => fs.existsSync(path.join(dir, f)) ? JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) : null;
  const cloud = read('cloud.json') || { keys: [], email: ADMIN_EMAIL, pw: randomBytes(24).toString('base64url') };
  cloud.vk ||= b64(randomBytes(32));
  const prev = read('key.json');

  // 실제로 로그인할 수 있어야 하는 사람 = 명부 + 앱에서 고친 내용
  const ov = cloud.keys.length ? await readOverlay(cloud.keys) : {};
  const all = [...users.map(m => ({ ...m, ...ov[m.id] })), ...Object.entries(ov).filter(([id, o]) => o.name && !users.some(m => String(m.id) === id)).map(([id, o]) => ({ ...o, id: +id }))];
  const logins = Object.fromEntries(all.filter(m => !m.left && cred(m)).map(m => [m.id, cred(m)]));

  // 데이터 키는 유지해 회원이 다시 로그인하지 않게 하되, 빠진 회원이 있으면 새로 만든다.
  // Firestore 문서용 키는 예전 글도 읽어야 하므로 지우지 않고 뒤에 덧붙인다
  const keep = prev && Object.keys(prev.logins || {}).every(id => logins[id]);
  const dek = keep ? prev.dek : b64(randomBytes(32));
  if (!keep || !cloud.keys.length) cloud.keys.push(b64(randomBytes(32)));
  fs.writeFileSync(path.join(dir, 'cloud.json'), JSON.stringify(cloud, null, 1));
  fs.mkdirSync(path.dirname(BIN), { recursive: true });
  fs.writeFileSync(BIN, await seal(await aes(Buffer.from(dek, 'base64')), Buffer.from(JSON.stringify({ members: members.map(({ admin, ...m }) => m), photos, cloud: cloud.keys }))));
  const vault = b64(await seal(await aes(Buffer.from(cloud.vk, 'base64')), Buffer.from(JSON.stringify({ cloud, logins, accounts, admins: members.filter(m => m.admin).map(m => m.id) }))));
  fs.writeFileSync(KEYS, JSON.stringify({ v: 2, vault }));

  // 관리자 저장용 계정
  const root = { email: cloud.email, password: cloud.pw };
  if ((await call('signInWithPassword', root)).err) { const x = await call('signUp', root); if (x.err) throw new Error('관리자 저장 계정: ' + x.err); }
  // 회원 계정: 네 명씩 나눠 처리
  let made = 0, own = 0;
  const jobs = all.filter(m => logins[m.id]);
  await Promise.all([0, 1, 2, 3].map(async () => {
    for (let m; (m = jobs.shift());) {
      const profile = JSON.stringify({ k: dek, id: m.id, ...(accounts.some(a => a.id === m.id) ? { name: m.name } : {}), ...(m.admin ? { admin: true, pw: cloud.pw, vk: cloud.vk } : {}) });
      // 지난번 pack이나 앱에서 이미 만든 계정인지 (생년월일이 바뀌었으면 새로 만든다)
      const c = logins[m.id], before = prev?.logins?.[m.id], was = before?.b === c.b ? before : null, o = ov[m.id] || {};
      const had = keep && !reset.includes(String(m.id)) && !!(was || 'b' in o || 'f' in o);
      const x = await ensureLogin(c, m.id, profile, was, had);
      if (x === 'own') own++; else if (x) made++;
    }
  }));
  for (const [id, c] of Object.entries(prev?.logins || {})) if (JSON.stringify(c) !== JSON.stringify(logins[id])) await removeLogin(c, all.find(m => String(m.id) === id)?.id ?? (isNaN(id) ? id : +id));
  fs.writeFileSync(path.join(dir, 'key.json'), JSON.stringify({ dek, logins }, null, 1));

  const q = s => JSON.stringify(s || '');
  const pub = members.map(m => `  {id:${m.id},name:${q(m.name)},role:${q(m.role)},group:${q(m.group)},status:${q(m.status)}},`).join('\n');
  const html = path.join(ROOT, 'index.html');
  const src = fs.readFileSync(html, 'utf8');
  const re = /(const MEMBERS_PUBLIC = \[\n)(?:  \{id:.*\n)*(\];)/;
  if (!re.test(src)) throw new Error('MEMBERS_PUBLIC 위치를 찾을 수 없습니다');
  fs.writeFileSync(html, src.replace(re, (_, a, z) => a + pub + '\n' + z));
  const sw = path.join(ROOT, 'sw.js');
  fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/lions-handbook-v(\d+)/, (_, n) => 'lions-handbook-v' + (+n + 1)));
  console.log(`회원 ${members.length}명, 로그인 ${Object.keys(logins).length}명(새로 만든 계정 ${made}개, 비밀번호를 직접 정한 회원 ${own}명은 그대로 둠), 사진 ${Object.keys(photos).length}장 암호화 완료${keep ? '' : ' (새 키: 모든 회원이 다시 로그인해야 하고, 비밀번호는 휴대폰 뒤 4자리로 돌아감)'}`);
}

async function unpack(dir, birth, pin) {
  const slot = (await findLogin({ b: birth, p: pin }))?.slot;
  if (!slot?.vk) throw new Error('관리자 로그인 정보가 맞지 않습니다');
  const d = JSON.parse(await open(await aes(Buffer.from(slot.k, 'base64')), fs.readFileSync(BIN)));
  const v = JSON.parse(await open(await aes(Buffer.from(slot.vk, 'base64')), Buffer.from(JSON.parse(fs.readFileSync(KEYS, 'utf8')).vault, 'base64')));
  fs.mkdirSync(path.join(dir, 'photos'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'members.json'), JSON.stringify(d.members.map(m => v.admins.includes(m.id) ? { ...m, admin: true } : m), null, 1));
  fs.writeFileSync(path.join(dir, 'accounts.json'), JSON.stringify(v.accounts || [], null, 1));
  fs.writeFileSync(path.join(dir, 'key.json'), JSON.stringify({ dek: slot.k, logins: v.logins }, null, 1));
  fs.writeFileSync(path.join(dir, 'cloud.json'), JSON.stringify(v.cloud, null, 1));
  for (const [id, b] of Object.entries(d.photos)) fs.writeFileSync(path.join(dir, 'photos', id + '.jpg'), Buffer.from(b, 'base64'));
  console.log('복원 완료:', dir);
}

const [cmd, dir, ...rest] = process.argv.slice(2);
if (cmd === 'pack' && dir) await pack(dir, rest);
else if (cmd === 'unpack' && dir && rest.length === 2) await unpack(dir, ...rest);
else { console.error('사용법: handbook.mjs pack <폴더> [초기화할 번호 ...] | unpack <폴더> <생년월일> <비밀번호>'); process.exit(1); }
