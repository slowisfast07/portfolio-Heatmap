/* ------------------------------------------------------------------ *
 *  English mode (?lang=en) — 화면의 한국어 문구를 영어로 바꿔 보여줌      *
 *  React 코드는 그대로 두고, 그려진 텍스트를 사전으로 치환하는 방식         *
 * ------------------------------------------------------------------ */

const KEY = "ph_lang";

export function isEN() {
  try {
    const q = new URLSearchParams(window.location.search).get("lang");
    if (q === "en" || q === "ko") { localStorage.setItem(KEY, q); return q === "en"; }
    return localStorage.getItem(KEY) === "en";
  } catch { return false; }
}

const DICT = {
  // header · nav
  "나만의 포트폴리오 히트맵": "My Portfolio Heatmap",
  "오늘": "Today", "수익": "Return", "새로고침": "Refresh", "테마": "Theme", "로그인": "Log in", "마이페이지": "My page",
  "실시간": "Live", "추정": "Est.", "미국장": "US market", "한국장": "KR market",
  "장마감": "Closed", "프리장": "Pre-market", "애프터장": "After-hours", "정규장": "Regular", "데이마켓": "Day market", "휴장(주말)": "Closed (weekend)",
  "장전 시간외": "Pre-market", "장후 시간외(종가)": "After-hours", "장후 시간외(단일가)": "After-hours",
  "(60초마다 자동)": "(auto every 60s)", "미리보기(저장 안 됨)": "Preview (not saved)", "✓ 자동 저장됨": "✓ Auto-saved",
  "⤓ 백업": "⤓ Backup", "⤒ 복원": "⤒ Restore",
  "히트맵": "Heatmap", "뉴스 렌즈": "News Lens", "포트폴리오": "Portfolio", "섹터·현금": "Sectors · Cash", "목표·벤치마크": "Goals · Benchmark",
  "자산추이": "History", "자산 추이": "Asset history", "투자 아이디어": "Ideas", "부자들의 포트폴리오": "Famous portfolios", "둘러보기": "Tour",
  "뉴스": "News", "섹터": "Sectors", "목표": "Goals",
  // preview banner · summary cards
  "예시 데이터를 둘러보는 중이에요": "You're looking at sample data",
  "샘플이라 저장되지 않아요. 돌아가면 원래 내 데이터가 그대로 있어요.": "It's a sample, so nothing is saved. Your own data is still there when you go back.",
  "← 내 데이터로 돌아가기": "← Back to my data",
  "오늘 손익": "Today's P&L", "투자 원금": "Invested", "평가 손익": "Unrealized P&L", "수익률": "Return", "보유 종목": "Holdings",
  "연간 배당 수익": "Annual dividends", "금액 가리기": "Hide amounts", "금액 보이기": "Show amounts",
  "전체": "All", "1일": "1D", "1주": "1W", "1달": "1M", "3달": "3M", "6개월": "6M", "1년": "1Y", "5년": "5Y", "기간 선택": "Period",
  // heatmap
  "현재가": "Today's move", "내 수익률": "My return", "뉴스 신호": "News signal",
  "내 투자 근거 기준": "Based on my thesis",
  "· 흐린 칸은 아직 점검 전 (오늘 등락률)": "· Faded tiles = not checked yet (today's move)",
  "아직 표시할 종목이 없어요": "No holdings yet",
  "종목과 수량을 추가하면 보유 비중이 한눈에 보이는 히트맵이 그려져요.": "Add tickers and quantities to draw your heatmap.",
  // lens labels
  "단기 노이즈": "Noise", "단기 악재·장기 호재": "Short-term bad, long-term fine", "혼조·관찰": "Mixed · watch", "장기 악재": "Breaks thesis",
  "점검 전": "Not checked", "뉴스 점검 전": "Not checked",
  // sectors
  "크립토": "Crypto", "채권": "Bonds", "AI 반도체": "AI chips", "소프트웨어": "Software", "메모리/반도체": "Memory/Semis",
  "현물자산": "Commodities", "미디어": "Media", "부동산": "Real estate", "전기차": "EV", "배당주": "Dividend", "소비재": "Consumer",
  "양자컴퓨팅": "Quantum", "바이오/헬스케어": "Bio/Health", "2차전지": "Batteries", "AI 데이터센터": "AI data centers",
  "배당주 ETF": "Dividend ETF", "네오클라우드": "Neocloud", "에너지": "Energy", "방산/우주": "Defense/Space", "금융": "Financials", "기타": "Other",
  "현금": "Cash", "주식": "Stocks",
  // korean tickers
  "삼성전자": "Samsung", "SK하이닉스": "SK hynix", "신한지주": "Shinhan", "LG에너지솔루션": "LG Energy",
  "예시 데이터 ·": "Example data ·", "기준": "", "업데이트": "Updated", "평가액 (": "Value (", "투자": "Invested", "개": "", "현금 비중": "Cash weight", "현금 / 총자산": "Cash / total", "환차손익": "FX gain/loss",
  "배당 수익": "Dividends", "연간 예상 배당": "Est. annual dividends", "월 평균": "Monthly avg", "평균 배당률": "Avg yield", "자산별": "By asset", "종목별": "By holding", "세부내용 보기 ▸": "Details ▸",
  // news lens
  "내 투자 근거를 흔드는 뉴스만 4색으로 골라드려요": "Only the news that shakes your reason for owning, in 4 colors",
  "점검한 종목": "Checked", "NVDA·IREN은 예시 브리핑이 바로 보여요": "NVDA and IREN show an example briefing",
  "나의 장기 투자 근거": "Why I own it (my thesis)",
  "↻ 다시 점검": "↻ Check again", "뉴스 점검하기": "Check news", "뉴스 읽는 중… (최대 30초)": "Reading news… (up to 30s)",
  "이런 뉴스가 나오면 다시 점검": "Re-check if you see news like this", "계속 지켜볼 것": "Keep watching",
  "시장의 일반적인 투자 근거": "What the market usually thinks", "예시": "Example",
  "AI가 내 투자 근거를 기준으로 정리한 참고 정보이며, 매매 권유나 투자 자문이 아닙니다. 원문 기사를 꼭 확인하세요.":
    "AI-made notes based on your thesis. Not investment advice. Always check the original article.",
  "매일 아침, 내 보유 종목 브리핑을 받아보세요": "Get a morning briefing on your holdings",
  "정식 버전은 보유 종목 전체를 매일 아침 자동으로 점검해 근거를 흔드는 뉴스만 한 통으로 보내드려요. 첫 달 무료, 이후 월 9,900원 예정.":
    "The full version checks all your holdings every morning and sends only the news that shakes your thesis. First month free, then about $7/month.",
  "첫 달 무료로 사전예약": "Reserve (first month free)", "이메일 주소": "Email", "예약하기": "Reserve", "보내는 중…": "Sending…",
  "예약됐어요. 출시되면 가장 먼저 알려드릴게요.": "You're on the list. We'll tell you first when it launches.",
  "이메일 주소와 동의 체크를 확인해 주세요.": "Please check your email and the consent box.",
  "전송에 실패했어요. 잠시 후 다시 시도해 주세요.": "Couldn't send. Please try again in a moment.",
  "지금은 무료 베타라 실시간 분석이 잠시 닫혀 있어요. NVDA·IREN 예시로 먼저 체험해 보시고, 아래에서 사전예약하시면 열리는 대로 알려드릴게요.":
    "Live analysis is closed during the free beta. Try the NVDA and IREN examples first, and reserve below to hear when it opens.",
  "오늘 사용 한도에 도달했어요. 내일 다시 시도해 주세요.": "Daily limit reached. Please try again tomorrow.",
  "브리핑을 가져오지 못했어요. 잠시 후 다시 시도해 주세요.": "Couldn't load the briefing. Please try again.",
  "종목을 추가하면 종목별로 뉴스를 점검할 수 있어요.": "Add holdings to check news for each one.",
  "접기": "Collapse",
  // portfolio
  "내 포트폴리오": "My portfolio", "티커만 넣으면 이름·섹터 자동 분류": "Type a ticker, name and sector fill in automatically",
  "심화": "Advanced", "✓ 심화": "✓ Advanced", "가져오기": "Import", "종목 추가": "Add holding", "▴ 접기": "▴ Collapse", "▾ 펼치기": "▾ Expand",
  "유형": "Type", "티커": "Ticker", "이름": "Name", "수량": "Qty", "평단가": "Avg cost", "현재 주가": "Price", "일간%": "Day %", "수익률%": "Return %",
  "비중": "Weight", "평가액": "Value", "일간": "Day", "섹터/테마": "Sector/Theme", "평단": "Avg", "자동": "Auto", "이름 (자동)": "Name (auto)",
  "미국": "US", "한국": "Korea", "현물자산(금·은)": "Gold/Silver", "리츠/부동산": "REIT", "집계·히트맵 포함": "Include",
  "위로": "Up", "아래로": "Down", "종목 삭제": "Delete", "드래그해서 순서 변경": "Drag to reorder",
  // other sections
  "목표 설정": "Set a goal", "목표 금액": "Target amount", "벤치마크 대비": "Vs. benchmarks", "오늘 변동률 비교 (%)": "Today's change (%)",
  "막대": "Bars", "추이": "Trend", "나스닥100": "Nasdaq 100", "코스피": "KOSPI",
  "파란 막대가 내 포트폴리오의 오늘 등락률입니다.": "The blue bar is your portfolio's move today.",
  "예시 · 최근 5년 (장기투자 시뮬레이션)": "Example · last 5 years (simulation)",
  "※ 예시용 가상 데이터예요. 실제로는 매일 접속하면 그날 총자산이 기록되어 내 추이가 그려집니다.": "※ Sample data. In real use, each visit records your total and draws your history.",
  "나에게 맞는 테마주는? · 클릭하면 설명·링크": "Themes that fit you · click for details",
  "유명 투자자 (참고용) · 클릭하면 포트폴리오·공시": "Famous investors (for reference) · click for holdings",
  "목표 자산배분": "Target allocation", "현재값": "Current", "균등": "Equal", "목표 입력": "Enter target",
  "자산군 비중": "Asset classes", "세부 섹터 비중": "Sectors", "종목별 비중": "By holding",
  "의견 보내기": "Send feedback", "로그인 / 회원가입": "Log in / Sign up", "약관 및 개인정보": "Terms & privacy",
  "개인정보 처리방침": "Privacy policy", "이용약관": "Terms", "지원": "Support", "더 보기": "More", "이전": "Prev", "다음": "Next", "닫기": "Close",
  "미국·한국 주식과 코인을 한 화면에서.": "US stocks, Korean stocks and crypto on one screen.",
  "한눈에 보는 내 자산 현황.": "Your whole portfolio at a glance.",
  "투자 자문이 아니며 모든 책임은 이용자 본인에게 있습니다.": "Not investment advice. All decisions are your own.",
  "달러 예수금": "USD cash", "원화 예수금": "KRW cash",
};

