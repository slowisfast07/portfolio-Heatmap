import React, { useState, useMemo } from "react";
import LENS_DEMO_KO from "./lensDemo.json";
import LENS_DEMO_EN from "./lensDemo.en.json";
import { isEN } from "./i18n.js";
import { priceVariant, priceText } from "./price.js";
import { thesisHint } from "./thesisHints.js";
const LENS_DEMO = isEN() ? LENS_DEMO_EN : LENS_DEMO_KO;

/* ------------------------------------------------------------------ *
 *  NEWS LENS — Needle(뉴스 노이즈 필터)를 히트맵에 통합한 기능          *
 *  보유 종목 + 내 투자 근거 → AI가 최근 뉴스 3건을 장기 관점 4색으로 분류 *
 * ------------------------------------------------------------------ */

export const LENS_COLORS = { noise: "#7C8696", ok: "#22C57B", amb: "#F5C142", risk: "#E84C3C" };
export const LENS_LABEL = { noise: "단기 노이즈", ok: "단기 악재·장기 호재", amb: "혼조·관찰", risk: "장기 악재" };
const LENS_RANK = { noise: 0, ok: 1, amb: 2, risk: 3 };

export function impClass(x) {
  x = (x || "").toLowerCase();
  if (x.includes("risk") || x.includes("위협")) return "risk";
  if (x.includes("ok") || x.includes("long") || x.includes("호재") || x.includes("positive")) return "ok";
  if (x.includes("amb") || x.includes("애매") || x.includes("혼조") || x.includes("mixed") || x.includes("watch")) return "amb";
  return "noise";
}

/* 종목의 대표 신호 = 브리핑 뉴스 중 가장 심각한 색 */
export function lensSignal(brief) {
  if (!brief || !Array.isArray(brief.news) || !brief.news.length) return null;
  return brief.news.map((n) => impClass(n.impact)).sort((a, b) => LENS_RANK[b] - LENS_RANK[a])[0];
}

function demoKey(h) {
  const s = `${h.ticker || ""} ${h.name || ""}`.toLowerCase();
  if (/\bnvda\b|nvidia|엔비디아/.test(s)) return "NVDA";
  if (/\biren\b|iris energy|아이렌/.test(s)) return "IREN";
  return null;
}

const gnews = (q) => isEN() ? `https://news.google.com/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en` : `https://news.google.com/search?q=${encodeURIComponent(q)}&hl=ko&gl=KR&ceid=KR:ko`;

