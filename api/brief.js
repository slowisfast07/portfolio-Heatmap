// /api/brief  —  Vercel Serverless Function (Node.js)
// 뉴스 렌즈(히트맵 뷰) 브리핑: 보유 종목 + 내 투자 근거 → 최근 2주 뉴스 3건을 장기 관점 4색으로 분류.
//
// ── 구조 (Anthropic Claude → Google Gemini 전환, 2026-12) ──────────────────
// 예전에는 /api/claude 가 Anthropic Claude(서버 웹검색 도구 web_search_20250305)를 불렀지만,
// 배포 환경에 ANTHROPIC_API_KEY 가 없어 뉴스 렌즈가 꺼져 있었다. 지금은 이미 등록되어 있는
// GEMINI_API_KEY(무료 등급)만으로 동작하도록 두 단계로 나눈다.
//   1) Google News RSS에서 이 종목의 최근 2주 헤드라인 목록을 서버가 직접 가져온다. (기사 URL은 모두 여기서 나온 실제 링크)
//   2) Gemini에게 헤드라인 "번호(id)" 목록만 주고, 3건을 고르게 분류해 JSON으로 받는다.
//      URL을 모델이 지어내지 못하도록 모델은 id만 고르고 URL은 서버가 원문 목록에서 채운다.
// 응답을 { ok, brief:{ consensus_thesis, consensus_points, news[{headline,source,url,impact,why}], sell_alerts, watch_items } } 로 준다.
//
// 환경변수
//   GEMINI_API_KEY            (필수) — /api/judge 와 같은 Google AI Studio 키
//   ALLOWED_ORIGINS           (선택) — 커스텀 도메인 쓸 때 콤마로. (같은 호스트·localhost 는 기본 허용)
//   UPSTASH_REDIS_REST_URL    (선택) — 있으면 레이트리밋 켜짐
//   UPSTASH_REDIS_REST_TOKEN  (선택)
//   RL_PER_IP_PER_DAY         (선택, 기본 30)   — IP 하나가 하루에 쓸 수 있는 호출 수
//   RL_GLOBAL_PER_DAY         (선택, 기본 1500) — 사이트 전체 하루 상한

export const config = { maxDuration: 60 };

const MODELS = ["gemini-flash-lite-latest", "gemini-2.5-flash-lite", "gemini-flash-latest", "gemini-2.5-flash"];
const MAX_BODY_BYTES = 20 * 1024;
const IMPACTS = ["noise", "long_term_ok", "ambiguous", "risk"];

/* ── 출처 검사 (다른 사이트 스크립트가 내 Gemini 무료 한도를 태우지 못하게) ───── */
function allowedHostSet() {
  const out = new Set();
  for (const raw of (process.env.ALLOWED_ORIGINS || "").split(",")) {
    const v = raw.trim();
    if (!v) continue;
    try { out.add(new URL(v.includes("://") ? v : `https://${v}`).host.toLowerCase()); } catch { /* skip */ }
  }
  for (const v of [process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_URL]) {
    if (v) out.add(v.toLowerCase());
  }
  out.add("localhost:5173");
  out.add("localhost:3000");
  return out;
}
function originOk(req) {
  const host = (req.headers.host || "").toLowerCase();
  const extra = allowedHostSet();
  const hostOf = (val) => { try { return new URL(val).host.toLowerCase(); } catch { return ""; } };
  const ok = (h) => !!h && (h === host || extra.has(h));
  const origin = req.headers.origin;
  if (origin) return ok(hostOf(origin));
  const referer = req.headers.referer;
  if (referer) return ok(hostOf(referer));
  return false; // POST 인데 Origin/Referer 둘 다 없음 → 정상 브라우저 아님
}

/* ── (선택) Upstash Redis 레이트리밋 — 환경변수 없으면 그냥 통과 ─────────────── */
async function rateLimit(ip) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const tok = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !tok) return { ok: true };

  const day = new Date().toISOString().slice(0, 10);
  const ipKey = `rl:brief:ip:${day}:${ip}`;
  const gKey = `rl:brief:all:${day}`;
  const PER_IP = Number(process.env.RL_PER_IP_PER_DAY || 30);
  const GLOBAL = Number(process.env.RL_GLOBAL_PER_DAY || 1500);
  const cmds = [
    ["INCR", ipKey], ["EXPIRE", ipKey, 172800],
    ["INCR", gKey],  ["EXPIRE", gKey, 172800],
  ];
  try {
    const r = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${tok}`, "content-type": "application/json" },
      body: JSON.stringify(cmds),
    });
    const j = await r.json();
    const ipCount = Number(j?.[0]?.result || 0);
    const gCount = Number(j?.[2]?.result || 0);
    if (gCount > GLOBAL) return { ok: false, code: 503, msg: "오늘 무료 분석 한도에 도달했어요. 내일 다시 시도해 주세요." };
    if (ipCount > PER_IP) return { ok: false, code: 429, msg: "오늘 사용 한도를 초과했어요. 잠시 후 다시 시도해 주세요." };
    return { ok: true };
  } catch {
    return { ok: true }; // 레이트리밋 인프라 장애가 서비스를 막지 않도록 fail-open
  }
}

/* ── Google News RSS: 최근 2주 헤드라인 목록 ──────────────────────────────── */
function decode(s) {
  return String(s).replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
}

function parseRss(xml, limit = 24) {
  const out = [];
  const items = String(xml || "").match(/<item>[\s\S]*?<\/item>/g) || [];
  for (const raw of items) {
    const pick = (tag) => {
      const m = raw.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`));
      return m ? decode(m[1]).trim() : "";
    };
    const srcRaw = raw.match(/<source[^>]*>([\s\S]*?)<\/source>/);
    const source = srcRaw ? decode(srcRaw[1]).trim() : "";
    let title = pick("title");
    // Google News 제목은 "헤드라인 - 언론사" 형태라 끝의 언론사 이름을 떼어 낸다.
    if (source && title.endsWith(` - ${source}`)) title = title.slice(0, -(source.length + 3)).trim();
    const url = pick("link");
    const pub = pick("pubDate");
    if (!title || !/^https?:\/\//.test(url)) continue;
    if (out.some((x) => x.title === title || x.url === url)) continue;
    out.push({ title, url, source, date: pub ? new Date(pub).toISOString().slice(0, 10) : "" });
    if (out.length >= limit) break;
  }
  return out;
}

