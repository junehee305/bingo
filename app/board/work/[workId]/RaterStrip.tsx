// 작품별 게시판의 "감상한 사람" 줄 (하연 추가). 평가한 사람의 사진 · 닉네임 · 평가 표정을 옆으로 넘겨 본다.
// 누르면 그 사람 프로필(/profile/[id])로 간다. 게시글을 가리지 않게 한 줄(약 90px)만 차지한다.
import Link from "next/link";
import ProfilePhoto from "@/app/profile/ProfilePhoto";
import { RatingIcon } from "@/app/profile/RatingBadge";
import type { Rater } from "../../queries";

export default function RaterStrip({ raters }: { raters: Rater[] }) {
  return (
    <section className="border-t-8 border-zinc-100 dark:border-zinc-900" aria-label="감상한 사람">
      <h3 className="px-4 pt-4 text-sm font-semibold">
        감상한 사람 <span className="text-zinc-500">{raters.length}</span>
      </h3>

      {raters.length > 0 ? (
        <ul className="flex snap-x gap-2 overflow-x-auto px-4 pt-3 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {raters.map((r) => {
            const name = r.nickname ?? "이름 없음";
            return (
              <li key={r.id} className="w-14 shrink-0 snap-start">
                <Link href={`/profile/${r.id}`} className="flex flex-col items-center">
                  <span className="relative">
                    <ProfilePhoto src={r.avatar_url} size={44} label={name} />
                    {/* 평가 표정: 사진 오른쪽 아래 */}
                    <span className="absolute -right-1 -bottom-1 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-background">
                      <RatingIcon rating={r.rating} />
                    </span>
                  </span>
                  <span className="mt-1.5 w-full truncate text-center text-[11px]">{name}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-4 pt-2 pb-4 text-xs text-zinc-500">아직 감상한 사람이 없어요</p>
      )}
    </section>
  );
}
