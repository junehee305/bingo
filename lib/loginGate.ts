// 로그인이 필요한 행동 직전에 확인하기 (담당: 준희, 12/28). 브라우저 화면에서 쓴다.
// 홈 피드 · 게시판 · 글 상세는 로그인 없이 보이므로, 좋아요 · 댓글 · 즐겨찾기 같은 버튼을 누를 때 여기서 확인한다.
// - 로그인 안 함 → 로그인 팝업(components/LoginSheet.tsx) → 구글 로그인 → (닉네임 안 정했으면 온보딩) → 지금 화면으로 돌아온다
// - 로그인은 했는데 온보딩(닉네임)을 안 끝냄 → /onboarding?next=지금 화면
// 화면 이동(링크)으로 가는 곳(새 글 쓰기, 프로필 등)은 LoginSheet가 링크 누름을 가로채서 같은 팝업을 띄운다.
// (주소를 직접 쳐서 들어오면 proxy가 /login 화면으로 보낸다)
import { createClient } from "@/lib/supabase/client";
import { loginPath, onboardingPath, safeNextPath } from "@/lib/nextPath";

/** 로그인 팝업을 여는 신호 이름 (LoginSheet가 듣는다) */
export const LOGIN_EVENT = "bingo:login";

/** 로그인 팝업 열기. next: 로그인 후 돌아올 화면.
 *  카톡 안에서는 구글 로그인이 막혀서, 기본 브라우저로 다시 여는 안내가 있는 로그인 화면으로 보낸다 */
export function openLogin(next: string | null) {
  if (/KAKAOTALK/i.test(navigator.userAgent)) {
    window.location.assign(loginPath(next));
    return;
  }
  window.dispatchEvent(new CustomEvent(LOGIN_EVENT, { detail: { next } }));
}

/** 온보딩을 끝낸 것으로 확인한 계정 id (같은 계정이면 다시 묻지 않는다) */
let onboardedUserId: string | null = null;

/** 행동해도 되면 true. 아니면 로그인 · 온보딩 화면으로 보내고 false (부른 쪽은 그냥 멈추면 된다) */
export async function ensureMember(): Promise<boolean> {
  const here = safeNextPath(window.location.pathname + window.location.search);
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) {
    openLogin(here);
    return false;
  }
  if (onboardedUserId === session.user.id) return true;

  const { data, error } = await supabase.from("profiles").select("onboarded").eq("id", session.user.id).maybeSingle();
  if (error) return true; // 확인을 못 하면 막지 않는다 (저장은 서버 · DB 보안 규칙이 한 번 더 확인)
  if (!data?.onboarded) {
    window.location.assign(onboardingPath(here));
    return false;
  }
  onboardedUserId = session.user.id;
  return true;
}
