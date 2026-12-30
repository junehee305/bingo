// 오늘의 질문 만들기 · 가져오기 (담당: 하연) — 서버 전용. 기능 명세: app/question/README.md
// - 질문은 한국 시간 날짜마다 하나 (daily_questions.question_date unique)
// - 예약 실행(Cron) 대신 "그날 처음 누군가 열 때" 만든다: Vercel 무료 Cron은 최대 1시간 늦게 돌 수 있어서 자정에 정확히 바뀌게
// - 만들 때 Claude(lib/claude.ts)에게 묻고, 실패하면 아래 예비 질문에서 고른다 (탭이 비지 않게)
// - 저장 · 오래된 질문 지우기는 서비스 키로 한다 (daily_questions에는 쓰기 정책이 없어서 사용자는 못 바꾼다)
// - 7일(오늘 포함)보다 오래된 질문은 새 질문을 만들 때 지운다 → 댓글 · 좋아요 · 알림도 같이 지워진다 (DB cascade)
import { askClaude } from "@/lib/claude";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SupabaseClient } from "@supabase/supabase-js";

export type DailyQuestion = { id: string; question_date: string; question: string };

/** 보관 기간 (오늘 포함) */
export const KEEP_DAYS = 7;
const QUESTION_MAX = 60; // 화면에서 두 줄 안에 들어가게 (DB는 100자까지)

const kstDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" });

/** 한국 시간 오늘 날짜 "2026-12-31" */
export function kstToday(now = new Date()): string {
  return kstDay.format(now);
}

/** 날짜 "2026-12-31"에서 n일 더한 날짜 (빼려면 음수) */
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 날짜를 숫자로 (예비 질문 · 관점을 날짜마다 다르게 고르는 데 씀) */
function dayNumber(date: string) {
  return Math.floor(new Date(`${date}T00:00:00Z`).getTime() / 86_400_000);
}

// ─────────────────────────────────────────────────────────────
// 질문 만들기 지시문
// "AI 느낌 안 나게 + 참신하게" (하연 요청): 정중한 "~나요?" 말투, 뻔한 질문 금지, 날마다 다른 관점 하나를 정해 준다
// ─────────────────────────────────────────────────────────────

/** 날마다 하나씩 돌아가며 주는 관점. 같은 관점이 연달아 나오지 않아서 질문이 덜 비슷해진다 */
const ANGLES = [
  "작품 속에 나온 물건 하나",
  "작품 속 음식이나 먹는 장면",
  "소리, 음악, 침묵",
  "주인공 말고 조연이나 스쳐 간 인물",
  "결말 그 뒤의 이야기",
  "제목이나 표지, 포스터",
  "작품 속 장소에 실제로 가 본다면",
  "보다가(읽다가) 멈췄던 순간",
  "다시 볼 때 달라 보인 것",
  "작품을 같이 본 사람이나 본 장소",
  "악역이나 미운 인물의 사정",
  "작품 속 날씨나 계절",
  "한 장면만 바꿀 수 있다면",
  "작품 속 직업이나 일하는 모습",
  "대사 한 줄이 생활에서 떠오른 순간",
  "어릴 때 본 작품을 지금 다시 본다면",
  "작품 속 인물에게 보내고 싶은 것",
  "첫 장면이나 첫 문장",
  "기대 없이 봤다가 걸린 작품",
  "남에게는 말하기 애매한 취향",
];

