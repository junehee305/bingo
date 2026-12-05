// 매칭의 "오늘" 기준: 한국 시간(KST) 0시. 서버(Vercel)는 UTC로 돌아가서 따로 계산한다.
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 오늘(KST) 0시를 ISO 문자열(UTC)로 */
export function startOfTodayKST(now = Date.now()): string {
  const kstMidnight = Math.floor((now + KST_OFFSET_MS) / DAY_MS) * DAY_MS - KST_OFFSET_MS;
  return new Date(kstMidnight).toISOString();
}

/** n일 전 시각을 ISO 문자열로 */
export function daysAgo(n: number, now = Date.now()): string {
  return new Date(now - n * DAY_MS).toISOString();
}
