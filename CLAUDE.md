@AGENTS.md

# BINGO 프로젝트 규칙 (Claude Code용)

## 프로젝트 개요
- 서비스: 같은 작품을 본 사람과 다른 관점을 주고받는 감상 공유 웹앱 (PULSE 5팀)
- 스택: Next.js(App Router) + Supabase(DB, Auth) + Vercel

## 담당 폴더 (본인 폴더 외에는 수정 금지)
| 담당 | 폴더 |
|---|---|
| 하연 | app/onboarding, app/profile, app/api/search, components/WorkSearch.tsx |
| 남길 | app/board |
| 준희 | 그 외 전체 (app/login, app/match, app/api(검색 제외), app/layout.tsx, app/page.tsx, components/(WorkSearch 제외), lib/, supabase/schema.sql, 설정 파일) |

- 작업 시작 시 사용자가 누구인지(준희/하연/남길) 모르면 먼저 물어본다.
- 자기 담당이 아닌 폴더나 파일을 수정해야 할 것 같으면, 수정하지 말고 사용자에게 먼저 알린다.
- components/, lib/의 공통 코드는 import해서 쓰기만 한다. 수정이 필요하면 준희에게 요청하도록 안내한다.
- package.json(패키지 설치), Supabase 설정, .env 파일은 수정하지 않는다. 필요하면 사용자에게 알린다.
- API 키(카카오, TMDB, Anthropic 등)는 서버 코드(app/api)에서만 process.env로 사용하고, 브라우저 코드나 파일에 직접 쓰지 않는다.
- 자세한 역할분담, 작품 데이터 약속, 파일 구조: @docs/ROLES.md
- 작업하는 폴더에 README.md가 있으면 먼저 읽고, 그 기능 명세와 체크리스트를 따른다. 기능을 끝내면 체크리스트에 체크한다.

## Git 작업 순서 (PR 단위 브랜치)
### 작업 시작할 때 ("작업 시작할게" 등)
1. `git status`로 현재 상태를 확인한다.
2. 현재 브랜치가 아래 중 하나면 새 브랜치를 만든다:
   - main 브랜치
   - 이미 푸시해서 PR을 올린 브랜치 (원격에 있고, 커밋 안 한 변경이 없는 경우)
   새 브랜치 만들기: `git checkout main` → `git pull` → `git checkout -b 이름/MMDD-작업요약`
   (예: junehee/1201-skeleton, hayeon/1202-profile, namgil/1203-board)
   이름 표기: 준희 junehee / 하연 hayeon / 남길 namgil
3. 아직 푸시하지 않은 작업 중인 브랜치라면 그대로 이어서 작업하되, `git pull origin main`으로 최신 내용을 받아온다.

### 작업 끝낼 때 ("커밋하고 푸시해 줘" 등)
1. 바뀐 내용을 한국어 메시지로 커밋한다. (예: "게시판 목록 화면 추가") 여러 작업이 섞였으면 작업별로 나눠 커밋해도 된다.
2. `npm run build`가 성공하는지 확인한다. 실패하면 고친 뒤 커밋한다.
3. `git pull origin main`으로 최신 내용을 받아온다. (충돌 시 아래 충돌 규칙)
4. `git push -u origin 현재브랜치`로 올린다.
5. 푸시가 끝나면 **매번 빠짐없이** 사용자에게 PR 올리는 법과 개발 톡방 공지를 안내한다:
   - PR 만들기 링크를 보여 준다: https://github.com/junehee305/bingo/pull/new/현재브랜치이름 (푸시 결과에 나온 링크가 있으면 그걸 쓴다)
   - "이 링크를 누르고 Create pull request를 누르세요"라고 안내한다.
   - "PR을 만든 뒤 그 PR 페이지 주소를 복사해서 개발 톡방에 꼭 공유해 주세요"라고 말한다.
   - 바로 붙여 넣을 수 있는 공지 문구를 만들어 준다: "🔀 PR 올렸어요: 브랜치 - 작업 내용 한 줄 / (PR 링크)"
6. 아래 "Merge 규칙"에 따라 이 PR을 사용자가 직접 머지해도 되는지, 준희에게 맡겨야 하는지 알려 준다.
7. 이 브랜치는 PR을 올린 것으로 끝이며, 다음 작업은 새 브랜치에서 시작한다고 사용자에게 알려 준다.
8. 사용자가 나중에 "PR 올렸어"라고 하면, 개발 톡방에 PR 링크를 공유했는지 한 번 더 확인한다.

### 작업 도중
- 다른 브랜치로 이동하기 전에 커밋하지 않은 변경이 있으면, 먼저 커밋할지 사용자에게 물어본다.

## 절대 하지 말 것
- main 브랜치에 직접 커밋하거나 푸시하지 않는다.
- `git push --force`, `git reset --hard`, `git rebase`를 사용하지 않는다.
- 다른 사람의 브랜치를 수정하거나 삭제하지 않는다.
- .env, .env.local 등 비밀 키가 든 파일을 커밋하지 않는다.
- Claude는 merge하지 않는다. (`git merge`로 main에 합치기, main에 push 금지) Merge는 사람이 GitHub 사이트에서 직접 한다.

