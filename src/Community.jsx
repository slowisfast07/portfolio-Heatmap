import React, { useState, useEffect, useCallback } from "react";
import { supabase, supabaseEnabled } from "./supabase.js";
import { priceVariant, priceText } from "./price.js";
import { isEN } from "./i18n.js";

/* ------------------------------------------------------------------ *
 *  커뮤니티: ① 뉴스 링크 판독 요청 + 공개 아카이브  ② 공개 의견 게시판   *
 *  결과(판독 리포트)는 베타 기간 동안 운영자가 직접 채운다 (오즈의 마법사) *
 * ------------------------------------------------------------------ */

const VERDICT = {
  noise: ["노이즈", "#7C8696"], st_good: ["단기 호재", "#4C9BE8"], st_bad: ["단기 악재", "#B07CE8"],
  ok: ["단기 악재·장기 호재", "#22C57B"], lt_good: ["장기 호재", "#14A061"], amb: ["혼조·관찰", "#F5C142"], risk: ["장기 악재", "#E84C3C"],
};
const PAY = { yes: ["", "#22C57B"], maybe: ["가격에 따라 고민", "#F5C142"], no: ["돈 내고는 안 써요", "#7C8696"] };

const channel = () => { try { return new URLSearchParams(window.location.search).get("from") || ""; } catch { return ""; } };
const ago = (iso) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "방금"; if (m < 60) return `${m}분 전`; const h = Math.round(m / 60); if (h < 24) return `${h}시간 전`; return `${Math.round(h / 24)}일 전`;
};
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

function useTable(table, limit) {
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    if (!supabaseEnabled) { setErr("off"); return; }
    const { data, error } = await supabase.from(table).select("*").order("created_at", { ascending: false }).limit(limit);
    if (error) setErr(error.message); else { setErr(""); setRows(data || []); }
  }, [table, limit]);
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);
  return [rows, load, err];
}

