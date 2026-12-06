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
  "첫 달 무료": "First month free",
  "엔비디아처럼, 내 종목도 판독받기": "Get your own stocks checked like NVDA",
  "보유 종목과 이메일을 남겨 주시면 다음 날 아침, 내 종목 뉴스 중 무엇이 진짜 악재인지 판독해 보내드려요. 첫 달 무료, 이후 월 9,900원 예정.":
    "Leave your tickers and email, and the next morning you'll get which of your stocks' news actually breaks your thesis. First month free, then about $7/month.",
  "내 종목 판독받기": "Check my stocks",
  "판독 결과 발송과 출시 알림을 위한 이메일·종목 수집에 동의합니다. 지금은 결제가 없으며, 유료 전환 시 별도로 동의를 받습니다.":
    "I agree to share my email and tickers to receive the check and launch updates. No payment now; you'll be asked separately before anything paid.",
  "접수됐어요. 다음 날 아침까지 내 종목 첫 판독을 이메일로 보내드릴게요.": "Got it. Your first check will arrive by email by tomorrow morning.",
  "판독받을 종목 (예: TSLA, 삼성전자, 비트코인)": "Tickers to check (e.g. TSLA, AAPL, BTC)",
  "지금은 무료 베타라 실시간 분석이 잠시 닫혀 있어요. NVDA·IREN 예시로 먼저 체험해 보시고, 아래 '내 종목 판독받기'에 종목과 이메일을 남겨 주시면 다음 날 아침 판독을 보내드릴게요.":
    "Live analysis is closed during the free beta. Try the NVDA and IREN examples, and leave your tickers and email in 'Check my stocks' below to get a check the next morning.",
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
  [/^(\d+)분 전$/, (m) => `${m[1]}m ago`], [/^(\d+)시간 전$/, (m) => `${m[1]}h ago`], [/^(\d+)일 전$/, (m) => `${m[1]}d ago`],
  [/^산 이유: (.+)$/, (m) => `Thesis: ${m[1]}`],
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

export function setLang(lang) {
  if ((lang === "en") === isEN()) return;
  try { localStorage.setItem(KEY, lang); } catch { /* ignore */ }
  try { window.posthog?.capture?.("lang_toggle", { to: lang, where: "header" }); } catch { /* ignore */ }
  const u = new URL(window.location.href); u.searchParams.set("lang", lang);
  window.location.href = u.toString();
}

