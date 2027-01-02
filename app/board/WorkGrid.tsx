"use client";
// 게시판 작품 목록 (담당: 남길, 하연 추가): 작품 검색 + 종류 필터 + 정렬 + 3열 표지 그리드
// - 정렬: 최신순(마지막 글 올라온 시각, 기본) / 게시글 많은 순 / 즐겨찾기한 작품
// - 작품마다 ⋮ 메뉴: 즐겨찾기(★ 노랑) · 상단 고정(핀 빨강). 고정한 작품은 어떤 정렬이든 맨 위
// - ⋮ 왼쪽에 내 평가 표정 아이콘 (평가한 작품만)
// 표지를 누르면 작품별 게시판(/board/work/[workId])으로 간다.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import WorkCover from "@/components/WorkCover";
import { RatingIcon } from "@/app/profile/RatingBadge";
import { ensureMember } from "@/lib/loginGate";
import type { Rating, WorkType } from "@/lib/types";
import { setWorkBookmark } from "./actions";
import type { WorkBookmark, WorkWithPostStats } from "./queries";

const FILTERS: { key: string; label: string; types: WorkType[] | null }[] = [
  { key: "all", label: "전체", types: null },
  { key: "book", label: "책", types: ["book"] },
  { key: "screen", label: "영화/드라마", types: ["movie", "drama"] },
];

type SortKey = "recent" | "posts" | "favorites";
const SORTS: { key: SortKey; label: string }[] = [
  { key: "recent", label: "최신순" },
  { key: "posts", label: "게시글 많은 순" },
  { key: "favorites", label: "즐겨찾기한 작품" },
];

const NO_MARK: WorkBookmark = { is_favorite: false, is_pinned: false, pinned_at: null };

/** 띄어쓰기 · 대소문자 무시하고 비교하려고 정리 */
function normalize(text: string) {
  return text.replace(/\s+/g, "").toLowerCase();
}

/** 바깥을 누르면 닫히는 작은 메뉴용 */
function useClickOutside(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function handle(e: MouseEvent | TouchEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("mousedown", handle);
    document.addEventListener("touchstart", handle);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", handle);
      document.removeEventListener("touchstart", handle);
      document.removeEventListener("keydown", esc);
    };
  }, [open, onClose]);
  return ref;
}

