"use client";
// 본 작품 탭 (담당: 하연): 책 / 영화·드라마, 표지 격자 + 평가
import { useState } from "react";
import WorkCover from "@/components/WorkCover";
import type { Work } from "@/lib/types";
import type { Watched } from "./data";
import RatingBadge from "./RatingBadge";

const TABS = [
  { key: "book", label: "책", empty: "아직 본 책이 없어요", match: (w: Work) => w.type === "book" },
  {
    key: "screen",
    label: "영화·드라마",
    empty: "아직 본 영화·드라마가 없어요",
    match: (w: Work) => w.type === "movie" || w.type === "drama",
  },
] as const;

export default function WatchedWorks({ works }: { works: Watched[] }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("book");
  const current = TABS.find((t) => t.key === tab)!;
  const list = works.filter(current.match);

  return (
    <section className="border-t-8 border-zinc-100 dark:border-zinc-900" aria-label="본 작품">
      <div className="flex border-b border-zinc-200 dark:border-zinc-800" role="tablist">
        {TABS.map((t) => {
          const count = works.filter(t.match).length;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`flex-1 border-b-2 py-3 text-sm font-semibold ${
                tab === t.key ? "border-foreground" : "border-transparent text-zinc-500"
              }`}
            >
              {t.label} <span className="font-normal text-zinc-500">{count}</span>
            </button>
          );
        })}
      </div>

      {list.length > 0 ? (
        <ul className="grid grid-cols-3 gap-x-3 gap-y-4 p-4">
          {list.map((work) => (
            <li key={work.id} className="min-w-0">
              {/* 휴대폰 너비(3열 한 칸 ≈ 100px)에서 넘치지 않게 md(80px) */}
              <WorkCover work={work} size="md" href={`/board/work/${work.id}`} />
              <p className="mt-1.5 truncate text-xs font-medium">{work.title}</p>
              {work.rating && (
                <p className="mt-0.5">
                  <RatingBadge rating={work.rating} />
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 py-10 text-center text-sm text-zinc-500">{current.empty}</p>
      )}
    </section>
  );
}
