# app/login + app/auth/callback — 담당: 준희

## 한 줄 요약
이메일(ID) + 비밀번호 로그인 · 회원가입(Supabase Auth)을 제공하고, 로그인 상태에 따라 온보딩·홈·로그인 화면으로 보내 준다. 구글 로그인은 나중에 추가.

## 화면/파일 구성 (주소 → 파일)
| 주소 | 파일 | 설명 |
|---|---|---|
| `/login` | `app/login/page.tsx` + `app/login/AuthForm.tsx` | 로그인 · 회원가입 화면 (탭으로 전환) |
| `/auth/callback` | `app/auth/callback/route.ts` | 구글 로그인 후 돌아오는 주소. 로그인 완료 처리 후 다음 화면으로 이동 (화면 없음, 아직 파일 없음) |
| (모든 주소) | `proxy.ts` (프로젝트 루트) | 로그인 안 한 사람을 `/login`으로 보냄. Next.js 16에서는 `middleware.ts`가 `proxy.ts`로 이름이 바뀜 |

## 구현할 기능 (우선순위 순 체크리스트)
- [x] `lib/supabase/client.ts`, `lib/supabase/server.ts` 준비 (lib/README.md 참고)
- [x] `/login` 화면: 서비스 이름 + 로그인 / 회원가입 탭
- [x] 로그인: 이메일(ID) + 비밀번호 → `supabase.auth.signInWithPassword`, 실패 시 한국어 안내
- [x] 회원가입: 이메일 + 비밀번호 2번 입력 → `supabase.auth.signUp`
  - 이메일 형식 · 비밀번호 6자 이상 · 두 비밀번호 일치 확인
  - 이메일 중복: 가입 버튼을 누를 때 확인 (Supabase가 보안상 가입 전 조회를 막아 둠). 미리 확인 버튼이 필요하면 DB 함수 추가 필요
  - 이메일 인증이 켜져 있으면 "인증 메일을 보냈어요" 안내, 꺼져 있으면 바로 로그인
- [x] 로그인 후 이동: `profiles.onboarded`가 `false`면 `/onboarding`, `true`면 `/` (홈 피드)
- [ ] `proxy.ts`: 로그인 안 한 사람이 다른 화면에 들어오면 `/login`으로
  - 로그인 없이 열려야 하는 주소: `/login`, `/auth/callback`, `/api/match`(CRON_SECRET으로 따로 보호), 정적 파일
- [ ] 로그인한 사람이 `/login`에 들어오면 위 이동 규칙대로 보내기
- [x] 로그아웃: `components/LogoutButton` → `supabase.auth.signOut()` 후 `/login`으로
- [ ] 비밀번호 찾기 (재설정 메일)
- [ ] (나중에) 구글 로그인: `signInWithOAuth({ provider: 'google', options: { redirectTo: <사이트주소>/auth/callback } })` + `app/auth/callback/route.ts`에서 `exchangeCodeForSession`

## 쓰는 데이터 (읽기 / 쓰기: 테이블.칸)
- 읽기: `profiles.onboarded`
- 쓰기: 없음. 처음 가입하면 DB 트리거(`handle_new_user`)가 `profiles` 행을 자동으로 만든다 (`id`, 이메일 가입이면 `nickname`은 비어 있음 → 온보딩에서 정함)

## 가져다 쓰는 것 (components/, lib/)
- `lib/supabase/client.ts` (브라우저: 로그인 버튼)
- `lib/supabase/server.ts` (서버: callback, proxy, 화면 보호)

## 다른 사람과의 약속 (연결 지점)
- 하연(온보딩): 온보딩이 끝나면 `profiles.onboarded = true`로 바꿔 준다 → 그래야 다음 로그인부터 `/board`로 간다
- 모든 화면: 로그인 사용자 id는 `supabase.auth.getUser()`로 얻는다. 화면마다 따로 로그인 확인을 만들 필요 없이 `proxy.ts`가 막아 준다
- 남길·하연: 개발할 때는 테스트 계정으로 로그인해서 확인한다 (계정 정보는 개발 톡방에서 공유, 파일에 쓰지 않음)

## 이번 MVP에서 안 하는 것
- 카카오·애플 등 다른 소셜 로그인
- 회원 탈퇴, 비밀번호 찾기
- 관리자 권한

## 완료 기준 (이렇게 되면 PR)
- 구글 계정으로 로그인 → 처음이면 `/onboarding`, 온보딩을 마친 계정이면 `/board`로 간다
- 테스트 계정으로 로그인해도 같은 규칙으로 이동한다
- 로그아웃 상태로 `/board`, `/profile` 등에 들어가면 `/login`으로 간다
- `npm run build` 성공
