"use client";
// 2단계: 최근 본 작품 고르기 + 작품마다 평가 (담당: 하연)
// 고른 목록은 부모(OnboardingFlow)가 들고 있어서, 이전 단계로 갔다 와도 그대로 남는다.
import WorkSearch from "@/components/WorkSearch";
import WorkCover from "@/components/WorkCover";
import { RATING_LABEL, type Rating, type Work } from "@/lib/types";

export type PickedWork = { work: Work; rating: Rating | null };

type Props = {
  picked: PickedWork[];
  onChange: (picked: PickedWork[]) => void;
};

const RATINGS: Rating[] = [5, 3, 1]; // 좋아요 / 그저 그래요 / 별로예요

export default function WorkPicker({ picked, onChange }: Props) {
  function add(work: Work) {
    // 같은 작품을 두 번 고르지 않게 막기
    if (picked.some((p) => p.work.id === work.id)) return;
    onChange([...picked, { work, rating: null }]);
  }

  function remove(id: string) {
    onChange(picked.filter((p) => p.work.id !== id));
  }

  function rate(id: string, rating: Rating) {
    // 같은 평가를 다시 누르면 해제 (평가는 선택 사항)
    onChange(
      picked.map((p) =>
        p.work.id === id ? { ...p, rating: p.rating === rating ? null : rating } : p,
      ),
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {picked.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-semibold text-zinc-600 dark:text-zinc-400">
            고른 작품 {picked.length}개. 평가는 골라도 되고 안 골라도 돼요.
          </p>
          <ul className="flex flex-col gap-3">
            {picked.map(({ work, rating }) => (
              <li key={work.id} className="flex items-start gap-3">
                <WorkCover work={work} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{work.title}</span>
                    <button
                      type="button"
                      onClick={() => remove(work.id)}
                      className="tap-text shrink-0 text-xs text-zinc-500 underline"
                    >
                      빼기
                    </button>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {RATINGS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        aria-pressed={rating === r}
                        onClick={() => rate(work.id, r)}
                        className={`tap rounded-full px-2.5 py-1 text-xs ${
                          rating === r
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
        </div>
      )}

      <WorkSearch onSelect={add} />
    </div>
  );
}
