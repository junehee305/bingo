# app/onboarding — 담당: 하연

## 한 줄 요약
처음 로그인한 사람이 닉네임을 정하고, 끝나면 원래 하려던 화면(?next=, 없으면 홈)으로 가는 화면.

> **12/28 변경 (준희)**: 홈 피드 · 게시판을 로그인 없이 공개하고, 글쓰기 · 댓글 · 좋아요 · 매칭 시작하기 등을 누를 때 로그인시키면서 온보딩을 둘로 나눴다.
> - 여기(`/onboarding`): 닉네임만 → 완료 화면 → "이어서 하기"로 하던 행동으로
> - 작품 평가 · 더 추가할 작품 · 취향 소개 → "매칭 시작하기"를 누를 때 (`app/match/start`). 이 폴더의 `StarterWorks` · `WorkPicker` · `StepPreference` · `starter.ts`를 그대로 가져다 쓴다
> - 아래 체크리스트의 2~4단계 설명은 그 화면으로 옮겨 간 내용이다

## 화면/파일 구성 (주소 → 파일)
| 주소 | 파일 | 설명 |
|---|---|---|
| `/onboarding` | `app/onboarding/page.tsx` | 4단계를 한 주소에서 단계별로 보여 준다 (상단에 1/4 ~ 4/4 진행 표시) |
| (2단계) | `app/onboarding/StarterWorks.tsx`, `starter.ts` | 다들 봤을 법한 작품 목록 평가 (준희 12/12). 목록은 `lib/starterWorks.ts` |

단계별 화면은 이 폴더 안에 컴포넌트 파일로 나눠도 된다. (예: `app/onboarding/StepNickname.tsx`)

## 구현할 기능 (우선순위 순 체크리스트)
- [x] 단계 이동: 이전 / 다음 버튼, 진행 표시(1/3 ~ 3/3)
- [x] **1단계 닉네임**
  - [x] 자동 생성해서 입력칸에 미리 채우기 (예: "밤새읽는고양이42" = 꾸미는 말 + 동물 + 숫자 2자리)
  - [x] "다시 만들기" 버튼으로 새 닉네임 뽑기
  - [x] 직접 수정 가능
  - [x] 다음 버튼을 누를 때 중복 확인: 이미 있으면 "이미 사용 중인 닉네임이에요" 안내 (`profiles.nickname`은 unique)
  - [x] 빈 닉네임 막기, 길이 제한 정하기 (예: 2~12자)
- [x] **2단계 다들 봤을 법한 작품** (준희 12/12)
  - 각자 검색한 작품은 거의 안 겹쳐서 매칭이 대부분 랜덤이었다 → 모두에게 같은 목록(영화 7 · 드라마 6 · 책 6)을 보여 준다
  - 본 것만 좋아요 / 그저 그래요 / 별로예요를 누른다. 안 누른 작품은 저장하지 않는다
  - 목록 작품이 `works`에 없으면 화면을 열 때 저장한다 (`source` + `external_id`로 중복 방지, `app/onboarding/starter.ts`)
- [x] **3단계 더 추가하고 싶은 작품** (원래 2단계, "나중에 추가할 수 있어요")
  - [x] `components/WorkSearch`로 검색 → 작품 선택 (여러 개)
  - [x] 고른 작품 목록 표시 (표지 · 제목) + 빼기 버튼
  - [x] 작품마다 평가 선택(선택 사항): 좋아요 5 / 그저 그래요 3 / 별로예요 1, 안 고르면 비워 둠(null)
  - [x] 같은 작품을 두 번 고르지 않게 막기
  - [x] 최소 작품 수 확인 (아래 "정할 것")
- [x] **4단계 취향 소개글 (선택)**: 주관식 입력, 건너뛰기 가능
- [x] **완료 저장** (마지막에 한 번에)
  - [x] `profiles` 업데이트: `nickname`, `preference`, `onboarded = true`
  - [x] `user_works` 저장: 2단계에서 평가한 작품 + 3단계에서 고른 작품 (`user_id` = 나, `work_id`, `rating`). 같은 작품이면 3단계 평가가 있을 때만 그걸로
  - [x] 저장 성공 → 완료 화면(`Done.tsx`) → "BINGO 시작하기"로 `/`(홈), 실패 → 안내 문구 + 다시 시도
