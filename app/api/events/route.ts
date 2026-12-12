// 행동 로그 저장 API (담당: 남길). 이벤트 목록 · 이유: lib/events.ts, 지표 계산: docs/METRICS.md
// POST /api/events  { name, properties } → events 테이블에 로그인한 본인 이름(user_id)으로 한 줄 저장
// - 로그인 안 했으면 proxy가 먼저 401로 막는다 (lib/supabase/proxy.ts)
// - 목록에 없는 이벤트 이름은 400, 목록에 없는 칸은 버린다. 글자는 100자까지만 (아무 값이나 쌓이지 않게)
// - DB 보안 규칙: events는 본인 로그만 넣을 수 있고, 조회 정책이 없어 앱에서는 읽을 수 없다 (SQL Editor에서만 본다)
// 성공 204, 저장 실패 500 (화면은 응답을 기다리지 않거나 무시한다)
import { createClient } from "@/lib/supabase/server";
import { EVENT_FIELDS, type EventName } from "@/lib/events";

const MAX_TEXT = 100;

function isEventName(name: unknown): name is EventName {
  return typeof name === "string" && Object.hasOwn(EVENT_FIELDS, name);
}

/** 목록에 있는 칸만, 글자 · 숫자 · 참거짓 값만 남긴다 */
function pickProperties(name: EventName, raw: unknown): Record<string, string | number | boolean> {
  const props: Record<string, string | number | boolean> = {};
  if (!raw || typeof raw !== "object") return props;
  for (const key of EVENT_FIELDS[name] as string[]) {
    const value = (raw as Record<string, unknown>)[key];
    if (typeof value === "string") props[key] = value.slice(0, MAX_TEXT);
    else if (typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value))) props[key] = value;
  }
  return props;
}

export async function POST(request: Request) {
  let body: { name?: unknown; properties?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "잘못된 요청이에요" }, { status: 400 });
  }
  if (!isEventName(body.name)) return Response.json({ error: "모르는 이벤트예요" }, { status: 400 });

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return Response.json({ error: "로그인이 필요해요" }, { status: 401 });

  const { error } = await supabase
    .from("events")
    .insert({ user_id: userId, name: body.name, properties: pickProperties(body.name, body.properties) });
  if (error) {
    console.warn("[events] 저장 실패:", error.message);
    return Response.json({ error: "저장하지 못했어요" }, { status: 500 });
  }
  return new Response(null, { status: 204 });
}
