# 라이온스 포효 모션 그래픽 소스

이 폴더에서 실행합니다. (필요: Node + Playwright, ffmpeg, Python + numpy/scipy)

1. `npm pack pretendard && mkdir -p font && tar xzf pretendard-*.tgz -C font` : 글꼴
2. `python3 audio.py` : `sound.wav` 생성. 실제 포효 녹음으로 바꾸려면 7초 길이의 `sound.wav`를 직접 넣으면 됩니다. 포효는 3.05초에 시작합니다.
3. `bash build.sh ..` : 가로·세로 MP4 생성

- 문구: `anim.js`의 `text()`
- 장면 타이밍: `anim.js`의 `T`
- `trace.py`는 `photo/lions_symbol.png`에서 마크 벡터를 추출한 스크립트입니다. 결과는 `parts.js`에 들어 있습니다.

## 수첩 앱 첫 화면용 (`../intro_app.mp4`)

지금 쓰는 영상은 이 소스로 만든 것이 아니라 따로 제작해 받은 금속 마크 영상입니다(864x1872, 5.5초, 소리 포함).
`../../photo/lions_emblem_gold.webp`는 그 마지막 장면에서 마크만 따낸 그림으로, 영상이 끝나면 표지 마크로 이어집니다.
이전 포효 버전은 `APP=1 node render.js 1080 2340 fa 30`으로 렌더링한 뒤 864x1872로 줄인 것입니다.
영상을 바꾸면 `index.html` 표지 스크립트의 `MARK`, `MARK_Y`, `HANDOFF`(1080x2340 기준)와 마크 그림도 함께 맞춰야 합니다.
