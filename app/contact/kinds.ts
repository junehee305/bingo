// 문의하기 공통 값 (담당: 남길). 화면(ContactForm)과 서버(actions)가 같이 쓴다.

/** 문의 종류. 왼쪽 값은 로그(events contact_sent의 kind)에 남으므로 바꾸지 않는다. 오른쪽 이름은 바꿔도 된다 */
export const CONTACT_KIND_LABEL = {
  question: "문의",
  problem: "불편/오류",
  suggestion: "제안",
} as const;
export type ContactKind = keyof typeof CONTACT_KIND_LABEL;
export const CONTACT_KINDS = Object.keys(CONTACT_KIND_LABEL) as ContactKind[];

/** 문의 내용 최대 글자 수 */
export const CONTACT_MAX = 2000;
/** 한 사람이 24시간 동안 보낼 수 있는 문의 수 */
export const CONTACT_DAILY_LIMIT = 5;