const CRITERIA = [
  ["1", "내 산 이유를 건드리나", "적어 둔 투자 근거 중 어느 것과도 관련이 없으면 → 노이즈"],
  ["2", "숫자가 바뀌나", "매출·이익·점유율·현금 같은 펀더멘털에 닿는 경로가 있나. 주가·분위기만 흔들면 → 단기"],
  ["3", "오래 가나", "한 분기로 끝나는 일회성인가, 1년 이상 가는 구조 변화(계약·규제·기술·경쟁자)인가 → 단기 / 장기"],
  ["4", "근거를 강화하나 약화하나", "투자 근거를 받쳐 주면 호재, 무너뜨리면 악재. 양쪽 증거가 섞이면 → 혼조·관찰"],
];
const OBJECTIVE = [
  "모든 뉴스에 같은 4가지 질문을 같은 순서로 적용해요",
  "판정마다 근거가 된 문장과, 건드린 '산 이유'를 함께 적어요",
  "사실(기사 내용)과 해석(판독)을 나눠서 보여 줘요",
  "같은 뉴스를 두 번 판독해 결과가 다르면 '혼조·관찰'로 내려요",
  "판독 30일·90일 뒤 실적과 주가로 맞았는지 채점해 공개할 예정이에요",
];
const VS_LLM = [
  ["기억", "산 이유를 한 번 적어 두면 매번 다시 설명할 필요가 없어요"],
  ["먼저 찾아옴", "물어보기 전에 매일 아침 내 종목 뉴스를 판독해 보내요"],
  ["성적표", "지난 판독이 맞았는지 기록해요. 일반 챗봇은 자기 답을 채점하지 않아요"],
  ["같은 기준", "질문을 어떻게 하든 같은 4단계 기준으로 판정해요"],
];
function Criteria({ th }) {
  const card = { background: th.band, borderRadius: 12, padding: "12px 14px" };
  const h = { fontSize: 13, fontWeight: 600, color: th.text, marginBottom: 8 };
  return (
    <div id="lens-criteria" style={{ marginTop: 18, display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
      <div style={card}>
        <div style={h}>판독 기준: 4가지 질문</div>
        {CRITERIA.map(([n, q, d]) => (
          <div key={n} style={{ display: "flex", gap: 8, marginBottom: 7 }}>
            <span style={{ flex: "none", width: 18, height: 18, borderRadius: 9, background: th.panelAlt, color: th.text, fontSize: 11, fontWeight: 600, display: "grid", placeItems: "center" }}>{n}</span>
            <div style={{ fontSize: 12.5, lineHeight: 1.5 }}><b style={{ color: th.text }}>{q}</b><div style={{ color: th.textDim }}>{d}</div></div>
          </div>
        ))}
      </div>
      <div style={card}>
        <div style={h}>객관성을 지키는 방법</div>
        {OBJECTIVE.map((t) => <div key={t} style={{ fontSize: 12.5, color: th.textDim, lineHeight: 1.5, marginBottom: 6 }}>· {t}</div>)}
      </div>
      <div style={card}>
        <div style={h}>ChatGPT에 붙여 넣는 것과 다른 점</div>
        {VS_LLM.map(([k, d]) => <div key={k} style={{ fontSize: 12.5, lineHeight: 1.5, marginBottom: 6 }}><b style={{ color: th.text }}>{k}</b> <span style={{ color: th.textDim }}>{d}</span></div>)}
      </div>
    </div>
  );
}

export function NewsCheck({ th, track, Panel }) {
  const [rows, reload, err] = useTable("news_checks", 20);
  const [url, setUrl] = useState("");
  const [ticker, setTicker] = useState("");
  const [thesis, setThesis] = useState("");
  const [state, setState] = useState("idle");
  const submit = async () => {
    if (!/^https?:\/\/\S+\.\S+/.test(url.trim())) { setState("invalid"); return; }
    setState("sending");
    const { error } = await supabase.from("news_checks").insert({ url: url.trim(), ticker: ticker.trim() || null, thesis: thesis.trim() || null, channel: channel() || null });
    track("news_check_submit", { ok: !error, has_ticker: !!ticker.trim(), has_thesis: !!thesis.trim() });
    if (error) { setState("fail"); return; }
    setUrl(""); setTicker(""); setThesis(""); setState("done"); reload();
  };
  const inp = { background: th.inputBg, border: `1px solid ${th.border}`, color: th.text, borderRadius: 10, padding: "11px 12px", fontSize: 14, fontFamily: "inherit", width: "100%", boxSizing: "border-box" };
  return (
    <Panel th={th} title="뉴스 판독 요청" sub="궁금한 뉴스 링크를 넣으면, 그 종목에 단기·장기 어떤 영향인지 판독 리포트를 남겨드려요">
      <div style={{ display: "grid", gap: 8 }}>
        <input id="newscheck-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="뉴스 링크 (https://...)" style={inp} />
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,2fr)", gap: 8 }}>
          <input value={ticker} onChange={(e) => setTicker(e.target.value)} placeholder="종목 (예: NVDA, 삼성전자)" style={inp} />
          <input value={thesis} onChange={(e) => setThesis(e.target.value)} placeholder="내가 이 종목을 산 이유 (선택)" style={inp} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <button className="ph-btn ph-primary" onClick={submit} disabled={state === "sending" || err === "off"}
            style={{ background: th.accent, color: th.onAccent, border: "none", padding: "10px 20px", borderRadius: 9999, fontWeight: 600, fontSize: 14, cursor: "pointer" }}>{state === "sending" ? "보내는 중…" : "판독 요청하기"}</button>
          <span style={{ fontSize: 12, color: state === "invalid" || state === "fail" ? "#E84C3C" : th.textFaint }}>
            {state === "invalid" ? "링크를 확인해 주세요 (https://로 시작)." : state === "fail" ? "전송에 실패했어요. 잠시 후 다시 시도해 주세요." : state === "done" ? "접수됐어요. 베타 기간에는 사람이 함께 검토해서 보통 하루 안에 결과가 아래에 올라와요." : "요청과 결과는 아래 아카이브에 공개돼요. 이메일 같은 개인정보는 적지 마세요."}
          </span>
        </div>
      </div>
      {state === "done" && (
        <div style={{ marginTop: 10, padding: "12px 14px", borderRadius: 12, background: th.band, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ fontSize: 13, color: th.text, fontWeight: 700, flex: "1 1 220px" }}>기다리는 동안 예시 판독을 먼저 보거나, 결과를 메일로 받아 보세요.</span>
          <button className="ph-btn" onClick={() => { track("newscheck_next", { to: "example" }); window.dispatchEvent(new CustomEvent("ph:lens-guide", { detail: "example" })); }}
            style={{ background: "transparent", color: th.text, border: `1px solid ${th.border}`, padding: "8px 14px", borderRadius: 9999, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>예시 판독 보기</button>
          <button className="ph-btn" onClick={() => { track("newscheck_next", { to: "email" }); window.dispatchEvent(new CustomEvent("ph:lens-guide", { detail: "email" })); }}
            style={{ background: th.accent, color: th.onAccent, border: "none", padding: "8px 14px", borderRadius: 9999, fontWeight: 600, fontSize: 13, cursor: "pointer" }}>결과 메일로 받기</button>
        </div>
      )}
      <Criteria th={th} />
      <div style={{ marginTop: 16 }}>
        <div style={{ fontSize: 12.5, fontWeight: 700, color: th.textDim, marginBottom: 8 }}>판독 아카이브 {rows.length ? `· 최근 ${rows.length}건` : ""}</div>
        {err && err !== "off" && <div style={{ fontSize: 12, color: th.textFaint }}>아카이브를 불러오지 못했어요.</div>}
        {!rows.length && !err && <div style={{ fontSize: 12.5, color: th.textFaint }}>아직 요청이 없어요. 첫 번째로 판독을 맡겨 보세요.</div>}
        <div style={{ display: "grid", gap: 8 }}>
          {rows.map((r) => {
            const v = r.verdict && VERDICT[r.verdict];
            return (
              <div key={r.id} style={{ background: th.band, borderLeft: `4px solid ${v ? v[1] : th.border}`, borderRadius: 10, padding: "10px 12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 11.5, color: th.textFaint }}>
                  {r.ticker && <b style={{ color: th.text, fontSize: 12.5 }}>{r.ticker}</b>}
                  {v ? <span style={{ background: v[1], color: "#fff", fontWeight: 700, borderRadius: 4, padding: "1px 7px" }}>{v[0]}</span>
                     : <span style={{ border: `1px dashed ${th.border}`, borderRadius: 4, padding: "0 7px" }}>판독 대기 중</span>}
                  <a href={r.url} target="_blank" rel="noopener noreferrer nofollow" style={{ color: th.accentText, textDecoration: "none" }}>{host(r.url)} ↗</a>
                  <span style={{ marginLeft: "auto" }}>{ago(r.created_at)}</span>
                </div>
                {r.thesis && <div style={{ fontSize: 12, color: th.textDim, marginTop: 4 }}>산 이유: {r.thesis}</div>}
                {r.report && <div style={{ fontSize: 13, color: th.text, marginTop: 6, lineHeight: 1.55, whiteSpace: "pre-wrap" }}>{r.report}</div>}
              </div>
            );
          })}
        </div>
      </div>
    </Panel>
  );
}

export function Comments({ th, track, Panel }) {
  const price = React.useMemo(() => priceVariant(), []);
  const [rows, reload, err] = useTable("comments", 50);
  const [nick, setNick] = useState("");
  const [body, setBody] = useState("");
  const [pay, setPay] = useState("");
  const [state, setState] = useState("idle");
  const submit = async () => {
    if (body.trim().length < 2) { setState("invalid"); return; }
    setState("sending");
    const { error } = await supabase.from("comments").insert({ nickname: nick.trim() || "익명", body: body.trim(), pay: pay || null, channel: channel() || null });
    track("comment_submit", { ok: !error, pay: pay || "none", price, len: body.trim().length });
    if (error) { setState("fail"); return; }
    setBody(""); setPay(""); setState("done"); reload();
  };
  const inp = { background: th.inputBg, border: `1px solid ${th.border}`, color: th.text, borderRadius: 10, padding: "11px 12px", fontSize: 14, fontFamily: "inherit", width: "100%", boxSizing: "border-box" };
  const counts = rows.reduce((a, r) => { if (r.pay) a[r.pay] = (a[r.pay] || 0) + 1; return a; }, {});
  return (
    <Panel th={th} title="이 판독기, 솔직하게 평가해 주세요" sub="남긴 의견은 모두에게 공개돼요. 아직 만드는 중이라 쓴소리가 제일 도움이 돼요">
      <div style={{ borderRadius: 16, border: `1px solid ${th.border}` }}>
        <div style={{ borderRadius: 16, padding: "16px 18px", display: "grid", gap: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: th.text }}>{isEN() ? `Would you pay ${priceText(price)}?` : `${priceText(price)}이라면?`}</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {Object.entries(PAY).map(([k, [label, c]]) => (
              <button key={k} className="ph-btn" onClick={() => { setPay(pay === k ? "" : k); track("comment_pay_pick", { pay: k, price }); }}
                style={{ border: `1px solid ${pay === k ? th.text : th.border}`, background: pay === k ? th.panelAlt : "transparent", color: th.text, borderRadius: 999, padding: "6px 13px", fontSize: 12.5, fontWeight: pay === k ? 600 : 400, cursor: "pointer" }}>
                {k === "yes" ? (isEN() ? "Yes, I'd pay" : `${priceText(price)}이면 쓸래요`) : label}
              </button>
            ))}
          </div>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3}
            placeholder="예) 판독이 맞는 것 같다/틀린 것 같다, 이런 기능이 있으면 돈 내고 쓰겠다, 일반 챗GPT랑 뭐가 다른지 모르겠다…"
            style={{ ...inp, resize: "vertical", lineHeight: 1.5 }} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input value={nick} onChange={(e) => setNick(e.target.value)} placeholder="닉네임 (선택)" maxLength={20} style={{ ...inp, flex: 1, minWidth: 140, width: "auto" }} />
            <button className="ph-btn ph-primary" onClick={submit} disabled={state === "sending" || err === "off"}
              style={{ background: th.accent, color: th.onAccent, border: "none", padding: "10px 20px", borderRadius: 9999, fontWeight: 600, fontSize: 14, cursor: "pointer" }}>{state === "sending" ? "올리는 중…" : "의견 남기기"}</button>
          </div>
          {state === "invalid" && <div style={{ fontSize: 12, color: "#E84C3C" }}>내용을 두 글자 이상 적어 주세요.</div>}
          {state === "fail" && <div style={{ fontSize: 12, color: "#E84C3C" }}>올리지 못했어요. 잠시 후 다시 시도해 주세요.</div>}
          {state === "done" && <div style={{ fontSize: 12.5, color: "#22C57B", fontWeight: 700 }}>고마워요! 아래에 올라갔어요.</div>}
        </div>
      </div>
      <div style={{ marginTop: 14, display: "grid", gap: 8 }}>
        {!rows.length && !err && <div style={{ fontSize: 12.5, color: th.textFaint }}>아직 의견이 없어요. 첫 의견을 남겨 주세요.</div>}
        {rows.map((r) => (
          <div key={r.id} style={{ background: th.band, borderRadius: 10, padding: "10px 12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11.5, color: th.textFaint, flexWrap: "wrap" }}>
              <b style={{ color: th.text, fontSize: 12.5 }}>{r.nickname}</b>
              {r.pay && PAY[r.pay] && <span style={{ background: PAY[r.pay][1], color: "#fff", fontWeight: 700, borderRadius: 4, padding: "1px 7px" }}>{PAY[r.pay][0]}</span>}
              <span style={{ marginLeft: "auto" }}>{ago(r.created_at)}</span>
            </div>
            <div style={{ fontSize: 13.5, color: th.text, marginTop: 4, lineHeight: 1.55, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{r.body}</div>
          </div>
        ))}
      </div>
    </Panel>
  );
}