const rssCache = new Map(); // query key -> { ts, items } (웜 인스턴스에서만 재사용, 10분)
const RSS_TTL = 10 * 60 * 1000;

async function fetchHeadlines(query, lang) {
  const hl = lang === "en" ? "hl=en-US&gl=US&ceid=US:en" : "hl=ko&gl=KR&ceid=KR:ko";
  const cacheKey = `${lang}:${query}`;
  const hit = rssCache.get(cacheKey);
  if (hit && Date.now() - hit.ts < RSS_TTL) return hit.items;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(`https://news.google.com/rss/search?q=${encodeURIComponent(query)}&${hl}`, {
      signal: ctrl.signal,
      headers: { "user-agent": "Mozilla/5.0 (compatible; PortfolioHeatmap/1.0)", accept: "application/rss+xml, application/xml, text/xml" },
    });
    if (!r.ok) return [];
    const items = parseRss((await r.text()).slice(0, 500000));
    if (items.length) {
      if (rssCache.size > 60) rssCache.clear();
      rssCache.set(cacheKey, { ts: Date.now(), items });
    }
    return items;
  } catch {
    return [];
  } finally { clearTimeout(timer); }
}

function queryCandidates(ticker, name) {
  const t = String(ticker || "").replace(/"/g, "").trim();
  const n = String(name || "").replace(/"/g, "").trim();
  const out = [];
  if (n) out.push(`"${n}" when:14d`);
  if (t && t.toLowerCase() !== n.toLowerCase() && !/\.(KS|KQ)$/i.test(t)) out.push(`"${t}" when:14d`);
  return out;
}

/* ── Gemini 호출 ──────────────────────────────────────────────────────────── */
const buildPrompt = ({ ticker, name, thesis, lang, items }) => `You are an AI investing coach for a LONG-TERM investor. No buy/sell advice — frame everything as the investor's own checklist.
Stock/company: "${name || ticker}" (ticker: ${ticker || "-"}).
Investor's long-term thesis: "${thesis || "(not provided — judge general long-term materiality)"}".

Recent news headlines about this stock from the last 2 weeks (id | title | source | date):
${items.map((x, i) => `${i + 1}. ${x.title} | ${x.source || "-"} | ${x.date || "-"}`).join("\n")}

Using ONLY the headlines above, pick the 3 most important items for THIS long-term investor and classify each:
  "noise"=short-term/irrelevant, "long_term_ok"=looks bad short-term but doesn't break (or helps) the thesis, "ambiguous"=mixed/watch, "risk"=threatens the long-term thesis.
Also produce:
- consensus_thesis + consensus_points: the rationale most investors in this stock share (2-3 bullets).
- sell_alerts: 2-3 concrete "if this kind of news appears, re-examine the position" signals derived from the user's thesis.
- watch_items: 2-3 specific milestones/metrics to keep watching, derived from the thesis.

Return ONLY JSON (no markdown):
{"consensus_thesis":"","consensus_points":[""],"news":[{"id":1,"headline":"","impact":"noise|long_term_ok|ambiguous|risk","why":""}],"sell_alerts":[""],"watch_items":[""]}

Rules:
- "id" MUST be the number shown in the list above (3 different ids). Never invent ids, headlines, numbers, or facts that are not in the list.
- "headline" is the headline of that numbered item (translate it only if needed for the reader).
- If the headlines are not about this stock/company, say so briefly in consensus_thesis and still pick the 3 closest items with impact "noise".
- Write all prose in ${lang === "en" ? "English" : "Korean"}.`;

async function callGemini(key, prompt, deadline) {
  const errs = [];
  let quota = 0;
  for (const model of MODELS) {
    const left = deadline - Date.now();
    if (left < 5000) { errs.push(`${model}:no_time`); break; }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), Math.min(left - 1000, 25000));
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", signal: ctrl.signal,
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, responseMimeType: "application/json", maxOutputTokens: 2048 },
        }),
      });
      if (!r.ok) {
        const status = r.status;
        if (status === 429) quota++;
        errs.push(`${model}:${status}:${(await r.text()).slice(0, 120)}`);
        continue;
      }
      const j = await r.json();
      const out = (j.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("").trim();
      const cleaned = out.replace(/```json|```/g, "").trim();
      let parsed = null;
      try { parsed = JSON.parse(cleaned); } catch {
        const m = cleaned.match(/\{[\s\S]*\}/);
        if (m) { try { parsed = JSON.parse(m[0]); } catch { parsed = null; } }
      }
      if (parsed && Array.isArray(parsed.news)) return { parsed, model };
      errs.push(`${model}:parse`);
    } catch (e) {
      errs.push(`${model}:${e?.name === "AbortError" ? "timeout" : e.message}`);
    } finally { clearTimeout(timer); }
  }
  const err = new Error(errs.join(" | ") || "gemini_failed");
  err.quotaExhausted = quota > 0 && quota === errs.filter((x) => /:429:/.test(x)).length;
  throw err;
}

