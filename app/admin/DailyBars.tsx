// 일별 개수 막대 그래프 (담당: 준희). 관리자 대시보드(app/admin/page.tsx)에서 쓴다.
// - 막대 하나 = 하루 (한국 날짜). 올려 두거나(마우스) 눌러서 포커스하면(키보드 · 터치) 날짜와 개수가 뜬다
// - 오늘 막대 위에만 숫자를 적고, 위쪽 옅은 선에 가장 큰 값을 적는다 (나머지는 말풍선으로)
// - 막대 색은 한 가지 (계열이 하나라 범례 없음). 글자는 막대 색을 쓰지 않는다
import type { DailyCount } from "./queries";

const fullDate = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", weekday: "short", timeZone: "Asia/Seoul" });
const shortDate = new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric", timeZone: "Asia/Seoul" });

/** "2026-12-12" → 한국 날짜 정오 (날짜 표시용) */
function noon(day: string) {
  return new Date(`${day}T12:00:00+09:00`);
}

export default function DailyBars({ label, unit, daily }: { label: string; unit: string; daily: DailyCount[] }) {
  const max = Math.max(1, ...daily.map((d) => d.count));
  const last = daily.length - 1;

  return (
    <figure aria-label={label}>
      <div className="relative h-24 border-b border-zinc-300 dark:border-zinc-700">
        {/* 가장 큰 값 기준선 */}
        <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-zinc-200 dark:border-zinc-800" />
        <span className="pointer-events-none absolute -top-2 left-0 bg-background pr-1 text-[10px] leading-none text-zinc-400">{max}</span>

        <ol className="absolute inset-0 flex items-end gap-[2px] pl-5">
          {daily.map((d, i) => (
            <li
              key={d.day}
              tabIndex={0}
              aria-label={`${fullDate.format(noon(d.day))} 새로 ${d.count}${unit}`}
              className="group relative flex h-full flex-1 items-end justify-center outline-none"
            >
              {d.count > 0 && (
                <div
                  className="w-full max-w-6 rounded-t-[4px] bg-[#257de0] group-hover:opacity-80 dark:bg-[#338ced]"
                  style={{ height: `${(d.count / max) * 100}%` }}
                />
              )}
              {/* 오늘 값은 막대 위에 바로 적는다 */}
              {i === last && (
                <span
                  className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-[10px] font-semibold leading-none"
                  style={{ bottom: `calc(${(d.count / max) * 100}% + 3px)` }}
                >
                  {d.count}
                </span>
              )}
              {/* 말풍선: 마우스를 올리거나 포커스했을 때 */}
              <span
                className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-[11px] text-white shadow group-hover:block group-focus:block dark:bg-zinc-100 dark:text-zinc-900 ${
                  i > daily.length / 2 ? "right-0" : "left-0"
                }`}
              >
                {fullDate.format(noon(d.day))} · 새로 <b>{d.count}{unit}</b>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="mt-1 flex justify-between pl-5 text-[10px] text-zinc-400">
        <span>{shortDate.format(noon(daily[0].day))}</span>
        <span>오늘</span>
      </figcaption>
    </figure>
  );
}
