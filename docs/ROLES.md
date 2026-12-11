# BINGO 역할 · 파일 구조

## 지금 방식 (12/5 회의 이후)
- 기능은 거의 다 구현됐다. 이제 담당 구분 없이 **누구나 모든 폴더를 수정**하면서 자잘한 수정 · 버그를 같이 고친다.
- 작게 고치고 자주 머지한다. 머지 공지를 보면 main을 pull한다.
- 남이 처음 만든 폴더를 고쳤으면 그 사람에게 알린다. (아래 "초기 역할분담"에서 누가 만들었는지 찾기)
## 초기 역할분담 (12/1~12/5, 처음 만든 사람)
처음 기능을 나눠 만든 기록이다. 지금은 수정 권한 구분이 아니라 "이 기능을 제일 잘 아는 사람"을 찾는 용도로 쓴다.

### 하연 — 온보딩 + 작품 검색 + 프로필 꾸미기
1. 작품 검색 (`app/api/search` + `components/WorkSearch.tsx`)
   - 카카오(책) · TMDB(영화·드라마) 검색 → 표지 · 제목 · 저자/감독 표시
   - 고른 작품을 `works`에 저장 (이미 있으면 기존 작품 사용, 중복 방지)
2. 온보딩 (`app/onboarding`, 최초 1회)
   - 닉네임 만들기: 자동 생성 → 수정 (선택)
   - 최근 본 작품 검색 → 선택 → 간단한 평가 (선택) 좋았다 / 그저 그랬다 / 별로였다 → `user_works` 저장
   - 나의 취향 소개글 주관식 입력 (선택) → `profiles.preference`
3. 프로필 페이지 (`app/profile`)
   - 프로필 사진(우선 아이콘 하나로 통일) + 닉네임 + 취향 소개글
   - 내가 본 작품 표지 + 간단한 평가 보이는 페이지 (책 / 영화 탭)
   - 스크롤해서 내리면 내가 쓴 게시글 모아 보기
4. (시간 남으면) 구글 로그인 기능 추가 (`app/auth` + `components/GoogleLoginButton.tsx`)
   - 크롬에 클로드(Claude in Chrome) 설치해서 시키면 빠름
   - 버튼은 로그인 화면에 이미 끼워져 있어서 `GoogleLoginButton.tsx`만 채우면 나타난다

### 남길 — 게시판 + 댓글 + 채팅창
1. 새 글 쓰기 (`app/board/new`): 작품 선택(`works` 테이블 목록에서 작품 고르기) + 감상 게시글 입력 → `posts` 저장
2. 게시글 피드 (`app/board`): 우선 간단하게 최신순으로 보이게
3. 작품별 게시판 (`app/board/work/[workId]`, `app/board/[postId]`)
   - 댓글: 글 아래 댓글 목록 + 입력 + 내 댓글 삭제
   - 글쓴이 프로필 아이콘 눌러 프로필 페이지(하연이 만들 페이지)로 이동
4. 앱 내 채팅 (`app/chat`)
   - 내 채팅 목록 → 채팅방 → 실시간 메시지 주고받기 (`matches`, `messages` 테이블)
   - 프로필 · 매칭 카드의 "대화하기" → 채팅방 열기
   - 새 메시지가 오면 상대에게 이메일 알림

### 준희 — 개발 총괄 + AI 대화 추천
1. 개발 환경 세팅
   - 프로젝트 환경 세팅 (Supabase + Vercel + 프로젝트 폴더 구조 세팅)
   - DB 구조 설계
   - 테스트용 로그인 기능
   - Supabase 더미 데이터 만들어 놓기 (`test1@example.com` ~ `test5@example.com`, 비밀번호는 개발 톡방에서 공유)
   - 채팅 푸시 알림
   - 하루 1회 AI 매칭 + "오늘의 매칭" 카드(`app/match`) + 이메일 알림
2. 개발 총괄
   - 충돌 해결

## 공통 약속 (지금도 지킨다)
- 작품 데이터 모양은 모두 같다: `work = { id, title, creator, type, cover_url }`
  - 남길의 `works` 테이블 목록과 하연의 `WorkSearch`가 똑같은 모양을 넘겨준다.
- 작품 저장(중복 방지)은 하연의 `WorkSearch`가 처리하고, 남길은 받은 `work.id`로 글만 저장한다.
- DB 연결 전에는 `lib/dummy.ts`로 화면을 만든다. 더미 데이터의 칸 이름은 DB 테이블과 같게 유지한다. (나중에 Supabase 조회로 바꾸기만 하면 되도록)
- 대화하기는 앱 내 채팅이다. 매칭 하나 = 대화방 하나(`messages.match_id`), 주소는 `/chat/[matchId]`.
  - 매칭 카드: 그 매칭의 대화방 / 프로필: 이미 매칭이 있으면 그 방, 없으면 `match_type = 'direct'` 매칭을 만들어 그 방
  - `profiles.openchat_url` 칸은 더 이상 쓰지 않는다.

## 파일 구조
화살표(←) 옆 이름은 처음 만든 사람이다. 수정은 누구나 할 수 있다.
```
bingo/
├─ app/
│  ├─ login/            ← 준희 (구글 로그인 · 테스트 로그인)
│  ├─ auth/callback/    ← 하연 (구글 로그인 후 돌아오는 주소, route.ts)
│  ├─ onboarding/       ← 하연
│  ├─ profile/          ← 하연 (내 프로필 · [id] 다른 사람 프로필)
│  ├─ board/            ← 남길 (최신순 게시판 · new 새 글 · [postId] 글 상세+댓글 · work/[workId] 작품별 게시판)
│  ├─ match/            ← 준희 (오늘의 매칭 카드)
│  ├─ chat/             ← 남길 (앱 내 채팅 · 채팅 목록 · [matchId] 채팅방)
│  ├─ admin/            ← 준희 (관리자 화면, admins 테이블에 있는 사람만)
│  ├─ api/search/       ← 하연 (작품 검색 API)
│  ├─ api/match/        ← 준희 (하루 1회 AI 매칭, Vercel Cron)
│  ├─ api/              ← 준희 (그 외 API)
│  ├─ layout.tsx        ← 준희 (공통 레이아웃 · 하단 탭)
│  └─ page.tsx          ← 준희 (첫 화면)
├─ components/
│  ├─ WorkSearch.tsx    ← 하연 (작품 검색창)
│  ├─ GoogleLoginButton.tsx ← 하연 (구글 로그인 버튼)
│  └─ 그 외             ← 준희 (하단 탭, 글 카드, 표지, 대화하기 버튼 등)
├─ lib/                 ← 준희 (Supabase 연결, 더미 데이터, 공통 함수)
├─ supabase/
│  ├─ schema.sql        ← 준희 (처음 전체 DB 구조)
│  ├─ seed.sql          ← 준희 (테스트 계정용 샘플 데이터, SQL Editor에서 실행)
│  └─ migrations/       ← 누구나 (DB 변경할 때마다 새 파일 추가)
├─ docs/ROLES.md        ← 이 파일 (지금 방식 · 초기 역할분담 · 구조)
├─ CLAUDE.md            ← Claude Code가 자동으로 읽는 공통 규칙 (준희만 수정)
├─ .claude/members/     ← 개인 규칙 (junehee.md / hayeon.md / namgil.md — 각자 자기 파일만 수정)
├─ README.md            ← 설치 · 실행 방법
└─ .env.local           ← 비밀 키 (Git에 안 올라감 · 각자 직접 만들기)
```