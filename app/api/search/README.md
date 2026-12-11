# app/api/search — 담당: 하연

## 한 줄 요약
검색어로 카카오(책) · TMDB(영화·TV)를 검색해서, 모두 같은 모양의 작품 목록으로 돌려주는 서버 API.

## 화면/파일 구성 (주소 → 파일)
| 주소 | 파일 | 설명 |
|---|---|---|
| `GET /api/search?q=검색어&type=book\|movie` | `app/api/search/route.ts` | 작품 검색 (화면 없음) |

검색 화면(검색창 · 결과 목록 · 저장)은 `components/WorkSearch.tsx`가 맡는다 ([components/README.md](../../../components/README.md) 참고).

## 구현할 기능 (우선순위 순 체크리스트)
- [x] 주소에서 `q`, `type` 읽기 (`request.nextUrl.searchParams` 또는 `new URL(request.url).searchParams`)
  - `q`가 비었거나 `type`이 `book`/`movie`가 아니면 `400` + 안내 메시지
- [x] **book**: 카카오 책 검색 API
  - 키: `process.env.KAKAO_REST_API_KEY` (헤더 `Authorization: KakaoAK <키>`)
  - `external_id` = ISBN (카카오는 "ISBN10 ISBN13" 두 개를 공백으로 주므로 하나로 정해서 쓰기, 예: 13자리 우선)
  - `creator` = 저자 목록을 ", "로 합치기
  - `type` = `'book'`
  - [x] 참고서 · 문제집 · 수험서 · 어학 학습서 거르기: 카카오에 분야 정보가 없어서 제목 단어 · 출판사로 판단 (`route.ts`의 `isStudyBook`, 놓친 책이 보이면 목록에 추가). 50개 받아서 거른 뒤 20개
- [x] **movie**: TMDB 영화 + TV 검색 (multi 검색 또는 movie · tv 각각)
  - 키: `process.env.TMDB_API_KEY`
  - `external_id` = `"movie:123"` / `"tv:456"` (영화와 TV의 id가 겹칠 수 있어서 접두어를 붙인다)
  - `type` = 영화는 `'movie'`, TV는 `'drama'`
  - `cover_url` = 포스터 경로 앞에 TMDB 이미지 주소를 붙인 전체 주소
  - `creator` = 감독(영화) / 제작자(TV). 검색 결과에 없으면 비워 두거나 상세 조회 (느려지면 비워 둠)
  - 한국어 결과: `language=ko-KR`
- [x] 결과를 아래 모양의 목록으로 통일해서 반환: `{ results: SearchResult[] }`
  ```ts
  { source: 'kakao' | 'tmdb', external_id: string, title: string, creator: string | null, type: 'book' | 'movie' | 'drama', cover_url: string | null }
  ```
- [x] 외부 API가 실패하면 `502` + `{ results: [], error: '...' }`
  - 키가 없으면 `503` + `{ results: [], error: '검색 키가 설정되지 않았어요', code: 'NO_KEY' }`
- [x] 결과 개수 제한 (예: 최대 20개)
- [x] TMDB 출처 표기: 결과 목록 아래 "This product uses the TMDB API but is not endorsed or certified by TMDB." 문구 + 로고 (WorkSearch 화면에 표시)
  - 정식 영어 문구 + TMDB 공식 로고: 내 프로필(`/profile`) 맨 아래 "앱 정보" (`app/profile/TmdbAttribution.tsx`, 로고 파일 `app/profile/tmdb-logo.svg`)
  - 영화·드라마 검색 결과 아래: "영화 정보 제공: TMDB" 작은 글씨 (`components/WorkSearch.tsx`)

## 쓰는 데이터 (읽기 / 쓰기: 테이블.칸)
- 읽기 · 쓰기: 없음 (외부 API만 호출)
- 반환하는 `source`, `external_id`는 나중에 `works.source`, `works.external_id`에 그대로 저장된다

## 가져다 쓰는 것 (components/, lib/)
- `lib/types.ts` — `SearchResult` 타입 (없으면 준희에게 추가 요청)

## 다른 사람과의 약속 (연결 지점)
- 키는 서버(이 route.ts)에서만 쓴다. 브라우저 코드 · 파일에 키를 쓰지 않는다
- 키는 `.env.local`에 각자 넣는다 (준희가 톡방으로 공유, Git에 올리지 않음). Vercel 배포용 키는 준희가 등록
- 이 API를 부르는 곳은 `components/WorkSearch.tsx` 하나다. 응답 모양을 바꾸면 WorkSearch도 같이 바꾼다

## 이번 MVP에서 안 하는 것
- 뮤지컬 · 기타 작품 검색 (`works.type`에는 있지만 검색 API 없음)
- 검색 결과 캐시, 페이지 넘기기
- 작품 직접 입력 (`source = 'manual'`)

## 완료 기준 (이렇게 되면 PR)
- `/api/search?q=데미안&type=book` → 책 목록이 통일된 모양으로 온다
- `/api/search?q=기생충&type=movie` → 영화 · 드라마 목록이 `movie:`/`tv:` 접두어와 함께 온다
- 잘못된 요청은 400, 외부 API 실패는 502
- 브라우저 개발자 도구 Network 탭에서 키가 보이지 않는다
- `npm run build` 성공