const SYSTEM = `너는 책, 영화, 드라마 감상 앱 "BINGO"의 커뮤니티 운영자야. 매일 앱 홈에 올릴 "오늘의 질문" 하나를 쓴다.
사람들은 이 질문에 댓글로 짧게 답한다. 답하고 싶어서 손이 근질거리는 질문이 좋은 질문이다.

## 말투
- 부드럽고 정중하게 묻는 말투. 반드시 "~나요?"로 끝낸다. (예: "~ 있나요?", "~ 했나요?", "~ 싶나요?")
- 반말, "~어요?"로 끝나는 말투, "~는?"처럼 끝을 자르는 말투는 쓰지 않는다.
- 사람이 직접 쓴 것처럼 자연스럽게. 딱딱한 설문지 문장, 교과서 문장, 방송 멘트 말투는 쓰지 않는다.
- 이모지, 느낌표, 따옴표, 영어, 괄호, 가운데점(·)을 쓰지 않는다.
- "여러분", "혹시", "어떻게 생각하시나요", "무엇인가요", "공유해 주세요", "~에 대해", "가장 인상 깊었던" 같은 표현은 쓰지 않는다.

## 내용
- 특정 작품 이름을 넣지 않는다. 책이든 영화든 드라마든 뭔가 본 사람이면 누구나 답할 수 있어야 한다.
- "인생 작품은?", "최애 캐릭터는?", "가장 감동적인 장면은?"처럼 어디서나 본 질문은 금지. 한 번도 못 받아 본 각도에서 묻는다.
- 구체적인 상황을 하나 콕 집어서 묻는다. 추상적인 질문보다 기억 하나를 꺼내게 만드는 질문.
- 결말이나 반전을 꼭 말해야만 답할 수 있는 질문은 피한다.
- ${QUESTION_MAX}자 안쪽, 한 문장.

## 좋은 예 (이 질문들을 그대로 쓰지는 말 것)
- 작품을 보다가 따라 먹고 싶어진 음식이 있나요?
- 주인공보다 그 옆 사람이 더 궁금했던 작품이 있나요?
- 결말 이후에 그 인물이 어떻게 살고 있을지 상상해 본 적 있나요?

## 나쁜 예
- 여러분의 인생 작품은 무엇인가요? (뻔함, 설문 말투)
- 최근 감상한 작품에 대해 자유롭게 이야기해 주세요! (질문이 아님, 느낌표)
- 밤새 본 작품 있어요? ("~나요?"로 안 끝남)`;

const SCHEMA = {
  type: "object",
  properties: { question: { type: "string", description: "오늘의 질문 한 문장" } },
  required: ["question"],
  additionalProperties: false,
};

/** 미리 써 둔 예비 질문 (Claude가 실패했을 때). 위 지시문과 같은 기준으로 썼다 */
const FALLBACK_QUESTIONS = [
  "작품을 보다가 따라 먹고 싶어진 음식이 있나요?",
  "주인공보다 그 옆 사람이 더 궁금했던 작품이 있나요?",
  "결말 이후에 그 인물이 어떻게 살고 있을지 상상해 본 적 있나요?",
  "제목만 보고 완전히 다른 내용일 줄 알았던 작품이 있나요?",
  "밤에 보다가 결국 잠을 못 잔 작품이 있나요?",
  "작품 속 집 중에 하루만 살아 보고 싶은 곳이 있나요?",
  "같이 본 사람 때문에 더 기억에 남는 작품이 있나요?",
  "보고 나서 괜히 밖을 걷고 싶어졌던 작품이 있나요?",
  "악역인데 이상하게 편들고 싶었던 인물이 있나요?",
  "어릴 때는 몰랐는데 다시 보니 다르게 보인 장면이 있나요?",
  "작품 속 대사가 생활 속에서 갑자기 떠오른 적이 있나요?",
  "중간에 멈췄다가 몇 달 뒤에 다시 이어 본 작품이 있나요?",
  "작품 속 인물에게 편지 한 줄을 보낼 수 있다면 누구에게 보내고 싶나요?",
  "표지나 포스터에 끌려서 봤다가 성공한 작품이 있나요?",
];

