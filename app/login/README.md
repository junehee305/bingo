# app/login + app/auth/callback — 담당: 준희

## 한 줄 요약
구글 로그인(Supabase Auth)과 팀원용 테스트 로그인을 제공하고, 로그인 상태에 따라 온보딩·게시판·로그인 화면으로 보내 준다.

## 화면/파일 구성 (주소 → 파일)
| 주소 | 파일 | 설명 |
|---|---|---|
| `/login` | `app/login/page.tsx` | 로그인 화면 (구글 로그인 버튼 + 테스트 로그인 폼) |
| `/auth/callback` | `app/auth/callback/route.ts` | 구글 로그인 후 돌아오는 주소. 로그인 완료 처리 후 다음 화면으로 이동 (화면 없음, 아직 파일 없음) |
| (모든 주소) | `proxy.ts` (프로젝트 루트) | 로그인 안 한 사람을 `/login`으로 보냄. Next.js 16에서는 `middleware.ts`가 `proxy.ts`로 이름이 바뀜 |

## 구현할 기능 (우선순위 순 체크리스트)
- [ ] `lib/supabase/client.ts`, `lib/supabase/server.ts` 준비 (lib/README.md 참고)
- [ ] `/login` 화면: 서비스 이름 + "구글로 시작하기" 버튼
- [ ] 구글 로그인: `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: <사이트주소>/auth/callback } })`
- [ ] `app/auth/callback/route.ts`: 주소의 `code`로 로그인 세션 만들기(`exchangeCodeForSession`)
- [ ] 로그인 후 이동: `profiles.onboarded`가 `false`면 `/onboarding`, `true`면 `/board`
- [ ] 로그인 실패 시 `/login?error=...`로 돌아와 안내 문구 표시
- [ ] 테스트 로그인: 이메일 + 비밀번호 폼 → `supabase.auth.signInWithPassword` → 위와 같은 이동 규칙
  - 테스트 계정은 Supabase 대시보드 > Authentication > Users에서 직접 만든다 (팀원 수만큼)
  - 배포 화면에서는 숨긴다 (개발 환경에서만 보이거나, 환경 변수로 켜고 끄기)
- [ ] `proxy.ts`: 로그인 안 한 사람이 다른 화면에 들어오면 `/login`으로
  - 로그인 없이 열려야 하는 주소: `/login`, `/auth/callback`, `/api/match`(CRON_SECRET으로 따로 보호), 정적 파일
- [ ] 로그인한 사람이 `/login`에 들어오면 위 이동 규칙대로 보내기
- [ ] 로그아웃 (프로필 화면 등에서 쓸 수 있게 함수 제공)
- [ ] `/` (app/page.tsx) 접속 시 로그인 여부에 따라 `/login` 또는 `/board`로 이동

## 쓰는 데이터 (읽기 / 쓰기: 테이블.칸)
- 읽기: `profiles.onboarded`
- 쓰기: 없음. 처음 가입하면 DB 트리거(`handle_new_user`)가 `profiles` 행을 자동으로 만든다 (`id`, `nickname` = 구글 이름, `avatar_url`)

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
