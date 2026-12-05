// AI 매칭 엔진 v1 (담당: 준희). DB를 모르는 순수 함수: 데이터를 받아서 "누구와 누구를 왜" 매칭할지 돌려준다.
// 단계: 후보 만들기 → 점수 매기기 → 고르기 (요약은 lib/match/summary.ts, 저장은 app/api/match/route.ts)
// 규칙을 바꾸고 싶으면 아래 SCORE · 함수만 고치면 된다. /api/match?dry=1 로 저장 없이 결과를 확인할 수 있다.
import type { Rating } from "@/lib/types";

export type RatingRow = { user_id: string; work_id: string; rating: Rating };
export type PostRow = { author_id: string; work_id: string | null };
export type MatchRow = { user_a: string; user_b: string };

export type MatchInput = {
  ratings: RatingRow[]; // 평가가 있는 user_works
  posts: PostRow[]; // 글을 쓴 작품 (가산점)
  recentMatches: MatchRow[]; // 최근 매칭된 쌍 (종류 무관) → 다시 짝짓지 않음
  matchedToday: string[]; // 오늘 이미 AI 매칭을 받은 사람 → 오늘은 제외
};

export type MatchPlan = {
  user_a: string;
  user_b: string;
  work_id: string; // 대표 작품 (점수가 가장 높은 작품)
  match_type: "different" | "common";
  rating_a: Rating;
  rating_b: Rating;
  score: number;
  reasons: string[]; // 점수 근거 (dry run 확인용)
};

/** 점수표. 서비스 목표가 "다른 관점"이라 different를 더 높게 준다 */
export const SCORE = {
  opposite: 3, // 5 vs 1: 완전히 다른 관점
  slightlyDifferent: 1.5, // 5 vs 3, 3 vs 1
  same: 1, // 같은 평가: 같은 관점
  bothPosted: 2, // 그 작품에 둘 다 글을 썼다 → 이야기할 거리가 많다
  perExtraSharedWork: 0.5, // 같이 본 작품이 하나 더 있을 때마다
};

/** 매칭 계산. 한 사람당 하루 1개, 점수 높은 쌍부터 확정한다 */
export function planMatches(input: MatchInput): MatchPlan[] {
  return selectPairs(scoreCandidates(input), input.matchedToday);
}

/** 1~2단계: 같은 작품을 평가한 두 사람 쌍을 모두 만들고 점수를 매긴다 */
export function scoreCandidates({ ratings, posts, recentMatches }: MatchInput): MatchPlan[] {
  const posted = new Set(posts.filter((p) => p.work_id).map((p) => `${p.author_id}|${p.work_id}`));
  const blocked = new Set(recentMatches.map((m) => pairKey(m.user_a, m.user_b)));

  // 작품별로 평가한 사람 모으기
  const byWork = new Map<string, RatingRow[]>();
  for (const r of ratings) {
    const list = byWork.get(r.work_id) ?? [];
    list.push(r);
    byWork.set(r.work_id, list);
  }

  // 쌍마다: 같이 본 작품들 중 가장 점수 높은 작품을 대표로
  const pairs = new Map<string, { best: MatchPlan; shared: number }>();
  for (const [workId, list] of byWork) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        if (a.user_id === b.user_id) continue;
        const key = pairKey(a.user_id, b.user_id);
        if (blocked.has(key)) continue;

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
  let type: MatchPlan["match_type"];

  if (diff === 4) {
    type = "different";
    score = SCORE.opposite;
    reasons.push(`평가 정반대 (${a.rating} vs ${b.rating}) +${SCORE.opposite}`);
  } else if (diff > 0) {
    type = "different";
    score = SCORE.slightlyDifferent;
    reasons.push(`평가 조금 다름 (${a.rating} vs ${b.rating}) +${SCORE.slightlyDifferent}`);
  } else {
    type = "common";
    score = SCORE.same;
    reasons.push(`평가 같음 (${a.rating}) +${SCORE.same}`);
  }

  if (posted.has(`${a.user_id}|${workId}`) && posted.has(`${b.user_id}|${workId}`)) {
    score += SCORE.bothPosted;
    reasons.push(`둘 다 이 작품에 글 씀 +${SCORE.bothPosted}`);
  }

  return {
    user_a: a.user_id,
    user_b: b.user_id,
    work_id: workId,
    match_type: type,
    rating_a: a.rating,
    rating_b: b.rating,
    score,
    reasons,
  };
}

/** 3단계: 점수 높은 순으로, 두 사람 다 오늘 아직 매칭이 없을 때만 확정 (한 사람당 하루 1개).
 *  점수가 같으면 매일 같은 사람끼리만 묶이지 않게 무작위로 섞는다. */
export function selectPairs(candidates: MatchPlan[], matchedToday: string[]): MatchPlan[] {
  const taken = new Set(matchedToday);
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

/** "다른 사람 찾기"(새로고침): 나와 같은 작품을 본 사람 중, 아직 AI 매칭된 적 없는 사람 1명을 점수 높은 순으로.
 *  하루 1개 제한은 적용하지 않는다 (테스트 · 직접 요청용). 돌려주는 plan은 user_a = 나. 없으면 null */
export function planNextForUser(
  input: Pick<MatchInput, "ratings" | "posts">,
  myId: string,
  excludePartnerIds: string[],
): MatchPlan | null {
  const exclude = new Set(excludePartnerIds);
  const mine = scoreCandidates({ ...input, recentMatches: [], matchedToday: [] })
    .filter((c) => c.user_a === myId || c.user_b === myId)
    .map((c) => (c.user_a === myId ? c : { ...c, user_a: c.user_b, user_b: c.user_a, rating_a: c.rating_b, rating_b: c.rating_a }))
    .filter((c) => !exclude.has(c.user_b));
  if (mine.length === 0) return null;

  const best = Math.max(...mine.map((c) => c.score));
  const top = mine.filter((c) => c.score === best);
  return top[Math.floor(Math.random() * top.length)];
}

/** 두 사람 순서와 상관없는 쌍 이름 */
export function pairKey(x: string, y: string) {
  return x < y ? `${x}|${y}` : `${y}|${x}`;
}
