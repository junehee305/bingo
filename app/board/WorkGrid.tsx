"use client";
// 게시판 작품 목록 (담당: 남길, 하연 추가): 작품 이름 검색 + 종류 필터 + 3열 표지 그리드
// 표지를 누르면 작품별 게시판(/board/work/[workId])으로 간다.
import { useState } from "react";
import Link from "next/link";
import WorkCover from "@/components/WorkCover";
import type { Work, WorkType } from "@/lib/types";

type WorkWithCount = Work & { post_count: number };

const FILTERS: { key: string; label: string; types: WorkType[] | null }[] = [
  { key: "all", label: "전체", types: null },
  { key: "book", label: "책", types: ["book"] },
  { key: "screen", label: "영화·드라마", types: ["movie", "drama"] },
];

/** 띄어쓰기 · 대소문자 무시하고 비교하려고 정리 */
function normalize(text: string) {
  return text.replace(/\s+/g, "").toLowerCase();
}

export default function WorkGrid({ works }: { works: WorkWithCount[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  const types = FILTERS.find((f) => f.key === filter)!.types;
  const q = normalize(query);
  const list = works.filter(
    (w) =>
      (!types || types.includes(w.type)) &&
      (!q || normalize(w.title).includes(q) || normalize(w.creator ?? "").includes(q)),
  );

  return (
    <section aria-label="작품별 게시판">
      {/* 검색바 */}
      <div className="px-4 pt-4">
        <div className="flex items-center gap-2 rounded-full bg-zinc-100 px-4 py-2.5 dark:bg-zinc-900">
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4 shrink-0 text-zinc-500"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            aria-hidden
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="작품 이름 검색"
            aria-label="작품 이름 검색"
            className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-zinc-500 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="검색어 지우기"
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-400 text-[11px] text-white dark:bg-zinc-600"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* 종류 필터 */}
      <div className="flex gap-2 px-4 pt-3 pb-4" role="tablist">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
              filter === f.key
                ? "border-foreground bg-foreground text-background"
                : "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* 3열 표지 그리드 */}
      {list.length > 0 ? (
        <ul className="grid grid-cols-3 gap-x-3 gap-y-5 px-4 pb-8">
          {list.map((work) => (
            <li key={work.id} className="min-w-0">
              <WorkCover work={work} size="fill" href={`/board/work/${work.id}`} />
              <Link href={`/board/work/${work.id}`} className="mt-1.5 block">
                <p className="line-clamp-2 text-[13px] leading-snug font-semibold break-keep">{work.title}</p>
                <p className="mt-0.5 truncate text-[11px] text-zinc-500">
                  {work.creator ? `${work.creator} · ` : ""}글 {work.post_count}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="px-4 py-16 text-center">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {query ? `'${query}'에 맞는 작품이 없어요` : "이 종류의 작품이 아직 없어요"}
          </p>
          <p className="mt-1 text-xs text-zinc-500">글쓰기에서 새 작품을 찾아 글을 남겨 보세요</p>
        </div>
      )}
    </section>
  );
}
