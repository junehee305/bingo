import type { Match } from "@/lib/types";

/** 매칭 종류 이름. 관리자 화면에서만 보여 준다 (일반 화면에는 종류를 숨긴다) */
export const TYPE_LABEL: Record<Match["match_type"], string> = {
  common: "같은 평가",
  different: "다른 평가",
  taste: "비슷한 취향",
  random: "랜덤",
  direct: "프로필에서 대화",
};
