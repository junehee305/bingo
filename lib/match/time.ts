// 매칭의 "하루" 기준: 한국 시간(KST) 오후 6시에 새 매칭이 도착한다.
// 그래서 "오늘의 매칭" = 가장 최근 오후 6시 이후에 만든 매칭. 서버(Vercel)는 UTC로 돌아가서 따로 계산한다.
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** 매칭이 도착하는 시각 (KST 몇 시). vercel.json의 cron 시각(UTC 9시 = KST 18시)과 같이 바꾼다 */
export const MATCH_HOUR_KST = 18;

/** 가장 최근 오후 6시(KST)를 ISO 문자열(UTC)로. 지금이 오후 6시 전이면 어제 오후 6시 */
export function startOfMatchDayKST(now = Date.now()): string {
  const kst = now + KST_OFFSET_MS;
  let start = Math.floor(kst / DAY_MS) * DAY_MS + MATCH_HOUR_KST * 60 * 60 * 1000;
  if (kst < start) start -= DAY_MS;
  return new Date(start - KST_OFFSET_MS).toISOString();
}

/** n일 전 시각을 ISO 문자열로 */
export function daysAgo(n: number, now = Date.now()): string {
  return new Date(now - n * DAY_MS).toISOString();
}

export { DAY_MS };
