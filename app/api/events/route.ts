// 행동 로그 저장 API (담당: 남길). 이벤트 목록 · 이유: lib/events.ts, 지표 계산: docs/METRICS.md
// POST /api/events  { name, properties, anon_id } → events 테이블에 로그인한 본인 이름(user_id)으로 한 줄 저장
// - (준희 12/28) 로그인 안 했으면 ANON_EVENTS(방문 · 로그인 팝업)만 받아서 user_id 없이 저장한다 (그 외 401)
//   로그인 안 한 사람은 DB 보안 규칙상 events에 넣을 수 없어서, 이 경우만 서비스 키(lib/supabase/admin.ts)로 넣는다
//   이 주소는 로그인 없이 열린다 (lib/publicPaths.ts)
// - anon_id: 브라우저마다 만든 임의 id (lib/events.ts getAnonId). uuid 모양일 때만 properties.anon_id로 남긴다
// - 목록에 없는 이벤트 이름은 400, 목록에 없는 칸은 버린다. 글자는 100자까지만 (아무 값이나 쌓이지 않게)
// - DB 보안 규칙: events는 본인 로그만 넣을 수 있고, 조회 정책이 없어 앱에서는 읽을 수 없다 (SQL Editor에서만 본다)
// 성공 204, 저장 실패 500 (화면은 응답을 기다리지 않거나 무시한다)
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ANON_EVENTS, EVENT_FIELDS, type EventName } from "@/lib/events";

const MAX_TEXT = 100;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  let body: { name?: unknown; properties?: unknown; anon_id?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "잘못된 요청이에요" }, { status: 400 });
  }
  if (!isEventName(body.name)) return Response.json({ error: "모르는 이벤트예요" }, { status: 400 });

  const properties: Record<string, string | number | boolean> = pickProperties(body.name, body.properties);
  const anonId = typeof body.anon_id === "string" && UUID.test(body.anon_id) ? body.anon_id.toLowerCase() : null;
  if (anonId) properties.anon_id = anonId;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  let error;
  if (userId) {
    ({ error } = await supabase.from("events").insert({ user_id: userId, name: body.name, properties }));
  } else {
    if (!ANON_EVENTS.includes(body.name) || !anonId) return Response.json({ error: "로그인이 필요해요" }, { status: 401 });
    ({ error } = await createAdminClient().from("events").insert({ user_id: null, name: body.name, properties }));
  }
  if (error) {
    console.warn("[events] 저장 실패:", error.message);
    return Response.json({ error: "저장하지 못했어요" }, { status: 500 });
  }
  return new Response(null, { status: 204 });
}
