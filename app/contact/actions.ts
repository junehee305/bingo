"use server";
// 문의 보내기 (담당: 남길). 로그인한 사람만, 24시간에 CONTACT_DAILY_LIMIT번까지.
// 문의 내용은 메일로만 보내고 DB에는 남기지 않는다. 횟수를 세려고 events에 contact_sent 한 줄만 남긴다.
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { sendContactMail } from "@/lib/notifications/contactMail";
import { CONTACT_DAILY_LIMIT, CONTACT_KIND_LABEL, CONTACT_KINDS, CONTACT_MAX, type ContactKind } from "./kinds";

type Result = { ok: true } | { ok: false; error: string };

const FAILED = "문의를 보내지 못했어요. 잠시 후 다시 시도해 주세요.";

export async function sendContact(kind: ContactKind, content: string): Promise<Result> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "로그인이 필요해요." };

  // 브라우저가 보낸 값은 믿지 않고 서버에서 다시 확인한다
  if (!CONTACT_KINDS.includes(kind)) return { ok: false, error: "문의 종류를 골라 주세요." };
  const text = typeof content === "string" ? content.trim() : "";
  if (!text) return { ok: false, error: "내용을 적어 주세요." };
  if (text.length > CONTACT_MAX) return { ok: false, error: `내용은 ${CONTACT_MAX.toLocaleString()}자까지 쓸 수 있어요.` };

  try {
    // events는 앱에서 읽을 수 없어서(조회 정책 없음) 서비스 키로 센다
    const admin = createAdminClient();
    // 먼저 한 줄 남기고 센다: 동시에 여러 번 보내도 한도를 넘지 않는다. 못 보냈으면 그 줄을 지운다
    const { data: log, error: logError } = await admin
      .from("events")
      .insert({ user_id: user.id, name: "contact_sent", properties: { kind } })
      .select("id")
      .single<{ id: number }>();
    if (logError) throw logError;

    try {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { count, error: countError } = await admin
        .from("events")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("name", "contact_sent")
        .gte("created_at", since);
      if (countError || count === null) throw countError ?? new Error("문의 횟수를 세지 못함");
      if (count > CONTACT_DAILY_LIMIT) {
        await admin.from("events").delete().eq("id", log.id);
        return { ok: false, error: `문의는 24시간에 ${CONTACT_DAILY_LIMIT}번까지 보낼 수 있어요. 나중에 다시 보내 주세요.` };
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("nickname")
        .eq("id", user.id)
        .maybeSingle<{ nickname: string | null }>();
      await sendContactMail({
        kind: CONTACT_KIND_LABEL[kind],
        content: text,
        userId: user.id,
        nickname: profile?.nickname ?? "이름 없음",
        email: user.email ?? null,
      });
    } catch (e) {
      await admin.from("events").delete().eq("id", log.id);
      throw e;
    }
  } catch (e) {
    console.error("[contact] 문의 메일 실패:", e);
    return { ok: false, error: FAILED };
  }
  return { ok: true };
}
