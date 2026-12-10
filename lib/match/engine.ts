// AI 매칭 엔진 v2 (담당: 준희). DB를 모르는 순수 함수: 데이터를 받아서 "누구와 누구를 왜" 매칭할지 돌려준다.
// 매일 오후 6시(KST)에 전체 사용자를 한 번에 짝짓는다 (서로 추천: A에게 B가 뜨면 B에게도 A가 뜬다).
// 순서: 같은 작품을 본 사람(같은 평가 우선) → 취향 태그가 겹치는 사람 → 그래도 없으면 랜덤
// 화면에는 매칭 종류를 보여 주지 않고, AI가 대화거리만 던져 준다 (lib/match/summary.ts). 종류는 나중에 반응 분석용으로 저장만 한다.
// 규칙을 바꾸고 싶으면 아래 SCORE · 함수만 고치면 된다. /api/match?dry=1 로 저장 없이 결과를 확인할 수 있다.
import type { Rating } from "@/lib/types";

export type RatingRow = { user_id: string; work_id: string; rating: Rating };
export type PostRow = { author_id: string; work_id: string | null };
export type MatchRow = { user_a: string; user_b: string };

/** AI가 정리한 취향 카드 (taste_profiles). 태그는 lib/match/taste.ts의 TASTE_TAGS 중에서 고른다 */
export type TasteCard = { user_id: string; tags: string[]; summary: string | null };

export type MatchType = "common" | "different" | "taste" | "random";

export type DailyInput = {
  /** 매칭할 사람 묶음, 앞에서부터 처리. [최근 5일 안에 접속한 사람, 그 외] → 묶음 안에서만 짝짓는다 */
  pools: string[][];
  ratings: RatingRow[]; // 평가가 있는 user_works
  posts: PostRow[]; // 글을 쓴 작품 (가산점)
  tasteCards: TasteCard[]; // 취향 카드
  recentMatches: MatchRow[]; // 최근 7일 안에 매칭된 쌍 → 다른 상대가 아무도 없을 때만 다시 짝짓는다
  blockedPairs?: MatchRow[]; // (남길 추가) 한쪽이 다른 쪽을 차단 중인 쌍 → 절대 짝짓지 않는다 (user_blocks)
};

export type MatchPlan = {
  user_a: string;
  user_b: string;
  work_id: string | null; // 대표 작품 (점수가 가장 높은 작품). 취향 · 랜덤 매칭이면 null
  match_type: MatchType;
  rating_a: Rating | null;
  rating_b: Rating | null;
  score: number;
  reasons: string[]; // 점수 근거 (dry run 확인용)
  shared_tags?: string[]; // 취향: 겹치는 취향 태그
  extra?: boolean; // 사람 수가 홀수라 남은 한 명을 위해 만든 두 번째 매칭
};

/** 점수표. 지금은 "비슷한 사람"을 먼저 잇는다 (다른 관점은 작품별 게시판에서 볼 수 있으니까).
 *  작품 > 취향 > 랜덤 순서가 항상 지켜지도록 구간을 나눴다: 작품 1.5~ / 취향 0.5~0.9 / 랜덤 0.1 / 최근 매칭 0 */
export const SCORE = {
  same: 3, // 같은 작품, 같은 평가
  slightlyDifferent: 2, // 5 vs 3, 3 vs 1
  opposite: 1.5, // 5 vs 1: 평가 정반대
  bothPosted: 1, // 그 작품에 둘 다 글을 썼다 → 이야기할 거리가 많다
  perExtraSharedWork: 0.5, // 같이 본 작품이 하나 더 있을 때마다
  tasteBase: 0.3, // 취향: 겹치는 태그가 1개 이상일 때만
  perSharedTag: 0.2,
  tasteMax: 0.9,
  random: 0.1, // 겹치는 게 없는 두 사람
  recent: 0, // 최근 7일 안에 매칭된 쌍 (다른 방법이 없을 때만)
};

/** 하루 매칭 계산. 묶음(pools)마다 점수 높은 쌍부터 확정하고, 한 사람당 1개.
 *  사람 수가 홀수라 한 명이 남으면 그 사람은 이미 짝이 있는 사람과 한 번 더 묶는다 (그 상대는 오늘 2명).
 *  묶음에 혼자뿐이면 다음 묶음으로 넘겨서 거기서 짝을 찾는다. */
