# app/onboarding — 담당: 하연

## 한 줄 요약
처음 로그인한 사람이 닉네임 · 최근 본 작품 · 취향 소개글 · 오픈채팅 링크를 입력하고, 끝나면 게시판으로 가는 4단계 화면.

## 화면/파일 구성 (주소 → 파일)
| 주소 | 파일 | 설명 |
|---|---|---|
| `/onboarding` | `app/onboarding/page.tsx` | 4단계를 한 주소에서 단계별로 보여 준다 (상단에 1/4, 2/4 … 진행 표시) |

단계별 화면은 이 폴더 안에 컴포넌트 파일로 나눠도 된다. (예: `app/onboarding/StepNickname.tsx`)

## 구현할 기능 (우선순위 순 체크리스트)
- [ ] 단계 이동: 이전 / 다음 버튼, 진행 표시(1/4 ~ 4/4)
- [ ] **1단계 닉네임**
  - [ ] 자동 생성해서 입력칸에 미리 채우기 (예: "밤새읽는고양이42" = 꾸미는 말 + 동물 + 숫자 2자리)
  - [ ] "다시 만들기" 버튼으로 새 닉네임 뽑기
  - [ ] 직접 수정 가능
  - [ ] 다음 버튼을 누를 때 중복 확인: 이미 있으면 "이미 사용 중인 닉네임이에요" 안내 (`profiles.nickname`은 unique)
  - [ ] 빈 닉네임 막기, 길이 제한 정하기 (예: 2~12자)
- [ ] **2단계 최근 본 작품**
  - [ ] `components/WorkSearch`로 검색 → 작품 선택 (여러 개)
  - [ ] 고른 작품 목록 표시 (표지 · 제목) + 빼기 버튼
  - [ ] 작품마다 평가 선택(선택 사항): 좋았다 5 / 그저 그랬다 3 / 별로였다 1, 안 고르면 비워 둠(null)
  - [ ] 같은 작품을 두 번 고르지 않게 막기
  - [ ] 최소 작품 수 확인 (아래 "정할 것")
- [ ] **3단계 취향 소개글 (선택)**: 주관식 입력, 건너뛰기 가능
- [ ] **4단계 오픈채팅 링크**
  - [ ] `https://open.kakao.com/`으로 시작하는지 확인, 아니면 안내 문구
  - [ ] 오픈채팅 만드는 법 짧은 안내 (카카오톡 > 오픈채팅 > 만들기 > 링크 복사)
- [ ] **완료 저장** (마지막에 한 번에)
  - [ ] `profiles` 업데이트: `nickname`, `preference`, `openchat_url`, `onboarded = true`
  - [ ] `user_works` 저장: 고른 작품마다 (`user_id` = 나, `work_id`, `rating`)
  - [ ] 저장 성공 → `/board`로 이동, 실패 → 안내 문구 + 다시 시도
- [ ] 이미 온보딩을 끝낸 사람(`onboarded = true`)이 들어오면 `/board`로 보내기

### 정할 것 (하연이 결정)
- 2단계 작품 최소 몇 개 필수인지 (예: 1개 이상 / 3개 이상)
- 오픈채팅 링크를 필수로 할지, 나중에 프로필에서 입력해도 되게 할지

## 쓰는 데이터 (읽기 / 쓰기: 테이블.칸)
- 읽기: `profiles.nickname` (중복 확인), `profiles.onboarded`
- 쓰기:
  - `profiles.nickname`, `profiles.preference`, `profiles.openchat_url`, `profiles.onboarded`
  - `user_works.user_id`, `user_works.work_id`, `user_works.rating`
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
- 프로필(하연): 여기서 입력한 닉네임 · 소개글 · 오픈채팅 링크는 프로필에서 수정할 수 있다

## 이번 MVP에서 안 하는 것
- 프로필 사진 업로드 (아이콘 하나로 통일)
- 1~5 별점 (5 / 3 / 1 세 가지만)
- 단계 중간 저장 (새로고침하면 처음부터)

## 완료 기준 (이렇게 되면 PR)
- 새 계정으로 로그인 → 4단계 입력 → `/board`로 이동
- Supabase에서 `profiles`(닉네임 · 소개글 · 링크 · onboarded=true)와 `user_works`가 저장된 것을 확인
- 중복 닉네임, 잘못된 오픈채팅 링크에서 안내 문구가 나온다
- 다시 로그인하면 온보딩을 건너뛰고 `/board`로 간다
- `npm run build` 성공