export default function WorkGrid({
  works,
  bookmarks: initialBookmarks,
  myRatings,
}: {
  works: WorkWithPostStats[];
  bookmarks: Record<string, WorkBookmark>;
  myRatings: Record<string, Rating>;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState<SortKey>("recent");
  const [bookmarks, setBookmarks] = useState(initialBookmarks);
  const [error, setError] = useState<string | null>(null);

  const markOf = (id: string) => bookmarks[id] ?? NO_MARK;

  // 누르자마자 화면부터 바꾸고 저장. 실패하면 되돌린다
  async function toggle(workId: string, field: "is_favorite" | "is_pinned") {
    if (!(await ensureMember("bookmark"))) return; // (준희 12/28) 로그인 안 했으면 로그인 화면으로
    const before = markOf(workId);
    const value = !before[field];
    const after: WorkBookmark =
      field === "is_pinned"
        ? { ...before, is_pinned: value, pinned_at: value ? new Date().toISOString() : null }
        : { ...before, is_favorite: value };
    setError(null);
    setBookmarks((b) => ({ ...b, [workId]: after }));
    const result = await setWorkBookmark(workId, field, value);
    if (!result.ok) {
      setBookmarks((b) => ({ ...b, [workId]: before }));
      setError(result.error);
    }
  }

  const types = FILTERS.find((f) => f.key === filter)!.types;
  const q = normalize(query);
  const list = works
    .filter(
      (w) =>
        (!types || types.includes(w.type)) &&
        (!q || normalize(w.title).includes(q) || normalize(w.creator ?? "").includes(q)) &&
        (sort !== "favorites" || markOf(w.id).is_favorite),
    )
    .sort((a, b) => {
      const ma = markOf(a.id);
      const mb = markOf(b.id);
      // 1) 고정한 작품이 맨 위 (나중에 고정한 게 더 위)
      if (ma.is_pinned !== mb.is_pinned) return ma.is_pinned ? -1 : 1;
      if (ma.is_pinned && mb.is_pinned) return (mb.pinned_at ?? "").localeCompare(ma.pinned_at ?? "");
      // 2) 고른 정렬
      if (sort === "posts" && a.post_count !== b.post_count) return b.post_count - a.post_count;
      return (b.latest_post_at ?? "").localeCompare(a.latest_post_at ?? "");
    });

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
            placeholder="작품 검색"
            aria-label="작품 검색"
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-zinc-500 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="검색어 지우기"
              className="tap flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-400 text-[11px] text-white dark:bg-zinc-600"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* 종류 필터 + 정렬 메뉴(오른쪽 끝) */}
      <div className="flex items-center gap-2 px-4 pt-3 pb-4">
        <div className="flex gap-2" role="tablist">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`tap relative flex h-7 items-center rounded-full border px-3 text-xs font-semibold whitespace-nowrap before:absolute before:inset-x-0 before:-inset-y-[9px] ${
                filter === f.key
                  ? "border-foreground bg-foreground text-background"
                  : "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <SortMenu sort={sort} onChange={setSort} />
      </div>

      {error && <p className="px-4 pb-3 text-sm text-red-600">{error}</p>}

      {/* 3열 표지 그리드 */}
      {list.length > 0 ? (
        <ul className="grid grid-cols-3 gap-x-3 gap-y-6 px-4">
          {list.map((work, i) => (
            <WorkCell
              key={work.id}
              work={work}
              mark={markOf(work.id)}
              rating={myRatings[work.id]}
              menuAlign={i % 3 === 0 ? "left" : "right"}
              onToggle={(field) => toggle(work.id, field)}
            />
          ))}
        </ul>
      ) : (
        <div className="px-4 py-16 text-center">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {query
              ? `'${query}'에 맞는 작품이 없어요`
              : sort === "favorites"
                ? "즐겨찾기한 작품이 없어요"
                : "이 종류의 작품이 아직 없어요"}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {sort === "favorites" && !query
              ? "작품 제목 옆 ⋮ 메뉴에서 즐겨찾기할 수 있어요"
              : "글쓰기에서 새 작품을 찾아 글을 남겨 보세요"}
          </p>
        </div>
      )}
    </section>
  );
}

function SortMenu({ sort, onChange }: { sort: SortKey; onChange: (s: SortKey) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(open, () => setOpen(false));
  const current = SORTS.find((s) => s.key === sort)!;

  return (
    <div ref={ref} className="relative ml-auto">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="tap-text flex items-center gap-0.5 py-1.5 pl-1 text-xs font-semibold whitespace-nowrap text-zinc-600 dark:text-zinc-400"
      >
        {current.label}
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <ul
          role="menu"
          className="absolute top-full right-0 z-20 mt-1 w-40 overflow-hidden rounded-xl border border-zinc-200 bg-background py-1 shadow-md dark:border-zinc-800"
        >
          {SORTS.map((s) => (
            <li key={s.key}>
              <button
                type="button"
                role="menuitemradio"
                aria-checked={sort === s.key}
                onClick={() => {
                  onChange(s.key);
                  setOpen(false);
                }}
                className={`tap flex w-full items-center justify-between px-3 py-3 text-left text-sm ${
                  sort === s.key ? "font-semibold" : "text-zinc-600 dark:text-zinc-400"
                }`}
              >
                {s.label}
                {sort === s.key && <span aria-hidden>✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function StarIcon({ on, className = "" }: { on: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`${className} ${on ? "text-yellow-400" : "text-zinc-400"}`}
      fill={on ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3Z" />
    </svg>
  );
}

function PinIcon({ on, className = "" }: { on: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`${className} ${on ? "text-red-500" : "text-zinc-400"}`}
      fill={on ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {/* 압정을 45도 기울여 바늘이 왼쪽 아래를 향하게 */}
      <g transform="rotate(45 12 12)">
        <path d="M9 3h6l-1 6 4 4v2H6v-2l4-4-1-6Z" />
        <path d="M12 15v6" fill="none" />
      </g>
    </svg>
  );
}

function WorkCell({
  work,
  mark,
  rating,
  menuAlign,
  onToggle,
}: {
  work: WorkWithPostStats;
  mark: WorkBookmark;
  rating: Rating | undefined;
  menuAlign: "left" | "right";
  onToggle: (field: "is_favorite" | "is_pinned") => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(open, () => setOpen(false));
  const href = `/board/work/${work.id}`;

  return (
    <li className="min-w-0">
      {/* 표지 + 고정 · 즐겨찾기 표시 */}
      <div className="relative">
        <WorkCover work={work} size="fill" href={href} />
        {(mark.is_pinned || mark.is_favorite) && (
          <div className="pointer-events-none absolute top-1 left-1 flex gap-0.5">
            {mark.is_pinned && (
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/90 shadow-sm">
                <PinIcon on className="h-2.5 w-2.5" />
              </span>
            )}
            {mark.is_favorite && (
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/90 shadow-sm">
                <StarIcon on className="h-2.5 w-2.5" />
              </span>
            )}
          </div>
        )}
      </div>

      {/* 제목 · 내 평가 · ⋮ 메뉴: 셋 다 ⋮ 버튼 높이(20px) 한 줄에 맞춘다 (제목 줄 높이도 20px) */}
      <div ref={ref} className="relative mt-2 flex items-start gap-0.5">
        <Link href={href} className="tap-text min-w-0 flex-1">
          <p className="line-clamp-2 text-sm leading-5 font-semibold break-keep">{work.title}</p>
        </Link>
        {rating && (
          <span className="flex h-5 shrink-0 items-center">
            <RatingIcon rating={rating} />
          </span>
        )}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`${work.title} 메뉴`}
          className="tap -mr-1.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-zinc-500"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
            <circle cx="12" cy="5" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="12" cy="19" r="1.8" />
          </svg>
        </button>

        {open && (
          <ul
            role="menu"
            className={`absolute top-6 z-20 w-36 overflow-hidden rounded-xl border border-zinc-200 bg-background py-1 shadow-md dark:border-zinc-800 ${
              menuAlign === "left" ? "left-0" : "right-0"
            }`}
          >
            <li>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onToggle("is_favorite");
                  setOpen(false);
                }}
                className="tap flex w-full items-center gap-2 px-3 py-3 text-left text-sm"
              >
                <StarIcon on={mark.is_favorite} className="h-4 w-4 shrink-0" />
                {mark.is_favorite ? "즐겨찾기 해제" : "즐겨찾기"}
              </button>
            </li>
            <li>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onToggle("is_pinned");
                  setOpen(false);
                }}
                className="tap flex w-full items-center gap-2 px-3 py-3 text-left text-sm"
              >
                <PinIcon on={mark.is_pinned} className="h-4 w-4 shrink-0" />
                {mark.is_pinned ? "고정 해제" : "상단 고정"}
              </button>
            </li>
          </ul>
        )}
      </div>

      {/* 작가/감독(왼쪽, 길면 … 으로 줄임) · 글 수(오른쪽 끝, 항상 보임) */}
      <Link href={href} className="tap-text mt-1 flex gap-2 text-[11px] text-zinc-500">
        <span className="min-w-0 flex-1 truncate">{work.creator}</span>
        <span className="shrink-0">글 {work.post_count}</span>
      </Link>
    </li>
  );
}
