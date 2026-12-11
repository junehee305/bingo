// 하루 1번 알림 메일 API (담당: 하연). 기능 명세: app/notifications/README.md
// GET /api/notify-digest        → 읽지 않은 알림을 사람별로 모아 메일 발송 (Vercel Cron이 매일 오후 6시 5분 KST에 부름, vercel.json)
// GET /api/notify-digest?dry=1  → 보내지 않고 몇 명에게 갈지만 보기
// 둘 다 헤더 Authorization: Bearer <CRON_SECRET> 가 있어야 한다 (/api/match와 같은 방식). 없거나 다르면 401.
//
// 로컬 실험 예시 (터미널, .env.local의 CRON_SECRET 사용):
//   curl -H "Authorization: Bearer $CRON_SECRET" "http://localhost:3000/api/notify-digest?dry=1"
// 실제 발송은 lib/notifications/digest.ts
import type { NextRequest } from "next/server";
import { sendDailyDigest } from "@/lib/notifications/digest";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ ok: false, error: "CRON_SECRET이 설정되지 않았어요" }, { status: 500 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const dry = request.nextUrl.searchParams.get("dry") === "1";

  try {
    // 메일 속 링크는 지금 이 사이트 주소로 (배포 사이트면 배포 주소, 로컬이면 localhost)
    const result = await sendDailyDigest(request.nextUrl.origin, { dry });
    return Response.json({ ok: true, dry, ...result });
  } catch (e) {
    console.error("[api/notify-digest]", e);
    return Response.json({ ok: false, error: e instanceof Error ? e.message : "메일 발송 실패" }, { status: 500 });
  }
}
