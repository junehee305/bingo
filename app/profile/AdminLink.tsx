// 내 프로필 오른쪽 위 "관리자 페이지" 링크 (담당: 준희). 관리자에게만 보인다.
// 링크를 숨기는 건 화면 정리용이고, 실제로 막는 건 proxy.ts와 lib/admin.ts다.
import Link from "next/link";
import { getAdminId } from "@/lib/admin";

export default async function AdminLink() {
  if (!(await getAdminId())) return null;
  return (
    <Link href="/admin" className="tap-text ml-auto px-2 py-1 text-xs text-zinc-500">
      관리자 페이지
    </Link>
  );
}
