# BINGO 역할분담 · 파일 구조

## 역할분담

### 하연 — 온보딩 + 작품 검색 + 프로필 꾸미기
1. 작품 검색 (`app/api/search` + `components/WorkSearch.tsx`)
   - 카카오(책) · TMDB(영화·드라마) 검색 → 표지 · 제목 · 저자/감독 표시
   - 고른 작품을 `works`에 저장 (`source + external_id`로 이미 있으면 기존 작품 사용, 중복 방지)
2. 온보딩 (`app/onboarding`, 최초 1회)
   - 닉네임 만들기: 자동 생성 → 수정 (선택)
   - 최근 본 작품 검색 → 선택 → 간단한 평가 (선택) 좋았다 5 / 그저 그랬다 3 / 별로였다 1 → `user_works` 저장
   - 나의 취향 소개글 주관식 입력 (선택) → `profiles.preference`
   - 완료 시 `profiles.onboarded = true`
3. 프로필 페이지 (`app/profile`)
   - 프로필 사진(우선 아이콘 하나로 통일) + 닉네임 + 취향 소개글 + 대화하기 버튼(다른 사람 프로필)
   - 내가 본 작품 표지 + 간단한 평가 (책 / 영화 탭)
   - 스크롤해서 내리면 내가 쓴 게시글 모아 보기
   - 내 프로필과 다른 사람 프로필(`app/profile/[id]`) 모두

### 남길 — 게시판 + 댓글 (`app/board`)
1. 새 글 쓰기: 작품 선택(일단 `lib/dummy.ts`의 더미 작품 목록에서 고르기) + 감상 게시글 입력 → `posts` 저장
2. 게시글 피드: 우선 간단하게 최신순
3. 작품별 게시판
4. 댓글: 글 아래 댓글 목록 + 입력 + 내 댓글 삭제 (대댓글 · 수정 · 알림 제외)
5. 글쓴이 프로필 아이콘 누르면 `/profile/[id]`(하연이 만든 페이지)로 이동
6. 하연의 `WorkSearch` 완성 후 → 더미 목록을 검색 컴포넌트로 교체

### 준희 — 개발 총괄 + AI 대화 추천
1. 개발 환경 세팅: Supabase + Vercel + 프로젝트 폴더 구조, DB 구조 설계, 구글 로그인 + 테스트용 로그인, 더미 데이터(`lib/dummy.ts`), API 키
2. 앱 내 채팅: 대화창(`app/chat`) + 대화하기 버튼(`components/ChatButton`) — 매칭 카드 · 프로필에서 연결
3. (확장) 하루 1회 AI 매칭 + "오늘의 매칭" 카드(`app/match`) + 이메일 알림
4. PR 확인 · Merge · 충돌 해결 · 새 테이블 보안 검토 · QA

## 합칠 때 약속
- 작품 데이터 모양은 모두 같다: `work = { id, title, creator, type, cover_url }`
  - 남길의 더미 작품 목록과 하연의 `WorkSearch`가 똑같은 모양을 넘겨준다.
- 작품 저장(중복 방지)은 하연의 `WorkSearch`가 처리하고, 남길은 받은 `work.id`로 글만 저장한다.
- DB 연결 전에는 `lib/dummy.ts`로 화면을 만든다. 더미 데이터의 칸 이름은 DB 테이블과 같게 유지한다. (나중에 Supabase 조회로 바꾸기만 하면 되도록)
- 대화하기는 앱 내 채팅이다. 매칭 하나 = 대화방 하나(`messages.match_id`), 주소는 `/chat/[matchId]`.
  - 매칭 카드: 그 매칭의 대화방 / 프로필: 이미 매칭이 있으면 그 방, 없으면 `match_type = 'direct'` 매칭을 만들어 그 방
  - `profiles.openchat_url` 칸은 더 이상 쓰지 않는다.

## 파일 구조
```
bingo/
├─ app/
│  ├─ login/            ← 준희 (구글 로그인 · 테스트 로그인)
│  ├─ auth/callback/    ← 준희 (구글 로그인 후 돌아오는 주소, route.ts)
│  ├─ onboarding/       ← 하연
│  ├─ profile/          ← 하연 (내 프로필 · [id] 다른 사람 프로필)
│  ├─ board/            ← 남길 (최신순 게시판 · new 새 글 · [postId] 글 상세+댓글 · work/[workId] 작품별 게시판)
│  ├─ match/            ← 준희 (오늘의 매칭 카드)
│  ├─ chat/             ← 준희 (앱 내 채팅 · [matchId] 대화창)
│  ├─ api/search/       ← 하연 (작품 검색 API)
│  ├─ api/match/        ← 준희 (하루 1회 AI 매칭, Vercel Cron)
│  ├─ api/              ← 준희 (그 외 API)
│  ├─ layout.tsx        ← 준희 (공통 레이아웃 · 하단 탭)
│  └─ page.tsx          ← 준희 (첫 화면)
├─ components/
│  ├─ WorkSearch.tsx    ← 하연 (작품 검색창)
│  └─ 그 외             ← 준희 (하단 탭, 글 카드, 표지, 대화하기 버튼 등) — 가져다 쓰기만, 수정은 준희에게 요청
├─ lib/                 ← 준희 (Supabase 연결, 더미 데이터, 공통 함수)
├─ supabase/
│  ├─ schema.sql        ← 준희 (처음 전체 DB 구조)
│  ├─ seed.sql          ← 준희 (테스트 계정용 샘플 데이터, SQL Editor에서 실행)
│  └─ migrations/       ← 누구나 (DB 변경할 때마다 새 파일 추가)
├─ docs/ROLES.md        ← 이 파일 (역할분담 · 구조)
├─ CLAUDE.md            ← Claude Code가 자동으로 읽는 공통 규칙 (준희만 수정)
├─ .claude/members/     ← 개인 규칙 (junehee.md / hayeon.md / namgil.md — 각자 자기 파일만 수정)
├─ README.md            ← 설치 · 실행 방법
└─ .env.local           ← 비밀 키 (Git에 안 올라감 · 각자 직접 만들기)
```