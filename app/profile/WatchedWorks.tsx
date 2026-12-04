"use client";
// 본 작품 탭 (담당: 하연): 책 / 영화·드라마, 표지 격자 + 평가
// 내 프로필(myId가 있을 때)이면 격자 맨 앞에 "+" 칸 → 작품 검색해서 추가
import { useState } from "react";
import WorkCover from "@/components/WorkCover";
import type { Work } from "@/lib/types";
import AddWorkButton from "./AddWorkSheet";
import type { Watched } from "./data";
import RatingBadge from "./RatingBadge";

const TABS = [
  {
    key: "book",
    label: "책",
    search: "book",
    empty: "아직 본 책이 없어요",
    match: (w: Work) => w.type === "book",
  },
  {
    key: "screen",
    label: "영화·드라마",
    search: "movie",
    empty: "아직 본 영화·드라마가 없어요",
    match: (w: Work) => w.type === "movie" || w.type === "drama",
  },
] as const;

type Props = {
  works: Watched[];
  myId?: string; // 내 프로필일 때만 넘긴다 (작품 추가 가능)
};

export default function WatchedWorks({ works, myId }: Props) {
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
        // 한 줄로 옆으로 넘겨 보기 (휴대폰은 손가락으로 밀기, 컴퓨터는 가로 스크롤)
        <ul className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pt-4 pb-3 [scrollbar-width:thin]">
          {list.map((work) => (
            <li key={work.id} className="w-24 shrink-0 snap-start">
              <WorkCover work={work} size="md" href={`/board/work/${work.id}`} />
              <p className="mt-1.5 truncate text-xs font-medium">{work.title}</p>
              {work.rating && (
                <p className="mt-0.5 whitespace-nowrap">
                  <RatingBadge rating={work.rating} />
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 pt-8 pb-4 text-center text-sm text-zinc-500">{current.empty}</p>
      )}

      {/* 내 프로필: 목록 아래 작은 추가 버튼 */}
      {myId && (
        <div className="flex justify-end px-4 pb-4">
          <AddWorkButton userId={myId} searchType={current.search} label={current.label} />
        </div>
      )}
      {!myId && <div className="pb-2" />}
    </section>
  );
}
