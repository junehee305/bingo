// 작품 검색 API (담당: 하연). 기능 명세: app/api/search/README.md
// GET /api/search?q=검색어&type=book|movie
// - book: 카카오 책 검색 / movie: TMDB 영화 + TV(드라마) 검색
// - API 키는 이 서버 파일에서만 읽는다. 브라우저로는 결과만 나간다.
import type { NextRequest } from "next/server";
import type { SearchResult } from "@/lib/types";

const MAX_RESULTS = 20;
const TMDB_DETAIL_COUNT = 10; // 감독·제작자를 추가로 조회할 결과 개수 (많을수록 느려짐)
const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/w342";
const NO_KEY_MESSAGE = "검색 키가 설정되지 않았어요";

type ErrorBody = { results: []; error: string; code?: string };

function errorResponse(status: number, error: string, code?: string) {
  const body: ErrorBody = { results: [], error, ...(code ? { code } : {}) };
  return Response.json(body, { status });
}

// 키가 없을 때 던지는 표시용 에러 (502가 아니라 503 + 안내 문구로 바꿔 준다)
class MissingKeyError extends Error {}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const q = params.get("q")?.trim() ?? "";
  const type = params.get("type");

  if (!q) return errorResponse(400, "검색어를 입력해 주세요");
  if (type !== "book" && type !== "movie") {
    return errorResponse(400, "type은 book 또는 movie여야 해요");
  }

  try {
    const results = type === "book" ? await searchBooks(q) : await searchMovies(q);
    // (남길 추가) 카카오가 같은 책(같은 ISBN)을 두 번 돌려줄 때가 있어 같은 작품은 하나만 남긴다
    // (안 그러면 WorkSearch 목록에 같은 key가 두 개 생겨 React 오류가 난다)
    const seen = new Set<string>();
    const unique = results.filter((r) => {
      const key = `${r.source}:${r.external_id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return Response.json({ results: unique.slice(0, MAX_RESULTS) });
  } catch (e) {
    if (e instanceof MissingKeyError) {
      return errorResponse(503, NO_KEY_MESSAGE, "NO_KEY");
    }
    console.error("[api/search] 외부 검색 실패:", e);
    return errorResponse(502, "검색 서비스에 연결하지 못했어요. 잠시 후 다시 시도해 주세요");
  }
}

// ---------------------------------------------------------
// 카카오 책 검색
// ---------------------------------------------------------
type KakaoBook = {
  title: string;
  authors: string[];
  publisher: string;
  isbn: string; // "ISBN10 ISBN13" (둘 중 하나만 있거나 비어 있을 수 있음)
  thumbnail: string;
};

async function searchBooks(q: string): Promise<SearchResult[]> {
  const key = process.env.KAKAO_REST_API_KEY;
  if (!key) throw new MissingKeyError();

  const url = new URL("https://dapi.kakao.com/v3/search/book");
  url.searchParams.set("query", q);
  // 참고서를 걸러 내면 개수가 줄어서 넉넉히 받는다 (카카오 최대 50)
  url.searchParams.set("size", "50");

  const res = await fetch(url, { headers: { Authorization: `KakaoAK ${key}` } });
  if (!res.ok) throw new Error(`Kakao ${res.status}`);
  const data: { documents: KakaoBook[] } = await res.json();

  const results: SearchResult[] = [];
  for (const book of data.documents) {
    if (isStudyBook(book)) continue; // 참고서 · 문제집 · 수험서는 감상할 책이 아니라서 뺀다
    const isbn = pickIsbn(book.isbn);
    if (!isbn) continue; // 작품 번호가 없으면 중복 확인을 못 해서 뺀다
    results.push({
      source: "kakao",
      external_id: isbn,
      title: book.title,
      creator: book.authors.length > 0 ? book.authors.join(", ") : null,
      type: "book",
      cover_url: book.thumbnail || null,
    });
  }
  return results.slice(0, MAX_RESULTS);
}

// 참고서 · 문제집 · 수험서 · 어학 학습서 거르기 (하연 추가)
// 카카오 책 검색에는 분야 정보가 없어서 제목 · 출판사로 판단한다. 놓치는 책이 보이면 아래 목록에 단어를 추가한다.
// 소설 · 에세이가 잘못 걸러지지 않게 참고서에만 쓰이는 단어만 넣는다 ("교과서", "개념"처럼 일반 책에도 나오는 말은 넣지 않음)
const STUDY_TITLE_WORDS = [
  "문제집", "기출", "수능", "모의고사", "모의평가", "EBS", "내신", "수험서", "기본서", "자격증",
  "토익", "TOEIC", "토플", "TOEFL", "텝스", "TEPS", "공무원", "한국사능력검정", "기능사", "산업기사",
  "개념원리", "수학의 정석", "자이스토리", "마더텅", "쎈수학", "라이트쎈", "일등급", "1등급", "독해", "기탄",
  "단어장", "보카", "VOCA", "GRAMMAR", "JLPT", "HSK", "오픽", "OPIC",
];
const STUDY_TITLE_PATTERNS = [
  /(초등|중등|고등|중학|고교)\s?(수학|국어|영어|과학|사회|한국사)/, // 고등 수학, 중학 영어 …
  /(초등|중등|중학|고등)\s?\d/, // 초등 5~6학년, 중등 1
  /\d\s?학년\s?\d\s?학기/, // 3학년 1학기
  /(중|고)\s?[1-3]\s?-\s?[12]/, // 중2-1
  /\d{4}\s?학년도/, // 2027학년도
  // 어학 학습서: 영어회화, 일본어 문법, 중국어 첫걸음 … ("회화"만 쓰면 그림(繪畫) 책도 걸려서 언어 이름과 같이 본다)
  /(영어|일본어|중국어|한국어|스페인어|프랑스어|독일어|베트남어|러시아어)\s?(회화|문법|단어|어휘|표현|패턴|필사|첫걸음|독학|공부|말하기|듣기|쓰기)/,
];
const STUDY_PUBLISHERS = [
  "메가스터디", "천재교육", "비상교육", "좋은책신사고", "이투스", "해커스", "에듀윌", "시대고시기획", "시대에듀",
  "미래엔", "지학사", "NE능률", "능률교육", "마더텅", "쏠티북스", "수경출판사", "키출판사", "디딤돌",
  "개념원리", "이룸이앤비", "한국교육방송공사", "박문각", "커넥츠", "기탄교육", "동아출판", "수비니겨",
  "길벗이지톡", "시원스쿨", "다락원", "동양북스", "랭기지플러스", "사람in", "YBM",
];

function isStudyBook(book: Pick<KakaoBook, "title" | "publisher">): boolean {
  const title = book.title.toUpperCase();
  if (STUDY_TITLE_WORDS.some((w) => title.includes(w.toUpperCase()))) return true;
  if (STUDY_TITLE_PATTERNS.some((re) => re.test(book.title))) return true;
  // 미래엔아이세움은 미래엔의 어린이 · 문학 브랜드라 거르지 않는다
  const publisher = (book.publisher ?? "").replace("미래엔아이세움", "");
  return STUDY_PUBLISHERS.some((p) => publisher.includes(p));
}

/** "ISBN10 ISBN13"에서 13자리를 우선, 없으면 10자리 */
function pickIsbn(raw: string): string | null {
  const parts = raw.split(" ").filter(Boolean);
  return parts.find((p) => p.length === 13) ?? parts[0] ?? null;
}

// ---------------------------------------------------------
// TMDB 영화 · TV 검색
// ---------------------------------------------------------
type TmdbMultiItem = {
  id: number;
  media_type: "movie" | "tv" | "person";
  title?: string; // 영화
  name?: string; // TV
  poster_path: string | null;
};

async function tmdbFetch<T>(path: string, key: string, extra: Record<string, string> = {}) {
  const url = new URL(`https://api.themoviedb.org/3${path}`);
  url.searchParams.set("api_key", key);
  url.searchParams.set("language", "ko-KR");
  for (const [k, v] of Object.entries(extra)) url.searchParams.set(k, v);

  const res = await fetch(url);
  if (!res.ok) throw new Error(`TMDB ${res.status}`);
  return (await res.json()) as T;
}

async function searchMovies(q: string): Promise<SearchResult[]> {
  const key = process.env.TMDB_API_KEY;
  if (!key) throw new MissingKeyError();

  const data = await tmdbFetch<{ results: TmdbMultiItem[] }>("/search/multi", key, {
    query: q,
    include_adult: "false",
  });

  const items = data.results
    .filter((item) => item.media_type === "movie" || item.media_type === "tv")
    .slice(0, MAX_RESULTS);

  return Promise.all(
    items.map(async (item, index): Promise<SearchResult> => {
      const isMovie = item.media_type === "movie";
      return {
        source: "tmdb",
        external_id: `${item.media_type}:${item.id}`,
        title: (isMovie ? item.title : item.name) ?? "",
        creator: index < TMDB_DETAIL_COUNT ? await tmdbCreator(item, key) : null,
        type: isMovie ? "movie" : "drama",
        cover_url: item.poster_path ? `${TMDB_IMAGE_BASE}${item.poster_path}` : null,
      };
    }),
  );
}

/** 영화는 감독, 드라마는 제작자(created_by). 조회에 실패하면 null (검색 전체를 실패시키지 않는다) */
async function tmdbCreator(item: TmdbMultiItem, key: string): Promise<string | null> {
  try {
    if (item.media_type === "movie") {
      const credits = await tmdbFetch<{ crew: { job: string; name: string }[] }>(
        `/movie/${item.id}/credits`,
        key,
      );
      const directors = credits.crew.filter((c) => c.job === "Director").map((c) => c.name);
      return directors.length > 0 ? directors.join(", ") : null;
    }
    const tv = await tmdbFetch<{ created_by: { name: string }[] }>(`/tv/${item.id}`, key);
    const creators = tv.created_by.map((c) => c.name);
    return creators.length > 0 ? creators.join(", ") : null;
  } catch {
    return null;
  }
}
