"use client";
// 화면이 뜨자마자 로그인 팝업 띄우기 (담당: 준희, 12/28). 그리는 건 없다.
// 로그인 안 한 사람이 채팅 탭 등을 열면 그 화면의 빈 모습("아직 채팅이 없어요") 위에 팝업을 띄울 때 쓴다.
// 사용: <OpenLoginOnMount next="/chat" />  (next: 로그인 후 돌아올 화면)
import { useEffect } from "react";
import { openLogin } from "@/lib/loginGate";

export default function OpenLoginOnMount({ next }: { next: string }) {
  useEffect(() => {
    openLogin(next, "page");
  }, [next]);
  return null;
}
