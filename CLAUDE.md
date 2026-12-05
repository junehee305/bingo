@AGENTS.md

# BINGO 프로젝트 규칙 (Claude Code용)

## 프로젝트 개요
- 서비스: 같은 작품을 본 사람과 다른 관점을 주고받는 감상 공유 웹앱 (PULSE 5팀)
- 스택: Next.js(App Router) + Supabase(DB, Auth) + Vercel

## 폴더 담당 (누구나 모든 코드 파일 수정 가능)
아래 표는 "처음 만든 사람"이다. 수정 권한 제한은 없고, 남의 폴더를 고쳤을 때 알릴 사람을 찾는 용도로만 쓴다.
| 담당 | 폴더 |
|---|---|
| 하연 | app/onboarding, app/profile, app/api/search, app/auth, components/WorkSearch.tsx, components/GoogleLoginButton.tsx |
| 남길 | app/board, app/chat |
| 준희 | 그 외 전체 (app/login, app/match, app/api(검색 제외), app/layout.tsx, app/page.tsx, components/(WorkSearch 제외), lib/, docs/, 설정 파일) |

- 작업 시작 시 사용자가 누구인지(준희/하연/남길) 모르면 먼저 물어본다.
- **누구나 모든 폴더의 코드 파일(app/, components/, lib/, docs/, 설정 파일)을 직접 수정할 수 있다.** 버그 수정, 기존 코드 변경·삭제 모두 가능하다.
  - 코드는 GitHub에 올라가 있으면 PR을 되돌려서(revert) 복구할 수 있다. 그래서 작게 자주 머지한다.
  - 남의 폴더를 고쳤으면 PR 본문 "팀원 참고"에 적고, 담당자에게 알릴 공지 문구를 만들어 준다: "🔧 ○○ 폴더 수정: 파일 이름 - 바꾼 내용 한 줄"
- 아래는 Git으로 되돌릴 수 없거나 모두에게 영향이 커서 그대로 제한한다:
  - Supabase 설정, .env 파일은 수정하지 않는다. 필요하면 사용자에게 알린다.
- **새 패키지 추가는 누구나 할 수 있다.** (`npm install 패키지이름`으로 package.json에 새로 적는 것)
  - 추가하기 전에 같은 일을 하는 패키지가 package.json에 이미 있는지 확인하고, 있으면 그걸 쓴다.
  - package.json과 package-lock.json을 같이 커밋한다. (다른 사람은 pull하면 자동 설치되므로 따로 공지하지 않는다)
  - CLAUDE.md, supabase/schema.sql은 준희만 수정한다. 필요하면 준희에게 요청하도록 안내한다. (DB 변경은 아래 DB 규칙대로 migrations 파일로 한다)
- API 키(카카오, TMDB, Anthropic 등)는 서버 코드(app/api)에서만 process.env로 사용하고, 브라우저 코드나 파일에 직접 쓰지 않는다.
- 작업하는 폴더에 README.md가 있으면 먼저 읽고, 그 기능 명세와 체크리스트를 따른다. 기능을 끝내면 체크리스트에 체크한다.
- 자세한 역할분담, 작품 데이터 약속, 파일 구조: @docs/ROLES.md

## Git 기본 원칙
- 모든 작업은 브랜치에서 하고, PR → Squash merge로 main에 합친다. main에서 직접 작업하지 않는다.
- **자기 PR은 자기가 머지한다.** 준희의 리뷰나 승인을 기다리지 않는다. 준희에게 확인받고 싶은 내용은 PR 본문 "팀원 참고"에 적고, 머지는 그대로 진행한다.
- 팀에서 쓰는 말과 뜻 (사용자가 말한 단계까지만 한다):
  - 커밋 = 내 컴퓨터에 내 작업 저장
  - 푸시 = GitHub에 내 작업 저장 (main에는 아직 안 들어감)
  - PR + 머지 = 내 작업을 main에 합치기
  - "PR"은 항상 "PR + 머지"를 뜻한다. "PR 올려 줘", "PR 만들어 줘"라고만 해도 PR에서 멈추지 말고 머지와 main pull까지 한다.
  - 각 폴더 README의 "완료 기준 (이렇게 되면 PR)"도 같은 뜻이다. 완료 기준을 채우면 PR + 머지까지 한다.
