// 취향 카드 + 취향 짝짓기 (담당: 준희) — 서버 전용.
// 1. 취향 카드: taste_profiles 테이블에 사람마다 1장. 재료(취향 소개글 · 평가한 작품 · 최근 글)를 Claude가 읽고
//    취향을 1~2문장으로 정리한다. 재료가 바뀐 사람만 다시 만든다 (source_hash 비교) → Claude 호출을 아낀다.
// 2. 취향 짝짓기 (pickTastePairs): 같은 작품으로 못 묶인 사람들의 카드를 한 번에 Claude에게 보여 주고,
//    대화가 잘 통할 것 같은 쌍 + 대화거리를 받는다 (lib/match/engine.ts planDaily 2단계).
// 12/12: 취향 태그를 없앴다. 태그(32개 중 3~6개)가 너무 넓어서 거의 모두가 겹쳤다.
//    taste_profiles.tags 칸은 지우지 않고 빈 목록으로 둔다 (칸 삭제는 하지 않는 규칙).
import { createHash } from "node:crypto";
import { askClaude } from "@/lib/claude";
import { createAdminClient } from "@/lib/supabase/admin";
import { RATING_LABEL, type Rating } from "@/lib/types";
import type { TastePick } from "./engine";
import { SUMMARY_RULES } from "./summary";

/** 취향 카드: 취향 요약 문장 */
export type TasteCard = { user_id: string; summary: string };

/** 카드 만드는 규칙을 바꾸면 이 값을 올린다 → 모든 사람의 카드를 다음 매칭 때 새로 만든다 */
const CARD_VERSION = "v2";

const CARD_SYSTEM = `너는 감상 공유 앱 BINGO에서 한 사람의 작품 취향을 정리한다. 이 정리는 취향이 맞는 사람을 찾아 주는 데 쓰인다.
주어진 재료(취향 소개글, 평가한 작품, 감상글)만 보고 판단한다. 재료에 없는 내용은 지어내지 않는다.
- 1~2문장, 80자 안팎, 해요체. 닉네임이나 호칭은 쓰지 않는다.
- "감성적", "생각할 거리"처럼 누구에게나 맞는 말 대신, 이 사람만의 특징을 쓴다: 어떤 작품 · 분위기 · 요소를 좋아하고 무엇은 별로였는지.
- 좋아요 평가와 감상글을 가장 중요하게 본다. 소개글에서 "요즘은 안 좋아한다"고 한 것은 좋아하는 것으로 쓰지 않는다.
- "드라마"는 TV 드라마를 가리킬 때만 쓴다.
- 따옴표나 설명 없이 문장만 출력한다.`;

const PAIR_SCHEMA = {
  type: "object",
  properties: {
    pairs: {
      type: "array",
      items: {
        type: "object",
        properties: {
          a: { type: "string" },
          b: { type: "string" },
          reason: { type: "string" },
          summary: { type: "string" },
        },
        required: ["a", "b", "reason", "summary"],
        additionalProperties: false,
      },
    },
  },
  required: ["pairs"],
  additionalProperties: false,
};

const PAIR_SYSTEM = `너는 감상 공유 앱 BINGO에서 오늘 서로 대화할 두 사람을 짝지어 준다.
사람마다 취향 요약, 좋아한 작품, 별로였던 작품이 주어진다. 이 사람들은 같이 본 작품이 없다.
짝짓는 규칙:
- 취향이 잘 맞거나, 서로에게 작품을 추천해 줄 만큼 흥미로운 연결이 있는 두 사람을 묶는다.
- 한 사람은 최대 한 번만 짝에 들어간다. 가능한 한 많은 사람을 짝짓는다.
- "묶으면 안 되는 쌍"은 절대 묶지 않는다.
- 사람은 주어진 번호(P1, P2 …)로만 가리킨다.
각 짝마다:
- reason: 왜 묶었는지 한 문장 (운영자 확인용).
- summary: 두 사람에게 보여 줄 첫 대화거리. 아래 규칙을 따른다.
${SUMMARY_RULES}`;

/** 한 번에 Claude에게 보여 줄 최대 인원. 넘으면 나눠서 묻는다 */
const PAIR_CHUNK = 40;

type WorkRow = { user_id: string; rating: Rating; works: { title: string; type: string } | null };
type PostRow = { author_id: string; content: string; created_at: string };

/** userIds의 취향 카드를 준비해서 돌려준다 (재료가 없는 사람은 카드 없음).
 *  taste_profiles 테이블이 아직 없거나 오류가 나면 빈 목록 → 취향 짝짓기만 건너뛴다.
 *  save: false면 새로 만든 카드를 저장하지 않는다 (/api/match?dry=1) */