const strArr = (x, n) => (Array.isArray(x) ? x : x ? [x] : []).map((s) => String(s).slice(0, 400)).filter(Boolean).slice(0, n);

/* 모델이 고른 id → 실제 기사(제목·언론사·URL). 목록에 없는 id는 버린다. */
function buildNews(parsed, items, lang) {
  const picked = [];
  const usedIds = new Set();
  for (const n of Array.isArray(parsed.news) ? parsed.news : []) {
    const id = Number(n?.id);
    if (!Number.isInteger(id) || id < 1 || id > items.length || usedIds.has(id)) continue;
    usedIds.add(id);
    const item = items[id - 1];
    const impact = IMPACTS.includes(n?.impact) ? n.impact : "ambiguous";
    const headline = String(n?.headline || "").trim().slice(0, 220) || item.title;
    const why = String(n?.why || "").trim().slice(0, 400);
    picked.push({ headline, source: item.source, url: item.url, impact, why });
    if (picked.length >= 3) break;
  }
  // 모델이 고른 id가 부족하면 목록 앞쪽에서 채운다(지어낸 기사보다 실제 헤드라인이 낫다).
  for (const item of items) {
    if (picked.length >= 3) break;
    if (picked.some((p) => p.url === item.url)) continue;
    picked.push({
      headline: item.title, source: item.source, url: item.url, impact: "ambiguous",
      why: lang === "en" ? "Selected from this week's headlines — review it against your thesis." : "최근 헤드라인에서 골랐어요. 내 투자 근거와 견줘 직접 확인해 보세요.",
    });
  }
  return picked;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") { res.status(204).end(); return; }
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "method" });

  if (!originOk(req)) return res.status(403).json({ ok: false, error: "forbidden" });

  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(200).json({ ok: false, error: "nokey" });

  const ip = (req.headers["x-forwarded-for"] || "").toString().split(",")[0].trim() || "unknown";
  const rl = await rateLimit(ip);
  if (!rl.ok) return res.status(rl.code).json({ ok: false, error: "limit", message: rl.msg });

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  if (!body || typeof body !== "object") body = {};
  if (JSON.stringify(body).length > MAX_BODY_BYTES) return res.status(413).json({ ok: false, error: "input" });

  const ticker = String(body.ticker || "").trim().slice(0, 40);
  const name = String(body.name || "").trim().slice(0, 80);
  const thesis = String(body.thesis || "").trim().slice(0, 1000);
  const lang = body.lang === "en" ? "en" : "ko";
  if (!ticker && !name) return res.status(200).json({ ok: false, error: "input" });

  const deadline = Date.now() + 50000;

  // 1) 최근 2주 헤드라인 (이름 → 티커 순으로 시도)
  let items = [];
  let query = "";
  for (const q of queryCandidates(ticker, name)) {
    items = await fetchHeadlines(q, lang);
    if (items.length) { query = q; break; }
  }
  if (!items.length) return res.status(200).json({ ok: false, error: "news" });

  // 2) Gemini가 3건 선택·분류
  try {
    const { parsed, model } = await callGemini(key, buildPrompt({ ticker, name, thesis, lang, items }), deadline);
    const news = buildNews(parsed, items, lang);
    if (!news.length) return res.status(200).json({ ok: false, error: "ai" });
    return res.status(200).json({
      ok: true, model, query,
      brief: {
        consensus_thesis: String(parsed.consensus_thesis || "").trim().slice(0, 600),
        consensus_points: strArr(parsed.consensus_points, 4),
        news,
        sell_alerts: strArr(parsed.sell_alerts, 4),
        watch_items: strArr(parsed.watch_items, 4),
      },
    });
  } catch (e) {
    return res.status(200).json({ ok: false, error: e.quotaExhausted ? "limit" : "ai", detail: String(e.message || e).slice(0, 200) });
  }
}
