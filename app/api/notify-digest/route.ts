// 하루 1번 알림 메일 API (담당: 하연). 기능 명세: app/notifications/README.md
// 평소에는 매일 오후 6시 매칭(/api/match)이 끝난 뒤 이어서 메일을 보낸다. 이 주소는 그게 실패했을 때를 위한 예비다.
// GET /api/notify-digest        → 읽지 않은 알림을 사람별로 모아 메일 발송 (예비: Vercel Cron이 매일 오후 7시대 KST에 부름, vercel.json)
//                                  이미 메일로 보낸 알림은 다시 보내지 않아서, 매칭 뒤 메일이 잘 갔으면 보낼 게 없다
// GET /api/notify-digest?dry=1  → 보내지 않고 몇 명에게 갈지만 보기
// 둘 다 헤더 Authorization: Bearer <CRON_SECRET> 가 있어야 한다 (/api/match와 같은 방식). 없거나 다르면 401.
//
// 로컬 실험 예시 (터미널, .env.local의 CRON_SECRET 사용):
//   curl -H "Authorization: Bearer $CRON_SECRET" "http://localhost:3000/api/notify-digest?dry=1"
// 실제 발송은 lib/notifications/digest.ts
import type { NextRequest } from "next/server";
import { sendDailyDigest } from "@/lib/notifications/digest";
import { SITE_URL } from "@/lib/siteUrl";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ ok: false, error: "CRON_SECRET이 설정되지 않았어요" }, { status: 500 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const dry = request.nextUrl.searchParams.get("dry") === "1";

  try {
    // 메일 속 링크는 지금 이 사이트 주소로 (배포 사이트면 배포 주소, 로컬이면 localhost)
    const result = await sendDailyDigest(SITE_URL, { dry, matchMail: true });
    return Response.json({ ok: true, dry, ...result });
  } catch (e) {
    console.error("[api/notify-digest]", e);
    return Response.json({ ok: false, error: e instanceof Error ? e.message : "메일 발송 실패" }, { status: 500 });
  }
}