- 사용자는 Git이 처음일 수 있다. Git 명령을 실행하면 무엇을 왜 했는지 쉬운 말로 짧게 알려 준다.
- **pull 후 패키지 맞추기**: `git pull`(main 받아오기)을 한 뒤에는 `git diff --name-only ORIG_HEAD HEAD -- package.json package-lock.json`으로 확인하고, 바뀌었으면 묻지 않고 바로 `npm install`을 실행한다. (작업 시작, 커밋·푸시, 머지 후 main pull 모두 해당)
  - 이건 새 패키지 추가가 아니라 다른 사람이 main에 추가한 패키지를 내 컴퓨터에 받는 것이다.
  - 실행 후 package.json · package-lock.json이 바뀌어 있으면 커밋하지 말고 `git checkout -- package.json package-lock.json`으로 되돌린다.
- PR 만들기, 머지는 GitHub CLI(`gh`)로 한다. `gh`가 없거나 로그인이 안 되어 있으면 설치·로그인(`gh auth login`)을 도와주고, 그 전까지는 GitHub 사이트에서 하는 법을 안내한다.

## 작업 시작 ("main pull 해 줘", "작업 시작할게", "시작하자" 등)
1. 사용자가 누구인지 확인하고 `.claude/members/이름.md`를 읽는다.
2. `git status`로 현재 브랜치와 커밋 안 한 변경을 확인한다.
3. `git fetch --prune` 후, GitHub에 아직 남아 있는 사용자의 브랜치(origin/이름/...)가 있으면 main에 아직 안 합친 작업이다. (머지하면 브랜치가 자동 삭제되므로)
   - 현재 브랜치가 아닌 다른 브랜치가 남아 있으면 알려 주고 "먼저 main에 합칠까요, 그 브랜치에서 이어서 할까요?"라고 물어본다.
   - `gh pr list --author @me`로 머지 안 된 내 PR이 있으면 알려 주고 "먼저 main에 합칠까요?"라고 물어본다. OK하면 아래 PR + 머지 절차를 한다.
4. 현재 브랜치에 따라:
   - **main** 또는 **이미 머지된 브랜치**(`git branch -vv`에서 [gone]으로 표시) → `git checkout main` → `git pull` → `git checkout -b 이름/MMDD-작업요약`
     - "main pull 해 줘"라고만 해도 pull에서 멈추지 말고 반드시 새 브랜치까지 만든다.
     - 작업요약은 사용자의 말에서 정하고, 모르겠으면 무슨 작업인지 물어본다.
     - (예: junehee/1201-skeleton, hayeon/1202-profile, namgil/1203-board) 이름 표기: 준희 junehee / 하연 hayeon / 남길 namgil
   - **아직 머지 안 된 작업 중 브랜치** → 그대로 머물고 `git pull origin main`으로 최신 main만 받아온다.
5. 브랜치를 옮겨야 하는데 커밋 안 한 변경이 있으면 먼저 커밋할지 물어본다.
6. pull로 package.json · package-lock.json이 바뀌었으면 `npm install`을 실행한다. (위 "pull 후 패키지 맞추기")
7. 끝나면 "지금 ○○ 브랜치에서 작업 중"이라고 알려 준다.

## 커밋·푸시 ("커밋해 줘", "커밋하고 푸시해 줘" 등)
1. 바뀐 내용을 한국어 메시지로 커밋한다. (예: "게시판 목록 화면 추가") 여러 작업이 섞였으면 나눠 커밋해도 된다.
2. `npm run build`가 성공하는지 확인한다. 실패하면 고친 뒤 커밋한다.
3. (푸시까지 요청한 경우) `git pull origin main`으로 최신 main을 받아온 뒤(충돌 시 아래 충돌 규칙) `git push -u origin 현재브랜치`로 올린다.
4. PR이나 머지는 하지 않고, 머지할지 묻지도 않는다. 끝나면 한 줄만 알려 준다:
   "GitHub에 저장했어요. 이 작업이 끝났으면 'main에 합쳐 줘'라고 하세요."

