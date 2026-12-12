// 하루 1회 AI 매칭 실행 API (담당: 준희). 기능 명세: app/api/match/README.md
// GET /api/match          → 매칭을 계산해서 matches에 저장 (Vercel Cron이 매일 오후 6시 KST에 부름, vercel.json)
// GET /api/match?dry=1    → 저장하지 않고 결과만 보기 (알고리즘 실험용)
// 둘 다 헤더 Authorization: Bearer <CRON_SECRET> 가 있어야 한다. 없거나 다르면 401.
// (Vercel 환경 변수에 CRON_SECRET이 있으면 Vercel Cron이 이 헤더를 자동으로 붙여 준다)
//
// 로컬 실험 예시 (터미널, .env.local의 CRON_SECRET 사용):
//   curl -H "Authorization: Bearer $CRON_SECRET" "http://localhost:3000/api/match?dry=1"
// 실제 계산은 lib/match/daily.ts
// (하연 추가) 매칭이 끝나면 이어서 하루 1번 알림 메일을 보낸다 (lib/notifications/digest.ts).
//   따로 예약하면 Vercel 무료 요금제에서는 실행 시각이 1시간 안에서 들쭉날쭉해서 메일이 매칭보다 먼저 갈 수 있다.
//   매칭이 실패해도 메일은 보낸다 (댓글 · 새 글 알림은 있으니까). 메일이 실패해도 매칭 결과는 그대로.
import type { NextRequest } from "next/server";
import { runDailyMatching } from "@/lib/match/daily";
import { sendDailyDigest } from "@/lib/notifications/digest";
import { SITE_URL } from "@/lib/siteUrl";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ ok: false, error: "CRON_SECRET이 설정되지 않았어요" }, { status: 500 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const dry = request.nextUrl.searchParams.get("dry") === "1";

  let created = 0;
  let matchError: string | null = null;
  try {
    const result = await runDailyMatching({ dry });
    if (dry) return Response.json({ ok: true, dry: true, ...result });
    created = result.count;
  } catch (e) {
    console.error("[api/match]", e);
    matchError = e instanceof Error ? e.message : "매칭 실패";
  }

  // (하연 추가) 매칭 알림까지 생긴 뒤에 알림 메일 보내기
  let digest: Awaited<ReturnType<typeof sendDailyDigest>> | { error: string };
  try {
    digest = await sendDailyDigest(SITE_URL, { matchMail: true });
  } catch (e) {
    console.error("[api/match] 알림 메일", e);
    digest = { error: e instanceof Error ? e.message : "알림 메일 실패" };
  }

  if (matchError) return Response.json({ ok: false, error: matchError, digest }, { status: 500 });
  return Response.json({ ok: true, created, digest });
}
