// Vercel Serverless Function -> POST /api/judge
// 🚨 악재 판독기: 뉴스 링크의 본문을 가져와, 사용자가 적은 투자 근거를 깨는지 Gemini(무료 등급)로 판독한다.
// Requires env var GEMINI_API_KEY (Google AI Studio, 결제 미설정 = 무료 등급). 키가 없거나 실패하면 {ok:false}.
// Body: { url, ticker, thesis, lang }  ->  { ok, result:{ verdict, head, title, facts[], why[], against[], watch[], confidence, fetched } }

export const config = { maxDuration: 60 };

// 2.5-flash-lite는 404(종료)로 제외. 경량 모델이 503(과부하)이면 잠깐 쉬고 한 번 더 시도한 뒤 다음 모델로.
const MODELS = ["gemini-flash-lite-latest", "gemini-flash-lite-latest", "gemini-flash-latest", "gemini-2.5-flash"];
const VERDICTS = ["noise", "short_bad", "short_bad_long_good", "long_bad", "thesis_broken", "good", "mixed", "unverifiable"];

/* 내부망·로컬 주소로의 요청 차단 (SSRF 방지) */
function safeUrl(raw) {
  try {
    const u = new URL(String(raw || "").trim());
    if (!/^https?:$/.test(u.protocol)) return null;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) return null;
    if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || h.includes(":")) return null;
    return u;
  } catch { return null; }
}

function decode(s) {
  return s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
}

/* 기사 HTML -> 제목 + 본문 텍스트 (앞부분만) */
async function fetchArticle(u) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await fetch(u.href, {
      signal: ctrl.signal, redirect: "follow",
      headers: { "user-agent": "Mozilla/5.0 (compatible; BadNewsChecker/1.0; +https://portfolio-heatmap-nine.vercel.app)", accept: "text/html,application/xhtml+xml" },
    });
    if (!r.ok) return { title: "", text: "", status: r.status };
    const html = (await r.text()).slice(0, 600000);
    const meta = (p) => {
      const tag = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${p}["'][^>]*>`, "i"));
      const m = tag && tag[0].match(/content=(?:"([^"]*)"|'([^']*)')/i);
      return m ? decode(m[1] ?? m[2] ?? "").trim() : "";
    };
    const tm = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = meta("og:title") || (tm ? decode(tm[1]).trim() : "");
    const desc = meta("og:description") || meta("description");
    const body = html.replace(/<(script|style|noscript|svg|nav|footer|header|form|aside)[\s\S]*?<\/\1>/gi, " ");
    const paras = [...body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => decode(m[1].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim())
      .filter((t) => t.length > 40);
    let text = paras.join("\n");
    if (text.length < 400) text = decode(body.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
    return { title, text: [desc, text].filter(Boolean).join("\n").slice(0, 7000), status: 200 };
  } catch {
    return { title: "", text: "", status: 0 };
  } finally { clearTimeout(timer); }
}

const PROMPT = ({ ticker, thesis, title, text, url, en }) => `너는 장기 투자자를 돕는 '악재 판독기'다. 사용자가 적어 둔 투자 근거를 기준으로, 아래 뉴스가 그 근거를 깨는지 판정한다.

[사용자의 종목] ${ticker || "(미입력: 기사에서 관련 종목을 추정하되 추정임을 밝힐 것)"}
[사용자가 이 종목을 산 이유] ${thesis}
[뉴스 주소] ${url}
[뉴스 제목] ${title || "(가져오지 못함)"}
[뉴스 본문 일부]
${text || "(본문을 가져오지 못함)"}

판정 절차: 모든 뉴스에 아래 4가지 질문을 같은 순서로 적용한다.
1. 사용자가 적은 산 이유를 건드리는가? 어느 근거와도 관련 없으면 noise.
2. 매출·이익·점유율·현금 같은 숫자로 이어지는 경로가 있는가? 주가·분위기만 흔들면 단기.
3. 오래 가는가? 한 분기 일회성이면 단기, 1년 이상 가는 구조 변화(계약·규제·기술·경쟁자)면 장기.
4. 근거를 받쳐 주는가, 무너뜨리는가? 양쪽 증거가 섞이면 mixed.

verdict는 다음 중 하나: noise(노이즈), short_bad(단기 악재), short_bad_long_good(단기 악재·장기 호재), long_bad(장기 악재), thesis_broken(투자 근거 훼손), good(호재), mixed(혼조·관찰), unverifiable(본문을 확인할 수 없어 판단 불가).

규칙:
- 기사에 직접 나오지 않는 실적·매출·산업 전체로의 영향은 "추론"이라고 밝히고, 그런 추론만으로 long_bad나 thesis_broken을 내리지 않는다. 장기 판정에는 기사 속 사실과 투자 근거를 잇는 경로를 why에 적는다.
- 기사 본문에 있는 사실만 근거로 쓴다. 본문에 없는 숫자·인물·발언을 지어내지 않는다. 본문을 가져오지 못했으면 제목만으로 단정하지 말고 unverifiable로 하거나 확신도를 low로 둔다.
- 사실(facts)과 해석(why)을 나눈다. 반대 근거(against)를 반드시 1개 이상 쓴다.
- 매수·매도·목표가·시점은 절대 말하지 않는다. 확실하다고 단정하는 표현을 쓰지 않는다.
- ${en ? "Write every field in English." : "모든 필드는 한국어 존댓말 '~요'체로, 짧고 쉬운 문장으로 쓴다."}

아래 JSON 하나만 출력한다:
{"verdict":"...","head":"사용자의 산 이유와 연결해 결론을 1~2문장으로","facts":["기사에 나온 사실 2~3개"],"why":["판정 근거 2~3개, 어느 산 이유를 건드리는지"],"against":["이 판정이 틀릴 수 있는 이유 1~2개"],"watch":["다시 점검할 신호 2~3개"],"confidence":"low|medium|high"}`;

async function callGemini(key, prompt, deadline) {
  const errs = [];
  for (const [i, model] of MODELS.entries()) {
    if (i > 0 && /:503:/.test(errs[errs.length - 1] || "")) await new Promise((r) => setTimeout(r, 1500));
    const left = deadline - Date.now();
    if (left < 4000) { errs.push(`${model}:no_time`); break; }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), Math.min(left - 1000, 20000));
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", signal: ctrl.signal,
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0, responseMimeType: "application/json", maxOutputTokens: 2048 },
        }),
      });
      if (!r.ok) { errs.push(`${model}:${r.status}:${(await r.text()).slice(0, 120)}`); continue; }
      const j = await r.json();
      const out = (j.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("");
      const m = out.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(m ? m[0] : out);
      return { parsed, model };
    } catch (e) { errs.push(`${model}:${e.name === "AbortError" ? "timeout" : e.message}`); }
    finally { clearTimeout(timer); }
  }
  throw new Error(errs.join(" | ") || "gemini_failed");
}