## PR + 머지 ("main에 합쳐 줘", "PR 올려 줘", "PR 만들어 줘", "PR하고 머지해 줘", "머지해 줘" 등)
1. 커밋 안 한 변경이나 푸시 안 한 커밋이 있으면 위 커밋·푸시 절차부터 한다.
2. 이 브랜치의 PR이 없으면 `gh pr create`로 만든다. 제목은 한국어 작업 요약, 본문은 바뀐 내용 목록.
3. `gh pr checks --watch`로 빌드(Vercel) 체크를 기다린다.
   - 실패하면 머지하지 않고 알려 준 뒤, 같은 브랜치에서 고쳐서 다시 커밋·푸시한다. (새 커밋은 같은 PR에 자동으로 붙는다)
   - 체크가 아예 없으면 로컬 `npm run build` 성공으로 대신한다.
4. `gh pr merge --squash --delete-branch`로 머지한다. (항상 Squash merge)
5. 머지가 끝나면 묻지 않고 바로 `git checkout main` → `git pull`로 내 컴퓨터 main을 최신으로 만든다.
6. 개발 톡방 공지 문구를 만들어 준다: "✅ main 업데이트: 이름 - 작업 내용 한 줄 / (PR 링크)"
   - 이 PR에 supabase/migrations 파일이 있으면 공지에 "📌 DB 변경 포함: 파일 이름"을 덧붙인다.
7. "main에 합치고 최신 main도 받아왔어요."라고 알려 주고, 다음 작업은 "main pull 해 줘"로 새 브랜치에서 시작한다고 안내한다.
- 이 절차는 1~7을 한 번에 끝까지 한다. 중간에 "머지할까요?"라고 묻지 않는다. (멈추는 건 체크 실패, 충돌뿐이다)

## Git 상태 확인 ("지금 Git 상태 어때?", "뭐 해야 돼?" 등)
- **아무것도 바꾸지 않고** 확인만 한다: `git status`, `git fetch`, 현재 브랜치, main보다 앞서거나 뒤처진 커밋 수, `gh pr status`.
- 쉬운 말로 알려 준다: 지금 어느 브랜치인지 / 커밋 안 한 변경이 있는지 / 푸시 안 한 커밋이 있는지 / main에 아직 안 합친 내 작업(남은 브랜치, 머지 안 된 내 PR)이 있는지 / main에 새 내용이 있는지.
- "그래서 지금은 ○○하는 게 좋아요. 할까요?"라고 추천하고, 사용자가 OK하면 실행한다.

## 절대 하지 말 것
- main 브랜치에 직접 커밋하거나 푸시하지 않는다. main에 합치는 건 항상 PR 머지(`gh pr merge`)로만 한다.
- `git push --force`, `git reset --hard`, `git rebase`를 사용하지 않는다.
- 다른 사람의 브랜치를 수정하거나 삭제하지 않는다.
- .env, .env.local 등 비밀 키가 든 파일을 커밋하지 않는다.

## 충돌(conflict)이 나면
충돌 난 파일을 하나씩 확인하고 아래 기준으로 처리한다.
1. **코드 파일 (누구 폴더든)**: 양쪽 변경을 모두 살리는 방향으로 직접 해결한다.
   - 해결 후 무엇을 어떻게 합쳤는지 사용자에게 쉬운 말로 설명하고 확인을 받는다.
2. **package.json · package-lock.json**: package.json은 양쪽이 추가한 패키지를 모두 남기고, package-lock.json은 main 쪽을 그대로 쓴 뒤 `npm install`로 다시 만든다.
3. **수정 제한 파일** (supabase/schema.sql, CLAUDE.md): main 쪽 내용을 그대로 쓴다. 내 브랜치의 변경이 꼭 필요했다면 사용자에게 준희에게 요청하도록 안내한다.
4. 해결한 뒤 `npm run build`가 성공하는지 확인하고 커밋한다.
5. 아래 경우에는 직접 해결하지 말고 `git merge --abort`로 되돌린 뒤 단톡방에서 함께 논의하게 한다:
   - 양쪽 변경이 같은 기능의 로직을 서로 다르게 바꿔서 양쪽을 다 살릴 수 없거나, 어느 쪽이 맞는지 판단하기 어려울 때
   - 해결 후에도 빌드가 실패할 때
   - 이때 단톡 공지 문구를 만들어 준다: "⚠️ 충돌: 브랜치 / 파일 이름 / 내 변경 vs main 변경 한 줄씩 / 같이 정해요"

