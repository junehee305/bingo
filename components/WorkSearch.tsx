"use client";
// 작품 검색창 (담당: 하연). 온보딩 · 새 글 쓰기 등 여러 화면에서 재사용한다.
// 사용: <WorkSearch onSelect={(work) => ...} />  (type="book" 또는 "movie"를 주면 탭 고정)
// - 검색은 서버 API(/api/search)가 한다. 이 파일에는 API 키가 없다.
// - 고른 작품은 works에 저장하고(이미 있으면 기존 작품 사용), 저장된 Work를 onSelect로 넘긴다.
import { useEffect, useState, type CSSProperties } from "react";
import WorkCover from "@/components/WorkCover";
import { createClient } from "@/lib/supabase/client";
import { WORK_TYPE_LABEL, type SearchResult, type Work } from "@/lib/types";

type SearchType = "book" | "movie";

type Props = {
  onSelect: (work: Work) => void;
  type?: SearchType;
};

const TABS: { value: SearchType; label: string }[] = [
  { value: "book", label: "책" },
  { value: "movie", label: "영화/드라마" },
];

// 검색칸의 지우기 ✕: 브라우저 기본 파란색 대신 앱의 회색으로 그린다
const CLEAR_ICON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.5' stroke-linecap='round'%3E%3Cpath d='M5 5l14 14M19 5L5 19'/%3E%3C/svg%3E")`;

const DEBOUNCE_MS = 400; // 타자를 멈추고 이만큼 기다렸다가 검색

export default function WorkSearch({ onSelect, type }: Props) {
  const [tab, setTab] = useState<SearchType>(type ?? "book");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searchedQuery, setSearchedQuery] = useState(""); // 결과가 어떤 검색어 것인지
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const activeTab = type ?? tab;
  const trimmed = query.trim();

  useEffect(() => {
    if (!trimmed) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}&type=${activeTab}`,
          { signal: controller.signal },
        );
        const data: { results: SearchResult[]; error?: string } = await res.json();
        setResults(data.results ?? []);
        setError(res.ok ? null : (data.error ?? "검색하지 못했어요"));
      } catch (e) {
        if (controller.signal.aborted) return; // 새 검색어가 들어와서 취소된 요청
        console.error(e);
        setResults([]);
        setError("검색하지 못했어요. 인터넷 연결을 확인해 주세요");
      }
      setSearchedQuery(`${activeTab}:${trimmed}`);
      setLoading(false);
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, activeTab]);

  async function handleSelect(result: SearchResult) {
    const key = `${result.source}:${result.external_id}`;
    setSavingId(key);
    setSaveError(null);

    const supabase = createClient();
    // 1) 저장하되, 같은 (source, external_id)가 이미 있으면 아무것도 안 함 (중복 방지)
    const { error: insertError } = await supabase.from("works").upsert(
      {
        title: result.title,
        creator: result.creator,
        type: result.type,
        cover_url: result.cover_url,
        source: result.source,
        external_id: result.external_id,
      },
      { onConflict: "source,external_id", ignoreDuplicates: true },
    );
    // 2) 새로 만들었든 원래 있었든, 그 작품을 다시 조회해서 id를 받는다
    const { data, error: selectError } = insertError
      ? { data: null, error: insertError }
      : await supabase
          .from("works")
          .select("id, title, creator, type, cover_url")
          .eq("source", result.source)
          .eq("external_id", result.external_id)
          .single();

    setSavingId(null);
    if (selectError || !data) {
      console.error(selectError);
      setSaveError("작품을 저장하지 못했어요. 로그인했는지 확인해 주세요");
      return;
    }
    onSelect(data as Work);
  }

  const isCurrent = searchedQuery === `${activeTab}:${trimmed}`;
  const showResults = trimmed !== "" && isCurrent && !loading;
  const hasMovieResults = showResults && results.some((r) => r.source === "tmdb");
  const hasBookResults = showResults && results.some((r) => r.source === "kakao");

  return (
    <div className="flex flex-col gap-3">
      {!type && (
        <div className="flex gap-2" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={tab === t.value}
              onClick={() => setTab(t.value)}
              className={`tap relative flex h-8 items-center rounded-full px-4 text-sm font-semibold before:absolute before:inset-x-0 before:-inset-y-1.5 ${
                tab === t.value ? "bg-foreground text-background" : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={activeTab === "book" ? "책 제목이나 저자로 검색" : "영화/드라마 제목으로 검색"}
        className="w-full rounded-lg border border-input px-4 py-3 text-base outline-none focus:border-foreground [&::-webkit-search-cancel-button]:h-4 [&::-webkit-search-cancel-button]:w-4 [&::-webkit-search-cancel-button]:cursor-pointer [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-cancel-button]:bg-zinc-500 [&::-webkit-search-cancel-button]:[mask:var(--icon-clear)_center/contain_no-repeat]"
        style={{ "--icon-clear": CLEAR_ICON } as CSSProperties}
      />

      {trimmed !== "" && (loading || !isCurrent) && (
        <p className="text-sm text-zinc-500">검색하는 중…</p>
      )}
      {showResults && error && <p className="text-sm text-red-600">{error}</p>}
      {showResults && !error && results.length === 0 && (
        <p className="text-sm text-zinc-500">검색 결과가 없어요</p>
      )}
      {saveError && <p className="text-sm text-red-600">{saveError}</p>}

      {showResults && results.length > 0 && (
        <ul className="flex flex-col divide-y divide-zinc-100 dark:divide-zinc-800">
          {results.map((r) => {
            const key = `${r.source}:${r.external_id}`;
            return (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => handleSelect(r)}
                  disabled={savingId !== null}
                  className="tap flex w-full items-center gap-3 py-2 text-left disabled:opacity-40"
                >
                  <WorkCover
                    work={{ id: key, title: r.title, creator: r.creator, type: r.type, cover_url: r.cover_url }}
                    size="sm"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{r.title}</span>
                    <span className="block truncate text-xs text-zinc-500">
                      {WORK_TYPE_LABEL[r.type]}
                      {r.creator && ` · ${r.creator}`}
                    </span>
                  </span>
                  {savingId === key && <span className="text-xs text-zinc-500">저장 중…</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {hasMovieResults && (
        // TMDB 이용 조건: 영화·드라마 정보 출처 표시 (정식 영어 문구 + 로고는 내 프로필 "앱 정보"에 있음)
        <p className="text-xs text-zinc-400">영화 정보 제공: TMDB</p>
      )}
      {hasBookResults && (
        // 책 정보 출처 표시 (카카오 책 검색 API). 내 프로필 "앱 정보"에도 같은 표기가 있음
        <p className="text-xs text-zinc-400">책 정보 제공: Kakao</p>
      )}
    </div>
  );
}