/** 화면에 올려도 되는 질문인지 (길이 · 금지 표현 · 최근 질문과 같음) */
function isUsable(question: string, recent: string[]) {
  if (question.length < 5 || question.length > QUESTION_MAX) return false;
  if (/[!"'“”‘’()]|여러분|무엇인가요|생각하시나요|공유해/.test(question)) return false;
  if (/\p{Extended_Pictographic}/u.test(question)) return false; // 이모지
  if (!question.endsWith("나요?")) return false; // 말투: "~나요?"로 끝나야 한다 (하연 12/31)
  const plain = (s: string) => s.replace(/\s/g, "");
  return !recent.some((r) => plain(r) === plain(question));
}

/** Claude에게 오늘 질문을 받는다. 실패하거나 기준에 안 맞으면 null */
async function generateQuestion(today: string, recent: string[]): Promise<string | null> {
  const angle = ANGLES[dayNumber(today) % ANGLES.length];
  const prompt = [
    `오늘 날짜: ${today}`,
    `오늘 질문은 이 관점에서 출발해 줘 (단어를 그대로 넣을 필요는 없어): ${angle}`,
    recent.length > 0 ? `최근에 올린 질문 (겹치거나 비슷하면 안 됨):\n${recent.map((q) => `- ${q}`).join("\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const text = await askClaude({ system: SYSTEM, prompt, maxTokens: 300, schema: SCHEMA });
  if (!text) return null;
  try {
    const question = String((JSON.parse(text) as { question?: unknown }).question ?? "").trim();
    return isUsable(question, recent) ? question : null;
  } catch {
    return null;
  }
}

/** 예비 질문 중 최근에 안 쓴 것을 날짜로 하나 고른다 */
function fallbackQuestion(today: string, recent: string[]): string {
  const start = dayNumber(today) % FALLBACK_QUESTIONS.length;
  for (let i = 0; i < FALLBACK_QUESTIONS.length; i++) {
    const q = FALLBACK_QUESTIONS[(start + i) % FALLBACK_QUESTIONS.length];
    if (!recent.includes(q)) return q;
  }
  return FALLBACK_QUESTIONS[start];
}

const COLUMNS = "id, question_date, question";

/** 같은 서버에서 동시에 여러 사람이 열어도 Claude는 한 번만 부르게 (날짜별 진행 중인 작업) */
const creating = new Map<string, Promise<DailyQuestion | null>>();

/** 오늘 질문을 만들어 저장하고, 7일 지난 질문을 지운다 */
async function createTodayQuestion(today: string): Promise<DailyQuestion | null> {
  const admin = createAdminClient();
  const { data: recentRows } = await admin
    .from("daily_questions")
    .select("question")
    .order("question_date", { ascending: false })
    .limit(KEEP_DAYS * 2)
    .overrideTypes<{ question: string }[], { merge: false }>();
  const recent = (recentRows ?? []).map((r) => r.question);

  const question = (await generateQuestion(today, recent)) ?? fallbackQuestion(today, recent);

  // 다른 서버가 먼저 만들었으면 그걸 그대로 둔다 (같은 날짜는 한 줄만)
  const { error } = await admin
    .from("daily_questions")
    .upsert({ question_date: today, question }, { onConflict: "question_date", ignoreDuplicates: true });
  if (error) {
    console.error("[daily-question] 저장 실패:", error.message);
    return null;
  }
  await admin.from("daily_questions").delete().lt("question_date", addDays(today, -(KEEP_DAYS - 1)));

  const { data } = await admin.from("daily_questions").select(COLUMNS).eq("question_date", today).maybeSingle<DailyQuestion>();
  return data;
}

/** 오늘 질문. 아직 없으면 지금 만든다. 만들지 못하면 null (화면에서 안내 문구) */
export async function getTodayQuestion(supabase: SupabaseClient): Promise<DailyQuestion | null> {
  const today = kstToday();
  const { data } = await supabase.from("daily_questions").select(COLUMNS).eq("question_date", today).maybeSingle<DailyQuestion>();
  if (data) return data;

  let job = creating.get(today);
  if (!job) {
    job = createTodayQuestion(today)
      .catch((e: unknown) => {
        console.error("[daily-question]", e instanceof Error ? e.message : e);
        return null;
      })
      .finally(() => creating.delete(today));
    creating.set(today, job);
  }
  return job;
}