## Merge 규칙
푸시 후 `git diff --name-only origin/main...HEAD`로 이 브랜치에서 바뀐 파일 목록을 확인하고 판단한다.
1. **사용자가 직접 머지해도 되는 경우** (둘 다 만족):
   - 바뀐 파일이 모두 현재 사용자의 담당 폴더 안에 있다. (supabase/migrations/ 파일, .claude/members/ 본인 파일 포함 가능. 단 새 테이블을 만드는 마이그레이션은 제외)
   - PR 페이지에서 Vercel 체크가 초록 체크(빌드 성공)다.
   - 안내: "PR 페이지에서 초록 체크를 확인한 뒤 Squash and merge → Confirm → Delete branch를 누르세요. 머지 후 개발 톡방에 '✅ main 업데이트: 무엇 합침'을 공유해 주세요."
2. **준희에게 맡겨야 하는 경우** (하나라도 해당):
   - 담당 폴더 밖 파일이 바뀌었다. (components/, lib/, app/layout.tsx, app/page.tsx, package.json, package-lock.json, supabase/schema.sql, CLAUDE.md, docs/, 설정 파일 등)
   - 새 테이블을 만드는 마이그레이션이 있다. (RLS 확인 필요)
   - 안내: "이 PR은 준희님이 확인 후 머지해요. 톡방 공지에 '준희님 리뷰 부탁드려요'를 붙여 주세요." 그리고 어떤 파일 때문인지 알려 준다.
3. **빨간 X(빌드 실패)** 이면 머지하지 말고, 같은 브랜치에서 고친 뒤 다시 커밋·푸시한다. (새 커밋은 같은 PR에 자동으로 붙는다)
4. 머지는 항상 **Squash and merge**로 한다. (Create a merge commit, Rebase and merge 사용 금지)

## 충돌(conflict)이 나면
충돌 난 파일을 하나씩 확인하고 아래 기준으로 처리한다.
1. **현재 사용자의 담당 폴더 안 파일**: 직접 해결한다.
   - 양쪽 변경을 모두 살리는 방향을 우선한다.
   - 해결 후 무엇을 어떻게 합쳤는지 사용자에게 쉬운 말로 설명하고 확인을 받는다.
2. **공용 파일** (package.json, package-lock.json, app/layout.tsx, app/page.tsx, components/, lib/, supabase/schema.sql, CLAUDE.md, 설정 파일): main 쪽 내용을 그대로 쓴다. (공용 파일은 준희만 수정하므로 main이 기준) 내 브랜치의 변경이 꼭 필요했다면 사용자에게 준희에게 요청하도록 안내한다.
3. 해결한 뒤 `npm run build`가 성공하는지 확인하고 커밋한다.
4. 아래 경우에는 직접 해결하지 말고 `git merge --abort`로 되돌린 뒤 준희에게 넘긴다:
   - 다른 사람의 담당 폴더에서 충돌이 났을 때
   - 양쪽 변경이 같은 기능의 로직을 서로 다르게 바꿔서 어느 쪽이 맞는지 판단하기 어려울 때
   - 해결 후에도 빌드가 실패할 때
   - 이때 단톡 공지 문구를 만들어 준다: "⚠️ 충돌: 브랜치 / 파일 이름 / 이유 한 줄"

## DB 규칙
- 작업 시작 전: supabase/schema.sql과 supabase/migrations/의 모든 파일을 읽고 현재 DB 구조를 파악한다.
- 칸 추가, 새 테이블 생성은 허용한다.
  - 만들기 전에 비슷한 칸이나 테이블이 이미 있는지 확인하고, 있으면 그걸 쓴다.
  - 이름은 영어 소문자 + 언더바 (예: like_count, post_likes)
- 새 테이블을 만들 때는 같은 SQL 파일 안에 반드시 포함한다:
  1. alter table ... enable row level security;
  2. 기본 정책: 로그인 사용자는 조회 가능, 생성·수정·삭제는 본인 데이터만
  3. 다른 테이블을 가리키는 칸에는 외래 키(references) 설정
- 변경할 때마다:
  1. supabase/migrations/날짜_이름_내용.sql 새 파일로 만든다. (예: 20261203_namgil_add_post_like_count.sql)
  2. 사용자에게 Supabase 대시보드 > SQL Editor에서 그 SQL을 실행하라고 안내한다.
  3. 단톡 공지 문구를 만들어 준다.
     - 칸: "📌 DB 추가: 테이블.칸이름 - 용도 - 타입"
     - 테이블: "📌 새 테이블: 테이블이름 - 용도 - 주요 칸 / 준희님 RLS 확인 부탁드려요"
- 칸 이름 변경·삭제, 테이블 삭제, 기존 보안 규칙(RLS) 수정은 하지 않는다. 필요하면 준희에게 요청하도록 안내한다.

## 개인 claude 규칙
- 사용자가 누구인지 확인되면(준희/하연/남길), `.claude/members/이름.md` 파일을 읽고 그 내용도 추가로 따른다.
  (준희: junehee.md / 하연: hayeon.md / 남길: namgil.md)
- 다른 사람의 개인 규칙 파일은 적용하지 않는다.
- 개인 규칙은 말투, 설명 방식, 코딩 스타일 같은 개인 취향만 담는다. 공통 규칙(Git, DB, 담당 폴더, 보안)과 충돌하면 공통 규칙을 따른다.
- 각자 자기 개인 규칙 파일만 수정할 수 있다. 공통 규칙(CLAUDE.md) 변경은 준희에게 요청하도록 안내한다.