const arr = (x, n) => (Array.isArray(x) ? x : x ? [x] : []).map((s) => String(s).slice(0, 400)).filter(Boolean).slice(0, n);

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const key = process.env.GEMINI_API_KEY;
  /* 진단: GET /api/judge?diag=1 -> 키 등록 여부와 사용 가능한 flash 모델 이름 (키 값은 노출하지 않음) */
  if (req.method === "GET" && req.query?.diag) {
    if (!key) return res.status(200).json({ key: false });
    try {
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": key } });
      const j = await r.json();
      return res.status(200).json({ key: true, status: r.status, models: (j.models || []).map((m) => m.name).filter((n) => /flash/.test(n)), error: j.error?.message });
    } catch (e) { return res.status(200).json({ key: true, error: e.message }); }
  }
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "method" });
  if (!key) return res.status(200).json({ ok: false, error: "nokey" });
  const deadline = Date.now() + 52000;
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  const u = safeUrl(body?.url);
  const thesis = String(body?.thesis || "").trim().slice(0, 1000);
  const ticker = String(body?.ticker || "").trim().slice(0, 40);
  const en = body?.lang === "en";
  if (!u || !thesis) return res.status(400).json({ ok: false, error: "input" });

  const art = await fetchArticle(u);
  try {
    const { parsed, model } = await callGemini(key, PROMPT({ ticker, thesis, title: art.title, text: art.text, url: u.href, en }), deadline);
    const verdict = VERDICTS.includes(parsed.verdict) ? parsed.verdict : "mixed";
    return res.status(200).json({
      ok: true, model,
      result: {
        verdict, head: String(parsed.head || "").slice(0, 500), title: art.title.slice(0, 200),
        facts: arr(parsed.facts, 4), why: arr(parsed.why, 4), against: arr(parsed.against, 3), watch: arr(parsed.watch, 4),
        confidence: ["low", "medium", "high"].includes(parsed.confidence) ? parsed.confidence : "medium",
        fetched: art.text.length > 300,
      },
    });
  } catch (e) {
    return res.status(200).json({ ok: false, error: "ai", detail: String(e.message || e).slice(0, 200) });
  }
}