const RULES = [
  [/^나머지 (\d+)개 종목 보기$/, (m) => `Show ${m[1]} more`],
  [/^업데이트 (.+) \(60초마다 자동\)$/, (m) => `Updated ${m[1]} (auto every 60s)`],
  [/^예시 데이터 · (.+) 기준$/, (m) => `Example data · as of ${m[1]}`],
  [/^(.+) · 장기 악재 · 클릭하면 뉴스 렌즈$/, (m) => `${m[1]} · Breaks thesis · click for News Lens`],
  [/^(.+) · 뉴스 점검 전 · 클릭하면 뉴스 렌즈$/, (m) => `${m[1]} · Not checked · click for News Lens`],
  [/^\(한국시간 (.+)\)$/, (m) => `(KST ${m[1]})`],
  [/^(\d+)개$/, (m) => `${m[1]}`],
  [/^(.*)(오전|오후) (\d+:\d+(?::\d+)?)$/, (m) => `${m[1]}${m[3]} ${m[2] === "오후" ? "PM" : "AM"}`],
  [/^한국시간 (.+)$/, (m) => `KST ${m[1]}`],
  [/^평가액 \((.+)\)$/, (m) => `Value (${m[1]})`],
  [/^(.*)(오전|오후) (\d+:\d+) 기준$/, (m) => `${m[1]}${m[3]} ${m[2] === "오후" ? "PM" : "AM"}`],
  [/^\+ 추가 · (.+)$/, (m) => `+ Add · ${DICT[m[1]] || m[1]}`],
  [/^다양화 · (.+)$/, (m) => `Diversify · ${DICT[m[1]] || m[1]}`],
  [/^현재 ([\d.]+%)$/, (m) => `Now ${m[1]}`],
  [/^(.+) \/년$/, (m) => `${m[1]} /yr`],
];

