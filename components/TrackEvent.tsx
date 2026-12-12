"use client";
// 화면을 봤다는 이벤트를 남기는 빈 조각 (담당: 남길). 아무것도 그리지 않는다.
// 사용: <TrackEvent name="post_viewed" properties={{ post_id: post.id }} />  (이벤트 목록: lib/events.ts)
// - 화면이 보일 때마다 한 번 보낸다: 링크로 들어올 때, 같은 화면 틀에서 내용만 바뀔 때(다른 글 · 다른 프로필),
//   뒤로 가기로 다시 볼 때 (이 Next.js는 떠난 화면을 숨겨 두었다가(Activity) 다시 보여 주며, 그때 효과가 다시 실행된다)
//   → 일반적인 "화면 조회 수"와 같은 기준. 사람 수는 지표 SQL에서 사람 · 날짜별로 묶어 센다 (docs/METRICS.md)
// - 개발 모드(npm run dev)에서는 React가 효과를 두 번 실행해서 두 번 남을 수 있다 (배포 사이트는 한 번)
import { useEffect } from "react";
import { sendEvent, type EventName, type EventProps } from "@/lib/events";

export default function TrackEvent<K extends EventName>({ name, properties }: { name: K; properties: EventProps[K] }) {
  // 그릴 때마다 새 객체가 오므로 내용(글자)으로 비교해서, 내용이 바뀔 때만 다시 보낸다
  const json = JSON.stringify(properties);

  useEffect(() => {
    void sendEvent(name, JSON.parse(json) as EventProps[K]);
  }, [name, json]);

  return null;
}
