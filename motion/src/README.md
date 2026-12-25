# 라이온스 포효 모션 그래픽 소스

이 폴더에서 실행합니다. (필요: Node + Playwright, ffmpeg, Python + numpy/scipy)

1. `npm pack pretendard && mkdir -p font && tar xzf pretendard-*.tgz -C font` : 글꼴
2. `python3 audio.py` : `sound.wav` 생성. 실제 포효 녹음으로 바꾸려면 7초 길이의 `sound.wav`를 직접 넣으면 됩니다. 포효는 3.05초에 시작합니다.
3. `bash build.sh ..` : 가로·세로 MP4 생성

- 문구: `anim.js`의 `text()`
- 장면 타이밍: `anim.js`의 `T`
- `trace.py`는 `photo/lions_symbol.png`에서 마크 벡터를 추출한 스크립트입니다. 결과는 `parts.js`에 들어 있습니다.
