import { redirect } from "next/navigation";

// 관리자 첫 화면 (담당: 준희). 숫자 요약 화면을 만들기 전까지는 매칭 화면으로 보낸다.
export default function AdminPage() {
  redirect("/admin/matches");
}
