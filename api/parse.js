// Vercel Serverless Function -> POST /api/parse
// Reads a brokerage screenshot with Gemini vision and returns holdings JSON.
// Requires env var GEMINI_API_KEY (the same key /api/judge already uses). Without it returns {holdings:[]}.

export const config = { maxDuration: 60 };

const MODELS = ["gemini-flash-lite-latest", "gemini-2.5-flash-lite", "gemini-flash-latest", "gemini-2.5-flash"];

const PROMPT = `이 증권사/거래소 앱(토스증권·키움 영웅문·미래에셋·삼성증권·NH나무·KB·업비트·빗썸 등) 스크린샷에서 보유 종목을 모두 추출해줘.
설명 없이 JSON 배열만 출력해. 각 항목: {"ticker": string, "qty": number, "avgCost": number|null}.

티커 규칙:
- 미국주식/ETF: 영문 심볼 (AAPL, NVDA, SCHD, TLT, GLD).
- 한국주식: 종목코드를 알면 6자리+거래소(코스피 005930.KS, 코스닥 247540.KQ). 코드가 안 보이면 화면의 한글 이름을 그대로 ticker에 넣어(예: "삼성전자").
- 크립토: 심볼만 (BTC, ETH, SOL).

수량(qty):
- "주", "개", "수량" 옆 숫자. 소수점 그대로 유지(예: 0.0234523, 코인은 소수 흔함).
- 천단위 쉼표(1,200)는 제거하고 숫자만(1200).

평단가(avgCost):
- "평균단가/매입가/평단" 값. "현재가/평가금액/수익률/손익/등락률"과 절대 혼동하지 마.
- 통화기호(₩,$)·쉼표·"원" 제거하고 숫자만. 모르면 null.

규칙: 보이는 종목은 빠짐없이. 합계·현금성 항목(예수금)은 제외. 확실치 않으면 그 칸은 null. 종목을 못 찾으면 [] 만 출력.`;

function parseHoldings(text) {
  const cleaned = (text || "").replace(/```json|```/g, "").trim();
  let parsed = null;
  try { parsed = JSON.parse(cleaned); } catch { /* try bracket slice below */ }
  if (parsed == null) {
    const m = cleaned.match(/\[[\s\S]*\]/);
    if (m) { try { parsed = JSON.parse(m[0]); } catch { parsed = null; } }
  }
  const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.holdings) ? parsed.holdings : [];
  return arr
    .map((x) => ({
      ticker: String(x?.ticker ?? "").trim(),
      qty: x?.qty == null || x?.qty === "" ? NaN : Number(String(x.qty).replace(/,/g, "")),
      avgCost: x?.avgCost == null || x?.avgCost === "" ? null : Number(String(x.avgCost).replace(/,/g, "")),
    }))
    .filter((x) => x.ticker && Number.isFinite(x.qty))
    .map((x) => ({ ...x, avgCost: Number.isFinite(x.avgCost) ? x.avgCost : null }));
}

async function geminiVision(key, image, mediaType) {
  const errs = [];
  for (const model of MODELS) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{
            role: "user",
            parts: [
              { inline_data: { mime_type: mediaType || "image/png", data: image } },
              { text: PROMPT },
            ],
          }],
          generationConfig: { temperature: 0, maxOutputTokens: 2048, responseMimeType: "application/json" },
        }),
      });
      if (!r.ok) { errs.push(`${model}:${r.status}`); continue; }
      const j = await r.json();
      const text = (j.candidates?.[0]?.content?.parts || [])
        .filter((p) => !p.thought)
        .map((p) => p.text || "")
        .join("")
        .trim();
      if (!text) { errs.push(`${model}:empty`); continue; }
      return parseHoldings(text);
    } catch (e) {
      errs.push(`${model}:${e?.name || e}`);
    }
  }
  throw new Error(errs.join(" | ") || "gemini_failed");
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.method !== "POST") return res.status(405).json({ holdings: [], error: "POST only" });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(200).json({ holdings: [], error: "no key" });
  try {
    const { image, media_type } = req.body || {};
    if (!image) return res.status(400).json({ holdings: [], error: "no image" });
    const holdings = await geminiVision(key, image, media_type);
    return res.status(200).json({ holdings });
  } catch (e) {
    return res.status(200).json({ holdings: [], error: String(e) });
  }
}
