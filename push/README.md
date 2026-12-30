# 새 공지 알림 서버

관리자가 앱에서 공지를 등록하면 '알림 받기'를 켠 휴대폰에 알림을 보낸다. Cloudflare Worker `lions-push`(무료 요금제로 충분).

- 흐름: `index.html`의 `saveNotice` → 이 서버의 `/send` → 휴대폰 회사 알림 서버(구글·애플 등) → `sw.js`가 알림 표시 → 누르면 그 공지가 열림
- 저장하는 것은 알림을 보낼 주소뿐이다. 회원 이름은 저장하지 않고, 공지 제목은 앱이 암호화해서 넘기므로 서버는 읽을 수 없다.
- 따로 넣을 비밀키는 없다. 알림 서명 키는 처음 쓸 때 서버가 만들어 안에 보관한다. **Worker를 지우면 이 키와 주소가 함께 사라져** 회원 휴대폰은 다음에 앱을 열 때 다시 등록된다(하루 한 번 자동).
- 주소 등록은 회원만(`MEMBER_GATE`), 보내기는 앱 관리자 계정만 할 수 있다.
- 서버가 없거나 꺼져 있으면 앱에는 알림 안내가 보이지 않고 공지는 평소대로 등록된다.

## 배포

`push` 폴더에서 `npx wrangler@4 deploy`. `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`가 필요하다(저장소에 적지 말 것).
주소가 `https://lions-push.jinjjabg.workers.dev`가 아니면 `index.html`의 `PUSH_URL`을 맞춘다.