export function planDaily(input: DailyInput): MatchPlan[] {
  const all = scoreAllPairs(input);
  const out: MatchPlan[] = [];
  let carry: string[] = [];

  for (const pool of input.pools) {
    const members = [...new Set([...carry, ...pool])];
    carry = [];
    if (members.length === 0) continue;
    const inPool = new Set(members);
    const candidates = all.filter((c) => inPool.has(c.user_a) && inPool.has(c.user_b));

    const chosen = selectPairs(candidates);
    out.push(...chosen);

    const paired = new Set(chosen.flatMap((c) => [c.user_a, c.user_b]));
    const left = members.filter((id) => !paired.has(id));
    // 남은 사람은 보통 0 · 1명. 차단한 쌍끼리 남으면 여러 명일 수 있다 (남길 추가) → 각자 한 번 더 묶는다
    for (const id of left) {
      const extra = members.length >= 2 ? extraFor(id, candidates) : null;
      if (extra) out.push(extra);
      else carry.push(id);
    }
  }

  // 마지막까지 혼자 남았으면 전체에서 가장 잘 맞는 사람과 한 번 더 (차단 때문에 후보가 없으면 오늘은 매칭 없음)
  if (input.pools.flat().length >= 2) {
    for (const id of carry) {
      const extra = extraFor(id, all);
      if (extra) out.push(extra);
    }
  }
  return out;
}

/** 모든 두 사람 쌍의 점수. 같은 작품 > 취향 > 랜덤, 최근 매칭된 쌍은 0점 랜덤으로만 남긴다 */
export function scoreAllPairs(input: DailyInput): MatchPlan[] {
  const people = [...new Set(input.pools.flat())];
  const blocked = new Set(input.recentMatches.map((m) => pairKey(m.user_a, m.user_b)));
  const never = new Set((input.blockedPairs ?? []).map((m) => pairKey(m.user_a, m.user_b)));
  const work = new Map(scoreWorkPairs(input).map((c) => [pairKey(c.user_a, c.user_b), c]));
  const cards = new Map(input.tasteCards.map((c) => [c.user_id, c]));

  const out: MatchPlan[] = [];
  for (let i = 0; i < people.length; i++) {
    for (let j = i + 1; j < people.length; j++) {
      const [a, b] = [people[i], people[j]];
      const key = pairKey(a, b);
      if (never.has(key)) continue; // 차단한 쌍은 후보에서 아예 뺀다
      if (blocked.has(key)) {
        out.push(randomPlan(a, b, SCORE.recent, "최근 7일 안에 매칭된 쌍 (다른 상대가 없을 때만)"));
        continue;
      }
      out.push(work.get(key) ?? tastePlan(a, b, cards.get(a), cards.get(b)) ?? randomPlan(a, b, SCORE.random, "겹치는 작품 · 취향 없음"));
    }
  }
  return out;
}

/** 같은 작품을 평가한 두 사람 쌍과 점수 (같이 본 작품이 여러 개면 가장 점수 높은 작품이 대표) */
export function scoreWorkPairs({ ratings, posts }: Pick<DailyInput, "ratings" | "posts">): MatchPlan[] {
  const posted = new Set(posts.filter((p) => p.work_id).map((p) => `${p.author_id}|${p.work_id}`));

  const byWork = new Map<string, RatingRow[]>();
  for (const r of ratings) {
    const list = byWork.get(r.work_id) ?? [];
    list.push(r);
    byWork.set(r.work_id, list);
  }

  const pairs = new Map<string, { best: MatchPlan; shared: number }>();
  for (const [workId, list] of byWork) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const [a, b] = [list[i], list[j]];
        if (a.user_id === b.user_id) continue;
        const key = pairKey(a.user_id, b.user_id);
        const plan = scoreWork(workId, a, b, posted);
        const prev = pairs.get(key);
        if (!prev) pairs.set(key, { best: plan, shared: 1 });
        else pairs.set(key, { best: plan.score > prev.best.score ? plan : prev.best, shared: prev.shared + 1 });
      }
    }
  }

  return [...pairs.values()].map(({ best, shared }) => {
    if (shared < 2) return best;
    const bonus = (shared - 1) * SCORE.perExtraSharedWork;
    return { ...best, score: best.score + bonus, reasons: [...best.reasons, `같이 본 작품 ${shared}개 +${bonus}`] };
  });
}