async function callClaude(body, signal) {
  const r = await fetch("/api/claude", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
  if (!r.ok) { const t = await r.text().catch(() => ""); throw new Error(r.status === 429 ? "limit" : t.includes("ANTHROPIC_API_KEY") ? "nokey" : "llm"); }
  return r.json();
}

function parseJSON(data) {
  const text = (data.content || []).filter((x) => x.type === "text").map((x) => x.text).join("").replace(/```json|```/g, "").trim();
  return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
}

export function demoBriefFor(h) {
  const key = demoKey(h);
  if (!key) return null;
  const d = LENS_DEMO[key];
  return {
      demo: true, ts: Date.now(), thesis: d.thesis, consensus: d.consensus, consensus_points: d.consensus_points,
      news: d.news.map((n) => ({ ...n, url: gnews(n.headline) })), sell_alerts: d.sell_alerts, watch_items: d.watch_items,
  };
}

export async function runBriefing(h) {
  const key = demoKey(h);
  if (key) {
    const d = LENS_DEMO[key];
    return {
      demo: true, ts: Date.now(), thesis: d.thesis, consensus: d.consensus, consensus_points: d.consensus_points,
      news: d.news.map((n) => ({ ...n, url: gnews(n.headline) })), sell_alerts: d.sell_alerts, watch_items: d.watch_items,
    };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 45000);
  try {
    const data = await callClaude({
      model: "claude-sonnet-4-6", max_tokens: 2000,
      tools: [{ type: "web_search_20250305", name: "web_search" }],
      messages: [{
        role: "user",
        content: `You are an AI investing coach for a LONG-TERM investor. Use web search. No buy/sell advice — frame everything as the investor's own checklist.
Stock/company: "${h.name || h.ticker}" (ticker: ${h.ticker}).
Investor's long-term thesis: "${(h.thesis || "").trim() || "(not provided — judge general long-term materiality)"}".

Produce:
A) news: the 3 most important items from the last 2 weeks for THIS long-term investor, each classified:
   "noise"=short-term/irrelevant, "long_term_ok"=looks bad short-term but doesn't break (or helps) the thesis, "ambiguous"=mixed/watch, "risk"=threatens the long-term thesis.
B) consensus_thesis + consensus_points: the rationale most investors in this stock share (2-3 bullets).
C) sell_alerts: 2-3 concrete "if this kind of news appears, re-examine the position" signals derived from the user's thesis.
D) watch_items: 2-3 specific milestones/metrics to keep watching, derived from the thesis.

Return ONLY JSON (no markdown):
{"consensus_thesis":"","consensus_points":[""],"news":[{"headline":"","source":"","url":"https://","impact":"noise|long_term_ok|ambiguous|risk","why":""}],"sell_alerts":[""],"watch_items":[""]}
Exactly 3 news items with real URLs. Write all prose in Korean.`,
      }],
    }, ctrl.signal);
    const o = parseJSON(data);
    if (!o.news || !o.news.length) throw new Error("empty");
    return {
      ts: Date.now(), consensus: o.consensus_thesis, consensus_points: o.consensus_points || [],
      news: o.news.slice(0, 3), sell_alerts: o.sell_alerts || [], watch_items: o.watch_items || [],
    };
  } finally { clearTimeout(timer); }
}

function SignalChip({ c, small }) {
  if (!c) return <span style={{ fontSize: small ? 10.5 : 11.5, color: "#8a909a", border: "1px dashed #8a909a", borderRadius: 9999, padding: small ? "2px 8px" : "3px 10px", whiteSpace: "nowrap" }}>점검 전</span>;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: small ? 10.5 : 11.5, fontWeight: 700, color: LENS_COLORS[c], background: LENS_COLORS[c] + "22", borderRadius: 9999, padding: small ? "2px 8px" : "3px 10px", whiteSpace: "nowrap" }}>
      <span style={{ width: 7, height: 7, borderRadius: 9999, background: LENS_COLORS[c] }} />{LENS_LABEL[c]}
    </span>
  );
}

export function LensLegend({ th }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "flex-end", marginTop: 12, flexWrap: "wrap" }}>
      <span style={{ fontSize: 10.5, color: th.textFaint }}>내 투자 근거 기준</span>
      {["noise", "ok", "amb", "risk"].map((c) => (
        <span key={c} style={{ background: LENS_COLORS[c], color: c === "amb" ? "#1a1a1a" : "#fff", fontSize: 10.5, fontWeight: 700, padding: "3px 9px", borderRadius: 4 }}>{LENS_LABEL[c]}</span>
      ))}
      <span style={{ fontSize: 10.5, color: th.textFaint }}>· 흐린 칸은 아직 점검 전 (오늘 등락률)</span>
    </div>
  );
}

function List({ th, icon, title, items }) {
  if (!items || !items.length) return null;
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: th.textDim, marginBottom: 6 }}>{icon} {title}</div>
      {items.map((s, i) => <div key={i} style={{ fontSize: 13, color: th.text, lineHeight: 1.55, padding: "3px 0 3px 10px", borderLeft: `2px solid ${th.border}`, marginBottom: 4 }}>{s}</div>)}
    </div>
  );
}