export function initI18n() {
  const en = isEN();
  const start = () => {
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

Object.assign(DICT, {
  "베타 · 지금 남기면 첫 한 달 무료": "Beta · first month free if you join now",
  "이런 분석, 내 종목으로 매일 받아보고 싶다면": "Want this for your own stocks, every day?",
  "지금은 베타예요. 이메일을 남겨 주시면 정식 버전이 나왔을 때 가장 먼저 쓰실 수 있게 해드려요. 지금 남기시면 첫 한 달 무료, 이후 월 9,900원 예정이에요.":
    "It's a beta for now. Leave your email and you'll be first in when the full version launches. Join now for a free first month, then about $7/month.",
  "관심 종목 (선택, 예: TSLA, 삼성전자)": "Your tickers (optional, e.g. TSLA, AAPL)",
  "먼저 써보기": "Get early access",
  "왜 샀는지 한두 줄로 적어 주세요. 모르겠으면 Tab 키나 오른쪽 버튼으로 시장의 일반적인 근거를 채운 뒤 내 말로 고쳐 보세요.": "Write one or two lines on why you own it. Not sure? Press Tab or the button to fill in the usual market thesis, then make it your own.",
  "↹ 추천 근거로 채우기": "↹ Fill suggested thesis",
  "이 분석, 내 종목으로 매일 받아보기": "Get this for your own stocks, daily",
  "· 지금 남기면 첫 한 달 무료": "· first month free if you join now",
  "출시 알림과 베타 안내를 위한 이메일·종목 수집에 동의합니다. 지금은 결제가 없으며, 유료 전환 시 별도로 동의를 받습니다.":
    "I agree to share my email and tickers for launch and beta updates. No payment now; you'll be asked separately before anything paid.",
  "등록됐어요. 정식 출시되면 가장 먼저 쓰실 수 있게 알려드릴게요. 첫 한 달은 무료예요.": "You're in. You'll be first to know when it launches, with your first month free.",
  "지금은 무료 베타라 실시간 분석이 잠시 닫혀 있어요. NVDA·IREN 예시로 먼저 체험해 보시고, 위 칸에 이메일을 남겨 주시면 정식 버전을 가장 먼저 쓰실 수 있게 알려드릴게요.":
    "Live analysis is closed during the free beta. Try the NVDA and IREN examples, and leave your email above to be first in when the full version launches.",
});

Object.assign(DICT, {
  "의견": "Feedback", "뉴스 판독 요청": "Check a news link",
  "궁금한 뉴스 링크를 넣으면, 그 종목에 단기·장기 어떤 영향인지 판독 리포트를 남겨드려요": "Paste a news link and get a report on its short- and long-term impact on the stock",
  "뉴스 링크 (https://...)": "News link (https://...)", "종목 (예: NVDA, 삼성전자)": "Ticker (e.g. NVDA)", "내가 이 종목을 산 이유 (선택)": "Why you own it (optional)",
  "판독 요청하기": "Request a check", "판독 아카이브": "Check archive", "판독 대기 중": "Pending",
  "요청과 결과는 아래 아카이브에 공개돼요. 이메일 같은 개인정보는 적지 마세요.": "Requests and results are public below. Please don't include personal info.",
  "접수됐어요. 베타 기간에는 사람이 함께 검토해서 보통 하루 안에 결과가 아래에 올라와요.": "Got it. During the beta a human reviews it too, so results usually appear below within a day.",
  "아직 요청이 없어요. 첫 번째로 판독을 맡겨 보세요.": "No requests yet. Be the first.",
  "이 판독기, 솔직하게 평가해 주세요": "Be honest: what do you think of this?",
  "남긴 의견은 모두에게 공개돼요. 아직 만드는 중이라 쓴소리가 제일 도움이 돼요": "Feedback is public. It's still being built, so criticism helps most",
  "월 9,900원이라면?": "Would you pay ~$7/month?", "월 9,900원이면 쓸래요": "Yes, I'd pay", "가격에 따라 고민": "Depends on price", "돈 내고는 안 써요": "Wouldn't pay",
  "닉네임 (선택)": "Nickname (optional)", "의견 남기기": "Post", "올리는 중…": "Posting…", "고마워요! 아래에 올라갔어요.": "Thanks! It's posted below.",
  "아직 의견이 없어요. 첫 의견을 남겨 주세요.": "No feedback yet. Be the first.", "익명": "Anonymous", "방금": "just now",
  "노이즈": "Noise", "단기 호재": "Short-term good", "장기 호재": "Long-term good",
});

Object.assign(DICT, {
  "판독 기준: 4가지 질문": "How we judge: 4 questions",
  "내 산 이유를 건드리나": "Does it touch why I bought?",
  "적어 둔 투자 근거 중 어느 것과도 관련이 없으면 → 노이즈": "If it touches none of your written reasons → noise",
  "숫자가 바뀌나": "Does it change the numbers?",
  "매출·이익·점유율·현금 같은 펀더멘털에 닿는 경로가 있나. 주가·분위기만 흔들면 → 단기": "Is there a path to revenue, profit, share or cash? If it only moves price or mood → short-term",
  "오래 가나": "Will it last?",
  "한 분기로 끝나는 일회성인가, 1년 이상 가는 구조 변화(계약·규제·기술·경쟁자)인가 → 단기 / 장기": "One-off for a quarter, or a structural change lasting a year+ (contracts, regulation, tech, competitors) → short / long-term",
  "근거를 강화하나 약화하나": "Does it strengthen or weaken the thesis?",
  "투자 근거를 받쳐 주면 호재, 무너뜨리면 악재. 양쪽 증거가 섞이면 → 혼조·관찰": "Supports it → good news. Breaks it → bad news. Evidence both ways → mixed, watch",
  "객관성을 지키는 방법": "How we stay objective",
  "모든 뉴스에 같은 4가지 질문을 같은 순서로 적용해요": "Every story gets the same 4 questions in the same order",
  "판정마다 근거가 된 문장과, 건드린 '산 이유'를 함께 적어요": "Each verdict cites the sentence it rests on and which reason it touches",
  "사실(기사 내용)과 해석(판독)을 나눠서 보여 줘요": "Facts (what the article says) and interpretation are shown separately",
  "같은 뉴스를 두 번 판독해 결과가 다르면 '혼조·관찰'로 내려요": "Each story is judged twice; if the two disagree, it's marked mixed / watch",
  "판독 30일·90일 뒤 실적과 주가로 맞았는지 채점해 공개할 예정이에요": "We plan to score every verdict at 30 and 90 days against results and price, in public",
  "ChatGPT에 붙여 넣는 것과 다른 점": "Why not just paste it into ChatGPT?",
  "기억": "Memory", "먼저 찾아옴": "Comes to you", "성적표": "Track record", "같은 기준": "Same rules",
  "산 이유를 한 번 적어 두면 매번 다시 설명할 필요가 없어요": "Write your reasons once; no re-explaining every time",
  "물어보기 전에 매일 아침 내 종목 뉴스를 판독해 보내요": "Every morning, your stocks' news is judged and sent before you ask",
  "지난 판독이 맞았는지 기록해요. 일반 챗봇은 자기 답을 채점하지 않아요": "Past verdicts are scored. A chatbot never grades its own answers",
  "질문을 어떻게 하든 같은 4단계 기준으로 판정해요": "Same 4-step rules no matter how you phrase the question",
});
Object.assign(DICT, {
  "악재 판독기, 이렇게 써 보세요": "How to use the News Lens",
  "가입 없이 바로 해 볼 수 있어요": "No sign-up needed",
  "산 이유 적기": "Write why you bought",
  "엔비디아에 예시 이유가 적혀 있어요. 내 생각대로 고쳐 보세요. 다른 종목은 Tab 키로 기본 근거를 채울 수 있어요.": "NVIDIA has an example reason filled in. Rewrite it your way. For other stocks, Tab fills in a default thesis.",
  "적어 보기": "Write it",
  "판독 결과 보기": "See the verdict",
  "그 이유를 기준으로 최근 뉴스가 노이즈인지, 단기 악재인지, 가설을 깨는지 색으로 보여 줘요. 지금은 미리 판독해 둔 예시예요.": "Recent news is color-coded against that reason: noise, short-term bad, or thesis-breaking. For now these are pre-made examples.",
  "예시 판독 보기": "See example",
  "내 뉴스로 요청하기": "Try your own news",
  "내 종목 뉴스 링크를 넣으면 베타 기간에는 사람이 함께 검토해 보통 하루 안에 판독을 올려 드려요.": "Paste a news link for your stock. During beta a human reviews it too, usually within a day.",
  "링크 넣으러 가기": "Paste a link",
  "기다리는 동안 예시 판독을 먼저 보거나, 결과를 메일로 받아 보세요.": "While you wait, see an example verdict or get the result by email.",
  "결과 메일로 받기": "Email me the result",
});
