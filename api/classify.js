// Vercel Serverless Function -> /api/classify
// Uses Google Gemini (Gemini Developer API) to classify a ticker into a short investment theme (Korean),
// describe it in 1-3 sentences, or estimate its TTM dividend yield.
// Requires env var GEMINI_API_KEY (the same key /api/judge already uses). Without it, the app still works
// (returns null fields and falls back to curated tables in the UI).
// Usage: /api/classify?symbol=IREN&name=Iris%20Energy   (mode=desc | div optional)

const MODELS = ["gemini-flash-lite-latest", "gemini-2.5-flash-lite", "gemini-flash-latest", "gemini-2.5-flash"];

const PROMPT = (symbol, name) =>
  `다음 종목을 투자 테마/섹터로 한 단어나 짧은 구로 분류해줘. 가능하면 구체적인 테마로.
예시 카테고리: AI 반도체, 메모리/반도체, 반도체 파운드리, AI 데이터센터, 네오클라우드, 양자컴퓨팅, 소프트웨어, 클라우드, 전기차, 2차전지, 바이오, 헬스케어, 에너지, 금융, 소비재, 미디어, 우주항공, 방산, 성장주, 배당주, 크립토.
한국어 카테고리명만 출력하고 다른 설명은 절대 하지 마.

티커: ${symbol}
이름: ${name || "(미상)"}`;

const DESC_PROMPT = (symbol, name) =>
  `${symbol}(${name || ""}) 종목을 투자자 관점에서 2~3문장으로 아주 간단히 설명해줘. 무엇을 하는 회사/자산인지, 핵심 사업이나 투자 포인트를 한국어로. 마크다운 없이 평문으로만.`;

const DIV_PROMPT = (symbol, name) =>
  `${symbol}(${name || "(미상)"}) 종목/ETF/리츠의 최근 12개월(TTM) 시가 기준 연간 배당수익률(dividend yield)을 퍼센트 숫자로만 추정해서 답해줘.
규칙:
- 정말로 배당을 주지 않는 종목(성장주, 무배당 기업, 대부분의 암호화폐, 금/은 같은 무수익 현물자산 등)이면 정확히 0 이라고만 답해.
- 배당을 주는 종목이면 숫자만 출력해(예: 3.5). % 기호나 다른 텍스트는 절대 포함하지 마.
- 정확한 최신 수치를 모르면, 알고 있는 최근 분기/연간 배당 데이터를 기반으로 가장 근접한 추정치를 제공해. 모르겠다고 답하지 말고 합리적인 추정 숫자를 줘.
- 숫자 하나만 출력. 설명 금지.`;

const emptyResult = (mode) => (mode === "desc" ? { text: null } : mode === "div" ? { yield: null } : { theme: null });

/* Gemini generateContent — 경량 모델이 503(과부하)·429(한도)이면 다음 모델로 넘어간다. */
async function geminiText(key, prompt, maxOutputTokens) {
  const errs = [];
  for (const model of MODELS) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0, maxOutputTokens },
        }),
      });
      if (!r.ok) { errs.push(`${model}:${r.status}`); continue; }
      const j = await r.json();
      const text = (j.candidates?.[0]?.content?.parts || [])
        .filter((p) => !p.thought)
        .map((p) => p.text || "")
        .join("")
        .trim();
      if (text) return text;
      errs.push(`${model}:empty`);
    } catch (e) {
      errs.push(`${model}:${e?.name || e}`);
    }
  }
  throw new Error(errs.join(" | ") || "gemini_failed");
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  const symbol = (req.query.symbol || "").toString();
  const mode = (req.query.mode || "").toString();
  const name = (req.query.name || "").toString();
  const key = process.env.GEMINI_API_KEY;
  // 실패·키 없음 결과(null)는 엣지에 오래 캐시하지 않는다 — 키를 넣거나 Gemini가 회복하면 바로 다시 시도되도록.
  if (!symbol || !key) { res.setHeader("Cache-Control", "no-store"); return res.status(200).json(emptyResult(mode)); }
  try {
    const prompt = mode === "desc" ? DESC_PROMPT(symbol, name) : mode === "div" ? DIV_PROMPT(symbol, name) : PROMPT(symbol, name);
    // thinking을 쓰는 모델도 최종 답까지 나오도록 넉넉히 잡는다(비용은 무료 등급).
    const maxOutputTokens = mode === "desc" ? 600 : mode === "div" ? 300 : 300;
    const text = await geminiText(key, prompt, maxOutputTokens);
    res.setHeader("Cache-Control", "s-maxage=604800");
    if (mode === "desc") return res.status(200).json({ text: text || null });
    if (mode === "div") {
      const n = parseFloat((text || "").replace(/[^0-9.]/g, ""));
      return res.status(200).json({ yield: Number.isFinite(n) ? n : null });
    }
    // 테마는 한 단어/짧은 구여야 하므로 따옴표·마침표 같은 군더더기를 떼어 낸다.
    const theme = (text || "").replace(/^["'`“”‘’\s]+|["'`“”‘’.。\s]+$/g, "");
    return res.status(200).json({ theme: theme || null });
  } catch {
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json(emptyResult(mode));
  }
}
