// 글쓰기 버튼 (남길 추가). 홈 · 게시판의 오른쪽 아래, 하단 탭 위에 떠 있다. 누르면 새 글 쓰기 (/board/new).
// 아이콘은 프로필 사진 바꾸기(app/profile/AvatarPicker.tsx)와 같은 연필
// 넓은 화면에서도 가운데 앱 폭(max-w-md) 안에 있게 감싸고, 감싼 빈 자리는 눌러도 아래 글이 눌리게 한다(pointer-events-none)
// 평소에는 뒤의 글이 비치게 바탕만 80%로 하고(연필은 또렷하게), 마우스를 올리거나 Tab으로 고르거나 누르면 꽉 찬 색이 된다.
// 마우스를 올리면 그림자가 한 단계 커지고, 누르는 동안 살짝 작아진다 (DESIGN.md 5. Elevation, 7. Components)
// 쓰는 화면은 맨 아래 내용이 버튼에 가리지 않게 아래 여백(pb-20)을 둔다
import Link from "next/link";

export default function WriteButton() {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-16 z-10 mx-auto flex max-w-md justify-end px-4">
      <Link
        href="/board/new"
        aria-label="글쓰기"
        title="글쓰기"
        className="pointer-events-auto flex size-14 items-center justify-center rounded-full bg-primary/80 text-2xl leading-none text-primary-foreground shadow-md transition duration-150 hover:bg-primary hover:shadow-lg focus-visible:bg-primary active:scale-95 active:bg-primary motion-reduce:transition-none"
      >
        <span className="inline-block -scale-x-100" aria-hidden>
          ✎
        </span>
      </Link>
    </div>
  );
}
