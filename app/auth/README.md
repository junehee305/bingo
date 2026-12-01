# app/auth — 담당: 하연 (시간 남으면)

## 한 줄 요약
구글 계정으로 로그인하는 기능. 로그인 화면의 구글 버튼 → 구글 로그인 → `/auth/callback`에서 완료 처리 → 온보딩 또는 홈으로 이동.

## 화면/파일 구성 (주소 → 파일)
| 주소 | 파일 | 설명 |
|---|---|---|
| (로그인 화면 안) | `components/GoogleLoginButton.tsx` | 구글 로그인 버튼. `app/login/page.tsx`에 이미 끼워져 있고 지금은 빈 자리(`null`) |
| `/auth/callback` | `app/auth/callback/route.ts` (아직 없음) | 구글 로그인 후 돌아오는 주소. 화면 없이 완료 처리 후 다음 화면으로 이동 |

- 로그인 화면(`app/login`)과 이메일 로그인(`AuthForm.tsx`)은 준희 폴더다. 버튼은 `GoogleLoginButton.tsx`만 고치면 되므로 로그인 화면을 직접 고칠 필요가 없다.

## 구현할 기능 (우선순위 순 체크리스트)
- [ ] **Google Cloud 설정**: OAuth 클라이언트 만들기 → 승인된 리디렉션 URI에 Supabase 콜백 주소(`https://<프로젝트>.supabase.co/auth/v1/callback`) 넣기
- [ ] **Supabase 설정**: Authentication > Sign In / Providers > Google 켜고 클라이언트 ID · 비밀번호 넣기
- [ ] **Supabase URL 설정**: Authentication > URL Configuration > Redirect URLs에 `http://localhost:3000/auth/callback`, 배포 주소 `/auth/callback` 추가
- [ ] **버튼** (`components/GoogleLoginButton.tsx`): "구글로 시작하기" → `createClient().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/auth/callback` } })`
- [ ] **콜백** (`app/auth/callback/route.ts`): 주소의 `code`로 `supabase.auth.exchangeCodeForSession(code)` → 성공하면 `profiles.onboarded`가 `false`면 `/onboarding`, `true`면 `/`
- [ ] 실패하면 `/login?error=google`로 보내고, 로그인 화면에 안내가 필요하면 준희에게 요청
- [ ] 같은 이메일로 이메일 가입과 구글 가입을 둘 다 한 경우 어떻게 되는지 확인 (Supabase는 같은 이메일이면 한 계정으로 연결)

## 쓰는 데이터 (읽기 / 쓰기: 테이블.칸)
- 읽기: `profiles.onboarded`
- 쓰기: 없음. 처음 가입하면 DB 트리거(`handle_new_user`)가 `profiles`를 자동으로 만든다 (`nickname` = 구글 이름, `avatar_url` = 구글 사진)
  - ⚠️ `profiles.nickname`은 중복이 안 되는 칸이라, 같은 구글 이름을 가진 두 번째 사람은 가입이 실패할 수 있다. 작업 전에 준희에게 트리거 수정 요청 (예: nickname 비워 두고 온보딩에서 정하기)

## 가져다 쓰는 것 (components/, lib/)
- `lib/supabase/client.ts` (버튼), `lib/supabase/server.ts` (콜백)

## 다른 사람과의 약속 (연결 지점)
- 준희(로그인 화면): 버튼 자리는 `GoogleLoginButton`. 로그인 후 이동 규칙(온보딩 여부)은 이메일 로그인과 같게
- 준희(proxy.ts): 로그인 안 한 사람 막기를 넣을 때 `/auth/callback`은 열어 둔다
- 키(구글 클라이언트 비밀번호)는 Supabase 대시보드에만 넣고, 코드 · 파일에는 쓰지 않는다

## 이번 MVP에서 안 하는 것
- 카카오 · 애플 등 다른 소셜 로그인
- 구글 프로필 사진 표시 (아이콘 하나로 통일)

## 완료 기준 (이렇게 되면 PR)
- 로그인 화면에 "구글로 시작하기" 버튼이 보인다
- 새 구글 계정 → `/onboarding`, 온보딩 마친 계정 → `/`
- localhost와 배포 사이트 둘 다에서 된다
- `npm run build` 성공
