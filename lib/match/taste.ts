// 취향 카드 (담당: 준희) — 서버 전용. taste_profiles 테이블에 사람마다 1장.
// 재료(취향 소개글 · 평가한 작품 · 최근 글)를 Claude가 읽고 태그 + 한 줄 요약으로 정리한다.
// 재료가 바뀐 사람만 다시 만든다 (source_hash 비교) → Claude 호출을 아낀다.
// 태그는 아래 TASTE_TAGS 중에서만 고르게 해서, 사람끼리 "겹치는 태그"를 정확히 비교할 수 있다.
import { createHash } from "node:crypto";
import { askClaude } from "@/lib/claude";
import { createAdminClient } from "@/lib/supabase/admin";
import { RATING_LABEL, type Rating } from "@/lib/types";
import type { TasteCard } from "./engine";

export const TASTE_TAGS = [
  // 장르
  "로맨스", "스릴러", "미스터리", "SF", "판타지", "공포", "코미디", "액션", "드라마", "역사",
  "성장물", "가족", "청춘", "논픽션", "에세이", "자기계발", "인문·철학", "사회 문제",
  // 분위기
  "잔잔한", "따뜻한", "어두운", "긴장감", "유쾌한", "여운이 긴", "감성적", "현실적",
  // 좋아하는 요소
  "반전", "캐릭터 중심", "세계관", "문장·대사", "영상미", "음악", "빠른 전개", "생각할 거리",
] as const;

const SCHEMA = {
  type: "object",
  properties: {
    tags: { type: "array", items: { type: "string", enum: [...TASTE_TAGS] } },
    summary: { type: "string" },
  },
  required: ["tags", "summary"],
  additionalProperties: false,
};

const SYSTEM = `너는 감상 공유 앱 BINGO에서 한 사람의 작품 취향을 정리한다.
주어진 재료(취향 소개글, 평가한 작품, 감상글)만 보고 판단한다. 재료에 없는 내용은 지어내지 않는다.
- tags: 목록에 있는 태그 중 이 사람에게 가장 잘 맞는 것 3~6개.
- summary: 이 사람의 취향을 한 문장(40자 안팎, 해요체)으로. 닉네임이나 호칭은 쓰지 않는다.`;

type WorkRow = { user_id: string; rating: Rating; works: { title: string; type: string } | null };
type PostRow = { author_id: string; content: string; created_at: string };

/** userIds의 취향 카드를 준비해서 돌려준다 (재료가 없는 사람은 카드 없음).
 *  taste_profiles 테이블이 아직 없거나 오류가 나면 빈 목록 → 취향 매칭만 건너뛴다. */
export async function ensureTasteCards(userIds: string[]): Promise<TasteCard[]> {
  if (userIds.length === 0) return [];
  try {
    const supabase = createAdminClient();
    const [profiles, works, posts, existing] = await Promise.all([
      supabase.from("profiles").select("id, preference").in("id", userIds),
      supabase.from("user_works").select("user_id, rating, works(title, type)").in("user_id", userIds).not("rating", "is", null),
      supabase.from("posts").select("author_id, content, created_at").in("author_id", userIds).order("created_at", { ascending: false }),
      supabase.from("taste_profiles").select("user_id, tags, summary, source_hash").in("user_id", userIds),
    ]);
    for (const r of [profiles, works, posts, existing]) if (r.error) throw r.error;

    const saved = new Map(
      (existing.data as (TasteCard & { source_hash: string | null })[]).map((c) => [c.user_id, c]),
    );
    const cards: TasteCard[] = [];
    const todo: { userId: string; material: string; hash: string }[] = [];

    for (const userId of userIds) {
      const preference = (profiles.data as { id: string; preference: string | null }[]).find((p) => p.id === userId)?.preference?.trim();
      const myWorks = (works.data as unknown as WorkRow[]).filter((w) => w.user_id === userId && w.works);
      const myPosts = (posts.data as PostRow[]).filter((p) => p.author_id === userId).slice(0, 3);
      if (!preference && myWorks.length === 0 && myPosts.length === 0) continue; // 재료 없음

      const material = [
        `취향 소개글: ${preference || "없음"}`,
        "평가한 작품:",
        ...myWorks.map((w) => `- ${w.works!.title} (${w.works!.type}) : ${RATING_LABEL[w.rating]}`),
        "최근 감상글:",
        ...myPosts.map((p) => `- ${p.content.slice(0, 200)}`),
      ].join("\n");
      const hash = createHash("sha256").update(material).digest("hex");

      const prev = saved.get(userId);
      if (prev && prev.source_hash === hash) cards.push(prev);
      else todo.push({ userId, material, hash });
    }

    // 재료가 바뀐 사람만 Claude로 새로 만든다 (5명씩)
    for (let i = 0; i < todo.length; i += 5) {
      const made = await Promise.all(todo.slice(i, i + 5).map((t) => makeCard(t.userId, t.material)));
      const rows = made.flatMap((card, k) => (card ? [{ ...card, source_hash: todo[i + k].hash, updated_at: new Date().toISOString() }] : []));
      if (rows.length > 0) {
        const { error } = await supabase.from("taste_profiles").upsert(rows, { onConflict: "user_id" });
        if (error) throw error;
      }
      made.forEach((card, k) => {
        const fallback = saved.get(todo[i + k].userId); // 실패하면 예전 카드라도 쓴다
        if (card) cards.push(card);
        else if (fallback) cards.push(fallback);
      });
    }
    return cards;
  } catch (e) {
    console.warn("[taste] 취향 카드 준비 실패 → 취향 매칭 건너뜀:", e instanceof Error ? e.message : e);
    return [];
  }
}

async function makeCard(userId: string, material: string): Promise<TasteCard | null> {
  const text = await askClaude({ system: SYSTEM, prompt: material, schema: SCHEMA, maxTokens: 2000 });
  if (!text) return null;
  try {
    const parsed = JSON.parse(text) as { tags?: unknown; summary?: unknown };
    const allowed = new Set<string>(TASTE_TAGS);
    const tags = Array.isArray(parsed.tags) ? [...new Set(parsed.tags.filter((t): t is string => typeof t === "string" && allowed.has(t)))] : [];
    const summary = typeof parsed.summary === "string" ? parsed.summary.trim() : null;
    if (tags.length === 0) return null;
    return { user_id: userId, tags: tags.slice(0, 6), summary };
  } catch {
    console.warn("[taste] JSON 해석 실패");
    return null;
  }
}
