"use client";
// 게시판 글 목록 + 종류 필터 (담당: 남길)
import { useState } from "react";
import PostCard from "@/components/PostCard";
import type { PostWithRelations, WorkType } from "@/lib/types";

const FILTERS: { key: string; label: string; types: WorkType[] | null }[] = [
  { key: "all", label: "전체", types: null },
  { key: "book", label: "책", types: ["book"] },
  { key: "screen", label: "영화·드라마", types: ["movie", "drama"] },
];

export default function BoardFeed({ posts }: { posts: PostWithRelations[] }) {
  const [filter, setFilter] = useState("all");
  const types = FILTERS.find((f) => f.key === filter)!.types;
  const list = types ? posts.filter((p) => p.work && types.includes(p.work.type)) : posts;

  return (
    <section className="border-t-8 border-zinc-100 dark:border-zinc-900" aria-label="전체 글">
      <div className="flex gap-2 px-4 pt-4 pb-2" role="tablist">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
              filter === f.key
                ? "border-foreground bg-foreground text-background"
                : "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {list.length > 0 ? (
        list.map((post) => <PostCard key={post.id} post={post} />)
      ) : (
        <p className="px-4 py-10 text-center text-sm text-zinc-500">아직 글이 없어요.</p>
      )}
    </section>
  );
}
