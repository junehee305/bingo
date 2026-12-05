// 닉네임 자동 생성 · 검사 (담당: 하연). 서버(page.tsx)와 브라우저(StepNickname) 양쪽에서 쓴다.

const ADJECTIVES = [
  "밤새읽는", "주말마다", "조용히우는", "엔딩까지보는", "몰래웃는", "느긋한",
  "두번보는", "밑줄긋는", "팝콘든", "새벽감성", "다정한", "궁금한",
];
const ANIMALS = [
  "고양이", "강아지", "부엉이", "판다", "수달", "고래",
  "다람쥐", "펭귄", "여우", "토끼", "곰", "햄스터",
];

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 12;

function pick<T>(list: T[]) {
  return list[Math.floor(Math.random() * list.length)];
}

/** 꾸미는 말 + 동물 + 숫자 2자리 (예: 밤새읽는고양이42). 12자를 넘으면 다시 뽑는다 */
export function generateNickname(): string {
  for (;;) {
    const number = String(Math.floor(Math.random() * 90) + 10);
    const name = `${pick(ADJECTIVES)}${pick(ANIMALS)}${number}`;
    if (name.length <= NICKNAME_MAX) return name;
  }
}

/** 문제가 있으면 안내 문구, 괜찮으면 null */
export function nicknameProblem(nickname: string): string | null {
  const trimmed = nickname.trim();
  if (!trimmed) return "이름을 입력해 주세요";
  if (trimmed.length < NICKNAME_MIN) return `${NICKNAME_MIN}자 이상으로 지어 주세요`;
  if (trimmed.length > NICKNAME_MAX) return `${NICKNAME_MAX}자까지만 쓸 수 있어요`;
  return null;
}
