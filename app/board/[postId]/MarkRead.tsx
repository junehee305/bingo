"use client";
// (하연 추가) 글 상세를 열면 "읽은 글"로 기록하는 빈 조각. 아무것도 그리지 않는다.
// 남의 글을 로그인한 사람이 열었을 때만 page.tsx가 넣는다. 기록 → post_reads (actions.ts markPostRead)
// components/TrackEvent.tsx와 같은 방식: 화면이 보일 때마다(링크 · 뒤로 가기 · 다른 글로 바뀔 때) 한 번 보낸다
import { useEffect } from "react";
import { markPostRead } from "../actions";

export default function MarkRead({ postId }: { postId: string }) {
  useEffect(() => {
    void markPostRead(postId).catch(() => {});
  }, [postId]);

  return null;
}
