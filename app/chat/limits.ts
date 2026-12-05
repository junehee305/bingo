// 채팅 글자 수 제한 (DB의 check 조건과 같게 유지: supabase/schema.sql messages.content)
export const MESSAGE_MAX = 2000;

// 대화방을 열 때 불러오는 최근 메시지 수
export const MESSAGE_LIMIT = 50;