function ThesisInput({ th, h, onUpdate, track }) {
  const en = isEN();
  const hint = useMemo(() => thesisHint(h, en), [h.ticker, h.name, h.sector, en]); // eslint-disable-line react-hooks/exhaustive-deps
  const v = h.thesis || "";
  const showGhost = hint && hint.startsWith(v) && v.length < hint.length;
  const fill = (how) => { onUpdate(h.id, { thesis: hint }); track("thesis_tab_fill", { ticker: h.ticker, how }); };
  const box = { width: "100%", padding: "10px 12px", fontSize: 13.5, fontFamily: "inherit", lineHeight: 1.5, borderRadius: 10, whiteSpace: "pre-wrap", wordBreak: "break-word", boxSizing: "border-box" };
  return (
    <div style={{ marginTop: 6 }}>
      <div style={{ position: "relative" }}>
        {showGhost && <div aria-hidden style={{ position: "absolute", inset: 0, background: th.inputBg, borderRadius: 10 }} />}
        {showGhost && (
          <div aria-hidden style={{ ...box, position: "absolute", inset: 0, border: "1px solid transparent", pointerEvents: "none", overflow: "hidden" }}>
            <span style={{ color: "transparent" }}>{v}</span>
            <span style={{ color: th.textFaint, opacity: 0.75 }}>{hint.slice(v.length)}</span>
            <span style={{ marginLeft: 6, fontSize: 10.5, fontWeight: 700, color: th.textDim, border: `1px solid ${th.border}`, borderRadius: 5, padding: "0 5px", whiteSpace: "nowrap" }}>Tab ↹</span>
          </div>
        )}
        <textarea value={v} rows={2}
          onChange={(e) => onUpdate(h.id, { thesis: e.target.value })}
          onKeyDown={(e) => { if (e.key === "Tab" && !e.shiftKey && showGhost) { e.preventDefault(); fill("tab"); } }}
          onBlur={() => { if (v.trim()) track("thesis_written", { ticker: h.ticker, len: v.trim().length, same_as_hint: v === hint }); }}
          style={{ ...box, display: "block", position: "relative", background: showGhost ? "transparent" : th.inputBg, border: `1px solid ${th.border}`, color: th.text, resize: "vertical", minHeight: 64 }} />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
        <span style={{ fontSize: 11.5, color: th.textFaint }}>왜 샀는지 한두 줄로 적어 주세요. 모르겠으면 Tab 키나 오른쪽 버튼으로 시장의 일반적인 근거를 채운 뒤 내 말로 고쳐 보세요.</span>
        {showGhost && <button className="ph-btn" onClick={() => fill("button")} style={{ marginLeft: "auto", background: "transparent", border: `1px solid ${th.border}`, color: th.text, borderRadius: 999, padding: "4px 10px", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}>↹ 추천 근거로 채우기</button>}
      </div>
    </div>
  );
}

function LensRow({ th, h, open, onToggle, onUpdate, track, submitFeedback }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const b = h.brief;
  const sig = lensSignal(b);
  const run = async () => {
    setBusy(true); setErr("");
    track("lens_brief_run", { ticker: h.ticker, thesis: !!(h.thesis || "").trim() });
    try {
      const brief = await runBriefing(h);
      const patch = { brief };
      if (brief.demo && !(h.thesis || "").trim() && brief.thesis) patch.thesis = brief.thesis;
      onUpdate(h.id, patch);
    }
    catch (e) { track("lens_brief_fail", { reason: e.message }); setErr(e.message === "nokey" ? "지금은 무료 베타라 실시간 분석이 잠시 닫혀 있어요. NVDA·IREN 예시로 먼저 체험해 보시고, 위 칸에 이메일을 남겨 주시면 정식 버전을 가장 먼저 쓰실 수 있게 알려드릴게요." : e.message === "limit" ? "오늘 사용 한도에 도달했어요. 내일 다시 시도해 주세요." : "브리핑을 가져오지 못했어요. 잠시 후 다시 시도해 주세요."); }
    finally { setBusy(false); }
  };
  return (
    <div id={`lens-${h.id}`} style={{ scrollMarginTop: 120, border: `1px solid ${open ? th.borderHover : th.border}`, borderRadius: 14, background: th.panel, overflow: "hidden" }}>
      <button className="ph-btn" onClick={onToggle} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", background: "transparent", border: "none", color: th.text, cursor: "pointer", textAlign: "left" }}>
        <span style={{ width: 10, height: 10, borderRadius: 3, background: sig ? LENS_COLORS[sig] : th.heatNeu, flexShrink: 0 }} />
        <span style={{ fontWeight: 700, fontSize: 14 }}>{h.ticker}</span>
        <span style={{ fontSize: 12.5, color: th.textDim, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1, minWidth: 0 }}>{h.name}</span>
        <SignalChip c={sig} small />
        <span style={{ color: th.textFaint, fontSize: 12 }}>{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div style={{ padding: "0 14px 16px" }}>
          <label style={{ fontSize: 12, fontWeight: 700, color: th.textDim }}>나의 장기 투자 근거</label>
          <ThesisInput th={th} h={h} onUpdate={onUpdate} track={track} />
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
            <button className="ph-btn ph-primary" disabled={busy} onClick={run}
              style={{ background: th.accent, color: th.onAccent, border: "none", padding: "9px 18px", borderRadius: 9999, fontWeight: 700, fontSize: 13, cursor: busy ? "wait" : "pointer", opacity: busy ? 0.7 : 1 }}>
              {busy ? "뉴스 읽는 중… (최대 30초)" : b ? "↻ 다시 점검" : "뉴스 점검하기"}
            </button>
            {b && <span style={{ fontSize: 11.5, color: th.textFaint }}>{b.demo ? "예시 데이터 · " : ""}{new Date(b.ts).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })} 기준</span>}
          </div>
          {err && <div style={{ marginTop: 10, fontSize: 12.5, color: LENS_COLORS.risk }}>{err}</div>}
          {!b && submitFeedback && <Preorder th={th} track={track} submitFeedback={submitFeedback} where="row" ticker={h.ticker} thesis={h.thesis || ""} />}
          {b && (
            <div style={{ marginTop: 14 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {b.news.map((n, i) => {
                  const c = impClass(n.impact);
                  return (
                    <a key={i} href={n.url || gnews(n.headline)} target="_blank" rel="noopener noreferrer" onClick={() => track("lens_headline_click", { impact: c })}
                      style={{ display: "block", textDecoration: "none", color: th.text, background: th.band, borderLeft: `4px solid ${LENS_COLORS[c]}`, borderRadius: 10, padding: "10px 12px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}><SignalChip c={c} small /><span style={{ fontSize: 11, color: th.textFaint }}>{n.source}</span></div>
                      <div style={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.45 }}>{n.headline}</div>
                      {n.why && <div style={{ fontSize: 12.5, color: th.textDim, lineHeight: 1.55, marginTop: 4 }}>{n.why}</div>}
                    </a>
                  );
                })}
              </div>
              {submitFeedback && <Preorder th={th} track={track} submitFeedback={submitFeedback} where="row" ticker={h.ticker} thesis={h.thesis || ""} />}
              <List th={th} icon="🚨" title="이런 뉴스가 나오면 다시 점검" items={b.sell_alerts} />
              <List th={th} icon="👀" title="계속 지켜볼 것" items={b.watch_items} />
              {b.consensus && <List th={th} icon="💡" title="시장의 일반적인 투자 근거" items={[b.consensus, ...(b.consensus_points || [])]} />}
              <p style={{ fontSize: 11, color: th.textFaint, marginTop: 12, lineHeight: 1.5 }}>AI가 내 투자 근거를 기준으로 정리한 참고 정보이며, 매매 권유나 투자 자문이 아닙니다. 원문 기사를 꼭 확인하세요.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Preorder({ th, track, submitFeedback, where = "bottom", ticker = "", thesis = "" }) {
  const en = isEN();
  const price = useMemo(() => priceVariant(), []);
  const pt = priceText(price);
  const [email, setEmail] = useState("");
  const [tickers, setTickers] = useState("");
  const [agree, setAgree] = useState(false);
  const [state, setState] = useState(() => { try { return localStorage.getItem("ph_preorder_done") ? "done" : "idle"; } catch { return "idle"; } });
  const [opened, setOpened] = useState(() => { try { return !!localStorage.getItem("ph_price_clicked"); } catch { return false; } });
  const touched = React.useRef(false);
  React.useEffect(() => { if (state !== "done") track("price_view", { price, where }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const touch = () => { if (!touched.current) { touched.current = true; track("preorder_click", { from: "lens", where, price }); } };
  const start = () => {
    track("price_click", { price, where });
    try { localStorage.setItem("ph_price_clicked", "1"); } catch { /* ignore */ }
    setOpened(true);
    setTimeout(() => document.querySelector(`#preorder-${where} input[type=email]`)?.focus(), 80);
  };
  const submit = async () => {
    touch();
    if (!/^\S+@\S+\.\S+$/.test(email) || !agree) { setState("invalid"); return; }
    setState("sending");
    let channel = ""; try { channel = new URLSearchParams(window.location.search).get("from") || ""; } catch { /* ignore */ }
    const r = await submitFeedback({ type: "preorder", message: `악재 판독기 베타 사전등록 (첫 한 달 무료 → 월 ${price.toLocaleString("ko-KR")}원 제시) · 관심 종목: ${tickers || "-"}`, email, meta: { from: "lens_preorder", where, channel, tickers, opened_ticker: ticker, thesis, price, plan: `first_month_free_then_${price}` } });
    track("preorder_submit", { ok: r.ok, where, price, has_tickers: !!tickers.trim() });
    if (r.ok) { try { localStorage.setItem("ph_preorder_done", "1"); } catch { /* ignore */ } }
    setState(r.ok ? "done" : "fail");
  };
  const inp = { background: th.inputBg, border: `1px solid ${th.border}`, color: th.text, borderRadius: 10, padding: "11px 12px", fontSize: 14, fontFamily: "inherit" };
  const T = en ? {
    badge: "Beta", title: "Get this for your own stocks, every morning",
    desc: `Your holdings are checked every morning and only the news that shakes your thesis is sent. Planned price: ${pt}.`,
    cta: `Start for ${pt}`, sub: "First month free if you join now",
    note: "Payments aren't open yet. Leave your email and you'll be first in when it launches, with the first month free.",
    done: "You're in. We'll let you know first when it launches. The first month is free.",
  } : {
    badge: "베타", title: "이런 분석, 내 종목으로 매일 받아보고 싶다면",
    desc: `보유 종목을 매일 아침 점검해, 내 투자 근거를 흔드는 뉴스만 골라 보내 드려요. 정식 가격은 ${pt} 예정이에요.`,
    cta: `${pt}으로 시작하기`, sub: "지금 시작하면 첫 한 달은 무료",
    note: "아직 결제는 열리지 않았어요. 이메일을 남겨 주시면 출시 때 가장 먼저, 첫 한 달 무료로 열어 드려요.",
    done: "등록됐어요. 정식 출시되면 가장 먼저 알려 드릴게요. 첫 한 달은 무료예요.",
  };
  return (
    <div id={`preorder-${where}`} style={{ marginTop: 14, borderRadius: 16, border: `1px solid ${th.border}`, background: th.panel }}>
      <div style={{ borderRadius: 16, padding: "18px 20px" }}>
        {state === "done" ? (
          <div style={{ fontSize: 14, color: th.text, fontWeight: 600, lineHeight: 1.5 }}>{T.done}</div>
        ) : (
          <>
            <div style={{ display: "inline-block", fontSize: 11.5, fontWeight: 600, color: th.textDim, background: th.panelAlt, borderRadius: 999, padding: "3px 10px", marginBottom: 10 }}>{T.badge}</div>
            <div style={{ fontSize: 17, fontWeight: 600, color: th.text, lineHeight: 1.35 }}>{T.title}</div>
            <div style={{ fontSize: 13, color: th.textDim, marginTop: 5, lineHeight: 1.55 }}>{T.desc}</div>
            {!opened ? (
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: 14 }}>
                <button className="ph-btn ph-primary" onClick={start}
                  style={{ background: th.accent, color: th.onAccent, border: "none", padding: "12px 22px", borderRadius: 9999, fontWeight: 600, fontSize: 14.5, cursor: "pointer" }}>{T.cta}</button>
                <span style={{ fontSize: 12.5, color: th.textDim }}>{T.sub}</span>
              </div>
            ) : (
              <>
                <div style={{ fontSize: 13, color: th.text, background: th.panelAlt, borderRadius: 10, padding: "10px 12px", marginTop: 12, lineHeight: 1.55 }}>{T.note}</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
                  <input value={tickers} onChange={(e) => setTickers(e.target.value)} onFocus={touch} placeholder="관심 종목 (선택, 예: TSLA, 삼성전자)" style={inp} />
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} onFocus={touch} placeholder="이메일 주소" style={{ ...inp, flex: 1, minWidth: 200 }} />
                    <button className="ph-btn ph-primary" onClick={submit} disabled={state === "sending"}
                      style={{ background: th.accent, color: th.onAccent, border: "none", padding: "11px 20px", borderRadius: 9999, fontWeight: 600, fontSize: 14, cursor: "pointer" }}>{state === "sending" ? "보내는 중…" : "먼저 써보기"}</button>
                  </div>
                </div>
                <label style={{ display: "flex", alignItems: "flex-start", gap: 6, marginTop: 8, fontSize: 11.5, color: th.textDim, cursor: "pointer", lineHeight: 1.5 }}>
                  <input type="checkbox" checked={agree} onChange={(e) => { setAgree(e.target.checked); touch(); }} style={{ marginTop: 2 }} />
                  출시 알림과 베타 안내를 위한 이메일·종목 수집에 동의합니다. 지금은 결제가 없으며, 유료 전환 시 별도로 동의를 받습니다.
                </label>
                {state === "invalid" && <div style={{ fontSize: 12, color: LENS_COLORS.risk, marginTop: 6 }}>이메일 주소와 동의 체크를 확인해 주세요.</div>}
                {state === "fail" && <div style={{ fontSize: 12, color: LENS_COLORS.risk, marginTop: 6 }}>전송에 실패했어요. 잠시 후 다시 시도해 주세요.</div>}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function StickyCta({ th, track }) {
  const [hide, setHide] = useState(() => { try { return !!localStorage.getItem("ph_preorder_done"); } catch { return false; } });
  React.useEffect(() => {
    const t = setInterval(() => { try { if (localStorage.getItem("ph_preorder_done")) setHide(true); } catch { /* ignore */ } }, 1500);
    return () => clearInterval(t);
  }, []);
  if (hide) return null;
  const narrow = typeof window !== "undefined" && window.innerWidth < 768;
  const go = () => {
    track("preorder_sticky_click", {});
    const el = document.getElementById("preorder-row");
    if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); setTimeout(() => (el.querySelector("input[type=email]") || el.querySelector("button.ph-primary"))?.focus({ preventScroll: true }), 450); }
  };
  return (
    <div style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: narrow ? 78 : 22, zIndex: 9000, width: narrow ? "calc(100% - 24px)" : "auto", maxWidth: 640 }}>
      <button className="ph-btn" onClick={go} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, justifyContent: "space-between", padding: "12px 16px", borderRadius: 9999, cursor: "pointer", background: th.panel, border: `1px solid ${th.border}`, color: th.text, boxShadow: "0 4px 12px rgba(0,0,0,.12)", textAlign: "left" }}>
        <span style={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.35, paddingLeft: 4 }}>이 분석, 내 종목으로 매일 받아보기 <span style={{ color: th.textDim, fontWeight: 400 }}>· 지금 남기면 첫 한 달 무료</span></span>
        <span style={{ background: th.accent, color: th.onAccent, fontWeight: 600, fontSize: 13, padding: "7px 14px", borderRadius: 999, whiteSpace: "nowrap" }}>먼저 써보기</span>
      </button>
    </div>
  );
}

export default function NewsLens({ th, holdings, onUpdate, focusId, setFocusId, track, submitFeedback, Panel }) {
  const [showAll, setShowAll] = useState(false);
  const list = useMemo(() => holdings.filter((h) => h.ticker && h.type !== "cash"), [holdings]);
  const shown = showAll ? list : list.slice(0, 6);
  const counts = useMemo(() => {
    const c = { noise: 0, ok: 0, amb: 0, risk: 0 };
    list.forEach((h) => { const s = lensSignal(h.brief); if (s) c[s]++; });
    return c;
  }, [list]);
  const checked = counts.noise + counts.ok + counts.amb + counts.risk;
  return (
    <Panel th={th} title="뉴스 렌즈" sub="내 투자 근거를 흔드는 뉴스만 4색으로 골라드려요">
      {list.length === 0 ? (
        <div style={{ fontSize: 13, color: th.textDim, padding: "8px 2px" }}>종목을 추가하면 종목별로 뉴스를 점검할 수 있어요.</div>
      ) : (
        <>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 12, fontSize: 12.5, color: th.textDim }}>
            <span>점검한 종목 <b style={{ color: th.text }}>{checked}</b> / {list.length}</span>
            {checked > 0 && ["risk", "amb", "ok", "noise"].filter((c) => counts[c]).map((c) => <SignalChip key={c} c={c} small />)}
            <span style={{ marginLeft: "auto", fontSize: 11.5, color: th.textFaint }}>NVDA·IREN은 예시 브리핑이 바로 보여요</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {shown.map((h) => (
              <LensRow key={h.id} th={th} h={h} open={focusId === h.id} track={track}
                onToggle={() => setFocusId(focusId === h.id ? null : h.id)} onUpdate={onUpdate} submitFeedback={submitFeedback} />
            ))}
          </div>
          {list.length > 6 && (
            <button className="ph-btn" onClick={() => setShowAll((v) => !v)} style={{ marginTop: 10, background: "transparent", border: "none", color: th.accentText, fontWeight: 700, fontSize: 12.5, cursor: "pointer", padding: 0 }}>
              {showAll ? "접기" : `나머지 ${list.length - 6}개 종목 보기`}
            </button>
          )}
        </>
      )}
      {focusId && list.some((h) => focusId === h.id) && <StickyCta th={th} track={track} />}
      {!list.some((h) => focusId === h.id) && <Preorder th={th} track={track} submitFeedback={submitFeedback} where="bottom" />}
    </Panel>
  );
}
