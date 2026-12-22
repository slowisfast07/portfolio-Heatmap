import React, { useState, useMemo, useEffect, useRef } from "react";
import "./lens.css";
import { supabase, supabaseEnabled } from "./supabase.js";
import { priceVariant, priceText } from "./price.js";
import { isEN, setLang } from "./i18n.js";

/* 🚨 악재 판독기 — 핵심 기능 하나만 남긴 단일 페이지 (Manus Playbook 형태) */

function track(event, props) {
  try { window.posthog?.capture?.(event, { page: "lens", ...(props || {}) }); } catch { /* ignore */ }
}
function channel() {
  try { return new URLSearchParams(window.location.search).get("from") || ""; } catch { return ""; }
}
async function submitFeedback(payload) {
  try {
    const r = await fetch("/api/feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    if (r.ok) { const j = await r.json(); if (j.ok) return { ok: true }; }
  } catch { /* ignore */ }
  return { ok: false };
}

const VERDICT = {
  noise: ["v-gray", "⚪ 노이즈", "⚪ Noise"],
  good: ["v-green", "🟢 호재", "🟢 Good news"],
  short_bad: ["v-amber", "🟡 단기 악재", "🟡 Short-term bad"],
  short_bad_long_good: ["v-green", "🟢 단기 악재 · 장기 호재", "🟢 Short-term bad · long-term good"],
  mixed: ["v-amber", "🟡 혼조 · 관찰", "🟡 Mixed · watch"],
  long_bad: ["v-red", "🔴 장기 악재", "🔴 Long-term bad"],
  thesis_broken: ["v-red", "🔴 투자 근거 훼손", "🔴 Thesis broken"],
  unverifiable: ["v-gray", "❔ 확인 불가", "❔ Can't verify"],
};
const CONF = { low: ["확신도 낮음", "Low confidence"], medium: ["확신도 보통", "Medium confidence"], high: ["확신도 높음", "High confidence"] };

const EX_URL = "https://www.nasdaq.com/articles/if-quantum-computers-break-encryption-what-happens-bitcoin";

const TXT = {
  ko: {
    brand: "🚨 악재 판독기",
    h1: "🚨 악재 판독기",
    sub: "뉴스 링크와 내가 이 종목을 산 이유를 넣으면, 그 뉴스가 진짜 악재인지 그냥 노이즈인지 판독해 드려요. 단타 신호가 아니라, 오래 들고 갈 종목을 뉴스 한 줄에 팔지 않게 돕는 장기 투자자용이에요.",
    drop: "판독할 뉴스 링크를 붙여넣으세요",
    p1a: "이 뉴스가", tkPh: "종목 코드나 이름 (예: NVDA, 삼성전자)", p1b: "에 투자한 나의 근거를 깨는지 판독해 주세요.",
    thPh: "내가 이 종목을 산 이유 (예: 누구도 위조할 수 없는 시스템의 신뢰성)",
    p2: "주가만 흔드는 소식은 노이즈로 거르고, 확인할 수 없는 내용은 확인 불가라고 밝혀 주세요.",
    fmt: "출력 형식:",
    f1: "1. 판정 - 노이즈 / 단기 악재 / 장기 악재 / 투자 근거 훼손",
    f2: "2. 근거 - 내 투자 근거 중 어느 부분을 건드리는지",
    f3: "3. 반대 근거 - 이 판정이 틀릴 수 있는 이유",
    f4: "4. 다시 점검할 신호 - 앞으로 지켜볼 것",
    ex: "💡 예시로 넣어보기", go: "악재 판독 시작하기", going: "판독 중…",
    need: "뉴스 링크와 산 이유를 넣어 주세요.",
    queued: (t) => `접수됐어요. 베타 기간에는 사람이 함께 검토해서, 보통 하루 안에 ${t ? t + " " : ""}판독 결과를 보내 드려요. 결과를 받을 이메일을 아래에 남겨 주세요.`,
    queueFail: "접수에 실패했어요. 잠시 후 다시 시도해 주세요.",
    srcLabel: "원문 기사 보기 ↗",
    sFacts: "기사에 나온 사실", noBody: "기사 본문을 가져오지 못해 제목 위주로 판단했어요. 원문을 꼭 확인하세요.", ai: "입력한 뉴스 링크와 산 이유는 AI 판독을 위해 Google Gemini로 전송돼요. 개인정보는 넣지 마세요.",
    sThesis: "내가 산 이유", sWhy: "근거", sAgainst: "반대 근거", sWatch: "다시 점검할 신호",
    vNote: "판정은 매도·매수 신호가 아니에요. '장기 악재'는 내가 적은 산 이유가 흔들릴 수 있으니 아래 근거와 반대 근거를 직접 다시 점검해 보라는 뜻이에요. 판정이 내 생각과 다르면, 반대 근거부터 읽어 보세요.",
    disc: "투자 근거를 기준으로 뉴스를 정리한 참고 정보이며, 매수·매도 권유나 투자 자문이 아닙니다. 원문을 꼭 확인하세요.",
    pT: "내 종목 뉴스, 매일 아침 이렇게 받아보기",
    pD: (pt) => `보유 종목의 뉴스를 매일 아침 판독해, 내 투자 근거를 흔드는 것만 골라 보내 드려요. 정식 가격은 ${pt} 예정이에요. 아래에 이메일을 남기면 베타가 열릴 때 가장 먼저 알림을 보내 드리고, 첫 한 달은 무료로 열어 드려요.`,
    pBtn: (pt) => `${pt}으로 시작하기`, pFree: "이메일만 남기면 베타 출시 알림 + 첫 한 달 무료",
    pMsg: "아직 결제는 열리지 않았어요. 이메일을 남겨 주시면 출시 때 가장 먼저, 첫 한 달 무료로 열어 드려요.",
    email: "이메일 주소", send: "베타 출시 알림 받기", sending: "보내는 중…",
    agree: "출시 알림과 판독 결과 발송을 위한 이메일 수집에 동의합니다. 지금은 결제가 없으며, 유료 전환 시 별도로 동의를 받습니다.",
    bad: "이메일 주소와 동의 체크를 확인해 주세요.", fail: "전송에 실패했어요. 잠시 후 다시 시도해 주세요.",
    done: "등록됐어요. 정식 출시되면 가장 먼저 알려 드릴게요. 첫 한 달은 무료예요.",
    faqH: "자주 묻는 질문",
    foot: "투자 자문이 아니며, 모든 투자 판단과 책임은 이용자 본인에게 있습니다.",
    heat: "포트폴리오 히트맵", privacy: "개인정보 처리방침",
  },
  en: {
    brand: "🚨 Bad News Checker",
    h1: "🚨 Bad News Checker",
    sub: "Paste a news link and why you bought the stock. We tell you if it's real bad news or just noise. Built for long-term holders, not day traders.",
    drop: "Paste the news link to check",
    p1a: "Check whether this news breaks my reason for owning", tkPh: "ticker or name (e.g. NVDA)", p1b: ".",
    thPh: "Why I bought it (e.g. a trust system no one can forge)",
    p2: "Filter out anything that only moves the price as noise, and say so when something can't be verified.",
    fmt: "Output format:",
    f1: "1. Verdict - noise / short-term bad / long-term bad / thesis broken",
    f2: "2. Why - which part of my thesis it touches",
    f3: "3. Counterpoint - why this verdict could be wrong",
    f4: "4. Signals to recheck - what to watch next",
    ex: "💡 Try an example", go: "Start checking", going: "Checking…",
    need: "Please add a news link and why you bought it.",
    queued: () => "Got it. During beta a human reviews each check too, usually within a day. Leave your email below to get the result.",
    queueFail: "Couldn't submit. Please try again shortly.",
    srcLabel: "Read the original article ↗",
    sFacts: "Facts from the article", noBody: "Couldn't read the article body, so this leans on the headline. Please read the original.", ai: "Your link and thesis are sent to Google Gemini for the AI check. Don't include personal info.",
    sThesis: "Why I bought it", sWhy: "Why", sAgainst: "Counterpoint", sWatch: "Signals to recheck",
    vNote: "A verdict is not a buy or sell signal. 'Long-term bad' means your reason for owning may be shaken, so re-check the reasons and counterpoints below yourself.",
    disc: "Reference information organized around your thesis. Not a buy/sell recommendation or investment advice. Always read the original.",
    pT: "Get this for your own stocks, every morning",
    pD: (pt) => `Every morning your holdings' news is checked and only what shakes your thesis is sent. Planned price: ${pt}. Leave your email below and we'll notify you first when the beta opens, with the first month free.`,
    pBtn: (pt) => `Start for ${pt}`, pFree: "Leave your email: beta launch alert + first month free",
    pMsg: "Payments aren't open yet. Leave your email and you'll be first in at launch, with the first month free.",
    email: "Email address", send: "Notify me at beta launch", sending: "Sending…",
    agree: "I agree to share my email for launch updates and check results. No payment now; we'll ask again before any paid plan.",
    bad: "Please check your email and the consent box.", fail: "Couldn't send. Please try again shortly.",
    done: "You're in. We'll tell you first when it launches. The first month is free.",
    faqH: "FAQ",
    foot: "Not investment advice. All investment decisions are your own.",
    heat: "Portfolio Heatmap", privacy: "Privacy",
  },
};

const EXAMPLE = {
  ko: {
    ticker: "BTC",
    thesis: "탈중앙화된 자산으로서 강력한 신뢰 체계와 시스템이 구축되어 있다는 점. 누구도 위조하거나 빼앗을 수 없다는 '시스템의 신뢰성'이 가장 중요한 투자 근거다.",
    verdict: ["v-red", "🔴 투자 근거 훼손 가능 · 장기 악재"],
    head: "내가 산 가장 중요한 이유인 '시스템의 신뢰성'과 직접 관련된 위협이에요. 다만 아직 실제로 뚫린 것은 아니어서, 근거가 깨졌다기보다 업그레이드 합의가 이뤄지는지 지켜봐야 하는 단계예요.",
    why: [
      "기사에 따르면 정부 경고는 충분히 강력한 양자컴퓨터가 공개키에서 개인키를 역산해 코인을 통제할 수 있다고 봤어요. 소유권을 증명하는 서명 암호는 '누구도 빼앗을 수 없다'는 내 근거 그 자체예요.",
      "이 우려로 비트코인은 이달 초 하루에 10% 넘게 떨어졌어요. 시장도 단순 노이즈로 보지 않았다는 뜻이에요.",
      "대응하려면 네트워크 업그레이드가 필요한데, 커뮤니티 전체의 합의가 있어야 하고 양자 내성 암호 계획은 아직 논의 단계예요. 한 분기 안에 끝날 문제가 아니라 구조적인 문제예요.",
    ],
    against: [
      "그런 성능의 양자컴퓨터는 아직 존재하지 않아요. 코인베이스의 암호 책임자도 필요한 기계가 없다고 말했어요.",
      "다만 '당장 안전하다'고 말한 인물들은 비트코인 가격에 이해관계가 있을 수 있다고 기사도 짚어요.",
    ],
    watch: [
      "양자 내성 업그레이드 제안이 실제로 합의에 가까워지는지",
      "양자컴퓨터 성능에 대한 새로운 발표",
      "공개키가 노출된 오래된 지갑의 코인이 움직이는지",
    ],
  },
  en: {
    ticker: "BTC",
    thesis: "A decentralized asset with a strong, trustless system. The core reason I own it: no one can forge or seize it — the system itself is trustworthy.",
    verdict: ["v-red", "🔴 Thesis at risk · long-term bad"],
    head: "This is a threat to your single most important reason for owning it: trust in the system. Nothing is broken yet, so rather than a broken thesis, it is something to watch until an upgrade is agreed.",
    why: [
      "Per the article, a government warning said a powerful enough quantum computer could work back from a public key to the private key that controls the coins. Signature security is your thesis itself.",
      "Bitcoin fell more than 10% in a single day earlier this month on that concern, so the market didn't treat it as noise either.",
      "A fix needs a network upgrade with broad community agreement, and quantum-resistant plans are still under discussion. This is structural, not a one-quarter issue.",
    ],
    against: [
      "A quantum computer that powerful doesn't exist yet; Coinbase's head of cryptography said so.",
      "The article notes that people calling Bitcoin safe for now may have a stake in its price.",
    ],
    watch: [
      "Whether a quantum-resistant upgrade proposal moves toward consensus",
      "New announcements on quantum computer capability",
      "Whether coins in old wallets with exposed public keys start moving",
    ],
  },
};

const FAQ = {
  ko: [
    ["투자 근거(산 이유)는 어떻게 적나요?", <>
      <p>"왜 이 종목을 샀는지"를 한두 문장으로 적으면 돼요. 판독은 이 문장을 기준으로 이뤄지기 때문에, 구체적일수록 정확해져요.</p>
      <ul><li>좋은 예: "AI 데이터센터 전력 수요가 구조적으로 늘어난다고 봄. 3년 이상 보유."</li><li>아쉬운 예: "오를 것 같아서"</li></ul>
      <p>막막하면 '예시로 넣어보기'를 눌러 어떤 식으로 적는지 먼저 보세요.</p></>],
    ["ChatGPT 같은 일반 AI와 뭐가 다른가요?", <>
      <p><b>지금 체험판에서 되는 것</b></p>
      <ul><li><b>같은 기준:</b> 질문을 어떻게 하든 같은 4단계 기준과 같은 결과 형식으로 판정해요. 일반 AI는 질문 문장이 조금만 달라져도 답이 바뀌어요.</li><li><b>반대 근거와 재점검 신호:</b> 판정이 틀릴 수 있는 이유와 앞으로 지켜볼 것을 함께 적어요.</li></ul>
      <p><b>정식 버전에서 할 것 (아직 없음)</b></p>
      <ul><li><b>기억:</b> 산 이유를 한 번 적어 두면 매번 다시 설명할 필요가 없게.</li><li><b>성적표:</b> 판독 30일·90일 뒤 실제 결과와 비교해 맞았는지 공개.</li><li><b>먼저 찾아옴:</b> 묻기 전에 매일 아침 보유 종목 뉴스를 판독해 보내기.</li></ul></>],
    ["노이즈와 악재는 무슨 기준으로 나누나요?", <>
      <p>모든 뉴스에 같은 네 가지 질문을 같은 순서로 던져요.</p>
      <ol><li>내가 적어 둔 산 이유를 건드리나? 아니면 노이즈</li><li>매출·이익·점유율·현금 같은 숫자가 바뀌나? 주가·분위기만 흔들면 단기</li><li>오래 가나? 일회성이면 단기, 1년 이상 가는 구조 변화면 장기</li><li>근거를 받쳐 주나, 무너뜨리나? 양쪽 증거가 섞이면 혼조·관찰</li></ol></>],
    ["판독은 객관적인가요?", <>
      <p>투자 판단에는 정답이 없어서, '모두에게 같은 답' 대신 '같은 절차와 드러난 근거'로 객관성을 지켜요.</p>
      <ul><li>판정마다 근거가 된 기사 내용과, 건드린 투자 근거를 함께 보여 줘요.</li><li>사실(기사 내용)과 해석(판독)을 나눠 적어요.</li><li>반대 근거를 꼭 함께 적어요.</li></ul></>],
    ["내 뉴스 링크는 언제 판독되나요?", <>
      <p>링크를 넣고 판독을 누르면 AI가 기사 본문을 읽고 바로 판독해요. 일부 언론사는 본문을 읽을 수 없게 막아 두는데, 이때는 지어내지 않고 결과에 '확인 불가'로 바로 알려 드려요. 같은 내용을 다룬 다른 매체(예: Yahoo Finance)의 링크를 넣어 보세요. AI 사용량 한도를 넘어 판독 자체가 안 될 때만, 요청을 접수해 두고 사람이 검토해 보통 하루 안에 결과를 보내 드려요.</p></>],
    ["투자 자문인가요?", <>
      <p>아니요. 사용자가 적은 투자 근거를 기준으로 뉴스를 정리해 주는 정보 도구예요. 매수·매도를 권하거나 가격·시점을 추천하지 않아요. 최종 판단은 항상 본인이 해야 해요.</p></>],
  ],
  en: [
    ["How do I write my thesis?", <>
      <p>One or two sentences on why you bought it. Every verdict is measured against this, so the more specific, the better.</p>
      <ul><li>Good: "AI data center power demand grows structurally. Holding 3+ years."</li><li>Weak: "I think it'll go up."</li></ul>
      <p>Not sure? Hit "Try an example" first.</p></>],
    ["How is this different from ChatGPT?", <>
      <ul><li><b>Memory:</b> write your thesis once, never re-explain it.</li><li><b>Same rules:</b> the same 4-step check no matter how you phrase the question.</li><li><b>Track record:</b> we plan to score verdicts against what actually happened at 30 and 90 days.</li><li><b>Comes to you:</b> the full version checks your holdings' news every morning before you ask.</li></ul></>],
    ["How do you separate noise from bad news?", <>
      <ol><li>Does it touch my written thesis? If not, noise.</li><li>Does it change revenue, profit, share or cash? If it only moves price or mood, short-term.</li><li>Will it last? One-off is short-term; a structural change of a year+ is long-term.</li><li>Does it support or break the thesis? Evidence both ways means mixed, watch.</li></ol></>],
    ["Is the verdict objective?", <>
      <p>There's no single right answer in investing, so we stay objective through the same process and visible reasoning: every verdict shows the article facts it rests on, the part of your thesis it touches, and a counterpoint.</p></>],
    ["When do I get a result for my own link?", <>
      <p>Right away: the AI reads the article and checks it on the spot. If the site can't read the article or hits the AI usage limit, we queue it and a human reviews it, usually within a day.</p></>],
    ["Is this investment advice?", <>
      <p>No. It's an information tool that organizes news around the thesis you wrote. It never recommends buying, selling, prices or timing.</p></>],
  ],
};

function Price({ t, ticker }) {
  const price = useMemo(() => priceVariant(), []);
  const pt = priceText(price);
  const [opened, setOpened] = useState(false);
  const [email, setEmail] = useState("");
  const [agree, setAgree] = useState(false);
  const [state, setState] = useState(() => { try { return localStorage.getItem("ph_preorder_done") ? "done" : "idle"; } catch { return "idle"; } });
  const emailRef = useRef(null);
  useEffect(() => { if (state !== "done") track("price_view", { price, where: "lens_page" }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const start = () => { track("price_click", { price, where: "lens_page" }); setOpened(true); setTimeout(() => emailRef.current?.focus(), 60); };
  const submit = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email) || !agree) { setState("invalid"); return; }
    setState("sending");
    const r = await submitFeedback({ type: "preorder", message: `악재 판독기 사전등록 (첫 한 달 무료 → 월 ${price.toLocaleString("ko-KR")}원 제시)`, email, meta: { from: "lens_page", where: "lens_page", channel: channel(), opened_ticker: ticker, price, plan: `first_month_free_then_${price}` } });
    track("preorder_submit", { ok: r.ok, price, where: "lens_page" });
    if (r.ok) { try { localStorage.setItem("ph_preorder_done", "1"); } catch { /* ignore */ } }
    setState(r.ok ? "done" : "fail");
  };
  if (state === "done") return <div className="price"><div className="t">{t.done}</div></div>;
  return (
    <div className="price">
      <div className="t">{t.pT}</div>
      <div className="d">{t.pD(pt)}</div>
      {!opened ? (
        <div><button className="pbtn" onClick={start}>{t.pBtn(pt)}</button><span className="free">{t.pFree}</span></div>
      ) : (
        <>
          <div className="msg">{t.pMsg}</div>
          <div className="f">
            <input ref={emailRef} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t.email} />
            <button className="pbtn" style={{ marginTop: 0 }} onClick={submit} disabled={state === "sending"}>{state === "sending" ? t.sending : t.send}</button>
          </div>
          <label className="chk"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />{t.agree}</label>
          {state === "invalid" && <div className="err">{t.bad}</div>}
          {state === "fail" && <div className="err">{t.fail}</div>}
        </>
      )}
    </div>
  );
}

function Report({ r, t, en }) {
  const v = VERDICT[r.verdict] || VERDICT.mixed;
  return (
    <div className="rep">
      <span className={`vchip ${v[0]}`}>{en ? v[2] : v[1]}</span>
      {r.confidence && <span className="vchip v-gray" style={{ marginLeft: 6 }}>{CONF[r.confidence]?.[en ? 1 : 0]}</span>}
      <div className="rh">{r.head}</div>
      <div className="disc" style={{ marginTop: 6 }}>{t.vNote}</div>
      <a className="src" href={r.url} target="_blank" rel="noopener noreferrer" onClick={() => track("lens_source_click")}>{r.title ? `${r.title} ↗` : t.srcLabel}</a>
      {r.fetched === false && <div className="disc" style={{ marginTop: 8 }}>{t.noBody}</div>}
      <div className="rs"><h4>{t.sThesis}</h4><p>{r.thesis}</p></div>
      {r.facts?.length > 0 && <div className="rs"><h4>{t.sFacts}</h4><ul>{r.facts.map((x) => <li key={x}>{x}</li>)}</ul></div>}
      <div className="rs"><h4>{t.sWhy}</h4><ul>{r.why.map((x) => <li key={x}>{x}</li>)}</ul></div>
      <div className="rs"><h4>{t.sAgainst}</h4><ul>{r.against.map((x) => <li key={x}>{x}</li>)}</ul></div>
      <div className="rs"><h4>{t.sWatch}</h4><ul>{r.watch.map((x) => <li key={x}>{x}</li>)}</ul></div>
      <div className="disc">{t.disc}</div>
    </div>
  );
}

export default function Lens() {
  const en = isEN();
  const t = TXT[en ? "en" : "ko"];
  const ex = EXAMPLE[en ? "en" : "ko"];
  const faq = FAQ[en ? "en" : "ko"];
  const [url, setUrl] = useState("");
  const [ticker, setTicker] = useState("");
  const [thesis, setThesis] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [out, setOut] = useState(null); // "report" | "queued"
  const [res, setRes] = useState(null);
  const [open, setOpen] = useState(-1);
  const outRef = useRef(null);

  useEffect(() => { track("lens_page_view", { channel: channel() }); document.title = en ? "Bad News Checker" : "🚨 악재 판독기"; }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const fill = () => {
    setUrl(EX_URL); setTicker(ex.ticker); setThesis(ex.thesis); setErr(""); setOut(null);
    track("lens_example_fill");
  };
  const isExample = url.trim() === EX_URL && thesis.trim() === ex.thesis && ticker.trim() === ex.ticker; /* 예시를 고쳐 넣으면 실제 AI로 판독 */
  const run = async () => {
    setErr("");
    if (!/^https?:\/\/\S+/.test(url.trim()) || !thesis.trim()) { setErr(t.need); return; }
    setBusy(true); setOut(null); setRes(null);
    track("lens_submit", { example: isExample, has_ticker: !!ticker.trim() });
    const done = () => { setBusy(false); setTimeout(() => outRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60); };
    if (isExample) {
      await new Promise((r) => setTimeout(r, 1400));
      setRes({ verdict: "mixed", head: ex.head, title: "", url: EX_URL, thesis: ex.thesis, why: ex.why, against: ex.against, watch: ex.watch });
      setOut("report"); done(); return;
    }
    /* 요청은 항상 기록(판독 데이터 누적), 판독은 AI로 즉시 시도 */
    if (supabaseEnabled) {
      supabase.from("news_checks").insert({ url: url.trim(), ticker: ticker.trim() || null, thesis: thesis.trim(), channel: channel() || null }).then(() => {}, () => {});
    }
    let live = null;
    try {
      const r = await fetch("/api/judge", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: url.trim(), ticker: ticker.trim(), thesis: thesis.trim(), lang: en ? "en" : "ko" }) });
      const j = await r.json();
      if (j.ok) live = j.result;
      track("lens_judge", { ok: !!j.ok, err: j.error || "", verdict: j.result?.verdict || "", model: j.model || "", fetched: j.result?.fetched });
    } catch { track("lens_judge", { ok: false, err: "network" }); }
    if (live) { setRes({ ...live, url: url.trim(), thesis: thesis.trim() }); setOut("report"); }
    else { track("news_check_submit", { ok: supabaseEnabled, where: "lens_page_fallback" }); setOut("queued"); }
    done();
  };

  return (
    <div className="ndl">
      <div className="top">
        <button className="brand" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>{t.brand}</button>
        <div className="lang">
          <button className={!en ? "on" : ""} onClick={() => setLang("ko")}>KO</button>
          <button className={en ? "on" : ""} onClick={() => setLang("en")}>EN</button>
        </div>
      </div>

      <main>
        <h1>{t.h1}</h1>
        <p className="sub">{t.sub}</p>

        <div className="card">
          <label className="drop">
            <span className="ic">🔗</span>
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder={t.drop} inputMode="url" />
          </label>
          <div className="prompt">
            <p>{t.p1a} <input className="slot tk" value={ticker} onChange={(e) => setTicker(e.target.value)} placeholder={t.tkPh} /> {t.p1b}</p>
            <textarea className="slot" value={thesis} onChange={(e) => setThesis(e.target.value)} placeholder={t.thPh} rows={2} />
            <p>{t.p2}</p>
            <p>{t.fmt}</p>
            <p>{t.f1}</p><p>{t.f2}</p><p>{t.f3}</p><p>{t.f4}</p>
          </div>
        </div>

        <div className="btns">
          <button className="ex" onClick={fill}>{t.ex}</button>
          <button className="go" onClick={run} disabled={busy}>{busy ? <><span className="spin" />{t.going}</> : t.go}</button>
        </div>
        {err && <div className="err">{err}</div>}
        <div className="aihint">{t.ai}</div>

        {out && (
          <div className="out" ref={outRef}>
            {out === "report" && res ? <Report r={res} t={t} en={en} /> : <div className="note">{t.queued(ticker.trim())}</div>}
            <Price t={t} ticker={ticker.trim()} />
          </div>
        )}

        <section className="faq">
          <h2>{t.faqH}</h2>
          {faq.map(([q, a], i) => (
            <div key={q} className={`acc ${open === i ? "open" : ""}`}>
              <button className="acc-h" onClick={() => { setOpen(open === i ? -1 : i); if (open !== i) track("faq_open", { q: i }); }}>{q}<span className="pm">+</span></button>
              {open === i && <div className="acc-b">{a}</div>}
            </div>
          ))}
        </section>
      </main>

      <footer>
        {t.foot}<br />
        <a href="/heatmap">{t.heat}</a> · <a href="/privacy">{t.privacy}</a>
      </footer>
    </div>
  );
}
