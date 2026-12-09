// 하루 1회 AI 매칭 실행 API (담당: 준희). 기능 명세: app/api/match/README.md
// GET /api/match          → 매칭을 계산해서 matches에 저장 (Vercel Cron이 매일 오후 6시 KST에 부름, vercel.json)
// GET /api/match?dry=1    → 저장하지 않고 결과만 보기 (알고리즘 실험용)
// 둘 다 헤더 Authorization: Bearer <CRON_SECRET> 가 있어야 한다. 없거나 다르면 401.
// (Vercel 환경 변수에 CRON_SECRET이 있으면 Vercel Cron이 이 헤더를 자동으로 붙여 준다)
//
// 로컬 실험 예시 (터미널, .env.local의 CRON_SECRET 사용):
//   curl -H "Authorization: Bearer $CRON_SECRET" "http://localhost:3000/api/match?dry=1"
// 실제 계산은 lib/match/daily.ts
import type { NextRequest } from "next/server";
import { runDailyMatching } from "@/lib/match/daily";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ ok: false, error: "CRON_SECRET이 설정되지 않았어요" }, { status: 500 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const dry = request.nextUrl.searchParams.get("dry") === "1";

  try {
    const result = await runDailyMatching({ dry });
    return Response.json(dry ? { ok: true, dry: true, ...result } : { ok: true, created: result.count });
  } catch (e) {
    console.error("[api/match]", e);
    return Response.json({ ok: false, error: e instanceof Error ? e.message : "매칭 실패" }, { status: 500 });
  }
}
