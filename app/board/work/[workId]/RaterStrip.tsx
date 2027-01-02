"use client";
// 작품별 게시판의 "감상한 사람" 줄 (하연 추가). 평가한 사람의 사진 · 닉네임 · 평가 표정을 옆으로 넘겨 본다.
// 위의 칩으로 평가별로 걸러 볼 수 있다: 전체 / 좋아요 / 그저 그래요 / 별로예요
// 누르면 그 사람 프로필(/profile/[id])로 간다. 게시글을 가리지 않게 작게 차지한다.
import { useState } from "react";
import Link from "next/link";
import ProfilePhoto from "@/app/profile/ProfilePhoto";
import { RatingIcon } from "@/app/profile/RatingBadge";
import { RATING_LABEL, type Rating } from "@/lib/types";
import type { Rater } from "../../queries";

const RATINGS: Rating[] = [5, 3, 1];

export default function RaterStrip({ raters }: { raters: Rater[] }) {
  const [filter, setFilter] = useState<Rating | "all">("all");
  const list = filter === "all" ? raters : raters.filter((r) => r.rating === filter);
  const countOf = (rating: Rating) => raters.filter((r) => r.rating === rating).length;

  const chips: { key: Rating | "all"; label: string; count: number }[] = [
    { key: "all", label: "전체", count: raters.length },
    ...RATINGS.map((r) => ({ key: r, label: RATING_LABEL[r], count: countOf(r) })),
  ];

  return (
    <section className="border-t-8 border-zinc-100 dark:border-zinc-900" aria-label="감상한 사람">
      <h3 className="px-4 pt-4 text-sm font-semibold">
        감상한 사람 <span className="text-zinc-500">{raters.length}</span>
      </h3>

      {raters.length === 0 ? (
        <p className="px-4 pt-2 pb-4 text-xs text-zinc-500">아직 감상한 사람이 없어요</p>
      ) : (
        <>
          {/* 평가별 필터. 보이는 높이 28px, 누르는 영역 44px (before:). pb-2 -mb-2는 그 영역이 잘리지 않게 */}
          <div
            className="flex gap-2 overflow-x-auto px-4 pt-3 pb-2 -mb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="tablist"
          >
            {chips.map((c) => (
              <button
                key={c.key}
                type="button"
                role="tab"
                aria-selected={filter === c.key}
                onClick={() => setFilter(c.key)}
                className={`tap relative flex h-7 shrink-0 items-center gap-1 rounded-full border px-3 text-xs before:absolute before:inset-x-0 before:-inset-y-[9px] font-semibold whitespace-nowrap ${
                  filter === c.key
                    ? "border-foreground bg-foreground text-background"
                    : "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400"
                }`}
              >
                {c.label}
                <span className={filter === c.key ? "opacity-70" : "text-zinc-400"}>{c.count}</span>
              </button>
            ))}
          </div>

          {list.length > 0 ? (
            <ul className="flex snap-x gap-2 overflow-x-auto px-4 pt-3 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {list.map((r) => {
                const name = r.nickname ?? "이름 없음";
                return (
                  <li key={r.id} className="w-14 shrink-0 snap-start">
                    <Link href={`/profile/${r.id}`} className="tap-dim flex flex-col items-center">
                      <span className="relative">
                        <ProfilePhoto src={r.avatar_url} size={44} label={name} />
                        {/* 평가 표정: 사진 오른쪽 아래 */}
                        <span className="absolute -right-1 -bottom-1 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-background">
                          <RatingIcon rating={r.rating} />
                        </span>
                      </span>
                      <span className="mt-2 w-full truncate text-center text-[11px]">{name}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            // 고른 평가에 해당하는 사람이 없을 때도 줄 높이를 비슷하게 유지해 게시글이 들썩이지 않게
            <p className="flex h-[92px] items-center px-4 text-xs text-zinc-500">
              {filter !== "all" && `'${RATING_LABEL[filter]}'로 평가한 사람이 없어요`}
            </p>
          )}
        </>
      )}
    </section>
  );
}
