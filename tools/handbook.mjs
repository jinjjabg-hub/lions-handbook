#!/usr/bin/env node
// 회원 정보 암호화 도구. 평문 자료(회원정보·사진·로그인 코드)는 절대 저장소에 커밋하지 말 것.
//   node tools/handbook.mjs unpack <작업폴더> <관리자 생년월일 8자리> <관리자 로그인 코드>
//   node tools/handbook.mjs pack   <작업폴더>
// 회원 탈퇴: members.json에서 삭제 후 pack. 코드 재발급: codes.json에서 해당 줄 삭제 후 pack.
// 명부에 없는 관리자: accounts.json에 [{id:'admin1', name, b:'YYYY.M.D', admin:true}] 형식으로 추가 후 pack.
// 앱에서 관리자가 고친 내용은 Firestore(암호문)에 있고 명부 위에 덮어쓴다. cloud.json = {keys:[...], email, pw}: 자동 생성·유지.
// 작업폴더: members.json, accounts.json(선택), key.json, codes.json(없는 회원은 자동 발급), photos/<id>.jpg, photos/spouse_<id>.jpg
import { webcrypto as wc, randomInt, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const KEYS = path.join(ROOT, 'data/keys.json'), BIN = path.join(ROOT, 'data/handbook.bin');
const ADMIN_EMAIL = 'admin@sucheub-6607b.firebaseapp.com'; // firestore.rules와 같아야 한다
const ITER = 600000, SLOT_LEN = 256;
const b64 = b => Buffer.from(b).toString('base64');
const birth8 = b => { const p = (b || '').split('.'); return p.length === 3 ? p[0] + p[1].padStart(2, '0') + p[2].padStart(2, '0') : ''; };
const aes = raw => wc.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function seal(key, bytes) {
  const iv = randomBytes(12);
  return Buffer.concat([iv, Buffer.from(await wc.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes))]);
}
const open = async (key, buf) => Buffer.from(await wc.subtle.decrypt({ name: 'AES-GCM', iv: buf.subarray(0, 12) }, key, buf.subarray(12)));
async function derive(birth, code, salt, iterations) {
  const k = await wc.subtle.importKey('raw', Buffer.from(birth + ':' + code), 'PBKDF2', false, ['deriveBits']);
  return aes(Buffer.from(await wc.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, k, 256)));
}

