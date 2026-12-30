"use client";
// 본 작품 탭 (담당: 하연): 책 / 영화·드라마 → 평가별 모아 보기 칩 → 옆으로 넘기는 표지 목록
// 내 프로필(myId가 있을 때)이면 평가 자리를 눌러 평가하기 · 바꾸기, 아래 동그란 +로 작품 추가
import { useState } from "react";
import WorkCover from "@/components/WorkCover";
import { RATING_LABEL, type Rating, type Work } from "@/lib/types";
import AddWorkButton from "./AddWorkSheet";
import type { Watched } from "./data";
import RateWorkButton from "./RateWorkButton";
import RatingBadge, { UnratedIcon } from "./RatingBadge";

const TABS = [
  {
    key: "book",
    label: "책",
    subject: "책이", // 빈 안내 문구용 (책이 / 영화·드라마가)
    seen: "읽은", // 책은 읽은, 영화·드라마는 본
    search: "book",
    match: (w: Work) => w.type === "book",
  },
  {
    key: "screen",
    label: "영화/드라마",
    subject: "영화/드라마가",
    seen: "본",
    search: "movie",
    match: (w: Work) => w.type === "movie" || w.type === "drama",
  },
] as const;

// 평가별 모아 보기: 전체 / 좋아요 / 그저 그래요 / 별로예요 / 평가 전
type Filter = "all" | Rating | "none";
const RATINGS: Rating[] = [5, 3, 1];

function matchFilter(w: Watched, filter: Filter) {
  if (filter === "all") return true;
  if (filter === "none") return w.rating === null;
  return w.rating === filter;
}

function emptyMessage(subject: string, seen: string, filter: Filter) {
  if (filter === "all") return `아직 ${seen} ${subject} 없어요`;
  if (filter === "none") return `평가 전인 ${subject} 없어요`;
  return `'${RATING_LABEL[filter]}'로 평가한 ${subject} 없어요`;
}

type Props = {
  works: Watched[];
  myId?: string; // 내 프로필일 때만 넘긴다 (작품 추가 · 평가 가능)
};

export default function WatchedWorks({ works, myId }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("book");
  const [filter, setFilter] = useState<Filter>("all"); // 탭을 바꿔도 유지
  const current = TABS.find((t) => t.key === tab)!;
  const inTab = works.filter(current.match);
  const list = inTab.filter((w) => matchFilter(w, filter));
  const countOf = (f: Filter) => inTab.filter((w) => matchFilter(w, f)).length;
  const unratedCount = countOf("none");

  // 보이는 높이 32px, 누르는 영역 44px (before:)
  const chipClass = (active: boolean, empty: boolean) =>
    `tap relative inline-flex h-8 shrink-0 items-center gap-1 rounded-full border px-3 text-xs before:absolute before:inset-x-0 before:-inset-y-[7px] ${
      active
        ? "border-foreground bg-zinc-50 font-semibold dark:bg-zinc-900"
        : "border-zinc-200 dark:border-zinc-800"
    } ${empty && !active ? "opacity-40" : ""}`;

  return (
    <section className="border-t-8 border-zinc-100 dark:border-zinc-900" aria-label="감상한 작품">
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
              className={`tap flex-1 border-b-2 py-3 text-sm font-semibold ${
                tab === t.key ? "border-foreground" : "border-transparent text-zinc-500"
              }`}
            >
              {t.label} <span className="font-normal text-zinc-500">{count}</span>
            </button>
          );
        })}
      </div>

      {/* 평가별 모아 보기 칩 (작품이 있는 탭에서만). 휴대폰에서는 옆으로 밀기.
          pb-2 -mb-2: 넓힌 누르는 영역이 잘리지 않게 (보이는 간격은 그대로) */}
      {inTab.length > 0 && (
        <div
          className="flex gap-2 overflow-x-auto px-4 pt-3 pb-2 -mb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="group"
          aria-label="평가별로 보기"
        >
          <button
            type="button"
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
            className={chipClass(filter === "all", false)}
          >
            전체 <span className="text-zinc-500">{inTab.length}</span>
          </button>
          {RATINGS.map((r) => {
            const count = countOf(r);
            return (
              <button
                key={r}
                type="button"
                aria-pressed={filter === r}
                onClick={() => setFilter(filter === r ? "all" : r)}
                className={chipClass(filter === r, count === 0)}
              >
                <RatingBadge rating={r} /> <span className="text-zinc-500">{count}</span>
              </button>
            );
          })}
          {(unratedCount > 0 || filter === "none") && (
            <button
              type="button"
              aria-pressed={filter === "none"}
              onClick={() => setFilter(filter === "none" ? "all" : "none")}
              className={chipClass(filter === "none", unratedCount === 0)}
            >
              <UnratedIcon />
              <span className="text-zinc-500">평가 전 {unratedCount}</span>
            </button>
          )}
        </div>
      )}

      {list.length > 0 ? (
        // 한 줄로 옆으로 넘겨 보기 (휴대폰은 손가락으로 밀기, 컴퓨터는 Shift+휠 · 터치패드)
        // 스크롤바는 숨긴다. 마지막 표지가 반쯤 잘려 보여서 옆에 더 있다는 걸 알 수 있다.
        // scroll-pl-4: 표지가 멈추는 자리를 왼쪽 여백(16px)만큼 띄운다 (없으면 첫 표지가 화면 끝에 붙는다)
        <ul className="flex snap-x snap-mandatory scroll-pl-4 gap-3 overflow-x-auto px-4 pt-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {list.map((work) => (
            <li key={work.id} className="w-24 shrink-0 snap-start">
              <WorkCover work={work} size="md" href={`/board/work/${work.id}`} />
              <p className="mt-2 truncate text-xs font-semibold">{work.title}</p>
              {/* 평가 자리: 모두 같은 높이(16px) 한 줄. 내 프로필이면 눌러서 평가하기 · 바꾸기 */}
              <div className="mt-1 flex h-4 items-center whitespace-nowrap">
                {myId ? (
                  <RateWorkButton userId={myId} work={work} rating={work.rating} />
                ) : (
                  work.rating && <RatingBadge rating={work.rating} />
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 pt-8 pb-4 text-center text-sm text-zinc-500">
          {emptyMessage(current.subject, current.seen, inTab.length === 0 ? "all" : filter)}
        </p>
      )}

      {/* 내 프로필: 목록 아래 오른쪽 + 버튼 */}
      {myId && (
        <div className="flex justify-end px-4 pb-4">
          <AddWorkButton userId={myId} searchType={current.search} label={current.label} />
        </div>
      )}
      {/* 다른 사람 프로필: 목록 아래 여백 12px에 더해 16px */}
      {!myId && list.length > 0 && <div className="pb-1" />}
    </section>
  );
}
