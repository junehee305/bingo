// BINGO 로고 (남길 추가). 마지막 O를 노란 동그라미로 그린다. 크기는 글씨 크기를 따라간다.
// 사용: <h1 className="text-xl"><Logo /></h1>
export default function Logo() {
  return (
    <span className="inline-flex items-center gap-px font-extrabold tracking-tight">
      {/* 화면 읽기 프로그램은 한 단어로 읽게 */}
      <span className="sr-only">BINGO</span>
      <span aria-hidden>BING</span>
      <span
        aria-hidden
        className="inline-flex h-[1.1em] w-[1.1em] items-center justify-center rounded-full bg-brand text-brand-foreground"
      >
        <span className="text-[0.7em] leading-none tracking-normal">O</span>
      </span>
    </span>
  );
}
