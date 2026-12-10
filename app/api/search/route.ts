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
  isbn: string; // "ISBN10 ISBN13" (둘 중 하나만 있거나 비어 있을 수 있음)
  thumbnail: string;
};

async function searchBooks(q: string): Promise<SearchResult[]> {
  const key = process.env.KAKAO_REST_API_KEY;
  if (!key) throw new MissingKeyError();

  const url = new URL("https://dapi.kakao.com/v3/search/book");
  url.searchParams.set("query", q);
  url.searchParams.set("size", String(MAX_RESULTS));

  const res = await fetch(url, { headers: { Authorization: `KakaoAK ${key}` } });
  if (!res.ok) throw new Error(`Kakao ${res.status}`);
  const data: { documents: KakaoBook[] } = await res.json();

  const results: SearchResult[] = [];
  for (const book of data.documents) {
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
  return results;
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