export async function ensureTasteCards(userIds: string[], { save = true } = {}): Promise<TasteCard[]> {
  if (userIds.length === 0) return [];
  try {
    const supabase = createAdminClient();
    const [profiles, works, posts, existing] = await Promise.all([
      supabase.from("profiles").select("id, preference").in("id", userIds),
      supabase.from("user_works").select("user_id, rating, works(title, type)").in("user_id", userIds).not("rating", "is", null),
      supabase.from("posts").select("author_id, content, created_at").in("author_id", userIds).order("created_at", { ascending: false }),
      supabase.from("taste_profiles").select("user_id, summary, source_hash").in("user_id", userIds),
    ]);
    for (const r of [profiles, works, posts, existing]) if (r.error) throw r.error;

    const saved = new Map(
      (existing.data as { user_id: string; summary: string | null; source_hash: string | null }[])
        .filter((c): c is TasteCard & { source_hash: string | null } => !!c.summary)
        .map((c) => [c.user_id, c]),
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
      const hash = createHash("sha256").update(`${CARD_VERSION}\n${material}`).digest("hex");

      const prev = saved.get(userId);
      if (prev && prev.source_hash === hash) cards.push({ user_id: prev.user_id, summary: prev.summary });
      else todo.push({ userId, material, hash });
    }

    // 재료가 바뀐 사람만 Claude로 새로 만든다 (5명씩)
    for (let i = 0; i < todo.length; i += 5) {
      const made = await Promise.all(todo.slice(i, i + 5).map((t) => makeCard(t.userId, t.material)));
      const rows = made.flatMap((card, k) =>
        card ? [{ ...card, tags: [], source_hash: todo[i + k].hash, updated_at: new Date().toISOString() }] : [],
      );
      if (save && rows.length > 0) {
        const { error } = await supabase.from("taste_profiles").upsert(rows, { onConflict: "user_id" });
        if (error) throw error;
      }
      made.forEach((card, k) => {
        const fallback = saved.get(todo[i + k].userId); // 실패하면 예전 카드라도 쓴다
        if (card) cards.push(card);
        else if (fallback) cards.push({ user_id: fallback.user_id, summary: fallback.summary });
      });
    }
    return cards;
  } catch (e) {
    console.warn("[taste] 취향 카드 준비 실패 → 취향 짝짓기 건너뜀:", e instanceof Error ? e.message : e);
    return [];
  }
}

async function makeCard(userId: string, material: string): Promise<TasteCard | null> {
  const text = await askClaude({ system: CARD_SYSTEM, prompt: material, maxTokens: 2000 });
  const summary = text?.replace(/^["'「]|["'」]$/g, "").trim();
  return summary ? { user_id: userId, summary } : null;
}

/** 취향 짝짓기 재료: 사람마다 카드 + 좋아한 · 별로였던 작품 제목 */
export type TasteProfileInput = { user_id: string; summary: string; liked: string[]; disliked: string[] };

/** 같은 작품으로 못 묶인 사람들을 Claude가 짝짓는다. 카드가 없는 사람은 넘기지 않는다 (랜덤으로 간다).
 *  avoid: 묶으면 안 되는 쌍. 결과는 engine.ts에서 한 번 더 확인한다. 실패하면 빈 목록 */
export async function pickTastePairs(
  people: TasteProfileInput[],
  userIds: string[],
  avoid: [string, string][],
): Promise<TastePick[]> {
  const wanted = new Set(userIds);
  const ready = people.filter((p) => wanted.has(p.user_id));
  const out: TastePick[] = [];
  for (let i = 0; i < ready.length; i += PAIR_CHUNK) {
    const chunk = ready.slice(i, i + PAIR_CHUNK);
    if (chunk.length >= 2) out.push(...(await pickChunk(chunk, avoid)));
  }
  return out;
}

async function pickChunk(people: TasteProfileInput[], avoid: [string, string][]): Promise<TastePick[]> {
  // Claude에게는 id 대신 P1, P2 … 번호만 보여 준다
  const label = new Map(people.map((p, i) => [p.user_id, `P${i + 1}`]));
  const idOf = new Map(people.map((p, i) => [`P${i + 1}`, p.user_id]));
  const list = (titles: string[]) => (titles.length ? titles.map((t) => `「${t}」`).join(", ") : "없음");
  const avoidLines = avoid
    .filter(([a, b]) => label.has(a) && label.has(b))
    .map(([a, b]) => `- ${label.get(a)}, ${label.get(b)}`);

  const prompt = [
    "사람들:",
    ...people.map((p) =>
      [`${label.get(p.user_id)}`, `  취향: ${p.summary}`, `  좋아한 작품: ${list(p.liked)}`, `  별로였던 작품: ${list(p.disliked)}`].join("\n"),
    ),
    "",
    "묶으면 안 되는 쌍:",
    ...(avoidLines.length ? avoidLines : ["없음"]),
  ].join("\n");

  const text = await askClaude({ system: PAIR_SYSTEM, prompt, schema: PAIR_SCHEMA, maxTokens: 8000 });
  if (!text) return [];
  try {
    const parsed = JSON.parse(text) as { pairs?: { a: string; b: string; reason: string; summary: string }[] };
    return (parsed.pairs ?? []).flatMap((p) => {
      const [a, b] = [idOf.get(p.a), idOf.get(p.b)];
      if (!a || !b) return [];
      const summary = p.summary?.replace(/^["'「]|["'」]$/g, "").trim();
      return [{ user_a: a, user_b: b, reason: p.reason ?? "", summary: summary || null }];
    });
  } catch {
    console.warn("[taste] 짝짓기 JSON 해석 실패");
    return [];
  }
}
