# 해무항

안개 낀 가상의 항구도시 해무시를 무대로 한 3차원 브라우저 게임입니다. 주소만 열면 설치 없이 들어올 수 있고, 여러 사람이 같은 거리에서 함께 놀 수 있습니다.

- `index.html`, `js/` 게임 본체
- `js/online.js`, `js/net.js` 함께 하기(실시간 접속)
- `js/config.js` Firebase 웹 앱 설정(공개되어도 되는 식별자)
- `database.rules.json` 실시간 데이터베이스 보안 규칙. Firebase 콘솔에 같은 내용을 게시해야 합니다.
- `data/models.txt` 인물과 차량 모형
- `vendor/` three.js(MIT), Firebase JS SDK(Apache-2.0)

별명 외의 개인정보는 받지 않습니다. 접속이 끊기면 별명과 위치는 지워집니다.
