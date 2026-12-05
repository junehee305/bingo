// Claude API 연결 (담당: 준희) — 서버 전용. app/api · Server Action · lib/match 에서만 import한다.
// 키: .env.local / Vercel 환경 변수의 ANTHROPIC_API_KEY (실패하면 ANTHROPIC_API_KEY_BACKUP으로 한 번 더).
// 실패하면 null을 돌려준다 → 부르는 쪽에서 템플릿 문장 등으로 대신한다. (앱이 멈추지 않게)
import Anthropic from "@anthropic-ai/sdk";

if (typeof window !== "undefined") throw new Error("lib/claude.ts는 서버에서만 쓸 수 있어요");

const MODEL = "claude-opus-5-5";

export type AskOptions = {
  system: string;
  prompt: string;
  maxTokens?: number;
  /** JSON 스키마를 주면 그 모양의 JSON 문자열로 답한다 (구조화 출력) */
  schema?: Record<string, unknown>;
};

/** Claude에게 한 번 묻고 답 문장(또는 JSON 문자열)을 돌려준다. 실패 · 거절이면 null */
export async function askClaude({ system, prompt, maxTokens = 2000, schema }: AskOptions): Promise<string | null> {
  const keys = [process.env.ANTHROPIC_API_KEY, process.env.ANTHROPIC_API_KEY_BACKUP].filter((k): k is string => !!k);
  if (keys.length === 0) {
    console.warn("[claude] ANTHROPIC_API_KEY가 없어서 Claude를 건너뛰어요");
    return null;
  }

  for (const [i, apiKey] of keys.entries()) {
    const client = new Anthropic({ apiKey, maxRetries: 1, timeout: 30_000 });
    try {
      const response = await client.beta.messages.create({
        model: MODEL,
        max_tokens: maxTokens,
        // 안전 분류기가 거절하면 서버가 알아서 다른 모델로 이어서 답한다
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: {
          effort: "low", // 짧은 문장용: 빠르고 저렴하게
          ...(schema ? { format: { type: "json_schema" as const, schema } } : {}),
        },
        system,
        messages: [{ role: "user", content: prompt }],
      });
      if (response.stop_reason === "refusal") {
        console.warn("[claude] 답변 거절:", response.stop_details?.category ?? "unknown");
        return null;
      }
      const text = response.content
        .map((block) => (block.type === "text" ? block.text : ""))
        .join("")
        .trim();
      return text || null;
    } catch (error) {
      const label = i === 0 ? "기본 키" : "백업 키";
      if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
        console.error(`[claude] ${label} 인증 실패 (키 확인 필요)`);
      } else if (error instanceof Anthropic.RateLimitError) {
        console.error(`[claude] ${label} 사용량 한도 초과`);
      } else if (error instanceof Anthropic.APIError) {
        console.error(`[claude] ${label} API 오류 ${error.status}:`, error.message);
      } else {
        console.error(`[claude] ${label} 연결 실패:`, error instanceof Error ? error.message : error);
      }
      // 다음 키(백업)로 한 번 더 시도
    }
  }
  return null;
}
