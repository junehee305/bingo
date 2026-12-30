"use client";
// 2단계: 다들 봤을 법한 작품 평가 (담당: 준희, 12/12)
// 모두에게 같은 목록(lib/starterWorks.ts)을 보여 줘서 같이 본 작품이 생기게 한다 → 매칭 재료.
// 본 것만 누르고, 안 본 건 그냥 넘긴다 (누르지 않은 작품은 저장하지 않는다). 같은 평가를 다시 누르면 해제.
import WorkCover from "@/components/WorkCover";
import { RATING_LABEL, type Rating } from "@/lib/types";
import type { StarterGroup } from "./starter";

type Props = {
  groups: StarterGroup[];
  ratings: Record<string, Rating>; // work.id → 평가
  onChange: (ratings: Record<string, Rating>) => void;
};

const RATINGS: Rating[] = [5, 3, 1]; // 좋아요 / 그저 그래요 / 별로예요

export default function StarterWorks({ groups, ratings, onChange }: Props) {
  function rate(workId: string, rating: Rating) {
    const next = { ...ratings };
    if (next[workId] === rating) delete next[workId];
    else next[workId] = rating;
    onChange(next);
  }

  if (groups.length === 0) {
    return <p className="text-sm text-zinc-500">작품 목록을 불러오지 못했어요. 다음 단계에서 직접 검색해서 추가해 주세요.</p>;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="text-sm text-zinc-600 dark:text-zinc-400">
        <p>많이 평가할수록 나와 잘 맞는 대화 상대를 만날 수 있어요!</p>
        <p className="mt-0.5">본 작품만 눌러 주세요. 건너뛰어도 돼요.</p>
      </div>
      {groups.map((group) => (
        <section key={group.label}>
          <h2 className="mb-2 text-sm font-semibold">{group.label}</h2>
          <ul className="flex flex-col gap-3">
            {group.items.map(({ work, note }) => (
              <li key={work.id} className="flex items-start gap-3">
                <WorkCover work={work} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{work.title}</p>
                  {note && <p className="text-xs text-zinc-500">{note}</p>}
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {RATINGS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        aria-pressed={ratings[work.id] === r}
                        onClick={() => rate(work.id, r)}
                        className={`tap rounded-full px-2.5 py-1 text-xs ${
                          ratings[work.id] === r
                            ? "bg-foreground text-background"
                            : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                        }`}
                      >
                        {RATING_LABEL[r]}
                      </button>
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