## DB 규칙
- 팀원 모두 Supabase 프로젝트에 초대되어 있다. 아래 규칙 안에서의 DB 변경(칸 추가, 새 테이블, 보안 규칙 수정)은 준희 승인 없이 각자 직접 한다.
- Supabase SQL Editor는 관리자 권한이라 무엇이든 지울 수 있다. 그래서 Claude가 만든 SQL만 실행하게 하고, 아래 "하지 않는다" 항목은 SQL로도 절대 만들지 않는다.
- 작업 시작 전: supabase/schema.sql과 supabase/migrations/의 모든 파일을 읽고 현재 DB 구조를 파악한다.
- 칸 추가, 새 테이블 생성은 허용한다.
  - 만들기 전에 비슷한 칸이나 테이블이 이미 있는지 확인하고, 있으면 그걸 쓴다.
  - 이름은 영어 소문자 + 언더바 (예: like_count, post_likes)
- 새 테이블을 만들 때는 같은 SQL 파일 안에 반드시 포함한다:
  1. alter table ... enable row level security;
  2. 기본 정책: 로그인 사용자는 조회 가능, 생성·수정·삭제는 본인 데이터만
  3. 다른 테이블을 가리키는 칸에는 외래 키(references) 설정
- 기존 보안 규칙(RLS 정책) 수정은 허용한다.
  - 정책은 `drop policy if exists "이름" on 테이블;` 후 `create policy`로 다시 만든다. 같은 SQL 파일 맨 위 주석에 원래 정책 내용을 적어 둔다. (되돌릴 때 쓰기 위해)
  - 하지 않는다: `disable row level security`(RLS 끄기), 생성·수정·삭제 정책을 모든 사람에게 여는 것(`using (true)` / `with check (true)`). 다른 사람 데이터를 바꾸거나 지울 수 있게 되기 때문이다.
- 변경할 때마다:
  1. supabase/migrations/날짜_이름_내용.sql 새 파일로 만든다. (예: 20261203_namgil_add_post_like_count.sql)
  2. 사용자에게 Supabase 대시보드 > SQL Editor에서 그 SQL을 실행하라고 안내한다. (그 SQL을 쓰는 코드를 main에 합치기 전에 실행)
  3. 실행 후 확인하게 한다: Table Editor에서 칸·테이블이 생겼는지, 새 테이블이면 RLS가 켜져 있는지(🔒 표시)와 정책이 있는지(Authentication > Policies)
  4. 단톡 공지 문구를 만들어 준다.
     - 칸: "📌 DB 추가: 테이블.칸이름 - 용도 - 타입"
     - 테이블: "📌 새 테이블: 테이블이름 - 용도 - 주요 칸 / RLS 켜짐 확인"
     - 보안 규칙: "📌 RLS 변경: 테이블 - 정책 이름 - 누가 무엇을 할 수 있게 바뀌었는지 한 줄"
  5. `lib/types.ts`, `lib/dummy.ts`에도 칸을 추가해야 하면 직접 추가한다. (DB에서 칸 이름 변경·삭제는 하지 않으므로 여기서도 기존 칸 이름은 바꾸지 않는다)
- 칸 이름 변경·삭제, 테이블 삭제는 하지 않는다. (데이터가 사라지고 Git으로 되돌릴 수 없다) 필요하면 준희에게 요청하도록 안내한다.

## 개인 claude 규칙
- 사용자가 누구인지 확인되면(준희/하연/남길), `.claude/members/이름.md` 파일을 읽고 그 내용도 추가로 따른다.
  (준희: junehee.md / 하연: hayeon.md / 남길: namgil.md)
- 다른 사람의 개인 규칙 파일은 적용하지 않는다.
- 개인 규칙은 말투, 설명 방식, 코딩 스타일 같은 개인 취향만 담는다. 공통 규칙(Git, DB, 수정 제한 파일, 보안)과 충돌하면 공통 규칙을 따른다.
- 각자 자기 개인 규칙 파일만 수정할 수 있다. 공통 규칙(CLAUDE.md) 변경은 준희에게 요청하도록 안내한다.
