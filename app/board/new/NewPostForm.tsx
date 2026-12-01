"use client";
// 새 글 쓰기 폼 (담당: 남길)
// 지금은 저장하지 않는다 (DB 연결 전). 연결 시 handleSubmit에서:
//   supabase.from('posts').insert({ author_id: 내 id, work_id: work.id, content }).select('id').single()
//   → router.push(`/board/${id}`)
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import WorkCover from "@/components/WorkCover";
import { WORK_TYPE_LABEL, type Work } from "@/lib/types";

const MAX = 2000;

export default function NewPostForm({ works }: { works: Work[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialWork = works.find((w) => w.id === searchParams.get("workId")) ?? null;

  const [work, setWork] = useState<Work | null>(initialWork);
  const [picking, setPicking] = useState(!initialWork);
  const [query, setQuery] = useState("");
  const [content, setContent] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const length = content.trim().length;
  const canSubmit = !!work && length >= 1 && content.length <= MAX && !submitted;
  const filtered = works.filter((w) =>
    `${w.title} ${w.creator ?? ""}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitted(true); // 더미: 저장 대신 완료 안내만
  }

  return (
    <form onSubmit={handleSubmit}>
      {/* 위쪽 막대: 취소 · 제목 · 등록 */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-200 bg-background/95 px-2 py-2 backdrop-blur dark:border-zinc-800">
        <button type="button" onClick={() => router.back()} className="rounded-full px-3 py-1.5 text-sm text-zinc-600 dark:text-zinc-400">
          취소
        </button>
        <h1 className="text-base font-semibold">새 글 쓰기</h1>
        <button
          type="submit"
          disabled={!canSubmit}
          className="rounded-full bg-foreground px-4 py-1.5 text-sm font-semibold text-background disabled:opacity-30"
        >
          등록
        </button>
      </header>

      {submitted && work && (
        <div role="status" className="m-4 rounded-lg bg-blue-50 p-4 text-sm text-blue-800 dark:bg-blue-950 dark:text-blue-200">
          <p className="font-semibold">등록됐어요! (더미)</p>
          <p className="mt-1">DB 연결 전이라 실제로 저장되지는 않아요.</p>
          <Link href={`/board/work/${work.id}`} className="mt-2 inline-block font-semibold underline">
            {work.title} 게시판으로 가기
          </Link>
        </div>
      )}

      {/* 1. 작품 고르기 */}
      <section className="border-b border-zinc-200 px-4 py-4 dark:border-zinc-800">
        <h2 className="text-sm font-semibold">어떤 작품에 대한 글인가요?</h2>

        {work && !picking ? (
          <div className="mt-3 flex items-center gap-3">
            <WorkCover work={work} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{work.title}</p>
              <p className="truncate text-xs text-zinc-500">
                {WORK_TYPE_LABEL[work.type]}
                {work.creator && ` · ${work.creator}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPicking(true)}
              disabled={submitted}
              className="rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-semibold dark:border-zinc-700"
            >
              바꾸기
            </button>
          </div>
        ) : (
          // TODO(남길): 하연의 WorkSearch 완성 후 아래 목록을 <WorkSearch onSelect={(w) => { setWork(w); setPicking(false); }} />로 교체
          <div className="mt-3">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="작품 제목이나 저자·감독으로 찾기"
              className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2.5 text-sm outline-none focus:border-foreground dark:border-zinc-700"
            />
            <ul className="mt-2 max-h-72 divide-y divide-zinc-100 overflow-y-auto dark:divide-zinc-900">
              {filtered.map((w) => (
                <li key={w.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setWork(w);
                      setPicking(false);
                      setQuery("");
                    }}
                    className="flex w-full items-center gap-3 py-2 text-left"
                  >
                    <WorkCover work={w} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{w.title}</span>
                      <span className="block truncate text-xs text-zinc-500">
                        {WORK_TYPE_LABEL[w.type]}
                        {w.creator && ` · ${w.creator}`}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
              {filtered.length === 0 && (
                <li className="py-6 text-center text-sm text-zinc-500">찾는 작품이 없어요.</li>
              )}
            </ul>
            <p className="mt-2 text-[11px] text-zinc-400">지금은 샘플 작품만 보여요. 작품 검색은 곧 연결돼요.</p>
          </div>
        )}
      </section>

      {/* 2. 감상 입력 */}
      <section className="px-4 py-4">
        <label htmlFor="content" className="text-sm font-semibold">
          감상
        </label>
        <textarea
          id="content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          disabled={submitted}
          rows={10}
          placeholder={work ? `${work.title}, 어떻게 보셨나요? 좋았던 점도, 아쉬웠던 점도 솔직하게 적어 주세요.` : "먼저 작품을 골라 주세요."}
          className="mt-2 w-full resize-none rounded-lg border border-zinc-300 bg-transparent p-3 text-[15px] leading-relaxed outline-none focus:border-foreground dark:border-zinc-700"
        />
        <p className={`mt-1 text-right text-xs tabular-nums ${content.length > MAX ? "text-red-600" : "text-zinc-500"}`}>
          {content.length.toLocaleString()} / {MAX.toLocaleString()}
        </p>
      </section>
    </form>
  );
}