/** 한 작품에 대한 두 사람의 점수 */
function scoreWork(workId: string, a: RatingRow, b: RatingRow, posted: Set<string>): MatchPlan {
  const diff = Math.abs(a.rating - b.rating);
  const reasons: string[] = [];
  let score: number;
  let type: MatchType;

  if (diff === 0) {
    type = "common";
    score = SCORE.same;
    reasons.push(`평가 같음 (${a.rating}) +${SCORE.same}`);
  } else if (diff === 4) {
    type = "different";
    score = SCORE.opposite;
    reasons.push(`평가 정반대 (${a.rating} vs ${b.rating}) +${SCORE.opposite}`);
  } else {
    type = "different";
    score = SCORE.slightlyDifferent;
    reasons.push(`평가 조금 다름 (${a.rating} vs ${b.rating}) +${SCORE.slightlyDifferent}`);
  }

  if (posted.has(`${a.user_id}|${workId}`) && posted.has(`${b.user_id}|${workId}`)) {
    score += SCORE.bothPosted;
    reasons.push(`둘 다 이 작품에 글 씀 +${SCORE.bothPosted}`);
  }

  return { user_a: a.user_id, user_b: b.user_id, work_id: workId, match_type: type, rating_a: a.rating, rating_b: b.rating, score, reasons };
}

/** 취향 카드가 둘 다 있고 겹치는 태그가 1개 이상이면 취향 매칭, 아니면 null */
function tastePlan(a: string, b: string, cardA?: TasteCard, cardB?: TasteCard): MatchPlan | null {
  if (!cardA || !cardB) return null;
  const bTags = new Set(cardB.tags);
  const shared = cardA.tags.filter((t) => bTags.has(t));
  if (shared.length === 0) return null;
  const score = Math.min(SCORE.tasteMax, SCORE.tasteBase + shared.length * SCORE.perSharedTag);
  return {
    user_a: a,
    user_b: b,
    work_id: null,
    match_type: "taste",
    rating_a: null,
    rating_b: null,
    score: Math.round(score * 10) / 10,
    reasons: [`공통 태그: ${shared.join(", ")}`],
    shared_tags: shared,
  };
}

function randomPlan(a: string, b: string, score: number, reason: string): MatchPlan {
  return { user_a: a, user_b: b, work_id: null, match_type: "random", rating_a: null, rating_b: null, score, reasons: [reason] };
}

/** 점수 높은 순으로, 두 사람 다 아직 짝이 없을 때만 확정 (한 사람당 1개).
 *  점수가 같으면 매일 같은 사람끼리만 묶이지 않게 무작위로 섞는다. */
export function selectPairs(candidates: MatchPlan[]): MatchPlan[] {
  const taken = new Set<string>();
  const shuffled = [...candidates].sort(() => Math.random() - 0.5);
  shuffled.sort((x, y) => y.score - x.score);

  const chosen: MatchPlan[] = [];
  for (const c of shuffled) {
    if (taken.has(c.user_a) || taken.has(c.user_b)) continue;
    chosen.push(c);
    taken.add(c.user_a);
    taken.add(c.user_b);
  }
  return chosen;
}

/** 혼자 남은 사람의 두 번째 매칭: 그 사람이 들어간 후보 중 점수가 가장 높은 것.
 *  후보가 없으면 null (차단 때문에 짝지을 사람이 아무도 없을 때) */
function extraFor(userId: string, candidates: MatchPlan[]): MatchPlan | null {
  const mine = candidates.filter((c) => c.user_a === userId || c.user_b === userId);
  if (mine.length === 0) return null;
  const best = Math.max(...mine.map((c) => c.score));
  const top = mine.filter((c) => c.score === best);
  const pick = top[Math.floor(Math.random() * top.length)];
  return { ...pick, extra: true, reasons: [...pick.reasons, "사람 수가 홀수라 추가 매칭"] };
}

/** 두 사람 순서와 상관없는 쌍 이름 */
export function pairKey(x: string, y: string) {
  return x < y ? `${x}|${y}` : `${y}|${x}`;
}
