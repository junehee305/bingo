// 화면 모드(라이트 / 다크) 공통 값. 서버(app/layout.tsx)와 브라우저(components/ThemeSwitch.tsx)가 같이 쓴다.
// 고른 모드는 이 브라우저(localStorage)에만 남고, <html data-theme="light|dark">로 화면에 적용된다.
// data-theme이 없으면(한 번도 안 고름) 휴대폰 설정을 따른다 (app/globals.css의 dark 기준)
export const THEME_KEY = "bingo_theme";

/** 화면이 그려지기 전에 고른 모드를 먼저 적용하는 코드. 그래야 열 때 다른 모드가 번쩍 보이지 않는다 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