function tr(raw) {
  if (!raw || !/[가-힣]/.test(raw)) return null;
  const lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
  const s = raw.trim();
  if (DICT[s] != null) return lead + DICT[s] + trail;
  for (const [re, f] of RULES) { const m = s.match(re); if (m) return lead + f(m) + trail; }
  return null;
}

function walk(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) { const t = tr(n.nodeValue); if (t != null && t !== n.nodeValue) n.nodeValue = t; }
  if (root.querySelectorAll) {
    for (const el of root.querySelectorAll("[placeholder],[title],[aria-label]")) {
      for (const a of ["placeholder", "title", "aria-label"]) {
        const v = el.getAttribute(a); const t = tr(v); if (t != null && t !== v) el.setAttribute(a, t);
      }
    }
  }
}

function toggle(en) {
  const b = document.createElement("button");
  b.textContent = en ? "한국어" : "EN";
  b.setAttribute("aria-label", en ? "한국어로 보기" : "View in English");
  Object.assign(b.style, { position: "fixed", left: "12px", bottom: "76px", zIndex: 9999, padding: "6px 11px", borderRadius: "999px",
    border: "1px solid rgba(127,127,127,.35)", background: "rgba(20,22,26,.85)", color: "#fff", fontSize: "12px", fontWeight: 700, cursor: "pointer" });
  b.onclick = () => {
    const u = new URL(window.location.href); u.searchParams.set("lang", en ? "ko" : "en");
    try { window.posthog?.capture?.("lang_toggle", { to: en ? "ko" : "en" }); } catch { /* ignore */ }
    window.location.href = u.toString();
  };
  document.body.appendChild(b);
}

export function initI18n() {
  const en = isEN();
  const start = () => {
    toggle(en);
    if (!en) return;
    document.documentElement.lang = "en";
    walk(document.body);
    let queued = false;
    new MutationObserver(() => {
      if (queued) return; queued = true;
      requestAnimationFrame(() => { queued = false; walk(document.body); });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
}
