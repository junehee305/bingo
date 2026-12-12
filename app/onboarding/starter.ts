// 온보딩 2단계 "다들 봤을 법한 작품" 불러오기 (담당: 준희) — 서버 전용 (page.tsx에서 부른다).
// 목록(lib/starterWorks.ts) 중 works에 아직 없는 작품은 저장하고, 화면에 쓸 Work(id 포함)를 묶음별로 돌려준다.
// 같은 작품이 이미 있으면(source + external_id) 그대로 쓴다 → 다른 사람이 검색으로 고른 같은 작품과 겹친다.
import type { SupabaseClient } from "@supabase/supabase-js";
import { STARTER_GROUPS, STARTER_WORKS } from "@/lib/starterWorks";
import type { Work } from "@/lib/types";

export type StarterItem = { work: Work; note?: string };
export type StarterGroup = { label: string; items: StarterItem[] };

/** 실패하면 빈 목록 → 2단계는 안내만 보이고 넘어갈 수 있다 */
export async function loadStarterGroups(supabase: SupabaseClient): Promise<StarterGroup[]> {
  const rows = STARTER_WORKS.map((w) => ({
    source: w.source,
    external_id: w.external_id,
    title: w.title,
    creator: w.creator,
    type: w.type,
    cover_url: w.cover_url,
  }));
  const { error: insertError } = await supabase
    .from("works")
    .upsert(rows, { onConflict: "source,external_id", ignoreDuplicates: true });
  if (insertError) console.error("[onboarding] 목록 작품 저장 실패:", insertError.message);

  const { data, error } = await supabase
    .from("works")
    .select("id, title, creator, type, cover_url, source, external_id")
    .in("external_id", STARTER_WORKS.map((w) => w.external_id));
  if (error) {
    console.error("[onboarding] 목록 작품 불러오기 실패:", error.message);
    return [];
  }
  const found = data as (Work & { source: string; external_id: string })[];

  return STARTER_GROUPS.map((g) => ({
    label: g.label,
    items: g.works.flatMap((s) => {
      const row = found.find((w) => w.source === s.source && w.external_id === s.external_id);
      if (!row) return [];
      const work: Work = { id: row.id, title: row.title, creator: row.creator, type: row.type, cover_url: row.cover_url };
      return [{ work, ...(s.note ? { note: s.note } : {}) }];
    }),
  })).filter((g) => g.items.length > 0);
}