- [x] **환영 메일** (준희 12/12, `POST /api/welcome` → `lib/notifications/welcome.ts`)
  - Server Action으로 하면 로그인 쿠키가 갱신될 때 이 페이지가 다시 그려지면서 홈으로 넘어가 완료 화면이 사라져서 API로 뒀다
  - 완료 화면이 뜨면 가입한 이메일로 1통. 받는 주소는 서버가 로그인 계정에서 읽는다
  - 목적: 첫 메일을 스팸함에서 "스팸 아님"으로 빼 두게 해서 다음 알림 메일부터 받은편지함으로 가게
  - 완료 화면에 "환영 메일을 보냈어요. 스팸함에 있다면 '스팸 아님'…" 안내. 실패하면 메일 안내 없이 시작하기만
  - 가입한 지 하루 안 된 계정만 보낸다 (반복 발송 방지), 테스트 계정(example.com)은 안 보낸다
- [x] 이미 온보딩을 끝낸 사람(`onboarded = true`)이 들어오면 `/`(홈)로 보내기

### 정할 것 (하연이 결정)
- [x] 2단계 작품 최소 몇 개 필수인지 → **0개** (건너뛰기 가능, 하연 결정 12/4)
- [x] 닉네임 길이 → 2~12자 / 취향 소개글 → 최대 100자 / 완료 후 → `/`(홈)

## 쓰는 데이터 (읽기 / 쓰기: 테이블.칸)
- 읽기: `profiles.nickname` (중복 확인), `profiles.onboarded`, `works` (2단계 목록 작품)
- 쓰기:
  - 환영 메일 (Gmail, `GMAIL_USER` · `GMAIL_APP_PASSWORD`)
  - `profiles.nickname`, `profiles.preference`, `profiles.onboarded`
  - `user_works.user_id`, `user_works.work_id`, `user_works.rating`
  - `works` (2단계 목록 작품이 아직 없을 때만)
- 참고: 처음 가입하면 `profiles.nickname`에 구글 이름이 들어가 있다. 온보딩 1단계에서 자동 생성 닉네임으로 바꾼다.

## 가져다 쓰는 것 (components/, lib/)
- `components/WorkSearch.tsx` (하연 본인이 만듦) — `onSelect(work: Work)`
- `components/WorkCover.tsx` — 고른 작품 표지
- `lib/supabase/client.ts` — 저장
- `lib/types.ts` — `Work`, `Profile`
- `lib/dummy.ts` — DB 연결 전 화면 만들 때

## 다른 사람과의 약속 (연결 지점)
- 준희(로그인): `onboarded = false`인 사람은 로그인 후 여기로 온다. 끝나면 꼭 `onboarded = true`로 바꾼다
- 남길(게시판): 온보딩이 끝나면 `/board`로 보낸다
- 매칭(준희): `user_works.rating`을 "다른 관점" 매칭에 쓴다. 평가 값은 5 / 3 / 1만 쓴다
- 프로필(하연): 여기서 입력한 닉네임 · 소개글은 프로필에서 수정할 수 있다

## 이번 MVP에서 안 하는 것
- 프로필 사진 업로드 (아이콘 하나로 통일)
- 1~5 별점 (5 / 3 / 1 세 가지만)
- 단계 중간 저장 (새로고침하면 처음부터)

## 완료 기준 (이렇게 되면 PR)
- 새 계정으로 로그인 → 4단계 입력 → `/board`로 이동
- Supabase에서 `profiles`(닉네임 · 소개글 · 링크 · onboarded=true)와 `user_works`가 저장된 것을 확인
- 중복 닉네임에서 안내 문구가 나온다
- 다시 로그인하면 온보딩을 건너뛰고 `/board`로 간다
- `npm run build` 성공