async function pack(dir) {
  if (!path.relative(ROOT, path.resolve(dir)).startsWith('..')) throw new Error('작업폴더는 저장소 밖에 두어야 합니다');
  const members = JSON.parse(fs.readFileSync(path.join(dir, 'members.json'), 'utf8'));
  const accFile = path.join(dir, 'accounts.json');
  const accounts = fs.existsSync(accFile) ? JSON.parse(fs.readFileSync(accFile, 'utf8')) : [];
  const users = [...members, ...accounts];
  const codesFile = path.join(dir, 'codes.json');
  const codes = fs.existsSync(codesFile) ? JSON.parse(fs.readFileSync(codesFile, 'utf8')) : {};
  for (const id of Object.keys(codes)) if (!users.some(m => String(m.id) === id)) delete codes[id];
  for (const m of users) if (birth8(m.b) && !codes[m.id]) codes[m.id] = String(randomInt(0, 1e12)).padStart(12, '0');
  fs.writeFileSync(codesFile, JSON.stringify(codes, null, 1));

  const photos = {};
  for (const f of fs.readdirSync(path.join(dir, 'photos'))) if (f.endsWith('.jpg')) photos[f.slice(0, -4)] = b64(fs.readFileSync(path.join(dir, 'photos', f)));

  // 데이터 키는 유지해 회원이 다시 로그인하지 않게 하되, 코드가 삭제·변경된 회원이 있으면 새로 만든다
  const keyFile = path.join(dir, 'key.json');
  const prev = fs.existsSync(keyFile) ? JSON.parse(fs.readFileSync(keyFile, 'utf8')) : null;
  const keep = prev && Object.entries(prev.codes).every(([id, c]) => codes[id] === c);
  const dek = keep ? Buffer.from(prev.dek, 'base64') : randomBytes(32), vk = randomBytes(32), salt = randomBytes(16);
  // Firestore 문서용 키: 예전 글도 읽어야 하므로 지우지 않고, 코드가 바뀐 회원이 있으면 뒤에 새 키를 덧붙인다
  const cloudFile = path.join(dir, 'cloud.json');
  const cloud = fs.existsSync(cloudFile) ? JSON.parse(fs.readFileSync(cloudFile, 'utf8')) : { keys: [], email: ADMIN_EMAIL, pw: randomBytes(24).toString('base64url') };
  if (!keep || !cloud.keys.length) cloud.keys.push(b64(randomBytes(32)));
  fs.writeFileSync(cloudFile, JSON.stringify(cloud, null, 1));
  fs.mkdirSync(path.dirname(BIN), { recursive: true });
  fs.writeFileSync(BIN, await seal(await aes(dek), Buffer.from(JSON.stringify({ members: members.map(({ admin, ...m }) => m), photos, cloud: cloud.keys }))));
  const slots = [];
  for (const m of users) {
    if (!codes[m.id]) continue;
    const s = JSON.stringify({ k: b64(dek), id: m.id, ...(accounts.includes(m) ? { name: m.name } : {}), ...(m.admin ? { admin: true, vk: b64(vk) } : {}) });
    if (s.length > SLOT_LEN) throw new Error('slot too long');
    slots.push(b64(await seal(await derive(birth8(m.b), codes[m.id], salt, ITER), Buffer.from(s.padEnd(SLOT_LEN)))));
  }
  slots.sort();
  const vault = b64(await seal(await aes(vk), Buffer.from(JSON.stringify({ codes, accounts, admins: members.filter(m => m.admin).map(m => m.id) }))));
  const cloudAdmin = b64(await seal(await aes(vk), Buffer.from(JSON.stringify({ email: cloud.email, pw: cloud.pw }))));
  fs.writeFileSync(KEYS, JSON.stringify({ v: 1, iter: ITER, salt: b64(salt), slots, vault, cloud: cloudAdmin }));

  fs.writeFileSync(keyFile, JSON.stringify({ dek: b64(dek), codes }));

  const q = s => JSON.stringify(s || '');
  const pub = members.map(m => `  {id:${m.id},name:${q(m.name)},role:${q(m.role)},group:${q(m.group)},status:${q(m.status)}},`).join('\n');
  const html = path.join(ROOT, 'index.html');
  const src = fs.readFileSync(html, 'utf8');
  const re = /(const MEMBERS_PUBLIC = \[\n)(?:  \{id:.*\n)*(\];)/;
  if (!re.test(src)) throw new Error('MEMBERS_PUBLIC 위치를 찾을 수 없습니다');
  fs.writeFileSync(html, src.replace(re, (_, a, z) => a + pub + '\n' + z));
  const sw = path.join(ROOT, 'sw.js');
  fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/lions-handbook-v(\d+)/, (_, n) => 'lions-handbook-v' + (+n + 1)));
  console.log(`회원 ${members.length}명, 로그인 코드 ${slots.length}개, 사진 ${Object.keys(photos).length}장 암호화 완료${keep ? '' : ' (새 키: 모든 회원이 다시 로그인해야 함)'}`);
}

async function unpack(dir, birth, code) {
  const K = JSON.parse(fs.readFileSync(KEYS, 'utf8'));
  const key = await derive(birth, (code || '').replace(/\D/g, ''), Buffer.from(K.salt, 'base64'), K.iter);
  let slot;
  for (const s of K.slots) try { slot = JSON.parse(await open(key, Buffer.from(s, 'base64'))); break; } catch {}
  if (!slot?.admin) throw new Error('관리자 로그인 정보가 맞지 않습니다');
  const d = JSON.parse(await open(await aes(Buffer.from(slot.k, 'base64')), fs.readFileSync(BIN)));
  const v = JSON.parse(await open(await aes(Buffer.from(slot.vk, 'base64')), Buffer.from(K.vault, 'base64')));
  fs.mkdirSync(path.join(dir, 'photos'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'members.json'), JSON.stringify(d.members.map(m => v.admins.includes(m.id) ? { ...m, admin: true } : m), null, 1));
  fs.writeFileSync(path.join(dir, 'accounts.json'), JSON.stringify(v.accounts || [], null, 1));
  fs.writeFileSync(path.join(dir, 'codes.json'), JSON.stringify(v.codes, null, 1));
  fs.writeFileSync(path.join(dir, 'key.json'), JSON.stringify({ dek: slot.k, codes: v.codes }));
  if (K.cloud) fs.writeFileSync(path.join(dir, 'cloud.json'), JSON.stringify({ keys: d.cloud, ...JSON.parse(await open(await aes(Buffer.from(slot.vk, 'base64')), Buffer.from(K.cloud, 'base64'))) }, null, 1));
  for (const [id, b] of Object.entries(d.photos)) fs.writeFileSync(path.join(dir, 'photos', id + '.jpg'), Buffer.from(b, 'base64'));
  console.log('복원 완료:', dir);
}

const [cmd, dir, ...rest] = process.argv.slice(2);
if (cmd === 'pack' && dir) await pack(dir);
else if (cmd === 'unpack' && dir && rest.length === 2) await unpack(dir, ...rest);
else { console.error('사용법: handbook.mjs pack <폴더> | unpack <폴더> <생년월일> <코드>'); process.exit(1); }
