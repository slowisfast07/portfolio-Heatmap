import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from "react";
import * as d3 from "d3";
import { PieChart, Pie, Cell, ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, BarChart, Bar, ReferenceLine, Customized } from "recharts";
import {
  Plus, Trash2, RefreshCw, Sun, Moon, TrendingUp, TrendingDown, Wifi, WifiOff, Wallet, Upload, Target,
  Image as ImageIcon, FileText, LayoutGrid, PieChart as PieIcon,
  User, LogOut, Lock, Bell, ChevronRight, Mail, ShieldCheck, Link2, Cloud, GripVertical,
  Eye, EyeOff, Compass, Newspaper, MessageSquare,
} from "lucide-react";
import { NewsCheck, Comments } from "./Community.jsx";
import { isEN, setLang } from "./i18n.js";
import { supabase, supabaseEnabled, normUser, loadCloud, saveCloud } from "./supabase.js";
import NewsLens, { LENS_COLORS, LENS_LABEL, lensSignal, LensLegend, demoBriefFor } from "./NewsLens.jsx";

/* ------------------------------------------------------------------ *
 *  MVP CONFIG  (edit these few lines for your launch)                 *
 * ------------------------------------------------------------------ */
const CONFIG = {
  feedbackEmail: "albert_song@snu.ac.kr",
  productName: "나만의 포트폴리오 히트맵",
  siteUrl: "https://portfolio-heatmap-nine.vercel.app",
};

/* which channel did this visitor come from? (?from=reddit / utm_source=...) */
function getSource() {
  try { const p = new URLSearchParams(window.location.search); return p.get("from") || p.get("utm_source") || "direct"; }
  catch { return "direct"; }
}

/* privacy-friendly event tracking — fires only if Plausible / Vercel / GA is loaded.
   Safe no-op otherwise, so it never breaks anything. */
function track(event, props) {
  try {
    if (typeof window === "undefined") return;
    if (window.posthog) window.posthog.capture(event, props || {});
    if (window.plausible) window.plausible(event, props ? { props } : undefined);
    if (window.va) window.va("event", { name: event, ...(props || {}) });
    if (window.gtag) window.gtag("event", event, props || {});
  } catch { /* ignore */ }
}

/* demo portfolio for the "예시로 둘러보기" button (reduces empty-state bounce) */
const SAMPLE_HOLDINGS = [
  { type: "us", ticker: "NVDA", name: "NVIDIA", sector: "AI 반도체", qty: 18, avgCost: 110, price: 210, chg: 2.9, cur: "USD", buyDate: "2024-02-12", rsi: 68, bbPos: 88 },
  { type: "us", ticker: "AVGO", name: "Broadcom", sector: "AI 반도체", qty: 5, avgCost: 1150, price: 1740, chg: 1.9, cur: "USD", buyDate: "2024-05-20", rsi: 64, bbPos: 79 },
  { type: "us", ticker: "AMD", name: "AMD", sector: "AI 반도체", qty: 16, avgCost: 150, price: 176, chg: -0.6, cur: "USD", buyDate: "2024-07-01", rsi: 52, bbPos: 47 },
  { type: "us", ticker: "MU", name: "Micron", sector: "메모리/반도체", qty: 22, avgCost: 95, price: 130, chg: 3.4, cur: "USD", buyDate: "2024-09-10", rsi: 71, bbPos: 93 },
  { type: "us", ticker: "MSFT", name: "Microsoft", sector: "소프트웨어", qty: 10, avgCost: 380, price: 508, chg: 0.8, cur: "USD", buyDate: "2023-11-15", rsi: 58, bbPos: 62 },
  { type: "us", ticker: "GOOGL", name: "Alphabet", sector: "소프트웨어", qty: 16, avgCost: 158, price: 198, chg: 0.5, cur: "USD", buyDate: "2024-03-22", rsi: 55, bbPos: 58 },
  { type: "us", ticker: "PLTR", name: "Palantir", sector: "소프트웨어", qty: 45, avgCost: 28, price: 61, chg: 2.2, cur: "USD", buyDate: "2024-08-05", rsi: 73, bbPos: 96 },
  { type: "us", ticker: "AMZN", name: "Amazon", sector: "소비재", qty: 14, avgCost: 168, price: 218, chg: 0.9, cur: "USD", buyDate: "2024-01-18", rsi: 57, bbPos: 61 },
  { type: "us", ticker: "META", name: "Meta Platforms", sector: "미디어", qty: 5, avgCost: 470, price: 715, chg: 1.4, cur: "USD", buyDate: "2024-04-09", rsi: 62, bbPos: 74 },
  { type: "us", ticker: "TSLA", name: "Tesla", sector: "전기차", qty: 10, avgCost: 245, price: 322, chg: -1.2, cur: "USD", buyDate: "2024-06-14", rsi: 48, bbPos: 41 },
  { type: "us", ticker: "LLY", name: "Eli Lilly", sector: "바이오/헬스케어", qty: 3, avgCost: 720, price: 880, chg: 0.7, cur: "USD", buyDate: "2024-02-28", rsi: 54, bbPos: 56 },
  { type: "us", ticker: "IONQ", name: "IonQ", sector: "양자컴퓨팅", qty: 80, avgCost: 22, price: 37, chg: -3.1, cur: "USD", buyDate: "2025-01-20", rsi: 44, bbPos: 28 },
  { type: "etf", ticker: "SCHD", name: "Schwab US Dividend ETF", sector: "배당주 ETF", qty: 40, avgCost: 26, price: 28.5, chg: 0.3, cur: "USD", buyDate: "2024-10-02", rsi: 53, bbPos: 55, divYield: 3.5 },
  { type: "kr", ticker: "005930.KS", name: "삼성전자", sector: "메모리/반도체", qty: 80, avgCost: 64000, price: 78000, chg: 1.2, cur: "KRW", buyDate: "2024-03-05", rsi: 60, bbPos: 70 },
  { type: "kr", ticker: "000660.KS", name: "SK하이닉스", sector: "메모리/반도체", qty: 12, avgCost: 150000, price: 235000, chg: 2.9, cur: "KRW", buyDate: "2024-05-11", rsi: 66, bbPos: 84 },
  { type: "kr", ticker: "373220.KS", name: "LG에너지솔루션", sector: "2차전지", qty: 8, avgCost: 410000, price: 352000, chg: -0.9, cur: "KRW", buyDate: "2024-04-18", rsi: 41, bbPos: 24 },
  { type: "crypto", ticker: "BTC", name: "Bitcoin", sector: "크립토", qty: 0.15, avgCost: 56000, price: 98000, chg: 1.5, cur: "USD", buyDate: "2024-01-25", rsi: 63, bbPos: 76 },
  { type: "crypto", ticker: "ETH", name: "Ethereum", sector: "크립토", qty: 2, avgCost: 2900, price: 3450, chg: -1.0, cur: "USD", buyDate: "2024-06-30", rsi: 47, bbPos: 38 },
  { type: "commodity", ticker: "GLD", name: "SPDR Gold Shares", sector: "현물자산", qty: 25, avgCost: 195, price: 268, chg: 0.6, cur: "USD", buyDate: "2024-02-01", rsi: 59, bbPos: 64, divYield: 0 },
  { type: "commodity", ticker: "SLV", name: "iShares Silver Trust", sector: "현물자산", qty: 60, avgCost: 22, price: 31, chg: 1.1, cur: "USD", buyDate: "2024-07-10", rsi: 61, bbPos: 68, divYield: 0 },
  { type: "reit", ticker: "O", name: "Realty Income", sector: "부동산", qty: 60, avgCost: 54, price: 58, chg: -0.3, cur: "USD", buyDate: "2024-03-15", rsi: 49, bbPos: 44, divYield: 5.6 },
  { type: "kr", ticker: "055550.KS", name: "신한지주", sector: "배당주", qty: 70, avgCost: 46000, price: 58000, chg: 0.5, cur: "KRW", buyDate: "2024-02-20", rsi: 56, bbPos: 60, divYield: 5.1 },
  { type: "bond", ticker: "TLT", name: "iShares 20+ Year Treasury Bond ETF", sector: "채권", qty: 120, avgCost: 95, price: 88, chg: -0.2, cur: "USD", buyDate: "2024-03-12", rsi: 42, bbPos: 30, divYield: 4.2 },
  { type: "bond", ticker: "IEF", name: "iShares 7-10 Year Treasury Bond ETF", sector: "채권", qty: 60, avgCost: 96, price: 94, chg: -0.1, cur: "USD", buyDate: "2024-06-03", rsi: 46, bbPos: 36, divYield: 3.4 },
];

/* feedback / waitlist — POSTs to /api/feedback (forwards to your webhook).
   Falls back to the user's email client if no backend/endpoint is configured. */
async function submitFeedback(payload) {
  try {
    const r = await fetch("/api/feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    if (r.ok) { const j = await r.json(); if (j.ok) return { ok: true }; }
  } catch { /* fall through */ }
  return { ok: false };
}


/* ------------------------------------------------------------------ *
 *  THEME  (Coinbase design system — blue #0052ff on near-black)        *
 *  Dark (default) = calm near-black canvas #0a0b0d + #16181c cards,    *
 *  white text. Coinbase Blue is used SCARCELY (CTA, logo, active tab,  *
 *  inline accent) — never as a flood. Light = white editorial variant. *
 *  Heat semantics: up #05b169 / down #cf202f — text/tile color only.   *
 * ------------------------------------------------------------------ */
const THEMES = {
  dark: {
    name: "dark", bg: "#0e0e10", panel: "#191a1d", panelAlt: "#232427", border: "#28292d",
    borderHover: "#3a3b40", text: "#ffffff", textDim: "#b1b2b8", textFaint: "#7d7e85",
    accent: "#1d5bff", accentActive: "#0f44e0", onAccent: "#ffffff", accentGlow: "rgba(29,91,255,.30)",
    accentText: "#5b8cff",
    inputBg: "#191a1d", heatPos: "#16c784", heatNeg: "#ff5b6a", heatNeu: "#232427",
    rowHover: "#232427", band: "#151517",
    posBg: "rgba(22,199,132,.16)", negBg: "rgba(255,91,106,.16)",
    cardShadow: "0 10px 30px rgba(0,0,0,.55)",
    heroGlow: "none",
  },
  light: {
    name: "light", bg: "#eceff3", panel: "#ffffff", panelAlt: "#e7ebf0", border: "#dfe3e9",
    borderHover: "#c0c6d0", text: "#0a0b0d", textDim: "#5b616e", textFaint: "#8a909a",
    accent: "#0052ff", accentActive: "#003ecc", onAccent: "#ffffff", accentGlow: "rgba(0,82,255,.22)",
    accentText: "#0052ff",
    inputBg: "#ffffff", heatPos: "#05b169", heatNeg: "#cf202f", heatNeu: "#e4e8ee",
    rowHover: "#eef1f5", band: "#e9edf2",
    posBg: "rgba(5,177,105,.12)", negBg: "rgba(207,32,47,.10)",
    cardShadow: "0 1px 2px rgba(10,11,13,.05), 0 10px 26px rgba(10,11,13,.08)",
    heroGlow: "linear-gradient(180deg, rgba(0,82,255,.08), transparent 74%)",
  },
};

/* Coinbase's typographic signature: editorial CALM — display sits at weight ~500 (never
   heavy/bombastic) with tight negative tracking, same Inter family as body (no display-face
   switch). Numbers render in mono via .num. DISP carries weight+tracking only so .num (mono)
   still wins on numeric spots while text headlines inherit Inter. DISP_HERO for the big hero. */
const DISP = { fontWeight: 500, letterSpacing: "-0.02em" };
const DISP_HERO = { fontWeight: 500, letterSpacing: "-0.035em", lineHeight: 1.05 };

const SECTORS = [
  "Technology", "Communication", "Consumer Cyclical", "Consumer Defensive", "Financial",
  "Healthcare", "Industrials", "Energy", "Real Estate", "Basic Materials", "Utilities", "Crypto", "Cash", "Other",
];
/* vivid, punchy categorical palette (assigned by sector order) */
const PALETTE = ["#16c784", "#3b82f6", "#22c1e0", "#f5a623", "#e5484d", "#8b5cf6", "#ec4899", "#0fb9b1", "#fc6e51", "#5b7cfa", "#84cc16", "#fb7185", "#f7b500", "#06b6d4"];
const CASH_COLOR = "#7c8794";
const RESERVED_COLORS = { Cash: CASH_COLOR, Crypto: "#f7b500" };

/* Top-level asset-class buckets for the allocation donut's default ("자산군") view.
   Each detailed sector (Korean or English) rolls up into one of these. The detailed
   breakdown is still available behind the "세부내용" toggle. */
const ASSET_CLASS_ORDER = ["주식", "크립토", "채권", "부동산", "현물자산", "현금"];
const ASSET_CLASS_COLORS = { "주식": "#3b82f6", "크립토": "#f7b500", "채권": "#0fb9b1", "부동산": "#ec4899", "현물자산": "#fc6e51", "현금": CASH_COLOR };
function assetClassOf(sector) {
  const s = (sector || "").toLowerCase();
  if (sector === "현금" || sector === "Cash" || s === "cash") return "현금";
  if (sector === "채권" || /\bbond|fixed income|treasury|국채|국고채/.test(s)) return "채권";
  if (sector === "부동산" || sector === "Real Estate" || /real estate|reit|리츠/.test(s)) return "부동산";
  if (sector === "현물자산" || /commodit|원자재|\bgold\b|\bsilver\b|귀금속/.test(s)) return "현물자산";
  if (sector === "크립토" || sector === "Crypto" || s === "crypto") return "크립토";
  return "주식";
}
/* avatar helpers for the demo account */
function avatarColor(s) { let h = 0; for (let i = 0; i < (s || "").length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return PALETTE[h % PALETTE.length]; }
function initials(s) { const t = (s || "?").trim(); const at = t.indexOf("@"); const base = at > 0 ? t.slice(0, at) : t; return (base[0] || "?").toUpperCase(); }

/* build a stable, distinct color per sector from the (value-sorted) list */
function buildColorMap(sectors) {
  const m = {}; let p = 0;
  sectors.forEach((s) => { m[s] = RESERVED_COLORS[s] || PALETTE[p++ % PALETTE.length]; });
  return m;
}

/* theme -> representative tickers, used to generate recommendations */
const THEME_CATALOG = {
  "AI 반도체": ["NVDA", "AVGO", "AMD", "MRVL", "TSM", "ARM"],
  "메모리/반도체": ["MU", "000660.KS", "005930.KS", "WDC", "STX"],
  "AI 데이터센터": ["VRT", "APLD", "IREN", "SMCI", "DLR"],
  "네오클라우드": ["NBIS", "CRWV", "CORZ", "APLD"],
  "양자컴퓨팅": ["IONQ", "RGTI", "QBTS", "INFQ", "QUBT"],
  "소프트웨어": ["MSFT", "PLTR", "CRM", "NOW", "SNOW"],
  "전기차": ["TSLA", "RIVN", "LCID", "BYDDY"],
  "2차전지": ["373220.KS", "006400.KS", "051910.KS"],
  "바이오/헬스케어": ["LLY", "NVO", "UNH", "ISRG"],
  "에너지": ["XOM", "CVX", "NEE"],
  "방산/우주": ["LMT", "RTX", "RKLB"],
  "배당주": ["SCHD", "JEPI", "KO", "O"],
  "크립토": ["BTC", "ETH", "SOL"],
  "금융": ["JPM", "BAC", "V", "105560.KS"],
  "현물자산": ["GLD", "SLV", "GC=F"],
  "부동산": ["O", "VNQ", "330590.KS"],
};
function buildIdeas(sectorData, heldSet) {
  const wByTheme = {}; sectorData.forEach((d) => { wByTheme[d.sector] = d.pct; });
  const ideas = [];
  Object.entries(THEME_CATALOG).forEach(([theme, tickers]) => {
    const fresh = tickers.filter((t) => !heldSet.has(t.toUpperCase()));
    if (!fresh.length) return;
    const w = wByTheme[theme] || 0;
    ideas.push({ kind: w < 8 ? "diversify" : "more", theme, ticker: fresh[0] });
  });
  return ideas;
}

/* famous investors + representative holdings (참고용 / illustrative).
   weights approximate a full 13F; "기타" = the long tail of smaller positions. */
const WHALES = [
  { name: "워런 버핏", fund: "버크셔 해서웨이", q: "Berkshire Hathaway", hue: "#e8453c", desc: "가치투자의 대명사. 경제적 해자를 가진 우량 기업을 사서 장기 보유하는 전략으로 유명합니다.", holdings: [{ t: "AAPL", w: 26 }, { t: "AXP", w: 16 }, { t: "BAC", w: 11 }, { t: "KO", w: 9 }, { t: "CVX", w: 6 }, { t: "OXY", w: 4 }, { t: "MCO", w: 4 }, { t: "KHC", w: 3 }, { t: "기타", w: 21 }] },
  { name: "빌 애크먼", fund: "퍼싱 스퀘어", q: "Pershing Square", hue: "#16c784", desc: "소수 종목에 집중 투자하는 행동주의 투자자. 경영 개입으로 기업가치를 끌어올리는 스타일.", holdings: [{ t: "GOOG", w: 19 }, { t: "CMG", w: 17 }, { t: "HLT", w: 16 }, { t: "QSR", w: 14 }, { t: "BN", w: 12 }, { t: "CP", w: 9 }, { t: "HHH", w: 7 }, { t: "기타", w: 6 }] },
  { name: "캐시 우드", fund: "ARK Invest", q: "ARK Investment Management", hue: "#8b5cf6", desc: "파괴적 혁신·성장주에 베팅하는 액티브 ETF 운용사. 변동성이 크지만 테마 투자의 상징.", holdings: [{ t: "TSLA", w: 12 }, { t: "COIN", w: 10 }, { t: "ROKU", w: 8 }, { t: "PLTR", w: 7 }, { t: "HOOD", w: 6 }, { t: "RBLX", w: 5 }, { t: "SQ", w: 5 }, { t: "PATH", w: 4 }, { t: "기타", w: 43 }] },
  { name: "스탠리 드러켄밀러", fund: "듀케인", q: "Duquesne Family Office", hue: "#f5a623", desc: "거시경제 흐름을 읽어 큰 베팅을 하는 전설적 매크로 투자자.", holdings: [{ t: "NVDA", w: 10 }, { t: "MSFT", w: 8 }, { t: "CPNG", w: 7 }, { t: "TEVA", w: 6 }, { t: "NTRA", w: 5 }, { t: "WMT", w: 4 }, { t: "기타", w: 60 }] },
  { name: "테리 스미스", fund: "펀드스미스", q: "Fundsmith", hue: "#ec4899", desc: "\"좋은 기업을 사서 가만히 둔다\"는 원칙의 영국 대표 장기투자자.", holdings: [{ t: "MSFT", w: 9 }, { t: "META", w: 8 }, { t: "NVO", w: 7 }, { t: "PG", w: 6 }, { t: "AMZN", w: 6 }, { t: "VISA", w: 5 }, { t: "STRYKER", w: 5 }, { t: "기타", w: 54 }] },
  { name: "체이스 콜먼", fund: "타이거 글로벌", q: "Tiger Global", hue: "#0fb9b1", desc: "기술·인터넷 성장주에 집중하는 헤지펀드. 비상장 투자로도 유명.", holdings: [{ t: "META", w: 14 }, { t: "NVDA", w: 11 }, { t: "SE", w: 9 }, { t: "SPOT", w: 8 }, { t: "MSFT", w: 7 }, { t: "AMZN", w: 6 }, { t: "기타", w: 45 }] },
  { name: "데이비드 테퍼", fund: "아팔루사", q: "Appaloosa", hue: "#3b82f6", desc: "역발상·턴어라운드 베팅에 강한 헤지펀드 매니저.", holdings: [{ t: "NVDA", w: 10 }, { t: "BABA", w: 9 }, { t: "AMZN", w: 8 }, { t: "META", w: 7 }, { t: "MSFT", w: 6 }, { t: "PDD", w: 5 }, { t: "기타", w: 55 }] },
  { name: "마이클 버리", fund: "사이언", q: "Scion Asset Management", hue: "#fc6e51", desc: "영화 '빅쇼트'의 그 인물. 깊은 가치·역발상 베팅으로 유명.", holdings: [{ t: "EL", w: 12 }, { t: "BABA", w: 11 }, { t: "JD", w: 10 }, { t: "BIDU", w: 8 }, { t: "기타", w: 59 }] },
];

/* presets shown in the sector autocomplete (you can also type your own) */
const SECTOR_PRESETS = [
  "Technology", "Communication", "Consumer Cyclical", "Consumer Defensive", "Financial",
  "Healthcare", "Industrials", "Energy", "Real Estate", "Basic Materials", "Utilities", "Crypto", "Other",
  "AI 반도체", "메모리/반도체", "반도체 파운드리", "AI 데이터센터", "네오클라우드", "양자컴퓨팅", "성장주", "배당주",
  "현물자산", "부동산",
];

/* commodity tickers we recognize directly (Yahoo futures/spot symbols) -> display info.
   Typing GLD/SLV (ETF) also works fine through the normal "us"/"etf" stock path;
   these are for people who want spot gold/silver specifically. */
const COMMODITY_MAP = {
  "GC=F": { name: "금 (Gold Futures)", sector: "현물자산" },
  "SI=F": { name: "은 (Silver Futures)", sector: "현물자산" },
  "GOLD": { name: "금", sector: "현물자산" },
  "SILVER": { name: "은", sector: "현물자산" },
  "GLD": { name: "SPDR Gold Shares", sector: "현물자산" },
  "SLV": { name: "iShares Silver Trust", sector: "현물자산" },
  "IAU": { name: "iShares Gold Trust", sector: "현물자산" },
};
/* common aliases users might type for gold/silver -> a tradeable Yahoo symbol (ETF proxy, reliable quotes) */
const COMMODITY_ALIASES = { "금": "GC=F", "GOLD": "GC=F", "은": "SI=F", "SILVER": "SI=F" };

/* REIT tickers we recognize for auto sector tagging (한국/미국 대표 리츠) */
const REIT_TICKERS = new Set([
  "O", "VNQ", "SPG", "PLD", "AMT", "EQIX", "DLR", // 미국
  "330590.KS", "088980.KS", "365550.KS", "293940.KS", "395400.KS", // 한국 (롯데/맥쿼리/제이알/신한알파/SK리츠 등)
]);

/* curated starter theme tags for well-known tickers — fully editable in the table */
const THEME_MAP = {
  "IREN": "AI 데이터센터", "NBIS": "네오클라우드", "MU": "메모리/반도체", "000660.KS": "메모리/반도체",
  "005930.KS": "메모리/반도체", "INFQ": "양자컴퓨팅", "MRVL": "AI 반도체", "NVDA": "AI 반도체",
  "AVGO": "AI 반도체", "AMD": "AI 반도체", "TSM": "반도체 파운드리",
};

/* curated dividend-yield(%) fallback for well-known tickers — used when the AI estimate
   (which needs GEMINI_API_KEY) is unavailable or fails, so the feature still works
   without an API key configured. Approximate TTM yields; users can always correct manually. */
const DIV_YIELD_MAP = {
  AAPL: 0.4, MSFT: 0.7, GOOGL: 0.4, GOOG: 0.4, AMZN: 0, META: 0.3, NVDA: 0.03, TSLA: 0,
  AVGO: 1.0, AMD: 0, MU: 0.4, INTC: 0, IBM: 2.7, ORCL: 1.0, CSCO: 2.7, QCOM: 1.9,
  JPM: 2.0, BAC: 2.2, WFC: 2.0, V: 0.7, MA: 0.5, KO: 2.8, PEP: 3.4, PG: 2.3, JNJ: 3.0,
  XOM: 3.3, CVX: 4.0, PFE: 6.5, T: 4.0, VZ: 6.0, WMT: 1.0, HD: 2.2, MCD: 2.2, NKE: 2.0,
  O: 5.6, SPG: 4.5, PLD: 3.7, AMT: 3.0, VICI: 5.5, NEE: 2.9, SO: 3.3,
  SCHD: 3.5, JEPI: 7.5, JEPQ: 9.0, VYM: 2.8, HDV: 3.5, SPYD: 4.0, VIG: 1.8, DVY: 3.2,
  SPY: 1.2, VOO: 1.2, QQQ: 0.6, VTI: 1.2, DIA: 1.7, IWM: 1.0,
  GLD: 0, SLV: 0, IAU: 0,
  // Korean large caps (approximate)
  "005930.KS": 1.7, "000660.KS": 0.5, "373220.KS": 0.4, "005380.KS": 4.0, "000270.KS": 2.5,
  "035420.KS": 0.2, "035720.KS": 0.5, "055550.KS": 4.5, "105560.KS": 4.2, "086790.KS": 4.8,
  "017670.KS": 5.5, "030200.KS": 6.0, "096770.KS": 3.0,
};



const YH_SECTOR = {
  "Technology": "Technology", "Communication Services": "Communication",
  "Consumer Cyclical": "Consumer Cyclical", "Consumer Defensive": "Consumer Defensive",
  "Financial Services": "Financial", "Financial": "Financial", "Healthcare": "Healthcare",
  "Industrials": "Industrials", "Energy": "Energy", "Real Estate": "Real Estate",
  "Basic Materials": "Basic Materials", "Utilities": "Utilities",
};
const mapSector = (ys) => YH_SECTOR[ys] || "Other";

const CRYPTO_IDS = {
  BTC: "bitcoin", ETH: "ethereum", SOL: "solana", XRP: "ripple", ADA: "cardano",
  DOGE: "dogecoin", BNB: "binancecoin", AVAX: "avalanche-2", DOT: "polkadot",
  MATIC: "matic-network", LINK: "chainlink", TRX: "tron",
};
const CRYPTO_NAMES = {
  BTC: "Bitcoin", ETH: "Ethereum", SOL: "Solana", XRP: "XRP", ADA: "Cardano",
  DOGE: "Dogecoin", BNB: "BNB", AVAX: "Avalanche", DOT: "Polkadot",
  MATIC: "Polygon", LINK: "Chainlink", TRX: "TRON",
};

/* common Korean company names -> Yahoo ticker (reliable instant resolution;
   anything not here still falls back to Yahoo search) */
const KR_NAME_MAP = {
  "삼성전자": "005930.KS", "삼성전자우": "005935.KS", "SK하이닉스": "000660.KS", "에스케이하이닉스": "000660.KS",
  "LG에너지솔루션": "373220.KS", "엘지에너지솔루션": "373220.KS", "삼성바이오로직스": "207940.KS",
  "현대차": "005380.KS", "기아": "000270.KS", "셀트리온": "068270.KS", "네이버": "035420.KS", "NAVER": "035420.KS",
  "카카오": "035720.KS", "삼성SDI": "006400.KS", "LG화학": "051910.KS", "엘지화학": "051910.KS",
  "포스코홀딩스": "005490.KS", "POSCO홀딩스": "005490.KS", "현대모비스": "012330.KS", "삼성물산": "028260.KS",
  "KB금융": "105560.KS", "신한지주": "055550.KS", "하나금융지주": "086790.KS", "삼성생명": "032830.KS",
  "SK이노베이션": "096770.KS", "LG전자": "066570.KS", "엘지전자": "066570.KS", "한미반도체": "042700.KS",
  "두산에너빌리티": "034020.KS", "HD현대중공업": "329180.KS", "한화에어로스페이스": "012450.KS",
  "삼성전기": "009150.KS", "SK텔레콤": "017670.KS", "KT": "030200.KS", "크래프톤": "259960.KS",
  "에코프로비엠": "247540.KQ", "에코프로": "086520.KQ", "알테오젠": "196170.KQ", "엔켐": "348370.KQ",
  "리노공업": "058470.KQ", "HLB": "028300.KQ", "JYP Ent.": "035900.KQ", "펄어비스": "263750.KQ",
};

const SEED = [
  { id: "s1", type: "us", ticker: "", name: "", sector: "", qty: 0, avgCost: null, buyDate: null, price: null, cur: "USD", chg: null, live: false },
];
const SEED_CASH = [];

const uid = () => Math.random().toString(36).slice(2, 9);
const fmt = (n, d = 2) =>
  n == null || isNaN(n) ? "—" : Number(n).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtMoney = (n, cur) => {
  if (n == null || isNaN(n)) return "—";
  const sym = cur === "KRW" ? "₩" : "$";
  const d = cur === "KRW" ? 0 : 2;
  return sym + Number(n).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
};
const returnPct = (h) =>
  h.avgCost && h.price != null && h.avgCost > 0 ? ((h.price - h.avgCost) / h.avgCost) * 100 : null;

/* when the user switches the type dropdown, force the right currency/sector for
   types that should always belong to a fixed category (commodity, reit, crypto).
   reit/commodity keep whatever currency the holding already had — the actual
   ticker (e.g. a Korean REIT vs O/VNQ) determines KRW vs USD, not the type itself. */
function typeChangePatch(t, currentSector, currentCur) {
  const patch = { type: t, cur: t === "kr" ? "KRW" : t === "us" || t === "etf" || t === "crypto" ? "USD" : currentCur };
  if (t === "crypto") patch.sector = "Crypto";
  else if (t === "commodity") patch.sector = "현물자산";
  else if (t === "reit") patch.sector = "부동산";
  else if (t === "bond") patch.sector = "채권";
  else patch.sector = currentSector;
  return patch;
}
const TYPE_OPTIONS = (
  <>
    <option value="us">미국</option>
    <option value="kr">한국</option>
    <option value="etf">ETF</option>
    <option value="crypto">크립토</option>
    <option value="commodity">현물자산(금·은)</option>
    <option value="reit">리츠/부동산</option>
    <option value="bond">채권</option>
  </>
);

function heatColor(pct, th, cap) {
  if (pct == null || isNaN(pct)) return th.heatNeu;
  const t = Math.max(-1, Math.min(1, pct / cap));
  if (t >= 0) return d3.interpolateRgb(th.heatNeu, th.heatPos)(t);
  return d3.interpolateRgb(th.heatNeu, th.heatNeg)(-t);
}

/* ------------------------------------------------------------------ *
 *  FETCHERS                                                            *
 * ------------------------------------------------------------------ */
async function fetchFx() {
  const tries = [
    async () => (await (await fetch("https://open.er-api.com/v6/latest/USD")).json())?.rates?.KRW,
    async () => (await (await fetch("https://api.frankfurter.app/latest?from=USD&to=KRW")).json())?.rates?.KRW,
  ];
  for (const t of tries) { try { const v = await t(); if (v) return v; } catch { /* next */ } }
  return null;
}
async function fetchCrypto(symbols) {
  const ids = symbols.map((s) => CRYPTO_IDS[s]).filter(Boolean);
  if (!ids.length) return {};
  try {
    const r = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(",")}&vs_currencies=usd&include_24hr_change=true`);
    const j = await r.json();
    const out = {};
    for (const sym of symbols) { const id = CRYPTO_IDS[sym]; if (id && j[id]) out[sym] = { price: j[id].usd, chg: j[id].usd_24h_change, cur: "USD" }; }
    return out;
  } catch { return {}; }
}
/* Parse a Yahoo /v8/finance/chart response into {price, chg, cur, mkt}.
   We do NOT trust meta.marketState — confirmed unreliable (e.g. it can report "REGULAR"
   well outside actual US trading hours). Instead we compute the live session ourselves
   from real wall-clock time: US Eastern for US/ETF/crypto-quoted-in-USD tickers via
   usMarketSession(), and KST via krMarketSession() for Korean (.KS/.KQ) tickers — each
   market has its own trading hours, so a single shared session was wrong for KR stocks.
   We also don't rely on meta.postMarketPrice/preMarketPrice — the chart endpoint's
   `meta` object does not reliably expose those fields (they belong to the separate
   /v7/finance/quote schema). Instead we always take the LATEST non-null close from the
   minute-bar series (which, with includePrePost=true, already reflects whatever session
   is currently live). Only the *baseline* we compare against changes with the session. */
function parseYahooChartQuote(j, sym) {
  const result = j?.chart?.result?.[0];
  const meta = result?.meta;
  if (meta?.regularMarketPrice == null) return null;
  const regular = meta.regularMarketPrice;
  const prevClose = meta.chartPreviousClose ?? meta.previousClose ?? regular;
  const isKR = /\.(KS|KQ)$/i.test(sym || "");
  // Indices (^GSPC, ^NDX, ^KS11, …) have no extended-hours trading, so "오늘 변동률" is always
  // the regular-session move vs the prior close. Without this, the post/overnight branch below
  // compares the regular close against itself -> chg=0 -> invisible zero-height benchmark bar.
  const isIndex = /^\^/.test(sym || "");
  const state = isKR ? krMarketSession().key : usMarketSession().key; // PRE | REGULAR | POST | POSTPOST | CLOSED — our own clock, not Yahoo's

  const closes = result?.indicators?.quote?.[0]?.close || [];
  let latest = null;
  for (let i = closes.length - 1; i >= 0; i--) { if (closes[i] != null) { latest = closes[i]; break; } }
  const price = isIndex ? regular : (latest != null ? latest : regular);

  // baseline to diff against, and the Korean label, depend on which session we're in
  let base, mkt;
  if (isIndex) {
    base = prevClose; mkt = "지수";
  } else if (isKR) {
    // IMPORTANT: use `prevClose`, not `regular`, for POST/POSTPOST — Yahoo's regularMarketPrice
    // keeps ticking live through the NXT 장후 시간외 session rather than staying frozen at the
    // regular-session close, so using it as `base` makes the % swing wildly (even flip sign).
    // 시간외단일가 is officially ±10% of the previous trading day's close, so `prevClose` is
    // both the stable and the correct baseline here.
    if (state === "PRE") { base = prevClose; mkt = "장전 시간외"; }
    else if (state === "POST") { base = prevClose; mkt = "장후 시간외(종가)"; }
    else if (state === "POSTPOST") { base = prevClose; mkt = "장후 시간외(단일가)"; }
    else if (state === "REGULAR") { base = prevClose; mkt = "정규장"; }
    else { base = prevClose; mkt = "장마감"; }
  } else {
    // US: extended-hours prices (pre/post/overnight) are always compared against the most
    // recent REGULAR-session close — this matches Yahoo's own display convention (the
    // "+6.82%" vs "-7.34%" shown side-by-side on finance.yahoo.com use two different
    // baselines: regular-session uses prevClose, but pre/post/overnight all use the
    // latest regular close, since that's the reference point once the regular session
    // has ended for the day).
    if (state === "PRE") { base = regular; mkt = "프리장"; }
    else if (state === "POST") { base = regular; mkt = "애프터장"; }       // after-hours right after the 4pm close
    else if (state === "POSTPOST") { base = regular; mkt = "데이마켓"; }   // late-night/overnight extended session
    else if (state === "REGULAR") { base = prevClose; mkt = "정규장"; }
    else { base = prevClose; mkt = "장마감"; }
  }

  return { price, chg: base ? ((price - base) / base) * 100 : null, cur: meta.currency || null, mkt };
}
async function fetchStocks(symbols) {
  if (!symbols.length) return {};
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const r = await fetch(`/api/quote?symbols=${encodeURIComponent(symbols.join(","))}`, { signal: controller.signal });
    clearTimeout(timer);
    if (r.ok) {
      const j = await r.json();
      if (j && !j.error && Object.keys(j).length) { console.log("[fetchStocks] /api/quote OK:", j); return j; }
      console.warn("[fetchStocks] /api/quote returned empty/error:", j);
    } else {
      console.warn("[fetchStocks] /api/quote HTTP error:", r.status);
    }
  } catch (e) { console.warn("[fetchStocks] /api/quote threw:", e); }
  console.log("[fetchStocks] falling back to proxy chain for:", symbols);
  const out = {};
  await Promise.all(symbols.map(async (sym) => {
    const y = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=1d&interval=2m&includePrePost=true`;
    const j = await fetchViaProxies(y);
    if (j) { const q = parseYahooChartQuote(j, sym); if (q) { out[sym] = q; console.log(`[fetchStocks] ${sym} via proxy:`, q); } }
  }));
  return out;
}
/* AI theme classification — deploy build calls the /api/classify backend.
   (Backend needs env GEMINI_API_KEY; without it returns null and we fall back.) */
async function classifyTicker(symbol, name) {
  try {
    const r = await fetch(`/api/classify?symbol=${encodeURIComponent(symbol)}&name=${encodeURIComponent(name || "")}`);
    if (r.ok) { const j = await r.json(); if (j && j.theme) return j.theme; }
  } catch { /* none */ }
  return null;
}

/* AI estimate of a ticker's TTM dividend yield (%) — lets the user skip manually
   looking up and typing in 배당률 for every holding. Deploy build calls /api/classify?mode=div.
   If that's unavailable (no GEMINI_API_KEY configured, or the call fails), we fall back to
   a curated static table for well-known tickers so the feature still works without an API key. */
async function fetchDividendYield(symbol, name) {
  try {
    const r = await fetch(`/api/classify?mode=div&symbol=${encodeURIComponent(symbol)}&name=${encodeURIComponent(name || "")}`);
    if (r.ok) { const j = await r.json(); if (j && typeof j.yield === "number") return j.yield; }
  } catch { /* none */ }
  const sym = (symbol || "").toUpperCase();
  if (DIV_YIELD_MAP[sym] != null) return DIV_YIELD_MAP[sym];
  return null;
}

/* Screenshot -> holdings via Gemini vision. Deploy build POSTs to /api/parse. */
async function parseScreenshot(image, media_type) {
  try {
    const r = await fetch("/api/parse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image, media_type }) });
    if (r.ok) { const j = await r.json(); if (Array.isArray(j.holdings)) return j.holdings; }
  } catch { /* none */ }
  return [];
}

/* strip thousands separators / currency symbols / units, then parse → number|null */
function cleanNum(s) {
  if (s == null) return null;
  const t = String(s).replace(/[,\s₩$￦원주개%]/g, "").replace(/[^0-9.\-]/g, "");
  if (t === "" || t === "-" || t === ".") return null;
  const n = parseFloat(t);
  return isNaN(n) ? null : n;
}
/* flexible CSV/TSV parser: ticker, qty, avgCost[, currency] per line. Prefers tab/semicolon
   (so thousands-commas survive); falls back to 2+ spaces, then single comma. Currency is
   inferred from a ₩/원/$/USD token anywhere on the line. Header/junk lines (no numeric qty)
   are skipped. */
function parseCSV(text) {
  const rows = [];
  (text || "").trim().split(/\r?\n/).forEach((line) => {
    if (!line.trim()) return;
    let p = (/\t|;/.test(line) ? line.split(/[\t;]/) : /,/.test(line) ? line.split(",") : line.split(/\s{2,}/)).map((s) => s.trim()).filter(Boolean);
    if (p.length < 2) return;
    const qty = cleanNum(p[1]);
    if (qty == null) return; // header / junk
    const cur = /KRW|won|원|₩|￦/i.test(line) ? "KRW" : /USD|\$/i.test(line) ? "USD" : undefined;
    rows.push({ ticker: p[0], qty, avgCost: cleanNum(p[2]), cur });
  });
  return rows;
}

const BENCH = [{ sym: "^GSPC", label: "S&P 500" }, { sym: "^NDX", label: "나스닥100" }, { sym: "^KS11", label: "코스피" }];

/* AI 1-line description (deploy: /api/classify?mode=desc) */
async function describeTicker(symbol, name) {
  try {
    const r = await fetch(`/api/classify?mode=desc&symbol=${encodeURIComponent(symbol)}&name=${encodeURIComponent(name || "")}`);
    if (r.ok) { const j = await r.json(); if (j && j.text) return j.text; }
  } catch { /* none */ }
  return null;
}

/* daily closes for indicators (deploy: /api/history) */
async function fetchHistory(symbols) {
  if (!symbols.length) return {};
  try {
    const r = await fetch(`/api/history?symbols=${encodeURIComponent(symbols.join(","))}`);
    if (r.ok) { const j = await r.json(); if (j && !j.error) return j; }
  } catch { /* fall through */ }
  const out = {};
  await Promise.all(symbols.map(async (sym) => {
    try {
      const y = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=6mo&interval=1d`;
      const r = await fetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(y)}`);
      const j = await r.json();
      const res0 = j?.chart?.result?.[0];
      const tsArr = res0?.timestamp || [];
      const cArr = res0?.indicators?.quote?.[0]?.close || [];
      const closes = [], ts = [];
      for (let i = 0; i < cArr.length; i++) { if (cArr[i] != null) { closes.push(cArr[i]); ts.push(tsArr[i] || null); } }
      if (closes.length) out[sym] = { closes: closes.slice(-90), ts: ts.slice(-90) };
    } catch { /* skip */ }
  }));
  return out;
}
function calcRSI(closes, p = 14) {
  if (!closes || closes.length < p + 1) return null;
  let g = 0, l = 0;
  for (let i = closes.length - p; i < closes.length; i++) { const d = closes[i] - closes[i - 1]; if (d >= 0) g += d; else l -= d; }
  const al = l / p; if (al === 0) return 100;
  return 100 - 100 / (1 + (g / p) / al);
}
function calcBBPos(closes, p = 20, k = 2) {
  if (!closes || closes.length < p) return null;
  const seg = closes.slice(-p);
  const mid = seg.reduce((a, b) => a + b, 0) / p;
  const sd = Math.sqrt(seg.reduce((a, b) => a + (b - mid) ** 2, 0) / p);
  const up = mid + k * sd, lo = mid - k * sd;
  if (up === lo) return 50;
  return ((closes[closes.length - 1] - lo) / (up - lo)) * 100;
}

/* relative-performance series (start = 100): portfolio (time-weighted, respects
   매수일 & 수량) vs indices (buy & hold the window). */
function closeAt(series, t) {
  if (!series?.ts?.length) return null;
  let v = null;
  for (let i = 0; i < series.ts.length; i++) {
    if (series.ts[i] != null && series.ts[i] <= t) v = series.closes[i];
    else if (series.ts[i] > t) break;
  }
  return v;
}
/* value of all positions (USD) at a past timestamp, from each holding's price history.
   Used for period returns (1주/1달/YTD) — a price-only return over the window. */
function positionsValueAt(histMap, holdings, rate, ts) {
  let sum = 0, ok = false;
  holdings.forEach((h) => {
    const key = h.type === "crypto" ? `${(h.ticker || "").toUpperCase()}-USD` : h.ticker;
    const hist = histMap[key]; const qty = Number(h.qty) || 0;
    if (!hist?.closes?.length || qty <= 0) return;
    const c = closeAt(hist, ts); if (c == null) return;
    sum += qty * c * (h.cur === "KRW" ? 1 / rate : 1); ok = true;
  });
  return ok ? sum : null;
}
function buildPerf(histMap, holdings, rate) {
  const g = histMap["^GSPC"], n = histMap["^NDX"], k = histMap["^KS11"];
  const master = g || n || k;
  if (!master?.ts?.length) return { data: [], hasMe: false };
  const L = Math.min(master.ts.length, 130);
  const axis = master.ts.slice(master.ts.length - L);

  const pos = holdings.map((h) => {
    const key = h.type === "crypto" ? `${(h.ticker || "").toUpperCase()}-USD` : h.ticker;
    const hist = histMap[key];
    const qty = Number(h.qty) || 0;
    if (!hist?.closes?.length || qty <= 0) return null;
    const fxMul = h.cur === "KRW" ? 1 / rate : 1;
    const buyTs = h.buyDate ? Math.floor(new Date(h.buyDate + "T00:00:00Z").getTime() / 1000) : null;
    return { hist, qty, fxMul, buyTs };
  }).filter(Boolean);

  const normBench = (s) => {
    if (!s?.closes?.length) return null;
    const base = closeAt(s, axis[0]);
    return axis.map((t) => { const c = closeAt(s, t); return c != null && base ? +((c / base) * 100).toFixed(2) : null; });
  };
  const gN = normBench(g), nN = normBench(n), kN = normBench(k);

  const me = new Array(L).fill(null);
  let idx = null;
  for (let j = 0; j < L; j++) {
    const tNow = axis[j];
    if (j === 0) {
      const active = pos.filter((p) => p.buyTs == null || p.buyTs <= tNow);
      if (active.length) { me[0] = 100; idx = 100; }
      continue;
    }
    const tPrev = axis[j - 1];
    const active = pos.filter((p) => (p.buyTs == null || p.buyTs <= tPrev));
    if (!active.length) { me[j] = idx; continue; }
    let wSum = 0, ret = 0;
    active.forEach((p) => { const pp = closeAt(p.hist, tPrev); if (pp != null) wSum += p.qty * pp * p.fxMul; });
    if (wSum > 0) {
      active.forEach((p) => {
        const pp = closeAt(p.hist, tPrev), pc = closeAt(p.hist, tNow);
        if (pp != null && pc != null) ret += (p.qty * pp * p.fxMul / wSum) * (pc / pp - 1);
      });
    }
    if (idx == null) { idx = 100; me[j] = 100; }
    else { idx = idx * (1 + ret); me[j] = +idx.toFixed(2); }
  }

  const data = axis.map((t, j) => ({
    t: new Date(t * 1000).toISOString().slice(5, 10),
    me: me[j], gspc: gN ? gN[j] : null, ndx: nN ? nN[j] : null, ks: kN ? kN[j] : null,
  }));
  return { data, hasMe: pos.length > 0 };
}

/* external links */
const bareCode = (sym) => (sym || "").replace(/\.(KS|KQ)$/i, "");
const yahooUrl = (sym) => `https://finance.yahoo.com/quote/${encodeURIComponent(sym)}`;
const tossUrl = (sym) => `https://www.tossinvest.com/stocks/${encodeURIComponent(bareCode(sym))}`;
const redditUrl = (sym) => `https://www.reddit.com/search/?q=${encodeURIComponent(bareCode(sym) + " stock")}`;
const edgarUrl = (q) => `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&company=${encodeURIComponent(q)}&type=13F-HR&dateb=&owner=include&count=40`;

/* Shared helper: fetch a URL through a sequence of free CORS proxies, each with its own
   timeout, so a single dead/slow/rate-limited proxy (these go down unpredictably) doesn't
   stall the whole call or silently break the feature. Returns parsed JSON or null. */
async function fetchViaProxies(targetUrl, { timeoutMs = 6000 } = {}) {
  const proxies = [
    `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
    `https://corsproxy.io/?url=${encodeURIComponent(targetUrl)}`,
    `https://api.codetabs.com/v1/proxy/?quest=${encodeURIComponent(targetUrl)}`,
  ];
  for (const proxyUrl of proxies) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const r = await fetch(proxyUrl, { signal: controller.signal });
      clearTimeout(timer);
      if (!r.ok) { console.warn("[fetchViaProxies] proxy HTTP error:", proxyUrl.split("?")[0], r.status); continue; }
      return await r.json();
    } catch (e) {
      console.warn("[fetchViaProxies] proxy failed:", proxyUrl.split("?")[0], e?.name || e);
    }
  }
  return null;
}

async function lookupTicker(query) {
  const trimmed = (query || "").trim();
  // 1) Korean name map → instant, reliable
  if (KR_NAME_MAP[trimmed]) {
    return { symbol: KR_NAME_MAP[trimmed], name: trimmed, sector: null };
  }
  // 2) our backend (Yahoo search) — should normally succeed and skip the proxy chain entirely
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const r = await fetch(`/api/lookup?symbols=${encodeURIComponent(trimmed)}`, { signal: controller.signal });
    clearTimeout(timer);
    if (r.ok) {
      const j = await r.json();
      if (j && j[trimmed] && j[trimmed].symbol) { console.log("[lookupTicker] /api/lookup OK:", j[trimmed]); return j[trimmed]; }
      console.warn("[lookupTicker] /api/lookup returned no match for:", trimmed, j);
    } else {
      console.warn("[lookupTicker] /api/lookup HTTP error:", r.status);
    }
  } catch (e) { console.warn("[lookupTicker] /api/lookup threw:", e?.name || e); }
  // 3) direct Yahoo search via proxy fallback chain (works in local/preview, or if /api/lookup is down)
  console.log("[lookupTicker] falling back to proxy chain for:", trimmed);
  try {
    const u = `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(trimmed)}&quotesCount=10&newsCount=0`;
    const j = await fetchViaProxies(u);
    const quotes = (j?.quotes || []).filter((x) => x.symbol && (x.quoteType === "EQUITY" || x.quoteType === "ETF" || !x.quoteType));
    const hangul = /[\uAC00-\uD7A3]/.test(trimmed);
    const q = (hangul
      ? (quotes.find((x) => /\.(KS|KQ)$/i.test(x.symbol)) || quotes[0])
      : (quotes.find((x) => x.symbol.toUpperCase() === trimmed.toUpperCase()) || quotes[0]));
    if (q) return { symbol: q.symbol, name: q.longname || q.shortname || null, sector: q.sector || null };
  } catch { /* skip */ }
  return null;
}

/* multi-result search for the autocomplete dropdown (#11) */
async function lookupCandidates(query) {
  const q = (query || "").trim();
  if (q.length < 1) return [];
  const out = [], seen = new Set();
  const ql = q.toLowerCase();
  Object.keys(KR_NAME_MAP).forEach((nm) => {
    if (out.length < 6 && nm.toLowerCase().includes(ql)) { const sym = KR_NAME_MAP[nm]; if (!seen.has(sym)) { seen.add(sym); out.push({ symbol: sym, name: nm }); } }
  });
  // try our own backend first (no external proxy needed if this works)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const r = await fetch(`/api/lookup?symbols=${encodeURIComponent(q)}&multi=1`, { signal: controller.signal });
    clearTimeout(timer);
    if (r.ok) {
      const j = await r.json();
      const list = Array.isArray(j?.[q]?.candidates) ? j[q].candidates : (j?.[q]?.symbol ? [j[q]] : []);
      list.forEach((x) => { if (x.symbol && !seen.has(x.symbol)) { seen.add(x.symbol); out.push({ symbol: x.symbol, name: x.name || "" }); } });
      if (out.length) return out.slice(0, 8);
    }
  } catch { /* fall through to proxy chain */ }
  try {
    const u = `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=8&newsCount=0`;
    const j = await fetchViaProxies(u, { timeoutMs: 4000 }); // autocomplete needs to feel snappy
    (j?.quotes || []).forEach((x) => {
      if (x.symbol && !seen.has(x.symbol) && (x.quoteType === "EQUITY" || x.quoteType === "ETF" || x.quoteType === "CRYPTOCURRENCY" || !x.quoteType)) {
        seen.add(x.symbol); out.push({ symbol: x.symbol, name: x.longname || x.shortname || "" });
      }
    });
  } catch { /* offline */ }
  return out.slice(0, 8);
}
/* ------------------------------------------------------------------ *
 *  PERSISTENCE  (localStorage — deployed site)                        *
 * ------------------------------------------------------------------ */
const KEY = "portfolio_heatmap_v2";
async function loadSaved() {
  try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch { return null; }
}
async function persist(d) {
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* private mode */ }
}

/* ================================================================== *
 *  MAIN                                                                *
 * ================================================================== */
/* Determine current US market session from US Eastern wall-clock time, independent of any
   single ticker's fetch result — so the header can always show "지금이 무슨 시간대인지"
   even before any quote has loaded. Matches Yahoo's PRE / REGULAR / POST / POSTPOST naming.
   Each label also carries the equivalent Korean-time (KST) window, since ET clocks shift by
   an hour between EST/EDT — we compute the actual current KST offset from the same Date object
   instead of hardcoding +9h from a fixed ET, so it's correct year-round. */
function usMarketSession(d = new Date()) {
  const etParts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short" }).formatToParts(d);
  const get = (parts, t) => parts.find((p) => p.type === t)?.value;
  const wd = get(etParts, "weekday"); const h = Number(get(etParts, "hour")); const m = Number(get(etParts, "minute"));
  const mins = h * 60 + m;
  const isWeekend = wd === "Sat" || wd === "Sun";

  // KST hour-of-day "right now", used to compute each session boundary's KST clock time
  // by shifting from the current ET minute-of-day by the live ET->KST offset.
  const kstParts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
  const kstMins = Number(get(kstParts, "hour")) * 60 + Number(get(kstParts, "minute"));
  let offset = kstMins - mins; // minutes to add to an ET time-of-day to get KST time-of-day
  if (offset < 0) offset += 24 * 60; // normalize into [0, 1440)
  const kst = (etMin) => { const t = ((etMin + offset) % (24 * 60) + 24 * 60) % (24 * 60); const hh = Math.floor(t / 60), mm = t % 60; return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`; };
  const range = (a, b) => `한국시간 ${kst(a)}~${kst(b)}`;

  if (isWeekend) return { key: "CLOSED", label: "휴장(주말)", kst: "" };
  if (mins >= 4 * 60 && mins < 9 * 60 + 30) return { key: "PRE", label: "프리장", kst: range(4 * 60, 9 * 60 + 30) };
  if (mins >= 9 * 60 + 30 && mins < 16 * 60) return { key: "REGULAR", label: "정규장", kst: range(9 * 60 + 30, 16 * 60) };
  if (mins >= 16 * 60 && mins < 20 * 60) return { key: "POST", label: "애프터장", kst: range(16 * 60, 20 * 60) };
  if (mins >= 20 * 60 || mins < 4 * 60) return { key: "POSTPOST", label: "데이마켓", kst: range(20 * 60, 28 * 60) };
  return { key: "CLOSED", label: "장마감", kst: "" };
}

/* Korean market (KRX/KOSPI/KOSDAQ) session, computed from real KST wall-clock time.
   Reflects NXT (대체거래소) extended hours, now covering most actively-traded names:
   프리장 08:00–08:50, 정규장 09:00–15:20, 장후 시간외종가 15:20–15:30(당일종가 기준),
   장후 시간외(단일가/After) 15:30–20:00. */
function krMarketSession(d = new Date()) {
  const kstParts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short" }).formatToParts(d);
  const get = (t) => kstParts.find((p) => p.type === t)?.value;
  const wd = get("weekday"); const mins = Number(get("hour")) * 60 + Number(get("minute"));
  const isWeekend = wd === "Sat" || wd === "Sun";
  if (isWeekend) return { key: "CLOSED", label: "휴장(주말)" };
  if (mins >= 8 * 60 && mins < 8 * 60 + 50) return { key: "PRE", label: "장전 시간외" };
  if (mins >= 9 * 60 && mins < 15 * 60 + 20) return { key: "REGULAR", label: "정규장" };
  if (mins >= 15 * 60 + 20 && mins < 15 * 60 + 30) return { key: "POST", label: "장후 시간외(종가)" };
  if (mins >= 15 * 60 + 30 && mins < 20 * 60) return { key: "POSTPOST", label: "장후 시간외(단일가)" };
  return { key: "CLOSED", label: "장마감" };
}

export default function App() {
  const [themeName, setThemeName] = useState("dark");
  const th = THEMES[themeName];
  const [displayCur, setDisplayCur] = useState("USD");
  const [holdings, setHoldings] = useState(SEED);
  const [cash, setCash] = useState(SEED_CASH);
  const [fx, setFx] = useState(null);
  const [fxLive, setFxLive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [marketSession, setMarketSession] = useState(() => usMarketSession());
  const [krSession, setKrSession] = useState(() => krMarketSession());
  useEffect(() => {
    const t = setInterval(() => { setMarketSession(usMarketSession()); setKrSession(krMarketSession()); }, 30000);
    return () => clearInterval(t);
  }, []);
  /* 히트맵 뷰(/heatmap, /?view=heatmap)에서는 탭 제목도 히트맵으로 (index.html의 기본 제목은 악재 판독기) */
  useEffect(() => { document.title = "나만의 포트폴리오 히트맵"; }, []);
  const [savedAt, setSavedAt] = useState(null);
  const [hydrated, setHydrated] = useState(false);

  const [heatMode, setHeatMode] = useState("change");
  const [lensFocus, setLensFocus] = useState(null);
  const [capChange, setCapChange] = useState(3);
  const [capReturn, setCapReturn] = useState(25);
  const [showPct, setShowPct] = useState(true);
  const [labelMode, setLabelMode] = useState("ticker");
  const [portfolioCollapsed, setPortfolioCollapsed] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [hideAmt, setHideAmt] = useState(false);
  const [goal, setGoal] = useState(null);          // { amount, cur }
  const [targets, setTargets] = useState({});      // { 주식: 60, 채권: 20, ... } target asset-class %
  const [snapshots, setSnapshots] = useState([]);   // [{ t: 'YYYY-MM-DD', v: USD }]
  const [benchmarks, setBenchmarks] = useState({}); // { '^GSPC': {chg}, ... }
  const [histMap, setHistMap] = useState({});        // { symbol: {closes, ts} } for indicators + perf chart
  const [showImport, setShowImport] = useState(false);
  const [selectedIdea, setSelectedIdea] = useState(null);
  const [selectedWhale, setSelectedWhale] = useState(null);
  const [stockModal, setStockModal] = useState(null); // {key, ticker, name} for mini chart
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);
  const [showWelcome, setShowWelcome] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [preBackup, setPreBackup] = useState(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);
  /* account — real Supabase session when configured, else local/demo */
  const [user, setUser] = useState(() => { if (supabaseEnabled) return null; try { return JSON.parse(localStorage.getItem("ph_user") || "null"); } catch { return null; } });
  const [authView, setAuthView] = useState(null); // "login" | "mypage" | null
  // demo: persist the user locally. (real users come from the Supabase session, not localStorage)
  useEffect(() => { if (supabaseEnabled) return; try { user ? localStorage.setItem("ph_user", JSON.stringify(user)) : localStorage.removeItem("ph_user"); } catch { /* ignore */ } }, [user]);
  // real session: hydrate + keep in sync with Supabase auth
  useEffect(() => {
    if (!supabaseEnabled) return;
    supabase.auth.getSession().then(({ data }) => { if (data?.session?.user) setUser(normUser(data.session.user)); });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ? normUser(session.user) : null);
      if (event === "SIGNED_OUT") setAuthView(null);
    });
    return () => sub?.subscription?.unsubscribe();
  }, []);
  const demoLogin = (u) => { setUser(u); setAuthView("mypage"); };
  const logout = async () => { if (supabaseEnabled) { try { await supabase.auth.signOut(); } catch { /* ignore */ } } setUser(null); setAuthView(null); };
  const updateAccount = useCallback(async (patch) => {
    setUser((u) => (u ? { ...u, ...patch } : u)); // optimistic
    if (supabaseEnabled && user?.id) {
      const payload = {}; const meta = {};
      if (patch.name !== undefined) meta.name = patch.name;
      if (patch.nickname !== undefined) meta.nickname = patch.nickname;
      if (Object.keys(meta).length) payload.data = meta;
      if (patch.email && patch.email !== user.email) payload.email = patch.email;
      if (Object.keys(payload).length) { try { await supabase.auth.updateUser(payload); } catch (e) { console.warn(e); } }
    }
  }, [user]);

  useEffect(() => {
    (async () => {
      const s = await loadSaved();
      if (s?.holdings?.length) setHoldings(s.holdings.map((h) => ({ avgCost: null, ...h })));
      if (s?.cash) setCash(s.cash);
      if (s?.goal) setGoal(s.goal);
      if (s?.targets) setTargets(s.targets);
      if (s?.snapshots) setSnapshots(s.snapshots);
      const x = s?.settings;
      if (x) {
        if (x.themeName) setThemeName(x.themeName);
        if (x.displayCur) setDisplayCur(x.displayCur);
        if (x.heatMode) setHeatMode(x.heatMode);
        if (x.capChange != null) setCapChange(x.capChange);
        if (x.capReturn != null) setCapReturn(x.capReturn);
        if (x.showPct != null) setShowPct(x.showPct);
        if (x.labelMode) setLabelMode(x.labelMode);
        if (x.portfolioCollapsed != null) setPortfolioCollapsed(x.portfolioCollapsed);
        if (x.advanced != null) setAdvanced(x.advanced);
      }
      setHydrated(true);
      track("app_open", { from: getSource() });
    })();
  }, []);

  useEffect(() => {
    if (hydrated && !previewMode) { persist({ holdings, cash, goal, targets, snapshots, settings: { themeName, displayCur, heatMode, capChange, capReturn, showPct, labelMode, portfolioCollapsed, advanced } }); setSavedAt(Date.now()); }
  }, [holdings, cash, goal, targets, snapshots, themeName, displayCur, heatMode, capChange, capReturn, showPct, labelMode, portfolioCollapsed, advanced, hydrated, previewMode]);

  /* ---- cloud sync (Supabase) — only when configured + signed in ---- */
  const cloudReady = useRef(false);
  const applyLoaded = useCallback((d) => {
    if (!d) return;
    if (Array.isArray(d.holdings)) setHoldings(d.holdings.map((h) => ({ avgCost: null, buyDate: null, ...h })));
    if (Array.isArray(d.cash)) setCash(d.cash);
    if (d.goal !== undefined) setGoal(d.goal);
    if (d.targets) setTargets(d.targets);
    if (Array.isArray(d.snapshots)) setSnapshots(d.snapshots);
    const x = d.settings || {};
    if (x.themeName) setThemeName(x.themeName);
    if (x.displayCur) setDisplayCur(x.displayCur);
    if (x.heatMode) setHeatMode(x.heatMode);
    if (x.capChange != null) setCapChange(x.capChange);
    if (x.capReturn != null) setCapReturn(x.capReturn);
    if (x.showPct != null) setShowPct(x.showPct);
    if (x.labelMode) setLabelMode(x.labelMode);
    if (x.portfolioCollapsed != null) setPortfolioCollapsed(x.portfolioCollapsed);
    if (x.advanced != null) setAdvanced(x.advanced);
  }, []);
  const snapState = () => ({ holdings, cash, goal, targets, snapshots, settings: { themeName, displayCur, heatMode, capChange, capReturn, showPct, labelMode, portfolioCollapsed, advanced } });
  // on sign-in: pull the user's cloud portfolio (cloud wins if it has data; otherwise seed from local)
  useEffect(() => {
    if (!supabaseEnabled || !user?.id || !hydrated) { cloudReady.current = false; return; }
    let cancelled = false; cloudReady.current = false;
    loadCloud(user.id).then((row) => {
      if (cancelled) return;
      if (row && Array.isArray(row.holdings) && row.holdings.some((h) => h.ticker)) applyLoaded(row);
      else saveCloud(user.id, snapState());
      cloudReady.current = true;
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, hydrated]);
  // push local edits up (debounced)
  useEffect(() => {
    if (!supabaseEnabled || !user?.id || !hydrated || previewMode || !cloudReady.current) return;
    const data = snapState();
    const t = setTimeout(() => { saveCloud(user.id, data); setSavedAt(Date.now()); }, 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdings, cash, goal, targets, snapshots, themeName, displayCur, heatMode, capChange, capReturn, showPct, labelMode, portfolioCollapsed, advanced, user?.id, hydrated, previewMode]);

  const refresh = useCallback(async () => {
    setLoading(true);
    const krw = await fetchFx();
    if (krw) { setFx(krw); setFxLive(true); } else { setFx((p) => p ?? 1380); setFxLive(false); }
    const cryptoSyms = holdings.filter((h) => h.type === "crypto").map((h) => h.ticker.toUpperCase());
    const stockSyms = [...new Set(holdings.filter((h) => h.type !== "crypto" && h.ticker).map((h) => h.ticker))];
    const metricSyms = [...stockSyms, ...cryptoSyms.map((s) => `${s}-USD`)];
    const benchSyms = ["^GSPC", "^NDX", "^KS11"];
    const [cryptoData, stockData, bench, hist] = await Promise.all([
      fetchCrypto(cryptoSyms), fetchStocks(stockSyms), fetchStocks(benchSyms), fetchHistory([...metricSyms, ...benchSyms, "KRW=X"]),
    ]);
    setBenchmarks(bench || {});
    setHistMap(hist || {});
    setHoldings((prev) => prev.map((h) => {
      const mkey = h.type === "crypto" ? `${h.ticker.toUpperCase()}-USD` : h.ticker;
      const hc = hist[mkey]?.closes;
      const metrics = hc ? { rsi: calcRSI(hc), bbPos: calcBBPos(hc) } : {};
      if (h.type === "crypto") { const d = cryptoData[h.ticker.toUpperCase()]; return d ? { ...h, price: d.price, chg: d.chg, cur: "USD", live: true, ...metrics } : { ...h, ...metrics }; }
      const d = stockData[h.ticker]; return d ? { ...h, price: d.price, chg: d.chg, cur: d.cur || h.cur, mkt: d.mkt, live: true, ...metrics } : { ...h, ...metrics };
    }));
    setLastUpdate(new Date());
    setLoading(false);
  }, [holdings]);

  useEffect(() => {
    if (!hydrated) return;
    refresh();
    const t = setInterval(refresh, 60000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const rate = fx || 1380;
  const conv = useCallback((amount, cur) => {
    if (amount == null) return 0;
    if (cur === displayCur) return amount;
    return cur === "USD" ? amount * rate : amount / rate;
  }, [displayCur, rate]);

  const valueOf = useCallback((h) => (h.price == null || !h.qty ? 0 : conv(h.price * h.qty, h.cur)), [conv]);
  const costOf = useCallback((h) => (h.avgCost == null || !h.qty ? 0 : conv(h.avgCost * h.qty, h.cur)), [conv]);

  /* holdings the user has checked-in for aggregation (계좌별 보기). included===false → excluded everywhere except the table row */
  const activeHoldings = useMemo(() => holdings.filter((h) => h.included !== false), [holdings]);

  const positionsValue = useMemo(() => activeHoldings.reduce((s, h) => s + valueOf(h), 0), [activeHoldings, valueOf]);
  const positionsCost = useMemo(() => activeHoldings.reduce((s, h) => s + costOf(h), 0), [activeHoldings, costOf]);
  const cashValue = useMemo(() => cash.reduce((s, c) => s + conv(c.amount || 0, c.cur), 0), [cash, conv]);
  const totalAssets = positionsValue + cashValue;
  const cashPct = totalAssets ? (cashValue / totalAssets) * 100 : 0;
  const totalReturn = positionsCost ? ((positionsValue - positionsCost) / positionsCost) * 100 : null;

  /* full net worth (ALL holdings) — used for the daily 자산 추이 snapshot so the trend isn't distorted by the 계좌별 보기 filter */
  const fullPositionsValue = useMemo(() => holdings.reduce((s, h) => s + valueOf(h), 0), [holdings, valueOf]);
  const snapshotTotal = fullPositionsValue + cashValue;

  /* record one net-worth snapshot per day (stored in USD base) */
  useEffect(() => {
    if (!hydrated || !snapshotTotal) return;
    const usd = displayCur === "USD" ? snapshotTotal : snapshotTotal / rate;
    const today = new Date().toISOString().slice(0, 10);
    setSnapshots((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.t === today && Math.abs(last.v - usd) < 0.01) return prev;
      return [...prev.filter((s) => s.t !== today), { t: today, v: usd }].slice(-180);
    });
  }, [hydrated, snapshotTotal, rate, displayCur]);

  const dayChange = useMemo(() => {
    let w = 0, sum = 0;
    activeHoldings.forEach((h) => { const v = valueOf(h); if (h.chg != null && v) { w += v; sum += v * h.chg; } });
    return w ? sum / w : null;
  }, [activeHoldings, valueOf]);

  /* today's P&L in currency: each position's gain since the prior close (value already
     reflects today's move, so the gain is value − value/(1+chg/100)). */
  const dayPnl = useMemo(() => {
    let any = false, sum = 0;
    activeHoldings.forEach((h) => { const v = valueOf(h); if (h.chg != null && v) { any = true; const base = 1 + h.chg / 100; if (base > 0) sum += v - v / base; } });
    return any ? sum : null;
  }, [activeHoldings, valueOf]);

  /* period returns for the 수익률 toggle. 1일=dayChange, 전체=cost-based totalReturn,
     1주/1달/YTD = price-only return from each holding's history (null until enough data). */
  const periodReturns = useMemo(() => {
    const master = histMap["^GSPC"] || histMap["^NDX"] || histMap["^KS11"];
    const lastTs = master?.ts?.length ? master.ts[master.ts.length - 1] : null;
    const now = lastTs ? positionsValueAt(histMap, activeHoldings, rate, lastTs) : null;
    const ret = (days) => { if (!lastTs || !now) return null; const v0 = positionsValueAt(histMap, activeHoldings, rate, lastTs - days * 86400); return v0 ? (now / v0 - 1) * 100 : null; };
    const jan1 = Math.floor(new Date(new Date().getFullYear(), 0, 1).getTime() / 1000);
    const ytdV0 = lastTs ? positionsValueAt(histMap, activeHoldings, rate, jan1) : null;
    return { "1d": dayChange, "1w": ret(7), "1m": ret(30), ytd: (now && ytdV0) ? (now / ytdV0 - 1) * 100 : null, all: totalReturn };
  }, [histMap, activeHoldings, rate, dayChange, totalReturn]);

  /* unified leaves for heatmap + donut (positions + cash) */
  const leaves = useMemo(() => {
    const arr = activeHoldings.filter((h) => h.ticker).map((h) => {
      const sig = heatMode === "news" ? lensSignal(h.brief) : null;
      return {
        id: h.id, ticker: h.ticker, name: h.name, sector: h.sector,
        value: valueOf(h), metric: heatMode === "news" ? (sig ? null : h.chg) : heatMode === "return" ? returnPct(h) : h.chg,
        // 뉴스 신호 모드: 점검한 종목은 신호 색, 아직 점검 전인 종목은 오늘 등락률 색을 흐리게
        ...(heatMode === "news" ? { color: sig ? LENS_COLORS[sig] : null, signal: sig, dim: !sig } : {}),
      };
    }).filter((x) => x.value > 0);
    if (cashValue > 0) arr.push({ id: "__cash", ticker: "CASH", name: "현금", sector: "Cash", value: cashValue, metric: null });
    return arr;
  }, [activeHoldings, valueOf, heatMode, cashValue]);

  const sectorData = useMemo(() => {
    const m = {};
    leaves.forEach((l) => { m[l.sector] = (m[l.sector] || 0) + l.value; });
    const tot = Object.values(m).reduce((a, b) => a + b, 0);
    return Object.entries(m).map(([sector, value]) => ({ sector, value, pct: tot ? (value / tot) * 100 : 0 })).sort((a, b) => b.value - a.value);
  }, [leaves]);

  /* top-level asset-class rollup (현금/주식/부동산/채권/현물자산/크립토) — the donut's default view */
  const assetClassData = useMemo(() => {
    const m = {};
    leaves.forEach((l) => { const k = assetClassOf(l.sector); m[k] = (m[k] || 0) + l.value; });
    const tot = Object.values(m).reduce((a, b) => a + b, 0);
    return Object.entries(m).map(([sector, value]) => ({ sector, value, pct: tot ? (value / tot) * 100 : 0 }))
      .sort((a, b) => (b.value - a.value) || (ASSET_CLASS_ORDER.indexOf(a.sector) - ASSET_CLASS_ORDER.indexOf(b.sector)));
  }, [leaves]);

  /* per-holding allocation for the donut (#종목별 자산 비중) */
  const holdingAllocValue = useMemo(() => {
    const rows = activeHoldings.filter((h) => h.ticker && valueOf(h) > 0).map((h) => ({ sector: bareCode(h.ticker), value: valueOf(h) }));
    const tot = rows.reduce((a, b) => a + b.value, 0);
    return rows.map((r) => ({ ...r, pct: tot ? (r.value / tot) * 100 : 0 })).sort((a, b) => b.value - a.value);
  }, [activeHoldings, valueOf]);
  const holdingAllocCost = useMemo(() => {
    const rows = activeHoldings.filter((h) => h.ticker && costOf(h) > 0).map((h) => ({ sector: bareCode(h.ticker), value: costOf(h) }));
    const tot = rows.reduce((a, b) => a + b.value, 0);
    return rows.map((r) => ({ ...r, pct: tot ? (r.value / tot) * 100 : 0 })).sort((a, b) => b.value - a.value);
  }, [activeHoldings, costOf]);
  const holdingColorMap = useMemo(() => {
    const map = {}; let i = 0;
    holdingAllocValue.forEach((r) => { if (!map[r.sector]) map[r.sector] = PALETTE[i++ % PALETTE.length]; });
    holdingAllocCost.forEach((r) => { if (!map[r.sector]) map[r.sector] = PALETTE[i++ % PALETTE.length]; });
    return map;
  }, [holdingAllocValue, holdingAllocCost]);

  const addHolding = () => { setHoldings((p) => [...p, { id: uid(), type: "us", ticker: "", name: "", sector: "Technology", qty: 0, avgCost: null, buyDate: null, price: null, cur: "USD", chg: null, live: false }]); track("add_holding"); };
  const loadSample = useCallback(() => {
    setPreBackup((prev) => prev || { holdings, cash, advanced }); // remember the user's real data (once)
    setHoldings(SAMPLE_HOLDINGS.map((h) => ({ id: uid(), live: true, ...h }))); // prices pre-filled → full dashboard instantly
    setCash([{ id: uid(), label: "달러 예수금", cur: "USD", amount: 4000 }, { id: uid(), label: "원화 예수금", cur: "KRW", amount: 6000000 }]);
    setPreviewMode(true); setAdvanced(true); // show buyDate/배당률/RSI/BB% columns so the demo showcases everything
    setShowWelcome(false); setWelcomeDismissed(true);
    track("load_sample");
  }, [holdings, cash, advanced]);

  /* 커뮤니티 링크 ?demo=lens → 예시 포트폴리오 + 뉴스 신호 히트맵 + 엔비디아 브리핑을 바로 보여줌 */
  const lensDemoDone = useRef(false);
  const [lensGuide, setLensGuide] = useState(false);
  useEffect(() => {
    if (!hydrated || lensDemoDone.current) return;
    let want = false;
    try { want = new URLSearchParams(window.location.search).get("demo") === "lens"; } catch { /* ignore */ }
    if (!want) return;
    lensDemoDone.current = true;
    setPreBackup((prev) => prev || { holdings, cash, advanced });
    const hs = [...SAMPLE_HOLDINGS, { type: "us", ticker: "IREN", name: "IREN", sector: "AI 데이터센터", qty: 120, avgCost: 21, price: 16.6, chg: 11.8, cur: "USD", buyDate: "2025-08-01" }].map((h) => {
      const base = { id: uid(), live: true, ...h };
      const brief = demoBriefFor(base);
      return brief ? { ...base, brief, thesis: brief.thesis } : base;
    });
    setHoldings(hs);
    setCash([{ id: uid(), label: "달러 예수금", cur: "USD", amount: 4000 }, { id: uid(), label: "원화 예수금", cur: "KRW", amount: 6000000 }]);
    setPreviewMode(true); setShowWelcome(false); setWelcomeDismissed(true);
    setHeatMode("news");
    const nv = hs.find((h) => h.ticker === "NVDA");
    if (nv) setLensFocus(nv.id);
    track("lens_demo_open");
    setLensGuide(true);
    // 링크로 들어온 사람이 요약 카드 대신 바로 '뉴스 신호 히트맵'을 보도록 스크롤
    setTimeout(() => { try { document.getElementById("sec-heatmap")?.scrollIntoView({ behavior: "smooth", block: "start" }); } catch { /* ignore */ } }, 700);
  }, [hydrated]); // eslint-disable-line react-hooks/exhaustive-deps

  /* 체험 안내 카드·판독 요청 완료 후 버튼 → 해당 위치로 이동 */
  const guideGo = useCallback((step) => {
    track("lens_guide_click", { step });
    const target = holdings.find((h) => h.ticker === "NVDA" && h.brief) || holdings.find((h) => h.brief);
    const scrollTo = (el, block = "start") => el?.scrollIntoView({ behavior: "smooth", block });
    if (step === "check") {
      scrollTo(document.getElementById("sec-check"));
      setTimeout(() => document.getElementById("newscheck-url")?.focus({ preventScroll: true }), 600);
      return;
    }
    if (!target) return;
    setHeatMode("news"); setLensFocus(target.id);
    setTimeout(() => {
      const row = document.getElementById(`lens-${target.id}`);
      if (step === "email") {
        const el = document.getElementById("preorder-row");
        scrollTo(el || row, "center");
        setTimeout(() => (el || document).querySelector("input[type=email]")?.focus({ preventScroll: true }), 600);
      } else {
        scrollTo(row);
        if (step === "thesis") setTimeout(() => { const ta = row?.querySelector("textarea"); if (ta) { ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); } }, 600);
      }
    }, 120);
  }, [holdings]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const on = (e) => guideGo(e.detail === "email" ? "email" : "thesis");
    window.addEventListener("ph:lens-guide", on);
    return () => window.removeEventListener("ph:lens-guide", on);
  }, [guideGo]);

  const exitPreview = useCallback(() => {
    if (preBackup) { setHoldings(preBackup.holdings); setCash(preBackup.cash); setAdvanced(!!preBackup.advanced); }
    setPreBackup(null); setPreviewMode(false);
    track("exit_preview");
  }, [preBackup]);
  const updateHolding = (id, patch) => setHoldings((p) => p.map((h) => (h.id === id ? { ...h, ...patch } : h)));
  const allIncluded = holdings.length > 0 && holdings.every((h) => h.included !== false);
  const toggleAllIncluded = () => { const next = !allIncluded; setHoldings((p) => p.map((h) => ({ ...h, included: next }))); };
  const removeHolding = (id) => setHoldings((p) => p.filter((h) => h.id !== id));
  const moveHolding = (id, dir) => setHoldings((p) => { const i = p.findIndex((h) => h.id === id); const j = i + dir; if (i < 0 || j < 0 || j >= p.length) return p; const next = p.slice(); [next[i], next[j]] = [next[j], next[i]]; return next; });
  const reorderHolding = useCallback((fromId, toId) => setHoldings((p) => { if (fromId === toId) return p; const from = p.findIndex((h) => h.id === fromId), to = p.findIndex((h) => h.id === toId); if (from < 0 || to < 0) return p; const next = p.slice(); const [moved] = next.splice(from, 1); next.splice(to, 0, moved); return next; }), []);

  const addCash = () => setCash((p) => [...p, { id: uid(), label: "", cur: "USD", amount: 0 }]);
  const updateCash = (id, patch) => setCash((p) => p.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const removeCash = (id) => setCash((p) => p.filter((c) => c.id !== id));

  const autoFill = useCallback(async (id, raw, type) => {
    if (!raw) return;
    if (type === "crypto") {
      const sym = raw.toUpperCase();
      updateHolding(id, { name: CRYPTO_NAMES[sym] || sym, sector: "Crypto", divYield: 0 });
      const cd = await fetchCrypto([sym]);
      if (cd[sym]) updateHolding(id, { price: cd[sym].price, chg: cd[sym].chg, cur: "USD", live: true });
      track("ticker_resolved", { ticker: sym, type: "crypto" });
      return;
    }
    /* commodity: translate friendly aliases ("금"/"GOLD"/"은"/"SILVER") to a tradeable Yahoo symbol */
    if (type === "commodity") {
      const raw_u = raw.toUpperCase();
      const sym = COMMODITY_ALIASES[raw] || COMMODITY_ALIASES[raw_u] || raw_u;
      const known = COMMODITY_MAP[sym];
      updateHolding(id, { ticker: sym, name: known?.name || sym, sector: "현물자산", divYield: 0 });
      const sd = await fetchStocks([sym]);
      if (sd[sym]) updateHolding(id, { price: sd[sym].price, chg: sd[sym].chg, mkt: sd[sym].mkt, ...(sd[sym].cur ? { cur: sd[sym].cur } : {}), live: true, sector: "현물자산" });
      track("ticker_resolved", { ticker: sym, type: "commodity" });
      return;
    }
    if (type === "bond") {
      const sym = raw.toUpperCase();
      const info = await lookupTicker(raw);
      const patch = { sector: "채권" };
      if (info?.symbol) { patch.ticker = info.symbol.toUpperCase(); }
      if (info?.name) patch.name = info.name;
      updateHolding(id, patch);
      const finalSym = patch.ticker || sym;
      const sd = await fetchStocks([finalSym]);
      if (sd[finalSym]) updateHolding(id, { price: sd[finalSym].price, chg: sd[finalSym].chg, mkt: sd[finalSym].mkt, ...(sd[finalSym].cur ? { cur: sd[finalSym].cur } : {}), live: true, sector: "채권" });
      track("ticker_resolved", { ticker: finalSym, type: "bond" });
      fetchDividendYield(finalSym, patch.name).then((y) => { if (y != null) updateHolding(id, { divYield: y }); });
      return;
    }
    if (type === "reit") {
      const sym = raw.toUpperCase();
      const info = await lookupTicker(raw);
      const patch = { sector: "부동산" };
      if (info?.symbol) { patch.ticker = info.symbol.toUpperCase(); }
      if (info?.name) patch.name = info.name;
      updateHolding(id, patch);
      const finalSym = patch.ticker || sym;
      const sd = await fetchStocks([finalSym]);
      if (sd[finalSym]) updateHolding(id, { price: sd[finalSym].price, chg: sd[finalSym].chg, mkt: sd[finalSym].mkt, ...(sd[finalSym].cur ? { cur: sd[finalSym].cur } : {}), live: true, sector: "부동산" });
      track("ticker_resolved", { ticker: finalSym, type: "reit" });
      fetchDividendYield(finalSym, patch.name).then((y) => { if (y != null) updateHolding(id, { divYield: y }); });
      return;
    }
    const info = await lookupTicker(raw);
    let sym = raw.toUpperCase();
    let nm = null;
    if (info) {
      const patch = {};
      if (info.symbol) { sym = info.symbol.toUpperCase(); patch.ticker = sym; }
      if (info.name) { patch.name = info.name; nm = info.name; }
      const theme = THEME_MAP[sym] || (info.sector ? mapSector(info.sector) : null);
      if (theme) patch.sector = theme;
      updateHolding(id, patch);
    } else if (THEME_MAP[sym]) {
      updateHolding(id, { sector: THEME_MAP[sym] });
    }
    const sd = await fetchStocks([sym]);
    if (sd[sym]) updateHolding(id, { price: sd[sym].price, chg: sd[sym].chg, mkt: sd[sym].mkt, ...(sd[sym].cur ? { cur: sd[sym].cur } : {}), live: true });
    if (info || sd[sym]) track("ticker_resolved", { ticker: sym });
    /* AI refines the theme when it isn't one of the curated tickers */
    if (!THEME_MAP[sym]) {
      const theme = await classifyTicker(sym, nm);
      if (theme) updateHolding(id, { sector: theme });
    }
    /* AI estimate of dividend yield(%) — saves the user from looking it up manually.
       Fire-and-forget: doesn't block the rest of autofill, fills in 배당률 once it resolves. */
    fetchDividendYield(sym, nm).then((y) => { if (y != null) updateHolding(id, { divYield: y }); });
  }, []);

  const colorMap = useMemo(() => buildColorMap(sectorData.map((d) => d.sector)), [sectorData]);
  const heldSet = useMemo(() => new Set(holdings.map((h) => (h.ticker || "").toUpperCase()).filter(Boolean)), [holdings]);
  const ideas = useMemo(() => buildIdeas(sectorData, heldSet), [sectorData, heldSet]);
  const perfSeries = useMemo(() => buildPerf(histMap, activeHoldings, rate), [histMap, activeHoldings, rate]);

  /* per-holding weights by cost basis vs current value (#4) */
  const weightRows = useMemo(() => {
    const tCost = activeHoldings.reduce((s, h) => s + costOf(h), 0);
    const tVal = activeHoldings.reduce((s, h) => s + valueOf(h), 0);
    return activeHoldings.filter((h) => h.ticker && (valueOf(h) > 0 || costOf(h) > 0)).map((h) => ({
      id: h.id, ticker: h.ticker, name: h.name,
      costW: tCost ? (costOf(h) / tCost) * 100 : 0,
      valW: tVal ? (valueOf(h) / tVal) * 100 : 0,
    })).sort((a, b) => b.valW - a.valW);
  }, [activeHoldings, costOf, valueOf]);

  /* FX gain/loss in display currency (#3) — needs 매수일 + 평단가 on foreign holdings */
  const fxPnl = useMemo(() => {
    const fxHist = histMap["KRW=X"]; // USD/KRW history
    const fAt = (cur, ts) => {
      if (cur === displayCur) return 1;
      const usdkrw = ts == null ? rate : (closeAt(fxHist, ts) || rate);
      if (cur === "USD" && displayCur === "KRW") return usdkrw;
      if (cur === "KRW" && displayCur === "USD") return 1 / usdkrw;
      return null;
    };
    let priceP = 0, fxP = 0, n = 0, skipped = 0;
    activeHoldings.forEach((h) => {
      const qty = Number(h.qty) || 0;
      if (!qty || h.avgCost == null || h.price == null) return;
      if (h.cur === displayCur) return;
      if (!h.buyDate) { skipped++; return; }
      const buyTs = Math.floor(new Date(h.buyDate + "T00:00:00Z").getTime() / 1000);
      const fNow = fAt(h.cur, null), fBuy = fAt(h.cur, buyTs);
      if (fNow == null || fBuy == null) { skipped++; return; }
      priceP += qty * (h.price - h.avgCost) * fNow;
      fxP += qty * h.avgCost * (fNow - fBuy);
      n++;
    });
    return { priceP, fxP, total: priceP + fxP, n, skipped, hasFxHist: !!fxHist };
  }, [activeHoldings, histMap, rate, displayCur]);

  /* dividend income estimate — based on user-entered annual yield (%) per holding.
     annualIncome(displayCur) = Σ valueOf(h) * divYield/100, converted to displayCur. */
  const dividendData = useMemo(() => {
    const rows = activeHoldings.filter((h) => h.ticker && h.divYield != null && h.divYield > 0).map((h) => {
      const val = valueOf(h);
      const annual = val * (h.divYield / 100);
      return { id: h.id, ticker: h.ticker, name: h.name, divYield: h.divYield, value: val, annual, monthly: annual / 12 };
    }).sort((a, b) => b.annual - a.annual);
    const totalAnnual = rows.reduce((s, r) => s + r.annual, 0);
    const totalValue = rows.reduce((s, r) => s + r.value, 0);
    const avgYield = totalValue ? (totalAnnual / totalValue) * 100 : 0;
    return { rows, totalAnnual, totalMonthly: totalAnnual / 12, avgYield, n: rows.length };
  }, [activeHoldings, valueOf]);

  /* backup / restore (#14) */
  const exportData = useCallback(() => {
    const payload = { version: 2, exportedAt: new Date().toISOString(), holdings, cash, goal, targets, snapshots, settings: { themeName, displayCur, heatMode, capChange, capReturn, showPct, labelMode } };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [holdings, cash, goal, snapshots, themeName, displayCur, heatMode, capChange, capReturn, showPct, labelMode]);

  const importData = useCallback((file) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if (Array.isArray(d.holdings)) setHoldings(d.holdings.map((h) => ({ avgCost: null, buyDate: null, ...h })));
        if (Array.isArray(d.cash)) setCash(d.cash);
        if (d.goal) setGoal(d.goal);
        if (d.targets) setTargets(d.targets);
        if (Array.isArray(d.snapshots)) setSnapshots(d.snapshots);
        const x = d.settings || {};
        if (x.themeName) setThemeName(x.themeName);
        if (x.displayCur) setDisplayCur(x.displayCur);
        if (x.heatMode) setHeatMode(x.heatMode);
        if (x.capChange != null) setCapChange(x.capChange);
        if (x.capReturn != null) setCapReturn(x.capReturn);
        if (x.showPct != null) setShowPct(x.showPct);
        if (x.labelMode) setLabelMode(x.labelMode);
      } catch { alert("백업 파일을 읽을 수 없어요. JSON 형식인지 확인해 주세요."); }
    };
    r.readAsText(file);
  }, []);

  const addAndFill = useCallback((ticker) => {
    const t = (ticker || "").toUpperCase();
    if (!t || heldSet.has(t)) return;
    const type = COMMODITY_MAP[t] ? "commodity" : REIT_TICKERS.has(t) ? "reit" : /\.(KS|KQ)$/i.test(t) ? "kr" : (CRYPTO_IDS[t] ? "crypto" : "us");
    const id = uid();
    setHoldings((p) => [...p, { id, type, ticker: t, name: "", sector: "", qty: 0, avgCost: null, buyDate: null, price: null, cur: type === "kr" ? "KRW" : "USD", chg: null, live: false }]);
    setTimeout(() => autoFill(id, t, type), 50);
  }, [heldSet, autoFill]);

  /* bulk import (from CSV or screenshot) — rows: [{ticker, qty, avgCost, cur?}] */
  const importHoldings = useCallback((rows) => {
    let added = 0;
    rows.forEach((row) => {
      const raw = (row.ticker || "").toString().trim();
      if (!raw) return;
      const t = raw.toUpperCase();
      const isCrypto = !!CRYPTO_IDS[t];
      const isKR = /\.(KS|KQ)$/i.test(t) || /[\uAC00-\uD7A3]/.test(raw);
      const type = isCrypto ? "crypto" : isKR ? "kr" : "us";
      const id = uid();
      const cur = row.cur || (type === "kr" ? "KRW" : "USD");
      setHoldings((p) => [...p, { id, type, ticker: type === "crypto" ? t : raw, name: "", sector: "", qty: Number(row.qty) || 0, avgCost: row.avgCost != null && row.avgCost !== "" ? Number(row.avgCost) : null, buyDate: row.buyDate || null, price: null, cur, chg: null, live: false }]);
      setTimeout(() => autoFill(id, type === "crypto" ? t : raw, type), 90 * added + 60);
      added++;
    });
    return added;
  }, [autoFill]);

  const capNow = heatMode === "return" ? capReturn : capChange;

  return (
    <div style={{ background: th.bg, color: th.text, minHeight: "100vh", overflowX: "clip", transition: "background .25s", fontFamily: 'Inter, system-ui, -apple-system, "Apple SD Gothic Neo", "Helvetica Neue", Arial, sans-serif' }}>
      <style>{`
        .num{font-variant-numeric:tabular-nums;font-feature-settings:"tnum";font-weight:500;letter-spacing:0;}
        .disp{font-weight:500;letter-spacing:-0.02em;}
        input,select,textarea{outline:none;font-family:inherit;} input:focus,select:focus,textarea:focus{border-color:${th.borderHover}!important;box-shadow:0 0 0 3px ${th.accentGlow};}
        .ph-btn{transition:all .15s;cursor:pointer;} .ph-btn:hover{filter:brightness(1.1);}
        .ph-primary:hover{filter:brightness(1.06);}
        .ph-card{transition:border-color .18s;${themeName === "light" ? "box-shadow:0 1px 2px rgba(10,11,13,.05);" : ""}}
        .ph-card:hover{border-color:${th.borderHover};}
        .ph-row{transition:background .12s;} .ph-row:hover{background:${th.rowHover};}
        .ph-tile{transition:filter .14s, box-shadow .14s;cursor:default;}
        .ph-tile:hover{filter:brightness(1.14);box-shadow:inset 0 0 0 2px rgba(255,255,255,.6);z-index:6;}
        .ph-legend{transition:background .12s;border-radius:7px;} .ph-legend:hover{background:${th.rowHover};}
        @keyframes mqscroll{from{transform:translateX(0)}to{transform:translateX(-50%)}}
        .mq-track{animation-name:mqscroll;animation-timing-function:linear;animation-iteration-count:infinite;}
        .mq:hover .mq-track{animation-play-state:paused;} .cax::-webkit-scrollbar{display:none;}
        .sec{scroll-margin-top:118px;}
        .navbtn{transition:all .15s;cursor:pointer;} .navbtn:hover{color:${th.text};background:${th.panelAlt};}
        ::-webkit-scrollbar{height:8px;width:8px;} ::-webkit-scrollbar-thumb{background:${th.border};border-radius:4px;}
        @keyframes spin{to{transform:rotate(360deg);}} .spin{animation:spin 1s linear infinite;}
        input[type=range]{accent-color:${th.accent};}
        @media (max-width:900px){.ph-grid{grid-template-columns:minmax(0,1fr) !important;}}
        .summary-grid{grid-template-columns:repeat(6,minmax(0,1fr)) auto;}
        @media (max-width:900px){.summary-grid{grid-template-columns:1fr 1fr;} .summary-grid .sum-btn{grid-column:1 / -1;justify-content:flex-start;}}
        .mobile-tabbar{display:none;}
        .footlink:hover{color:${th.text} !important;}
        @media (max-width:900px){.footer-grid{grid-template-columns:1fr 1fr !important;gap:28px 20px !important;} .footer-brand{grid-column:1/-1 !important;}}
        @media (max-width:640px){.mobile-tabbar{display:flex !important;} .app-body{padding-bottom:78px !important;} .footer-inner{padding:34px 18px 104px !important;}}
        @media (max-width:640px){
          .app-header{flex-wrap:wrap !important;padding:11px 14px !important;gap:9px !important;}
          .app-header .ph-btn{width:34px;height:34px;} .lang-seg button{padding:5px 8px !important;} .app-header{gap:6px !important;}
          .app-brand .brand-name{display:none !important;}
          .app-headline{order:9 !important;width:100% !important;text-align:left !important;margin-right:0 !important;}
          .app-headline .app-delta{justify-content:flex-start !important;}
          .app-headline .app-total{font-size:30px !important;}
          .sum-val{font-size:21px !important;}
          .app-status{flex-wrap:wrap !important;padding:7px 14px !important;gap:3px 9px !important;}
          .app-status .hide-sm{display:none !important;}
          .app-body{padding:14px 13px !important;gap:13px !important;}
          .app-navwrap{position:static !important;}
          .app-nav{padding:0 13px !important;}
          .sec{scroll-margin-top:120px !important;}
          .hero-band{padding:32px 22px !important;}
          .hero-band .hero-title{font-size:clamp(30px,8.5vw,46px) !important;}
        }
      `}</style>

      {/* HEADER */}
      <header className="app-header" style={{ display: "flex", alignItems: "center", gap: 16, padding: "14px 22px", borderBottom: `1px solid ${th.border}`, background: th.panel, position: "sticky", top: 0, zIndex: 20 }}>
        <div className="app-brand" style={{ display: "flex", alignItems: "center", gap: 11 }}>
          <div style={{ width: 34, height: 34, borderRadius: 11, background: th.accent, display: "grid", placeItems: "center", fontSize: 18, color: th.onAccent, ...DISP }}>P</div>
          <div className="brand-name" style={{ fontSize: 16.5, ...DISP }}>{CONFIG.productName}</div>
        </div>
        <div style={{ flex: 1 }} />
        <div className="app-headline" style={{ textAlign: "right", marginRight: 6 }}>
          <div className="num app-total" style={{ fontSize: 26, fontWeight: 700, letterSpacing: "-0.04em" }}><AnimatedMoney value={totalAssets} displayCur={displayCur} hidden={hideAmt} /></div>
          <div className="app-delta" style={{ display: "flex", gap: 6, justifyContent: "flex-end", marginTop: 3 }}>
            <DeltaPill th={th} label="오늘" v={dayChange} />
            <DeltaPill th={th} label="수익" v={totalReturn} />
          </div>
        </div>
        <Segmented th={th} value={displayCur} onChange={setDisplayCur} options={[["USD", "$"], ["KRW", "₩"]]} />
        <span className="lang-seg" title="언어 / Language"><Segmented th={th} small value={isEN() ? "en" : "ko"} onChange={setLang} options={[["ko", "KO"], ["en", "EN"]]} /></span>
        <button className="ph-btn" onClick={refresh} title="새로고침" style={iconBtn(th)}><RefreshCw size={16} className={loading ? "spin" : ""} color={th.accent} /></button>
        <button className="ph-btn" onClick={() => setThemeName(themeName === "dark" ? "light" : "dark")} title="테마" style={iconBtn(th)}>{themeName === "dark" ? <Sun size={16} /> : <Moon size={16} />}</button>
        {user ? (
          <button className="ph-btn" onClick={() => setAuthView("mypage")} title="마이페이지" style={{ ...iconBtn(th), background: avatarColor(user.email || user.name), border: "none", color: "#fff", fontWeight: 700, fontSize: 14 }}>{initials(user.name || user.email)}</button>
        ) : (
          <button className="ph-btn" onClick={() => setAuthView("login")} title="로그인" style={iconBtn(th)}><User size={16} /></button>
        )}
      </header>

      {/* STATUS */}
      <div className="app-status" style={{ display: "flex", alignItems: "center", gap: 14, padding: "8px 22px", fontSize: 11.5, color: th.textDim, borderBottom: `1px solid ${th.border}` }}>
        <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
          {fxLive ? <Wifi size={12} color={th.heatPos} /> : <WifiOff size={12} color={th.textFaint} />}
          USD/KRW <b className="num" style={{ color: th.text }}>{fmt(rate, 1)}</b><span style={{ color: th.textFaint }}>{fxLive ? "실시간" : "추정"}</span>
        </span>
        <span style={{ color: th.textFaint }}>·</span>
        <span style={{ display: "flex", alignItems: "center", gap: 5 }} title={marketSession.kst || ""}>
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: marketSession.key === "REGULAR" ? th.heatPos : marketSession.key === "CLOSED" ? th.textFaint : "#f59e0b", flexShrink: 0 }} />
          미국장 <b style={{ color: th.text }}>{marketSession.label}</b>
          {marketSession.kst && <span style={{ color: th.textFaint }}>({marketSession.kst})</span>}
        </span>
        <span style={{ color: th.textFaint }}>·</span>
        <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: krSession.key === "REGULAR" ? th.heatPos : krSession.key === "CLOSED" ? th.textFaint : "#f59e0b", flexShrink: 0 }} />
          한국장 <b style={{ color: th.text }}>{krSession.label}</b>
        </span>
        <span style={{ color: th.textFaint }}>·</span>
        <span>업데이트 {lastUpdate ? lastUpdate.toLocaleTimeString() : "—"} <span style={{ color: th.textFaint }}>(60초마다 자동)</span></span>
        {savedAt && !previewMode && <><span style={{ color: th.textFaint }}>·</span><span style={{ color: th.heatPos }}>✓ 자동 저장됨</span></>}
        <span className="hide-sm" style={{ color: th.textFaint, opacity: 0.5 }} title="배포 빌드 확인용 — 이 표시가 안 보이면 옛 버전입니다">· build:kr-div-2026-06-23</span>
        {previewMode && <><span style={{ color: th.textFaint }}>·</span><span style={{ color: th.textFaint }}>미리보기(저장 안 됨)</span></>}
        <div className="hide-sm" style={{ flex: 1 }} />
        <button className="ph-btn navbtn hide-sm" onClick={exportData} title="모든 데이터를 JSON 파일로 저장" style={{ background: "transparent", border: "none", color: th.textDim, fontSize: 11.5, fontWeight: 700, cursor: "pointer", padding: "3px 7px", borderRadius: 6 }}>⤓ 백업</button>
        <label className="navbtn hide-sm" title="JSON 백업 파일에서 복원" style={{ color: th.textDim, fontSize: 11.5, fontWeight: 700, cursor: "pointer", padding: "3px 7px", borderRadius: 6 }}>⤒ 복원
          <input type="file" accept="application/json,.json" onChange={(e) => { importData(e.target.files?.[0]); e.target.value = ""; }} style={{ display: "none" }} />
        </label>
      </div>

      {/* NAV */}
      <TopNav th={th} onHelp={() => { setShowWelcome(true); setWelcomeDismissed(false); window.scrollTo({ top: 0, behavior: "smooth" }); }} />

      {/* BODY */}
      <div className="app-body" style={{ maxWidth: "100%", margin: "0 auto", padding: "18px 24px", display: "flex", flexDirection: "column", gap: 16 }}>
        {previewMode && (
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "12px 16px", borderRadius: 14, border: `1px solid ${th.border}`, background: th.panel }}>
            <span style={{ display: "grid", placeItems: "center", width: 30, height: 30, borderRadius: 9999, background: "rgba(29,91,255,.14)", color: th.accentText, flexShrink: 0 }}><Compass size={16} /></span>
            <div style={{ flex: 1, minWidth: 180 }}>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>예시 데이터를 둘러보는 중이에요</div>
              <div style={{ fontSize: 12, color: th.textDim }}>샘플이라 저장되지 않아요. 돌아가면 원래 내 데이터가 그대로 있어요.</div>
            </div>
            <button className="ph-btn ph-primary" onClick={exitPreview} style={primaryBtn(th)}>← 내 데이터로 돌아가기</button>
          </div>
        )}
        {(showWelcome || (!welcomeDismissed && holdings.every((h) => !h.ticker) && !cash.length)) && (
          <WelcomeBanner th={th} onSample={loadSample} onAdd={addHolding} onClose={() => { setWelcomeDismissed(true); setShowWelcome(false); }} />
        )}
        {/* Summary band */}
        <SummaryBand th={th} totalAssets={totalAssets} cost={positionsCost} value={positionsValue} ret={totalReturn} pnl={positionsValue - positionsCost} dayPnl={dayPnl} periodReturns={periodReturns} count={activeHoldings.filter((h) => h.ticker).length} displayCur={displayCur} hideAmt={hideAmt} onToggleHide={() => setHideAmt((v) => !v)} divAnnual={dividendData.totalAnnual} />
        {/* Heatmap — full width */}
        <div id="sec-heatmap" className="sec">
        {lensGuide && previewMode && <LensGuide th={th} go={guideGo} onClose={() => { setLensGuide(false); track("lens_guide_close"); }} />}
        <Panel th={th} title="Heatmap"
          titleExtra={<Segmented th={th} value={heatMode} onChange={(m) => { setHeatMode(m); if (m === "news") track("lens_heat_mode"); }} options={[["change", "현재가"], ["return", "내 수익률"], ["news", "뉴스 신호"]]} />}
          right={heatMode === "news" ? null : <HeatControls th={th} mode={heatMode} cap={capNow} setCap={heatMode === "return" ? setCapReturn : setCapChange} showPct={showPct} setShowPct={setShowPct} labelMode={labelMode} setLabelMode={setLabelMode} />}>
          <Treemap leaves={leaves} th={th} cap={capNow} showPct={showPct} labelMode={labelMode}
            onTile={(d) => {
              if (heatMode === "news") { setLensFocus(d.id); track("lens_tile_click", { ticker: d.ticker }); setTimeout(() => document.getElementById(`lens-${d.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60); return; }
              setStockModal({ key: d.sector === "Crypto" ? `${(d.ticker || "").toUpperCase()}-USD` : d.ticker, ticker: d.ticker, name: d.name });
            }} />
          {heatMode === "news" ? <LensLegend th={th} /> : <HeatLegend th={th} cap={capNow} mode={heatMode} />}
        </Panel>
        </div>

        {/* News lens (Needle 통합) */}
        <div id="sec-news" className="sec">
          <NewsLens th={th} holdings={activeHoldings} onUpdate={updateHolding} focusId={lensFocus} setFocusId={setLensFocus} track={track} submitFeedback={submitFeedback} Panel={Panel} />
        </div>
        <div id="sec-voice" className="sec">
          <Comments th={th} track={track} Panel={Panel} />
        </div>
        <div id="sec-check" className="sec">
          <NewsCheck th={th} track={track} Panel={Panel} />
        </div>

        {/* My portfolio */}
        <div id="sec-portfolio" className="sec">
        <Panel th={th} title="내 포트폴리오" sub={portfolioCollapsed ? `${holdings.filter((h) => h.ticker).length}개 종목 · 접힘` : "티커만 넣으면 이름·섹터 자동 분류"}
          right={
            <div style={{ display: "flex", gap: 8 }}>
              {!portfolioCollapsed && <>
                <button className="ph-btn" onClick={() => setAdvanced((v) => !v)} style={{ ...secondaryBtn(th), ...(advanced ? { borderColor: th.accentText, color: th.accentText } : {}) }} title="매수일·RSI·볼린저(BB%) 열 표시">{advanced ? "✓ 심화" : "심화"}</button>
                <button className="ph-btn" onClick={() => setShowImport((v) => !v)} style={{ ...secondaryBtn(th) }}><Upload size={14} /> 가져오기</button>
                <button className="ph-btn ph-primary" onClick={addHolding} style={primaryBtn(th)}><Plus size={15} /> 종목 추가</button>
              </>}
              <button className="ph-btn" onClick={() => setPortfolioCollapsed((v) => !v)} style={{ ...secondaryBtn(th) }} title={portfolioCollapsed ? "표 펼치기" : "표 접기"}>
                {portfolioCollapsed ? "▾ 펼치기" : "▴ 접기"}
              </button>
            </div>
          }>
          {portfolioCollapsed ? (
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 2px", fontSize: 13, color: th.textDim, flexWrap: "wrap" }}>
              <span>입력한 종목 <b style={{ color: th.text }}>{holdings.filter((h) => h.ticker).length}개</b>는 위 히트맵·섹터 비중에 그대로 반영돼요.</span>
              <button className="ph-btn" onClick={() => setPortfolioCollapsed(false)} style={{ background: "transparent", border: "none", color: th.accentText, fontWeight: 700, cursor: "pointer", padding: 0 }}>편집하려면 펼치기 →</button>
            </div>
          ) : (
            <>
              {showImport && <ImportPanel th={th} onImport={(rows) => { const n = importHoldings(rows); if (n) setShowImport(false); }} />}
              <PortfolioTable holdings={holdings} th={th} displayCur={displayCur} valueOf={valueOf} totalAssets={totalAssets} onUpdate={updateHolding} onRemove={removeHolding} onMove={moveHolding} onReorder={reorderHolding} onAutoFill={autoFill} advanced={advanced} hideAmt={hideAmt} onToggleAll={toggleAllIncluded} allIncluded={allIncluded} />
              <p style={{ fontSize: 11.5, color: th.textFaint, marginTop: 12, lineHeight: 1.6 }}>
                티커 입력 후 칸을 벗어나면 <b style={{ color: th.textDim }}>이름·섹터·지표 자동</b> 계산. 한국주식은 <b style={{ color: th.textDim }}>삼성전자</b>처럼 이름으로 넣어도 됩니다. 금·은은 <b style={{ color: th.textDim }}>현물자산</b>, 리츠는 <b style={{ color: th.textDim }}>리츠/부동산</b> 유형을 선택하세요.
                <b style={{ color: th.textDim }}> 평단가</b>를 넣으면 "내 수익률" 히트맵이 켜집니다. <b style={{ color: th.textDim }}>심화</b>를 켜면 매수일·배당률·RSI·BB%가 보이고, 다 넣은 뒤엔 <b style={{ color: th.textDim }}>▴ 접기</b>로 정리하세요.
                <br />맨 왼쪽 <b style={{ color: th.textDim }}>체크박스</b>를 끄면 그 종목은 집계·히트맵에서 빠져요 — 계좌별로 골라 볼 때 쓰세요 (헤더 체크박스로 전체 선택/해제).
              </p>
            </>
          )}
        </Panel>
        </div>

        {/* cash + allocation donut (sector / holding toggle) */}
        <div id="sec-allocation" className="sec ph-grid" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 16, alignItems: "start" }} >
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <CashCard th={th} cash={cash} displayCur={displayCur} conv={conv} cashValue={cashValue} cashPct={cashPct}
              investedValue={positionsValue} onAdd={addCash} onUpdate={updateCash} onRemove={removeCash} />
            <FxCard th={th} fx={fxPnl} displayCur={displayCur} />
            <DividendCard th={th} dv={dividendData} displayCur={displayCur} hideAmt={hideAmt} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <AllocationDonut th={th} sectorData={sectorData} assetClassData={assetClassData} assetClassColors={ASSET_CLASS_COLORS} sectorColorMap={colorMap} holdingValue={holdingAllocValue} holdingCost={holdingAllocCost} holdingColorMap={holdingColorMap} />
            <TargetAllocationCard th={th} assetClassData={assetClassData} targets={targets} setTargets={setTargets} displayCur={displayCur} hideAmt={hideAmt} />
          </div>
        </div>

        {/* goal + benchmark */}
        <div id="sec-goal" className="sec ph-grid" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 16, alignItems: "start" }}>
          <GoalCard th={th} goal={goal} setGoal={setGoal} totalAssets={totalAssets} displayCur={displayCur} conv={conv} />
          <BenchmarkCard th={th} dayChange={dayChange} benchmarks={benchmarks} perf={perfSeries} />
        </div>

        {/* net-worth trend */}
        <div id="sec-trend" className="sec"><TrendCard th={th} snapshots={snapshots} displayCur={displayCur} rate={rate} preview={previewMode} /></div>

        {/* recommendations */}
        <div id="sec-ideas" className="sec">
          <ThemeIdeas th={th} ideas={ideas} onSelect={(it) => { setSelectedIdea(it); track("view_idea", { ticker: it.ticker }); }} selected={selectedIdea} />
          {selectedIdea && <IdeaDetail th={th} idea={selectedIdea} onClose={() => setSelectedIdea(null)} onAdd={addAndFill} />}
        </div>
        <div id="sec-whales" className="sec">
          <WhalePortfolios th={th} onSelect={(w) => { setSelectedWhale(w); track("view_whale", { name: w.name }); }} selected={selectedWhale} />
          {selectedWhale && <WhaleDetail th={th} whale={selectedWhale} onClose={() => setSelectedWhale(null)} onAdd={addAndFill} />}
        </div>

      </div>
      <Footer th={th} user={user} onFeedback={() => { setFeedbackOpen(true); track("feedback_open", { from: "footer" }); }} onAccount={() => setAuthView(user ? "mypage" : "login")} onLegal={() => setLegalOpen(true)} />
      {stockModal && <StockModal th={th} info={stockModal} hist={histMap[stockModal.key]} holding={holdings.find((h) => h.ticker === stockModal.ticker)} displayCur={displayCur} onClose={() => setStockModal(null)} />}
      {feedbackOpen && <FeedbackModal th={th} onClose={() => setFeedbackOpen(false)} />}
      {legalOpen && <LegalModal th={th} onClose={() => setLegalOpen(false)} />}
      {authView === "login" && <AuthScreen th={th} onClose={() => setAuthView(null)} onDemoLogin={demoLogin} onAuthed={() => setAuthView("mypage")} />}
      {authView === "mypage" && user && <MyPage th={th} user={user} onClose={() => setAuthView(null)} onLogout={logout} onUpdate={updateAccount} />}
      <MobileTabBar th={th} />
    </div>
  );
}

/* ------------------------------------------------------------------ *
 *  CASH CARD                                                          *
 * ------------------------------------------------------------------ */
function CashCard({ th, cash, displayCur, conv, cashValue, cashPct, investedValue, onAdd, onUpdate, onRemove }) {
  const investedPct = 100 - cashPct;
  return (
    <Panel th={th} title="현금 비중"
      titleExtra={<Wallet size={15} color={th.textDim} />}
      right={<button className="ph-btn ph-primary" onClick={onAdd} style={{ ...primaryBtn(th), padding: "6px 10px", fontSize: 12 }}><Plus size={14} /> 현금</button>}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 4 }}>
        <span className="num" style={{ fontSize: 34, ...DISP }}>{fmt(cashPct, 1)}%</span>
        <span style={{ fontSize: 12, color: th.textDim }}>현금 / 총자산</span>
      </div>
      <div className="num" style={{ fontSize: 13, color: th.textDim, marginBottom: 12 }}>{fmtMoney(cashValue, displayCur)}</div>

      {/* invested vs cash bar */}
      <div style={{ display: "flex", height: 9, borderRadius: 4, overflow: "hidden", background: th.inputBg, marginBottom: 6 }}>
        <div style={{ width: `${investedPct}%`, background: th.accent }} />
        <div style={{ width: `${cashPct}%`, background: CASH_COLOR }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: th.textDim, marginBottom: 14 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 5 }}><Dot c={th.accent} />투자 {fmt(investedPct, 1)}%</span>
        <span style={{ display: "flex", alignItems: "center", gap: 5 }}><Dot c={CASH_COLOR} />현금 {fmt(cashPct, 1)}%</span>
      </div>

      {/* cash entries */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {cash.map((c) => (
          <div key={c.id} style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input value={c.label} placeholder="메모(선택)" onChange={(e) => onUpdate(c.id, { label: e.target.value })} style={{ ...inpStyle(th, 0), flex: 1, minWidth: 0 }} />
            <NumInput value={c.amount || null} placeholder="금액" onChange={(v) => onUpdate(c.id, { amount: v || 0 })} style={{ ...inpStyle(th, 92), textAlign: "right" }} className="num" />
            <select value={c.cur} onChange={(e) => onUpdate(c.id, { cur: e.target.value })} style={selStyle(th, 52)}><option value="USD">$</option><option value="KRW">₩</option></select>
            <button className="ph-btn" onClick={() => onRemove(c.id)} aria-label="현금 삭제" style={{ ...iconBtn(th), width: 40, height: 40, flexShrink: 0, color: th.heatNeg }}><Trash2 size={15} /></button>
          </div>
        ))}
        {!cash.length && <div style={{ fontSize: 12, color: th.textFaint, padding: "4px 0" }}>현금을 추가하면 비중이 계산됩니다</div>}
      </div>
    </Panel>
  );
}
const Dot = ({ c }) => <span style={{ width: 8, height: 8, borderRadius: 2, background: c, display: "inline-block" }} />;

/* ------------------------------------------------------------------ *
 *  HEATMAP CONTROLS                                                   *
 * ------------------------------------------------------------------ */
function HeatControls({ th, mode, cap, setCap, showPct, setShowPct, labelMode, setLabelMode }) {
  const max = mode === "return" ? 100 : 10, step = mode === "return" ? 5 : 0.5, min = mode === "return" ? 5 : 1;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
      <label style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 11.5, color: th.textDim }}>
        최대 채도 <b className="num" style={{ color: th.text }}>±{cap}%</b>
        <input type="range" min={min} max={max} step={step} value={cap} onChange={(e) => setCap(parseFloat(e.target.value))} style={{ width: 88 }} />
      </label>
      <Segmented th={th} small value={labelMode} onChange={setLabelMode} options={[["ticker", "티커"], ["name", "이름"]]} />
      <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11.5, color: th.textDim, cursor: "pointer" }}>
        <input type="checkbox" checked={showPct} onChange={(e) => setShowPct(e.target.checked)} /> %
      </label>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 *  TREEMAP                                                            *
 * ------------------------------------------------------------------ */
function Treemap({ leaves, th, cap, showPct, labelMode, onTile }) {
  const ref = useRef(null);
  const [w, setW] = useState(800);
  const [H, setH] = useState(560);
  useLayoutEffect(() => { if (ref.current) setW(Math.floor(ref.current.clientWidth)); }, []); // sync first measure → no overflow flash
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver((e) => setW(Math.floor(e[0].contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const calc = () => setH(Math.max(460, Math.min(780, Math.round((window.innerHeight || 800) * 0.66))));
    calc(); window.addEventListener("resize", calc);
    return () => window.removeEventListener("resize", calc);
  }, []);

  const root = useMemo(() => {
    if (!leaves.length) return null;
    const bySector = {};
    leaves.forEach((l) => { (bySector[l.sector] = bySector[l.sector] || []).push(l); });
    const children = Object.entries(bySector).map(([sector, items]) => ({ sector, children: items }));
    const r = d3.hierarchy({ children }).sum((d) => d.value).sort((a, b) => b.value - a.value);
    d3.treemap().size([w, H]).paddingInner(3).paddingTop(21).round(true)(r);
    return r;
  }, [leaves, w, H]);

  if (!root) return <div ref={ref}><EmptyState th={th} icon={LayoutGrid} title="아직 표시할 종목이 없어요" hint="종목과 수량을 추가하면 보유 비중이 한눈에 보이는 히트맵이 그려져요." height={H} /></div>;

  return (
    <div ref={ref} style={{ position: "relative", width: "100%", height: H, borderRadius: 8, overflow: "hidden", background: th.band }}>
      {root.children.map((s, i) => (
        <div key={"sec" + i} style={{ position: "absolute", left: s.x0, top: s.y0, width: s.x1 - s.x0, height: 21, fontSize: 9.5, fontWeight: 700, letterSpacing: 0.5, color: th.textDim, padding: "5px 7px 0", textTransform: "uppercase", overflow: "hidden", whiteSpace: "nowrap", pointerEvents: "none" }}>{s.data.sector}</div>
      ))}
      {root.leaves().map((leaf) => {
        const bw = leaf.x1 - leaf.x0, bh = leaf.y1 - leaf.y0, area = bw * bh;
        const baseColor = leaf.data.color || heatColor(leaf.data.metric, th, cap);
        const color = leaf.data.dim ? d3.interpolateRgb(baseColor, th.band)(0.38) : baseColor;
        const dark = d3.hcl(color).l < 60;
        const tc = dark ? "#fff" : "#0b1015";
        const tk = leaf.data.ticker || "";
        const isKR = /\.(KS|KQ)$/i.test(tk) || /^\d{6}$/.test(tk);
        const baseTk = tk.replace(".KS", "").replace(".KQ", "");
        const wantName = (labelMode === "name" || isKR) && leaf.data.name;
        // wide tiles show the full name; narrow tiles fall back to the short ticker so it fits fully
        const finalLabel = (wantName && bw >= 70) ? leaf.data.name : (baseTk || leaf.data.name || "");
        const len = Math.max(1, finalLabel.length);
        const cjk = /[　-鿿가-힯]/.test(finalLabel);
        // font fits BOTH area and the tile's own width — so a narrow tile shrinks its
        // ticker to fit instead of cutting it off mid-word (e.g. MRVL on a thin column).
        const fsByWidth = (bw - 6) / (len * (cjk ? 1.02 : 0.6));
        const fs = Math.max(7.5, Math.min(23, Math.min(Math.sqrt(area) / 5.4, fsByWidth)));
        const showLabel = bw >= 22 && bh >= 16 && area > 360;
        const showPctHere = showPct && leaf.data.metric != null && bw >= 50 && bh >= 38 && area > 2600;
        return (
          <div key={leaf.data.id} className="ph-tile" title={leaf.data.signal !== undefined ? `${leaf.data.name || leaf.data.ticker} · ${leaf.data.signal ? LENS_LABEL[leaf.data.signal] : "뉴스 점검 전"} · 클릭하면 뉴스 렌즈` : `${leaf.data.name || leaf.data.ticker}  ${leaf.data.metric != null ? (leaf.data.metric >= 0 ? "+" : "") + fmt(leaf.data.metric) + "%" : ""} · 클릭하면 차트`}
            onClick={() => { if (onTile && leaf.data.id !== "__cash") onTile(leaf.data); }}
            style={{ position: "absolute", left: leaf.x0, top: leaf.y0, width: bw, height: bh, background: color, borderRadius: 4, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", overflow: "hidden", color: tc, padding: 2, cursor: leaf.data.id === "__cash" ? "default" : "pointer", boxShadow: leaf.data.signal ? "inset 0 0 0 2px rgba(255,255,255,0.9)" : "none", zIndex: leaf.data.signal ? 1 : 0 }}>
            {showLabel && <div style={{ fontWeight: 700, fontSize: fs, lineHeight: 1.05, textAlign: "center", padding: "0 3px", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%", whiteSpace: "nowrap" }}>{finalLabel}</div>}
            {showPctHere && <div className="num" style={{ fontSize: Math.max(8, fs * 0.6), opacity: 0.95 }}>{leaf.data.metric >= 0 ? "+" : ""}{fmt(leaf.data.metric)}%</div>}
            {leaf.data.signal && bw >= 54 && bh >= 40 && <div style={{ marginTop: 3, fontSize: Math.max(8.5, Math.min(12, fs * 0.5)), fontWeight: 700, background: "rgba(0,0,0,0.22)", padding: "1px 6px", borderRadius: 3, whiteSpace: "nowrap" }}>{LENS_LABEL[leaf.data.signal]}</div>}
          </div>
        );
      })}
    </div>
  );
}

function HeatLegend({ th, cap, mode }) {
  const stops = [-cap * 1.6, -cap, -cap / 2, 0, cap / 2, cap, cap * 1.6];
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "flex-end", marginTop: 12 }}>
      <span style={{ fontSize: 10.5, color: th.textFaint }}>{mode === "return" ? "수익률" : "일간"}</span>
      <div style={{ display: "flex", gap: 3 }}>
        {stops.map((s, i) => (
          <div key={i} className="num" style={{ background: heatColor(s, th, cap), color: Math.abs(s) > cap / 2 ? "#fff" : th.text, fontSize: 10.5, fontWeight: 600, padding: "3px 8px", minWidth: 44, textAlign: "center", borderRadius: 4 }}>{s > 0 ? "+" : ""}{fmt(s, s % 1 === 0 ? 0 : 1)}%</div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 *  DONUT                                                              *
 * ------------------------------------------------------------------ */
function Donut({ data, th, colorMap }) {
  const col = (s) => (colorMap && colorMap[s]) || "#888";
  if (!data.length) return <div style={{ height: 220, display: "grid", placeItems: "center", color: th.textFaint, fontSize: 13 }}>데이터 없음</div>;
  const top = data[0];
  return (
    <div>
      <div style={{ position: "relative", height: 210 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="sector" cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={2} stroke="none" startAngle={90} endAngle={-270}>
              {data.map((d) => <Cell key={d.sector} fill={col(d.sector)} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", pointerEvents: "none" }}>
          <div style={{ textAlign: "center" }}>
            <div className="num" style={{ fontSize: 30, ...DISP, color: col(top.sector) }}>{fmt(top.pct, 1)}%</div>
            <div style={{ fontSize: 11, color: th.textDim, maxWidth: 90, lineHeight: 1.2 }}>{top.sector}</div>
          </div>
        </div>
      </div>
      <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 7 }}>
        {data.map((d) => (
          <div key={d.sector} className="ph-legend" style={{ display: "flex", alignItems: "center", gap: 9, fontSize: 12.5, padding: "3px 6px", margin: "0 -6px" }}>
            <Dot c={col(d.sector)} /><span style={{ flex: 1, color: th.text }}>{d.sector}</span>
            <span className="num" style={{ color: th.textDim, fontWeight: 600 }}>{fmt(d.pct, 1)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 *  TABLE                                                              *
 * ------------------------------------------------------------------ */
/* pointer-based drag-to-reorder (works with mouse AND touch). Rows/cards carry a
   data-holding-id; while dragging we hit-test under the pointer and live-reorder. */
function useDragSort(reorder) {
  const [dragId, setDragId] = useState(null);
  const dragRef = useRef(null);
  useEffect(() => {
    if (!dragId) return;
    const onMove = (e) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const row = el && el.closest("[data-holding-id]");
      if (row) { const tid = row.getAttribute("data-holding-id"); if (tid && tid !== dragRef.current) reorder(dragRef.current, tid); }
      if (e.cancelable) e.preventDefault();
    };
    const end = () => { setDragId(null); dragRef.current = null; document.body.style.overflow = ""; document.body.style.userSelect = ""; };
    document.addEventListener("pointermove", onMove, { passive: false });
    document.addEventListener("pointerup", end);
    document.addEventListener("pointercancel", end);
    return () => { document.removeEventListener("pointermove", onMove); document.removeEventListener("pointerup", end); document.removeEventListener("pointercancel", end); };
  }, [dragId, reorder]);
  const start = (id) => (e) => { e.preventDefault(); try { e.target.setPointerCapture?.(e.pointerId); } catch { /* ignore */ } dragRef.current = id; setDragId(id); document.body.style.overflow = "hidden"; document.body.style.userSelect = "none"; };
  return { dragId, start };
}
function PortfolioTable({ holdings, th, displayCur, valueOf, totalAssets, onUpdate, onRemove, onMove, onReorder, onAutoFill, advanced, hideAmt, onToggleAll, allIncluded }) {
  const drag = useDragSort(onReorder || (() => {}));
  const mobile = useIsMobile(720);
  if (mobile) return (<><datalist id="ph-sectors">{SECTOR_PRESETS.map((s) => <option key={s} value={s} />)}</datalist><PortfolioCards holdings={holdings} th={th} displayCur={displayCur} valueOf={valueOf} totalAssets={totalAssets} onUpdate={onUpdate} onRemove={onRemove} onMove={onMove} onReorder={onReorder} onAutoFill={onAutoFill} advanced={advanced} /></>);
  const head = (t) => ({ textAlign: t || "left", fontSize: 10.5, fontWeight: 600, color: th.textFaint, padding: "8px 8px", textTransform: "uppercase", letterSpacing: 0.3, whiteSpace: "nowrap" });
  const cell = { padding: "6px 8px", fontSize: 12.5, borderTop: `1px solid ${th.border}` };
  return (
    <div style={{ overflowX: "auto" }}>
      <datalist id="ph-sectors">{SECTOR_PRESETS.map((s) => <option key={s} value={s} />)}</datalist>
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1220 }}>
        <thead><tr>
          <th style={head("center")} title="체크된 종목만 집계·히트맵에 반영 (계좌별 보기)"><input type="checkbox" checked={allIncluded} onChange={onToggleAll} style={{ accentColor: th.accent, cursor: "pointer", width: 15, height: 15 }} /></th>
          <th style={head()}>유형</th><th style={head()}>티커</th><th style={head()}>이름</th><th style={head()}>섹터</th>
          <th style={head("right")}>수량</th><th style={head("right")}>평단가</th>{advanced && <th style={head("center")} title="매수일을 넣으면 벤치마크 추이에 실제 보유 시점이 반영됩니다">매수일</th>}{advanced && <th style={head("right")} title="연간 배당률(%) — 종목 입력 시 AI가 자동으로 추정해 채워줘요. 틀렸으면 직접 수정 가능합니다">배당률%</th>}<th style={head("right")}>현재 주가</th>
          <th style={head("right")}>일간%</th>{advanced && <th style={head("right")} title="RSI(14)">RSI</th>}{advanced && <th style={head("right")} title="볼린저밴드 위치 (20일, 2σ) — %B">BB%</th>}<th style={head("right")}>수익률%</th><th style={head("right")}>평가액 ({displayCur})</th><th style={head("right")}>비중</th><th style={head("center")}></th>
        </tr></thead>
        <tbody>
          {holdings.map((h, idx) => {
            const v = valueOf(h), wpct = totalAssets ? (v / totalAssets) * 100 : 0, ret = returnPct(h);
            const off = h.included === false;
            const dragging = drag.dragId === h.id;
            return (
              <tr key={h.id} data-holding-id={h.id} className="ph-row" style={{ opacity: dragging ? 0.55 : off ? 0.42 : 1, background: dragging ? th.rowHover : undefined }}>
                <td style={{ ...cell, textAlign: "center" }}><input type="checkbox" checked={!off} onChange={(e) => onUpdate(h.id, { included: e.target.checked })} style={{ accentColor: th.accent, cursor: "pointer", width: 15, height: 15 }} title={off ? "집계에서 제외됨 — 체크하면 포함" : "집계·히트맵에 포함됨"} /></td>
                <td style={cell}><select value={h.type} onChange={(e) => onUpdate(h.id, typeChangePatch(e.target.value, h.sector, h.cur))} style={selStyle(th, 92)}>{TYPE_OPTIONS}</select></td>
                <td style={cell}><TickerInput th={th} value={h.ticker} type={h.type} width={92} placeholder={h.type === "kr" ? "삼성전자" : h.type === "crypto" ? "BTC" : h.type === "commodity" ? "금 / GC=F" : h.type === "reit" ? "O / 맥쿼리인프라" : "AAPL"}
                  onText={(val) => onUpdate(h.id, { ticker: val, live: false })}
                  onPick={(sym) => { const s = (sym || h.ticker || "").toUpperCase(); if (s !== h.ticker) onUpdate(h.id, { ticker: s, live: false }); onAutoFill(h.id, s, h.type); }} /></td>
                <td style={cell}><input value={h.name} placeholder="자동" onChange={(e) => onUpdate(h.id, { name: e.target.value })} style={inpStyle(th, 120)} /></td>
                <td style={cell}><input list="ph-sectors" value={h.sector} placeholder="섹터/테마" onChange={(e) => onUpdate(h.id, { sector: e.target.value })} style={inpStyle(th, 132)} /></td>
                <td style={{ ...cell, textAlign: "right" }}><NumInput value={h.qty || null} placeholder="0" onChange={(v) => onUpdate(h.id, { qty: v || 0 })} style={{ ...inpStyle(th, 66), textAlign: "right" }} className="num" /></td>
                <td style={{ ...cell, textAlign: "right" }}><div style={{ display: "flex", alignItems: "center", gap: 3, justifyContent: "flex-end" }}><NumInput value={h.avgCost ?? null} allowEmpty placeholder="평단" onChange={(v) => onUpdate(h.id, { avgCost: v })} style={{ ...inpStyle(th, 76), textAlign: "right" }} className="num" /><span style={{ fontSize: 11, color: th.textFaint, width: 10 }}>{h.cur === "KRW" ? "₩" : "$"}</span></div></td>
                {advanced && <td style={{ ...cell, textAlign: "center" }}><input type="date" value={h.buyDate || ""} onChange={(e) => onUpdate(h.id, { buyDate: e.target.value || null })} style={{ ...inpStyle(th, 124), colorScheme: th === THEMES.dark ? "dark" : "light" }} title="매수일(선택)" /></td>}
                {advanced && <td style={{ ...cell, textAlign: "right" }}><NumInput value={h.divYield ?? null} allowEmpty placeholder="0" onChange={(v) => onUpdate(h.id, { divYield: v })} style={{ ...inpStyle(th, 56), textAlign: "right" }} className="num" title="연간 배당률(%) — 예: SCHD 3.5" /></td>}
                <td style={{ ...cell, textAlign: "right" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 3, justifyContent: "flex-end" }}>
                    <NumInput value={h.price ?? null} allowEmpty placeholder="자동" onChange={(v) => onUpdate(h.id, { price: v, live: false })} style={{ ...inpStyle(th, 84), textAlign: "right", color: h.live ? th.accent : th.text }} className="num" title={h.live ? "야후 실시간" : "직접 입력 가능"} />
                    <span style={{ fontSize: 11, color: th.textFaint, width: 10 }}>{h.cur === "KRW" ? "₩" : "$"}</span>
                  </div>
                  {h.live && h.mkt && h.mkt !== "정규장" && (
                    <div style={{ fontSize: 9.5, marginTop: 2, textAlign: "right", color: (h.mkt === "프리장" || h.mkt === "장전 시간외") ? th.accent : (h.mkt === "애프터장" || h.mkt === "장후 시간외(종가)") ? "#f59e0b" : (h.mkt === "데이마켓" || h.mkt === "장후 시간외(단일가)") ? "#a78bfa" : th.textFaint }}>{h.mkt}</div>
                  )}
                </td>
                <td className="num" style={{ ...cell, textAlign: "right", color: h.chg == null ? th.textFaint : h.chg >= 0 ? th.heatPos : th.heatNeg, fontWeight: 600 }}>{h.chg == null ? "—" : `${h.chg >= 0 ? "+" : ""}${fmt(h.chg)}`}</td>
                {advanced && <td className="num" style={{ ...cell, textAlign: "right", fontWeight: 600, color: h.rsi == null ? th.textFaint : h.rsi >= 70 ? th.heatNeg : h.rsi <= 30 ? th.heatPos : th.textDim }} title={h.rsi >= 70 ? "과매수권" : h.rsi <= 30 ? "과매도권" : ""}>{h.rsi == null ? "—" : fmt(h.rsi, 0)}</td>}
                {advanced && <td className="num" style={{ ...cell, textAlign: "right", fontWeight: 600, color: h.bbPos == null ? th.textFaint : h.bbPos >= 100 ? th.heatNeg : h.bbPos <= 0 ? th.heatPos : th.textDim }} title="볼린저밴드 내 위치 (0%=하단, 100%=상단)">{h.bbPos == null ? "—" : fmt(h.bbPos, 0) + "%"}</td>}
                <td className="num" style={{ ...cell, textAlign: "right", color: ret == null ? th.textFaint : ret >= 0 ? th.heatPos : th.heatNeg, fontWeight: 700 }}>{ret == null ? "—" : `${ret >= 0 ? "+" : ""}${fmt(ret)}`}</td>
                <td className="num" style={{ ...cell, textAlign: "right", fontWeight: 600 }}>{hideAmt ? "••••" : fmtMoney(v, displayCur)}</td>
                <td className="num" style={{ ...cell, textAlign: "right", color: th.textDim }}>{fmt(wpct, 1)}%</td>
                <td style={{ ...cell, textAlign: "center", whiteSpace: "nowrap" }}>
                  {onReorder && <span onPointerDown={drag.start(h.id)} title="드래그해서 순서 변경" style={{ display: "inline-flex", verticalAlign: "middle", marginRight: 2, color: th.textFaint, cursor: "grab", touchAction: "none" }}><GripVertical size={15} /></span>}
                  {onMove && <span style={{ display: "inline-flex", flexDirection: "column", verticalAlign: "middle", marginRight: 4 }}>
                    <button className="ph-btn" disabled={idx === 0} onClick={() => onMove(h.id, -1)} aria-label="위로" title="위로" style={{ background: "transparent", border: "none", color: idx === 0 ? th.textFaint : th.textDim, cursor: idx === 0 ? "default" : "pointer", fontSize: 11, lineHeight: 1, padding: "1px 4px", opacity: idx === 0 ? 0.4 : 1 }}>▲</button>
                    <button className="ph-btn" disabled={idx === holdings.length - 1} onClick={() => onMove(h.id, 1)} aria-label="아래로" title="아래로" style={{ background: "transparent", border: "none", color: idx === holdings.length - 1 ? th.textFaint : th.textDim, cursor: idx === holdings.length - 1 ? "default" : "pointer", fontSize: 11, lineHeight: 1, padding: "1px 4px", opacity: idx === holdings.length - 1 ? 0.4 : 1 }}>▼</button>
                  </span>}
                  <button className="ph-btn" onClick={() => onRemove(h.id)} aria-label="종목 삭제" style={{ ...iconBtn(th), width: 34, height: 34, color: th.heatNeg, verticalAlign: "middle" }}><Trash2 size={15} /></button>
                </td>
              </tr>
            );
          })}
          {!holdings.length && <tr><td colSpan={advanced ? 17 : 13} style={{ ...cell, textAlign: "center", color: th.textFaint, padding: 28 }}>"종목 추가"를 눌러 입력하세요</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 *  PRIMITIVES                                                         *
 * ------------------------------------------------------------------ */
/* Numeric input that preserves the raw typed text while focused, so fractional
   values like 0.0234523 (and intermediate states "0", "0.", "0.0") can be typed
   without a controlled-number reformat wiping the leading zero. Emits a parsed
   number (or null when allowEmpty + blank) and re-syncs from props on blur. */
function NumInput({ value, onChange, allowEmpty = false, ...rest }) {
  const [txt, setTxt] = useState(value == null ? "" : String(value));
  const editing = useRef(false);
  useEffect(() => { if (!editing.current) setTxt(value == null ? "" : String(value)); }, [value]);
  return (
    <input
      type="text" inputMode="decimal" autoComplete="off"
      value={txt}
      onFocus={() => { editing.current = true; }}
      onBlur={() => { editing.current = false; setTxt(value == null ? "" : String(value)); }}
      onChange={(e) => {
        const t = e.target.value;
        if (/^[0-9]*\.?[0-9]*$/.test(t)) {
          setTxt(t);
          if (t === "" || t === ".") { onChange(allowEmpty ? null : 0); return; }
          const n = parseFloat(t);
          if (!isNaN(n)) onChange(n);
        }
      }}
      {...rest}
    />
  );
}
/* count-up: animates the displayed number from its current value to a new target
   with an ease-out curve. Powers the "살아있는" balance roll-up on every refresh. */
function useCountUp(target, ms = 650) {
  const [val, setVal] = useState(target);
  const valRef = useRef(target); valRef.current = val;
  const raf = useRef(0);
  useEffect(() => {
    const from = valRef.current, to = target;
    if (!isFinite(to)) { setVal(to); return; }
    if (from === to) return;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / ms);
      const e = 1 - Math.pow(1 - t, 3);
      setVal(from + (to - from) * e);
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target, ms]);
  return val;
}
function AnimatedMoney({ value, displayCur, hidden, dots = "••••••" }) {
  const v = useCountUp(value || 0);
  return hidden ? dots : fmtMoney(v, displayCur);
}

/* Friendly empty state — a soft circular icon plate + title + hint, replacing bare gray boxes. */
function EmptyState({ th, icon: Icon, title, hint, height = 220 }) {
  return (
    <div style={{ minHeight: height, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 12, padding: "24px 16px" }}>
      <div style={{ width: 56, height: 56, borderRadius: 9999, background: th.panelAlt, display: "grid", placeItems: "center", color: th.textDim }}>
        {Icon && <Icon size={26} strokeWidth={1.6} />}
      </div>
      <div>
        <div style={{ fontSize: 15, fontWeight: 600, color: th.text, marginBottom: 4 }}>{title}</div>
        {hint && <div style={{ fontSize: 13, color: th.textFaint, lineHeight: 1.6, maxWidth: 280 }}>{hint}</div>}
      </div>
    </div>
  );
}
function DeltaPill({ th, label, v }) {
  const up = v != null && v >= 0;
  const c = v == null ? th.textDim : up ? th.heatPos : th.heatNeg;
  const bg = v == null ? "transparent" : up ? th.posBg : th.negBg;
  return (
    <span className="num" style={{ display: "inline-flex", alignItems: "center", gap: 3, background: bg, color: c, fontSize: 11.5, fontWeight: 700, padding: "2px 8px", borderRadius: 999 }}>
      <span style={{ color: th.textFaint, fontWeight: 600 }}>{label}</span>
      {v != null && (up ? <TrendingUp size={11} /> : <TrendingDown size={11} />)}
      {v == null ? "—" : `${up ? "+" : ""}${fmt(v)}%`}
    </span>
  );
}
function Panel({ th, title, sub, titleExtra, right, glow, children }) {
  return (
    <div className="ph-card" style={{ position: "relative", background: th.panel, border: `1px solid ${th.border}`, borderRadius: 18, padding: 22, overflow: "hidden" }}>
      {glow && <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 90, background: th.heroGlow, pointerEvents: "none" }} />}
      <div style={{ position: "relative", display: "flex", alignItems: "center", marginBottom: 16, gap: 12, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div><div style={{ fontSize: 18, ...DISP }}>{title}</div>{sub && <div style={{ fontSize: 12, color: th.textDim, marginTop: 2 }}>{sub}</div>}</div>
          {titleExtra}
        </div>
        <div style={{ flex: 1 }} />{right}
      </div>
      <div style={{ position: "relative" }}>{children}</div>
    </div>
  );
}

/* 체험 링크로 들어온 사람에게 '무엇을 하면 되는지' 3단계로 안내 */
function LensGuide({ th, go, onClose }) {
  const steps = [
    ["1", "산 이유 적기", "엔비디아에 예시 이유가 적혀 있어요. 내 생각대로 고쳐 보세요. 다른 종목은 Tab 키로 기본 근거를 채울 수 있어요.", "적어 보기", "thesis"],
    ["2", "판독 결과 보기", "그 이유를 기준으로 최근 뉴스가 노이즈인지, 단기 악재인지, 가설을 깨는지 색으로 보여 줘요. 지금은 미리 판독해 둔 예시예요.", "예시 판독 보기", "example"],
    ["3", "내 뉴스로 요청하기", "내 종목 뉴스 링크를 넣으면 베타 기간에는 사람이 함께 검토해 보통 하루 안에 판독을 올려 드려요.", "링크 넣으러 가기", "check"],
  ];
  return (
    <div style={{ position: "relative", marginBottom: 14, borderRadius: 16, border: `1px solid ${th.border}`, background: th.panel }}>
      <div style={{ borderRadius: 16, padding: "18px 20px" }}>
        <button onClick={onClose} aria-label="닫기" style={{ position: "absolute", top: 10, right: 14, background: "transparent", border: "none", color: th.textFaint, fontSize: 18, cursor: "pointer" }}>×</button>
        <div style={{ fontSize: 16, fontWeight: 600, color: th.text, marginBottom: 2 }}>악재 판독기, 이렇게 써 보세요</div>
        <div style={{ fontSize: 12.5, color: th.textDim, marginBottom: 12 }}>가입 없이 바로 해 볼 수 있어요</div>
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
          {steps.map(([n, t, d, b, k]) => (
            <div key={n} style={{ background: th.band, borderRadius: 12, padding: "12px 13px", display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ width: 22, height: 22, borderRadius: 11, background: th.panelAlt, color: th.textDim, fontSize: 12, fontWeight: 600, display: "grid", placeItems: "center" }}>{n}</span>
                <span style={{ fontSize: 14, fontWeight: 600, color: th.text }}>{t}</span>
              </div>
              <div style={{ fontSize: 12.5, color: th.textDim, lineHeight: 1.55, flex: 1 }}>{d}</div>
              <button className="ph-btn" onClick={() => go(k)} style={{ alignSelf: "flex-start", background: n === "1" ? th.accent : th.panelAlt, color: n === "1" ? th.onAccent : th.text, border: "none", padding: "7px 14px", borderRadius: 9999, fontWeight: 600, fontSize: 12.5, cursor: "pointer" }}>{b} →</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Segmented({ th, value, onChange, options, small }) {
  return (
    <div style={{ display: "inline-flex", background: th.panelAlt, borderRadius: 999, padding: 3 }}>
      {options.map(([val, label]) => {
        const on = value === val;
        return (
          <button key={val} className="ph-btn" onClick={() => onChange(val)} style={{ border: "none", borderRadius: 9999, padding: small ? "5px 12px" : "6px 15px", fontSize: small ? 11.5 : 12.5, fontWeight: 700, background: on ? th.accent : "transparent", color: on ? th.onAccent : th.textDim, cursor: "pointer", transition: "all .15s", boxShadow: "none" }}>{label}</button>
        );
      })}
    </div>
  );
}
const iconBtn = (th) => ({ display: "grid", placeItems: "center", width: 38, height: 38, borderRadius: 9999, background: th.panelAlt, border: `1px solid ${th.border}`, color: th.text, cursor: "pointer" });
const primaryBtn = (th) => ({ display: "flex", alignItems: "center", gap: 6, background: th.accent, color: th.onAccent, border: "none", padding: "10px 20px", borderRadius: 9999, fontWeight: 700, fontSize: 13.5, cursor: "pointer" });
const secondaryBtn = (th) => ({ display: "flex", alignItems: "center", gap: 6, background: th.panelAlt, color: th.text, border: "none", padding: "10px 20px", borderRadius: 9999, fontWeight: 700, fontSize: 13.5, cursor: "pointer" });
const inpStyle = (th, w) => ({ width: w || undefined, background: th.inputBg, border: `1px solid ${th.border}`, color: th.text, borderRadius: 12, padding: "8px 12px", fontSize: 12.5 });
const selStyle = (th, w) => ({ width: w, background: th.inputBg, border: `1px solid ${th.border}`, color: th.text, borderRadius: 8, padding: "6px 7px", fontSize: 12, cursor: "pointer" });

/* ------------------------------------------------------------------ *
 *  CAROUSELS (auto-scroll, therich.io style)                          *
 * ------------------------------------------------------------------ */
function Carousel({ th, children, speed = 0.5 }) {
  const trackRef = useRef(null);
  const groupRef = useRef(null);
  const offRef = useRef(0);
  const pausedRef = useRef(false);
  const apply = () => { if (trackRef.current) trackRef.current.style.transform = `translateX(${-offRef.current}px)`; };
  useEffect(() => {
    let raf;
    const step = () => {
      const g = groupRef.current; const loop = g ? g.offsetWidth + 12 : 0;
      if (!pausedRef.current) {
        offRef.current += speed;
        if (loop > 0 && offRef.current >= loop) offRef.current -= loop;
        apply();
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [speed]);
  const nudge = (dir) => {
    const g = groupRef.current; const loop = g ? g.offsetWidth + 12 : 0;
    offRef.current += dir * 300;
    if (loop > 0) { while (offRef.current < 0) offRef.current += loop; while (offRef.current >= loop) offRef.current -= loop; }
    if (trackRef.current) { trackRef.current.style.transition = "transform .35s ease"; apply(); setTimeout(() => { if (trackRef.current) trackRef.current.style.transition = "none"; }, 360); }
  };
  const arrow = (dir) => ({
    position: "absolute", top: "50%", transform: "translateY(-50%)", [dir < 0 ? "left" : "right"]: 2, zIndex: 5,
    width: 34, height: 34, borderRadius: "50%", display: "grid", placeItems: "center", cursor: "pointer",
    background: th.panel, border: `1px solid ${th.border}`, color: th.text, fontSize: 17, fontWeight: 700, boxShadow: th.cardShadow,
  });
  return (
    <div style={{ position: "relative" }}
      onMouseEnter={() => (pausedRef.current = true)} onMouseLeave={() => (pausedRef.current = false)}
      onTouchStart={() => (pausedRef.current = true)} onTouchEnd={() => (pausedRef.current = false)}>
      <button aria-label="이전" className="navbtn" onClick={() => nudge(-1)} style={arrow(-1)}>‹</button>
      <div style={{ overflow: "hidden", padding: "2px 42px", WebkitMaskImage: "linear-gradient(90deg,transparent,#000 4%,#000 96%,transparent)", maskImage: "linear-gradient(90deg,transparent,#000 4%,#000 96%,transparent)" }}>
        <div ref={trackRef} style={{ display: "flex", gap: 12, width: "max-content", willChange: "transform" }}>
          <div ref={groupRef} style={{ display: "flex", gap: 12 }}>{children}</div>
          <div style={{ display: "flex", gap: 12 }} aria-hidden="true">{children}</div>
        </div>
      </div>
      <button aria-label="다음" className="navbtn" onClick={() => nudge(1)} style={arrow(1)}>›</button>
    </div>
  );
}

function ThemeIdeas({ th, ideas, onSelect, selected }) {
  if (!ideas.length) return null;
  return (
    <Panel th={th} title="투자 아이디어" sub="나에게 맞는 테마주는? · 클릭하면 설명·링크">
      <Carousel th={th}>
        {ideas.map((it, i) => {
          const grad = i % 4 === 3, on = selected && selected.ticker === it.ticker;
          return (
            <button key={i} className="ph-btn" onClick={() => onSelect(it)}
              style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2, minWidth: 156, padding: "12px 18px", borderRadius: 999, border: `1px solid ${on ? th.accent : grad ? "transparent" : th.border}`, background: grad ? th.accent : th.panelAlt, color: grad ? th.onAccent : th.text, cursor: "pointer", whiteSpace: "nowrap" }}>
              <span style={{ fontSize: 10.5, opacity: 0.78, fontWeight: 600 }}>{it.kind === "diversify" ? "다양화 · " : "+ 추가 · "}{it.theme}</span>
              <span style={{ fontWeight: 700, fontSize: 14 }}>{(it.ticker || "").replace(".KS", "").replace(".KQ", "")}</span>
            </button>
          );
        })}
      </Carousel>
    </Panel>
  );
}

function LinkBtn({ th, href, children, color }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className="ph-btn" style={{ display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none", fontSize: 12.5, fontWeight: 700, padding: "8px 13px", borderRadius: 8, border: `1px solid ${th.border}`, background: th.panelAlt, color: color || th.text }}>{children}</a>;
}

function IdeaDetail({ th, idea, onClose, onAdd }) {
  const [desc, setDesc] = useState(null);
  const [loading, setLoading] = useState(true);
  const sym = idea.ticker;
  useEffect(() => {
    let live = true; setLoading(true); setDesc(null);
    describeTicker(sym, "").then((t) => { if (live) { setDesc(t); setLoading(false); } });
    return () => { live = false; };
  }, [sym]);
  return (
    <div className="ph-card" style={{ marginTop: 12, background: th.panel, border: `1px solid ${th.border}`, borderRadius: 16, padding: 18 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
        <span style={{ fontSize: 17, fontWeight: 700 }}>{bareCode(sym)}</span>
        <span style={{ fontSize: 12, color: th.textDim, background: th.panelAlt, padding: "2px 9px", borderRadius: 999 }}>{idea.theme}</span>
        <div style={{ flex: 1 }} />
        <button className="ph-btn ph-primary" onClick={() => onAdd(sym)} style={primaryBtn(th)}><Plus size={14} /> 내 포트폴리오에 추가</button>
        <button className="ph-btn" onClick={onClose} style={iconBtn(th)}>✕</button>
      </div>
      <p style={{ fontSize: 13, lineHeight: 1.7, color: th.text, margin: "6px 0 14px", minHeight: 22 }}>
        {loading ? <span style={{ color: th.textFaint }}>설명을 불러오는 중…</span> : (desc || "이 종목에 대한 간단한 설명을 불러오지 못했어요. 아래 링크에서 자세히 확인하세요. (배포본은 AI 설명에 API 키가 필요합니다)")}
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <LinkBtn th={th} href={yahooUrl(sym)} color={th.accent}>Yahoo Finance ↗</LinkBtn>
        <LinkBtn th={th} href={tossUrl(sym)} color={th.accent}>토스증권 ↗</LinkBtn>
        <LinkBtn th={th} href={redditUrl(sym)} color="#fc6e51">Reddit ↗</LinkBtn>
      </div>
    </div>
  );
}

function WhaleCard({ th, w, onSelect, on }) {
  return (
    <button className="ph-card" onClick={() => onSelect(w)} style={{ width: 234, padding: 16, borderRadius: 16, border: `1px solid ${on ? th.accent : th.border}`, background: th.panel, cursor: "pointer", textAlign: "left", color: th.text }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
        <div style={{ width: 42, height: 42, borderRadius: "50%", background: `linear-gradient(135deg,${w.hue},${th.panelAlt})`, display: "grid", placeItems: "center", fontWeight: 700, fontSize: 16, color: "#fff", flexShrink: 0 }}>{w.name.slice(0, 1)}</div>
        <div style={{ minWidth: 0 }}><div style={{ fontWeight: 700, fontSize: 13.5, whiteSpace: "nowrap", color: th.text }}>{w.name}</div><div style={{ fontSize: 11, color: th.textDim, whiteSpace: "nowrap" }}>{w.fund}</div></div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
        {w.holdings.slice(0, 4).map((x) => (<span key={x.t} style={{ fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 6, background: th.panelAlt, color: th.textDim }}>{x.t}</span>))}
      </div>
    </button>
  );
}

function WhalePortfolios({ th, onSelect, selected }) {
  return (
    <Panel th={th} title="부자들의 포트폴리오" sub="유명 투자자 (참고용) · 클릭하면 포트폴리오·공시">
      <Carousel th={th} speed={0.35}>
        {WHALES.map((w, i) => <div key={i}><WhaleCard th={th} w={w} onSelect={onSelect} on={selected && selected.name === w.name} /></div>)}
      </Carousel>
    </Panel>
  );
}

function WhaleDetail({ th, whale, onClose, onAdd }) {
  const data = whale.holdings.map((x) => ({ sector: x.t, value: x.w }));
  const cmap = {}; let pi = 0;
  data.forEach((d) => { cmap[d.sector] = d.sector === "기타" ? CASH_COLOR : PALETTE[pi++ % PALETTE.length]; });
  return (
    <div className="ph-card" style={{ marginTop: 12, background: th.panel, border: `1px solid ${th.border}`, borderRadius: 16, padding: 18 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
        <div style={{ width: 38, height: 38, borderRadius: "50%", background: `linear-gradient(135deg,${whale.hue},${th.panelAlt})`, display: "grid", placeItems: "center", fontWeight: 700, fontSize: 15, color: "#fff" }}>{whale.name.slice(0, 1)}</div>
        <div><div style={{ fontWeight: 700, fontSize: 15 }}>{whale.name}</div><div style={{ fontSize: 11.5, color: th.textDim }}>{whale.fund} · {whale.holdings.length - 1}개 주요 종목</div></div>
        <div style={{ flex: 1 }} />
        <button className="ph-btn" onClick={onClose} style={iconBtn(th)}>✕</button>
      </div>
      <p style={{ fontSize: 13, lineHeight: 1.7, color: th.text, margin: "4px 0 12px" }}>{whale.desc}</p>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ width: 190, height: 190, position: "relative" }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart><Pie data={data} dataKey="value" nameKey="sector" cx="50%" cy="50%" innerRadius={50} outerRadius={84} paddingAngle={1.5} stroke="none">{data.map((d) => <Cell key={d.sector} fill={cmap[d.sector]} />)}</Pie></PieChart>
          </ResponsiveContainer>
        </div>
        <div style={{ flex: 1, minWidth: 200, display: "flex", flexDirection: "column", gap: 5, maxHeight: 200, overflowY: "auto" }}>
          {data.map((d) => {
            const isOther = d.sector === "기타";
            return (
              <button key={d.sector} className="ph-btn ph-legend" disabled={isOther} onClick={() => !isOther && onAdd(d.sector)} title={isOther ? "그 외 소형 포지션 합계" : "내 포트폴리오에 추가"} style={{ display: "flex", alignItems: "center", gap: 9, fontSize: 12.5, background: "transparent", border: "none", color: isOther ? th.textFaint : th.text, cursor: isOther ? "default" : "pointer", padding: "3px 6px" }}>
                <Dot c={cmap[d.sector]} /><span style={{ flex: 1, textAlign: "left", fontWeight: 600 }}>{d.sector}</span>
                <span className="num" style={{ color: th.textDim }}>{d.value}%</span>{!isOther && <Plus size={12} color={th.textFaint} />}
              </button>
            );
          })}
        </div>
      </div>
      <div style={{ marginTop: 12, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <LinkBtn th={th} href={edgarUrl(whale.q)} color={th.accent}>실제 13F 공시 (SEC EDGAR) ↗</LinkBtn>
        <span style={{ fontSize: 11, color: th.textFaint }}>※ 종목·비중은 참고용 예시이며 최신 공시와 다를 수 있어요.</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 *  GOAL                                                               *
 * ------------------------------------------------------------------ */
function GoalCard({ th, goal, setGoal, totalAssets, displayCur, conv }) {
  const amount = goal?.amount ?? "";
  const gcur = goal?.cur || displayCur;
  const goalInDisplay = goal?.amount ? conv(goal.amount, gcur) : 0;
  const pct = goalInDisplay ? Math.min(100, (totalAssets / goalInDisplay) * 100) : 0;
  const remaining = Math.max(0, goalInDisplay - totalAssets);
  return (
    <Panel th={th} title="목표 설정" titleExtra={<Target size={15} color={th.textDim} />}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 14 }}>
        <span style={{ fontSize: 12, color: th.textDim }}>목표 금액</span>
        <NumInput value={amount ?? null} allowEmpty placeholder="예: 100000000" onChange={(v) => setGoal({ amount: v, cur: gcur })} style={{ ...inpStyle(th, 0), flex: 1, textAlign: "right" }} className="num" />
        <select value={gcur} onChange={(e) => setGoal({ amount: goal?.amount ?? null, cur: e.target.value })} style={selStyle(th, 54)}><option value="USD">$</option><option value="KRW">₩</option></select>
      </div>
      {goalInDisplay ? (
        <>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 8 }}>
            <span className="num" style={{ fontSize: 34, ...DISP, color: pct >= 100 ? th.heatPos : th.text }}>{fmt(pct, 1)}%</span>
            <span style={{ fontSize: 12, color: th.textDim }}>달성</span>
          </div>
          <div style={{ height: 10, borderRadius: 6, overflow: "hidden", background: th.inputBg, marginBottom: 8 }}>
            <div style={{ width: `${pct}%`, height: "100%", background: pct >= 100 ? th.heatPos : th.accent, transition: "width .4s" }} />
          </div>
          <div className="num" style={{ fontSize: 12.5, color: th.textDim }}>
            {fmtMoney(totalAssets, displayCur)} / {fmtMoney(goalInDisplay, displayCur)}
            {remaining > 0 && <span> · 남은 금액 <b style={{ color: th.text }}>{fmtMoney(remaining, displayCur)}</b></span>}
            {pct >= 100 && <span style={{ color: th.heatPos, fontWeight: 700 }}> · 목표 달성! 🎉</span>}
          </div>
        </>
      ) : (
        <div style={{ fontSize: 12.5, color: th.textFaint, padding: "8px 0" }}>목표 금액을 입력하면 달성률이 표시됩니다.</div>
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------------ *
 *  BENCHMARK (today's performance vs indices)                         *
 * ------------------------------------------------------------------ */
/* Kalshi-style: glowing end dot (always) + per-line hover label (via recharts dot/activeDot API) */
function EndDot(props) {
  const { cx, cy, index, color, lastIndex } = props;
  if (cx == null || cy == null || index !== lastIndex) return null;
  return (
    <g style={{ pointerEvents: "none" }}>
      <circle cx={cx} cy={cy} r={15} fill={color} opacity={0.12} />
      <circle cx={cx} cy={cy} r={9} fill={color} opacity={0.3} />
      <circle cx={cx} cy={cy} r={5} fill={color} stroke="#fff" strokeWidth={1.8} />
    </g>
  );
}
function HoverDot(props) {
  const { cx, cy, index, value, color, name, th, n } = props;
  if (cx == null || cy == null) return null;
  const pct = (value ?? 100) - 100;
  const right = n && index > n * 0.62;
  return (
    <g style={{ pointerEvents: "none" }}>
      <circle cx={cx} cy={cy} r={4} fill={color} stroke="#fff" strokeWidth={1.6} />
      <text x={right ? cx - 9 : cx + 9} y={cy - 6} textAnchor={right ? "end" : "start"}
        fontSize={11.5} fontWeight={800} fill={color} style={{ paintOrder: "stroke", stroke: th.panel, strokeWidth: 4 }}>
        {`${name} ${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`}
      </text>
    </g>
  );
}
function DateTip({ active, label, th }) {
  if (!active) return null;
  return <div style={{ background: th.panelAlt, border: `1px solid ${th.border}`, borderRadius: 8, padding: "3px 10px", fontSize: 11.5, fontWeight: 700, color: th.textDim }}>{label}</div>;
}

function BenchmarkCard({ th, dayChange, benchmarks, perf }) {
  const [mode, setMode] = useState("bar");
  const data = [
    { label: "내 포트폴리오", v: dayChange == null ? null : +dayChange.toFixed(2), me: true },
    ...BENCH.map((b) => ({ label: b.label, v: benchmarks[b.sym]?.chg != null ? +benchmarks[b.sym].chg.toFixed(2) : null, me: false })),
  ];
  const hasBar = data.some((d) => d.v != null);
  const plot = data.map((d) => ({ ...d, v: d.v == null ? 0 : d.v, _null: d.v == null }));
  const series = perf?.data || [];
  const hasLine = series.length > 1;
  const LINES = [
    { key: "me", name: "내 포트폴리오", color: th.accentText, width: 2.6 },
    { key: "gspc", name: "S&P 500", color: "#16c784", width: 1.6 },
    { key: "ndx", name: "나스닥100", color: "#f5a623", width: 1.6 },
    { key: "ks", name: "코스피", color: "#ec4899", width: 1.6 },
  ];
  return (
    <Panel th={th} title="벤치마크 대비"
      sub={mode === "bar" ? "오늘 변동률 비교 (%)" : "상대 성과 추이 (시작=100, 약 6개월)"}
      right={<Segmented th={th} value={mode} onChange={setMode} options={[["bar", "막대"], ["line", "추이"]]} />}>
      {mode === "bar" ? (
        hasBar ? (
          <div style={{ height: 224 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={plot} margin={{ top: 18, right: 6, left: -8, bottom: 0 }} barCategoryGap="28%">
                <ReferenceLine y={0} stroke={th.border} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: th.textDim }} axisLine={{ stroke: th.border }} tickLine={false} interval={0} />
                <YAxis tick={{ fontSize: 10, fill: th.textFaint }} axisLine={false} tickLine={false} width={34} tickFormatter={(v) => `${v}%`} />
                <Tooltip cursor={{ fill: th.rowHover }} contentStyle={{ background: th.panelAlt, border: `1px solid ${th.border}`, borderRadius: 8, fontSize: 12, color: th.text }} labelStyle={{ color: th.textDim }} formatter={(v, n, p) => [p.payload._null ? "데이터 없음" : `${v >= 0 ? "+" : ""}${v}%`, "변동률"]} />
                <Bar dataKey="v" radius={[5, 5, 0, 0]} isAnimationActive={false}
                  label={{ position: "top", fontSize: 11, fontWeight: 700, fill: th.textDim, formatter: (v) => (v === 0 ? "" : `${v > 0 ? "+" : ""}${v}%`) }}>
                  {plot.map((d, i) => <Cell key={i} fill={d._null ? th.textFaint : d.me ? th.accent : d.v >= 0 ? th.heatPos : th.heatNeg} fillOpacity={d.me ? 1 : 0.85} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <Empty th={th} text={<>새로고침하면 내 포트폴리오와<br />S&P500·나스닥100·코스피의 오늘 변동률을 비교해요.</>} />
      ) : (
        hasLine ? (
          <>
            <div style={{ height: 224 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 10, right: 16, left: -8, bottom: 0 }}>
                  <XAxis dataKey="t" tick={{ fontSize: 10, fill: th.textFaint }} minTickGap={36} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: th.textFaint }} axisLine={false} tickLine={false} width={34} domain={["auto", "auto"]} />
                  <ReferenceLine y={100} stroke={th.border} strokeDasharray="3 3" />
                  <Tooltip cursor={{ stroke: th.textDim, strokeWidth: 1, strokeDasharray: "3 3" }} content={<DateTip th={th} />} />
                  {LINES.map((l) => (series.some((r) => r[l.key] != null) &&
                    <Area key={l.key} type="monotone" dataKey={l.key} name={l.name} stroke={l.color} strokeWidth={l.width} fill="none" isAnimationActive={false} connectNulls
                      dot={<EndDot color={l.color} lastIndex={series.length - 1} />}
                      activeDot={<HoverDot color={l.color} name={l.name} th={th} n={series.length} />} />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 8 }}>
              {LINES.map((l) => (series.some((r) => r[l.key] != null) &&
                <span key={l.key} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, color: th.textDim }}><span style={{ width: 14, height: 3, borderRadius: 2, background: l.color }} />{l.name}</span>
              ))}
            </div>
          </>
        ) : <Empty th={th} text={<>종목을 추가하고 새로고침하면<br />내 포트폴리오와 지수들의 6개월 상대 성과를<br />한 그래프에서 비교해 드려요.</>} />
      )}
      <p style={{ fontSize: 11, color: th.textFaint, marginTop: 8 }}>
        {mode === "bar" ? "파란 막대가 내 포트폴리오의 오늘 등락률입니다." : "현재 보유 비중으로 과거를 환산한 추정 성과예요(참고용)."}
      </p>
    </Panel>
  );
}
function Empty({ th, text, icon = Target }) {
  return <EmptyState th={th} icon={icon} title="아직 보여드릴 데이터가 없어요" hint={text} height={160} />;
}

/* ------------------------------------------------------------------ *
 *  NET-WORTH TREND                                                    *
 * ------------------------------------------------------------------ */
function TrendCard({ th, snapshots, displayCur, rate, preview }) {
  const sample = useMemo(() => {
    if (!preview) return null;
    let seed = 987654321;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    const pts = []; const now = new Date(); const n = 60;
    const start = 6000, end = 21000;           // exponential uptrend backbone (~+250% / 5y)
    let dev = 0;                                // mean-reverting deviation around the backbone
    for (let i = 0; i < n; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1);
      const base = start * Math.pow(end / start, i / (n - 1));
      dev = dev * 0.72 + (rnd() - 0.5) * 0.17;   // wobble
      if (rnd() < 0.06) dev -= 0.13;             // occasional sharp correction
      const v = Math.max(2500, base * (1 + dev));
      pts.push({ t: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`, v: Math.round(v) });
    }
    return pts;
  }, [preview]);
  const base = preview && sample ? sample : (snapshots || []);
  const data = base.map((s) => ({ t: s.t, v: displayCur === "USD" ? s.v : s.v * rate }));
  const enough = data.length >= 2;
  const first = data[0]?.v, last = data[data.length - 1]?.v;
  const chg = enough && first ? ((last - first) / first) * 100 : null;
  return (
    <Panel th={th} title="자산 추이" sub={preview ? "예시 · 최근 5년 (장기투자 시뮬레이션)" : enough ? `${data.length}일 기록` : "기록이 쌓이면 추이가 보여요"}
      right={chg != null && <span className="num" style={{ fontSize: 13, fontWeight: 700, color: chg >= 0 ? th.heatPos : th.heatNeg }}>{chg >= 0 ? "+" : ""}{fmt(chg)}%</span>}>
      {enough ? (
        <div style={{ height: 200 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="nw" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={th.accent} stopOpacity={0.4} />
                  <stop offset="100%" stopColor={th.accent} stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="t" tick={{ fontSize: 10, fill: th.textFaint }} tickFormatter={(t) => preview ? t.slice(0, 4) : t.slice(5)} minTickGap={preview ? 48 : 28} axisLine={false} tickLine={false} />
              <YAxis hide domain={["dataMin", "dataMax"]} />
              <Tooltip contentStyle={{ background: th.panelAlt, border: `1px solid ${th.border}`, borderRadius: 8, fontSize: 12, color: th.text }} labelStyle={{ color: th.textDim }} formatter={(v) => [fmtMoney(v, displayCur), "총자산"]} />
              <Area type={preview ? "linear" : "monotone"} dataKey="v" stroke={th.accent} strokeWidth={2} fill="url(#nw)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div style={{ height: 120, display: "grid", placeItems: "center", color: th.textFaint, fontSize: 13, textAlign: "center", lineHeight: 1.6 }}>
          매일 접속하면 그날의 총자산이 자동 기록되어<br />며칠 뒤부터 자산 변화 그래프가 그려집니다.
        </div>
      )}
      {preview && <p style={{ fontSize: 11, color: th.textFaint, marginTop: 8 }}>※ 예시용 가상 데이터예요. 실제로는 매일 접속하면 그날 총자산이 기록되어 내 추이가 그려집니다.</p>}
    </Panel>
  );
}

/* ------------------------------------------------------------------ *
 *  IMPORT (CSV / screenshot)                                          *
 * ------------------------------------------------------------------ */
function ImportPanel({ th, onImport }) {
  const [mode, setMode] = useState("csv");
  const [csv, setCsv] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const doCsv = () => {
    const rows = parseCSV(csv);
    if (!rows.length) { setMsg("인식된 줄이 없어요. '티커, 수량, 평단가' 형식으로 입력해 주세요."); return; }
    const n = onImport(rows);
    setMsg(`${n}개 종목을 가져왔어요.`);
  };

  const doImage = async (file) => {
    if (!file) return;
    setBusy(true); setMsg("스크린샷을 분석하는 중…");
    try {
      const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result.split(",")[1]); r.onerror = rej; r.readAsDataURL(file); });
      const rows = await parseScreenshot(data, file.type || "image/png");
      if (!rows.length) { setMsg("종목을 찾지 못했어요. (배포본은 GEMINI_API_KEY 설정이 필요해요)"); }
      else { const n = onImport(rows); setMsg(`${n}개 종목을 가져왔어요.`); }
    } catch { setMsg("분석에 실패했어요. 다시 시도해 주세요."); }
    setBusy(false);
  };

  return (
    <div style={{ border: `1px solid ${th.border}`, borderRadius: 16, padding: 14, marginBottom: 14, background: th.band }}>
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <button className="ph-btn" onClick={() => setMode("csv")} style={tabBtn(th, mode === "csv")}><FileText size={14} /> CSV 붙여넣기</button>
        <button className="ph-btn" onClick={() => setMode("img")} style={tabBtn(th, mode === "img")}><ImageIcon size={14} /> 스크린샷</button>
      </div>
      {mode === "csv" ? (
        <>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
            {[["미국주식", "AAPL, 10, 175\nNVDA, 5, 110\nSCHD, 40, 26"], ["한국주식", "삼성전자, 30, 68000\nSK하이닉스, 5, 150000"], ["코인", "BTC, 0.15, 56000\nETH, 2, 2900"], ["채권/현물", "TLT, 50, 95\nGLD, 10, 195"]].map(([lbl, tpl]) => (
              <button key={lbl} className="ph-btn" onClick={() => setCsv((c) => (c.trim() ? c.replace(/\s*$/, "") + "\n" + tpl : tpl))} style={{ ...secondaryBtn(th), padding: "5px 11px", fontSize: 11.5 }}>+ {lbl} 예시</button>
            ))}
          </div>
          <textarea value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={"한 줄에 한 종목:  티커, 수량, 평단가\nAAPL, 30, 175\n삼성전자, 100, 68000\nBTC, 0.5, 55000"}
            style={{ width: "100%", minHeight: 96, background: th.inputBg, border: `1px solid ${th.border}`, color: th.text, borderRadius: 8, padding: 10, fontSize: 12.5, fontFamily: "inherit", resize: "vertical" }} />
          <p style={{ fontSize: 11, color: th.textFaint, marginTop: 8, lineHeight: 1.6 }}>
            쉼표·탭·공백 구분 모두 인식해요. 증권사 표를 그대로 복사해 붙여넣어도 돼요(탭 구분이면 <b style={{ color: th.textDim }}>68,000</b> 같은 천단위 쉼표도 안전). 통화는 <b style={{ color: th.textDim }}>₩·$·KRW·USD</b>를 자동 인식합니다.
          </p>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8, gap: 10 }}>
            <button className="ph-btn" onClick={() => { setCsv(""); setMsg(""); }} style={{ background: "transparent", border: "none", color: th.textFaint, fontSize: 12, fontWeight: 600, cursor: "pointer", padding: 0 }}>지우기</button>
            <button className="ph-btn ph-primary" onClick={doCsv} style={primaryBtn(th)}>가져오기</button>
          </div>
        </>
      ) : (
        <div>
          <label style={{ ...secondaryBtn(th), display: "inline-flex", cursor: busy ? "default" : "pointer", opacity: busy ? 0.6 : 1 }}>
            <Upload size={14} /> {busy ? "분석 중…" : "스크린샷 선택"}
            <input type="file" accept="image/*" disabled={busy} onChange={(e) => doImage(e.target.files?.[0])} style={{ display: "none" }} />
          </label>
          <p style={{ fontSize: 11.5, color: th.textFaint, marginTop: 8, lineHeight: 1.6 }}>
            증권사 앱 보유종목 화면을 캡처해서 올리면 AI가 티커·수량·평단가를 읽어 자동 입력해요.
            배포본에서는 <b style={{ color: th.textDim }}>GEMINI_API_KEY</b> 등록이 필요합니다(미리보기는 바로 동작).
          </p>
        </div>
      )}
      {msg && <div style={{ fontSize: 12, color: th.accentText, marginTop: 10 }}>{msg}</div>}
    </div>
  );
}
const tabBtn = (th, on) => ({ display: "flex", alignItems: "center", gap: 6, padding: "7px 14px", borderRadius: 9999, border: `1px solid ${on ? "transparent" : th.border}`, background: on ? th.accent : "transparent", color: on ? th.onAccent : th.textDim, fontWeight: 700, fontSize: 12, cursor: "pointer" });

/* ------------------------------------------------------------------ *
 *  TOP NAV (jump to sections)                                         *
 * ------------------------------------------------------------------ */
const NAV = [
  ["sec-heatmap", "히트맵"],
  ["sec-news", "뉴스 렌즈"],
  ["sec-voice", "의견"],
  ["sec-check", "뉴스 판독 요청"],
  ["sec-portfolio", "포트폴리오"],
  ["sec-allocation", "섹터·현금"],
  ["sec-goal", "목표·벤치마크"],
  ["sec-trend", "자산추이"],
  ["sec-ideas", "투자 아이디어"],
  ["sec-whales", "부자들의 포트폴리오"],
];
function TopNav({ th, onHelp }) {
  const go = (id) => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); };
  return (
    <div className="app-navwrap" style={{ position: "sticky", top: 63, zIndex: 15, background: th.bg, borderBottom: `1px solid ${th.border}` }}>
      <div className="app-nav" style={{ maxWidth: "100%", margin: "0 auto", padding: "0 24px", display: "flex", gap: 2, overflowX: "auto", alignItems: "center" }}>
        {NAV.map(([id, label]) => (
          <button key={id} className="navbtn" onClick={() => go(id)} style={{ flexShrink: 0, background: "transparent", border: "none", color: th.textDim, fontWeight: 700, fontSize: 13, padding: "11px 13px", borderRadius: 8, cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit" }}>{label}</button>
        ))}
        <div style={{ flex: 1, minWidth: 8 }} />
        {onHelp && (
          <button className="navbtn" onClick={onHelp} title="앱 소개 · 예시 데이터 불러오기" style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 6, background: th.panelAlt, border: `1px solid ${th.border}`, color: th.text, fontWeight: 600, fontSize: 13, padding: "7px 13px", borderRadius: 999, cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit", margin: "5px 0" }}><Compass size={14} /> 둘러보기</button>
        )}
      </div>
    </div>
  );
}

/* Fixed bottom tab bar — mobile only (≤640px, toggled via CSS). Quick access to the four
   core sections, with a scroll-spy active state highlighted in Coinbase blue. */
const MOBILE_TABS = [["sec-heatmap", "히트맵", LayoutGrid], ["sec-news", "뉴스", Newspaper], ["sec-portfolio", "포트폴리오", Wallet], ["sec-voice", "의견", MessageSquare], ["sec-goal", "목표", Target]];
function MobileTabBar({ th }) {
  const [active, setActive] = useState("sec-heatmap");
  const go = (id) => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); };
  useEffect(() => {
    const ids = MOBILE_TABS.map((t) => t[0]);
    const onScroll = () => { let cur = ids[0]; for (const id of ids) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top <= 150) cur = id; } setActive(cur); };
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <nav className="mobile-tabbar" style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 50, background: th.panel, borderTop: `1px solid ${th.border}`, justifyContent: "space-around", padding: "5px 4px max(6px, env(safe-area-inset-bottom))" }}>
      {MOBILE_TABS.map(([id, label, Icon]) => {
        const on = active === id;
        return (
          <button key={id} onClick={() => go(id)} aria-label={label} style={{ flex: 1, background: "transparent", border: "none", color: on ? th.accent : th.textFaint, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: "6px 0", minHeight: 48, cursor: "pointer", fontFamily: "inherit", transition: "color .15s" }}>
            <Icon size={21} strokeWidth={on ? 2.4 : 1.8} />
            <span style={{ fontSize: 11, fontWeight: 600 }}>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}

/* ------------------------------------------------------------------ *
 *  SHARED: mobile hook, ticker autocomplete, stock modal             *
 * ------------------------------------------------------------------ */
function useIsMobile(bp = 720) {
  const [m, setM] = useState(typeof window !== "undefined" && window.innerWidth < bp);
  useEffect(() => {
    const f = () => setM(window.innerWidth < bp);
    window.addEventListener("resize", f); f();
    return () => window.removeEventListener("resize", f);
  }, [bp]);
  return m;
}

function TickerInput({ th, value, placeholder, width, type, onText, onPick }) {
  const [open, setOpen] = useState(false);
  const [cands, setCands] = useState([]);
  const [hi, setHi] = useState(-1);
  const [rect, setRect] = useState(null);
  const tRef = useRef(null), inRef = useRef(null), pickedRef = useRef(false);

  useEffect(() => {
    if (type === "crypto" || !value) { setCands([]); return; }
    clearTimeout(tRef.current);
    tRef.current = setTimeout(async () => { const r = await lookupCandidates(value); setCands(r); setHi(-1); }, 320);
    return () => clearTimeout(tRef.current);
  }, [value, type]);

  const refreshRect = () => { if (inRef.current) setRect(inRef.current.getBoundingClientRect()); };
  const pick = (sym) => { pickedRef.current = true; setOpen(false); setCands([]); onPick(sym); };

  return (
    <div style={{ position: "relative" }}>
      <input ref={inRef} value={value} placeholder={placeholder} className="num"
        onChange={(e) => { onText(e.target.value.toUpperCase()); setOpen(true); refreshRect(); }}
        onFocus={() => { setOpen(true); refreshRect(); }}
        onBlur={() => setTimeout(() => { setOpen(false); if (pickedRef.current) { pickedRef.current = false; return; } onPick(value); }, 170)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, cands.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, -1)); }
          else if (e.key === "Enter") { if (hi >= 0 && cands[hi]) { e.preventDefault(); pick(cands[hi].symbol); } else { setOpen(false); onPick(value); } }
          else if (e.key === "Escape") setOpen(false);
        }}
        style={inpStyle(th, width)} />
      {open && cands.length > 0 && rect && (
        <div style={{ position: "fixed", top: rect.bottom + 4, left: rect.left, zIndex: 60, minWidth: Math.max(220, rect.width), background: th.panelAlt, border: `1px solid ${th.border}`, borderRadius: 8, boxShadow: th.cardShadow, overflow: "hidden", maxHeight: 260, overflowY: "auto" }}>
          {cands.map((c, i) => (
            <div key={c.symbol + i} onMouseDown={(e) => { e.preventDefault(); pick(c.symbol); }}
              style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "8px 11px", cursor: "pointer", background: i === hi ? th.rowHover : "transparent" }}>
              <span className="num" style={{ fontWeight: 700, color: th.text, fontSize: 12.5 }}>{(c.symbol || "").replace(".KS", "").replace(".KQ", "")}</span>
              <span style={{ color: th.textDim, fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 170 }}>{c.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* flexible Yahoo chart fetch for the detail modal (range or custom period) */
async function fetchChart({ sym, range, interval, period1, period2 }) {
  try {
    const base = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}`;
    const q = (period1 && period2)
      ? `${base}?period1=${period1}&period2=${period2}&interval=${interval}&includePrePost=false`
      : `${base}?range=${range}&interval=${interval}&includePrePost=false`;
    const r = await fetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(q)}`);
    const j = await r.json();
    const res = j?.chart?.result?.[0];
    const ts = res?.timestamp || [];
    const closes = res?.indicators?.quote?.[0]?.close || [];
    const out = [];
    for (let i = 0; i < ts.length; i++) { if (closes[i] != null) out.push({ t: ts[i], v: closes[i] }); }
    return out;
  } catch { return []; }
}

const CHART_RANGES = [
  ["1d", "1일", "1d", "5m"], ["5d", "1주", "5d", "30m"], ["1mo", "1달", "1mo", "1d"],
  ["3mo", "3달", "3mo", "1d"], ["6mo", "6개월", "6mo", "1d"], ["1y", "1년", "1y", "1d"],
  ["5y", "5년", "5y", "1wk"], ["max", "전체", "max", "1mo"],
];

function ChartTip({ active, payload, cur, intraday, th }) {
  if (!active || !payload || !payload.length) return null;
  const p = payload[0].payload;
  const d = new Date(p.t * 1000);
  const label = intraday
    ? `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
    : d.toISOString().slice(0, 10);
  return (
    <div style={{ background: th.panelAlt, border: `1px solid ${th.border}`, borderRadius: 8, padding: "7px 11px", fontSize: 12, boxShadow: th.cardShadow }}>
      <div style={{ color: th.textDim, marginBottom: 3 }}>{label}</div>
      <div className="num" style={{ fontWeight: 700, fontSize: 14, color: th.text }}>{cur}{fmt(p.v, 2)}</div>
    </div>
  );
}

function StockChart({ th, sym, cur, initialData }) {
  const [rangeKey, setRangeKey] = useState("6mo");
  const [data, setData] = useState(initialData || []);
  const [loading, setLoading] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const intraday = rangeKey === "1d" || rangeKey === "5d";

  useEffect(() => {
    let alive = true;
    const r = CHART_RANGES.find((x) => x[0] === rangeKey);
    // default 6mo uses the data already loaded by the app (instant, no extra fetch)
    if (rangeKey === "6mo" && initialData && initialData.length > 1) { setData(initialData); return; }
    setLoading(true);
    fetchChart({ sym, range: r[2], interval: r[3] }).then((d) => { if (alive) { setData(d); setLoading(false); } });
    return () => { alive = false; };
  }, [sym, rangeKey]); // eslint-disable-line

  const applyCustom = () => {
    if (!from || !to) return;
    const p1 = Math.floor(new Date(from + "T00:00:00Z").getTime() / 1000);
    const p2 = Math.floor(new Date(to + "T23:59:59Z").getTime() / 1000);
    if (!(p2 > p1)) return;
    const days = (p2 - p1) / 86400;
    const interval = days > 1500 ? "1wk" : "1d";
    setRangeKey("custom"); setLoading(true);
    fetchChart({ sym, interval, period1: p1, period2: p2 }).then((d) => { setData(d); setLoading(false); });
  };

  const first = data[0]?.v, last = data[data.length - 1]?.v;
  const chg = first && last ? ((last - first) / first) * 100 : null;
  const up = (chg ?? 0) >= 0;
  const col = up ? th.heatPos : th.heatNeg;
  const fmtTick = (t) => { const d = new Date(t * 1000); return intraday ? `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` : `${d.getFullYear().toString().slice(2)}/${String(d.getMonth() + 1).padStart(2, "0")}`; };

  return (
    <div>
      <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 8 }}>
        {CHART_RANGES.map(([k, label]) => (
          <button key={k} className="ph-btn" onClick={() => { setCustomOpen(false); setRangeKey(k); }}
            style={{ background: rangeKey === k ? th.accent : "transparent", color: rangeKey === k ? th.onAccent : th.textDim, border: `1px solid ${rangeKey === k ? th.accent : th.border}`, borderRadius: 9999, padding: "5px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{label}</button>
        ))}
        <button className="ph-btn" onClick={() => setCustomOpen((v) => !v)}
          style={{ background: rangeKey === "custom" ? th.accent : "transparent", color: rangeKey === "custom" ? th.onAccent : th.textDim, border: `1px solid ${rangeKey === "custom" ? th.accent : th.border}`, borderRadius: 9999, padding: "5px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>📅 기간선택</button>
      </div>
      {customOpen && (
        <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 10, flexWrap: "wrap" }}>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ ...inpStyle(th, 0), colorScheme: th === THEMES.dark ? "dark" : "light", padding: "5px 8px" }} />
          <span style={{ color: th.textDim }}>~</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} style={{ ...inpStyle(th, 0), colorScheme: th === THEMES.dark ? "dark" : "light", padding: "5px 8px" }} />
          <button className="ph-btn ph-primary" onClick={applyCustom} style={{ ...primaryBtn(th), padding: "6px 12px" }}>적용</button>
        </div>
      )}
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 2 }}>
        <span style={{ fontSize: 12, color: th.textDim }}>{rangeKey === "custom" ? `${from} ~ ${to}` : CHART_RANGES.find((x) => x[0] === rangeKey)?.[1]}</span>
        {chg != null && <span className="num" style={{ fontSize: 13, fontWeight: 700, color: col }}>{up ? "+" : ""}{fmt(chg)}%</span>}
      </div>
      <div style={{ height: 250, position: "relative" }}>
        {loading && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: th.textFaint, fontSize: 13, zIndex: 2 }}>불러오는 중…</div>}
        {data.length > 1 ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 6, right: 8, left: -8, bottom: 0 }}>
              <defs><linearGradient id="smk" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={col} stopOpacity={0.32} /><stop offset="100%" stopColor={col} stopOpacity={0} /></linearGradient></defs>
              <XAxis dataKey="t" tickFormatter={fmtTick} tick={{ fontSize: 10, fill: th.textFaint }} minTickGap={44} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: th.textFaint }} axisLine={false} tickLine={false} width={46} domain={["auto", "auto"]} tickFormatter={(v) => fmt(v, 0)} />
              <Tooltip content={<ChartTip cur={cur} intraday={intraday} th={th} />} cursor={{ stroke: th.textDim, strokeWidth: 1, strokeDasharray: "3 3" }} />
              <Area type="monotone" dataKey="v" stroke={col} strokeWidth={2} fill="url(#smk)" dot={false} activeDot={{ r: 5, fill: col, stroke: "#fff", strokeWidth: 2 }} />
            </AreaChart>
          </ResponsiveContainer>
        ) : !loading && (
          <div style={{ height: "100%", display: "grid", placeItems: "center", color: th.textFaint, fontSize: 13, textAlign: "center" }}>차트 데이터를 불러오지 못했어요.<br />(미리보기 샌드박스에선 주가가 막힐 수 있어요 — 배포본에서 정상)</div>
        )}
      </div>
    </div>
  );
}

function StockModal({ th, info, hist, holding, displayCur, onClose }) {
  const closes = hist?.closes || [], ts = hist?.ts || [];
  const initialData = closes.map((c, i) => ({ t: ts[i], v: c })).filter((d) => d.t && d.v != null);
  const cur = holding?.cur === "KRW" ? "₩" : "$";
  const sym = info.key || info.ticker;
  /* high/low range bar — where price & my avg-cost sit within the data window */
  const valid = closes.filter((c) => c != null);
  const hi = valid.length ? Math.max(...valid) : null, lo = valid.length ? Math.min(...valid) : null;
  const price = holding?.price ?? (valid.length ? valid[valid.length - 1] : null);
  const avg = holding?.avgCost;
  const frac = (x) => (hi != null && lo != null && hi > lo && x != null ? Math.max(0, Math.min(1, (x - lo) / (hi - lo))) : null);
  const pricePos = frac(price), avgPos = frac(avg);
  const spanDays = ts.length >= 2 ? (ts[ts.length - 1] - ts[0]) / 86400 : 0;
  const rangeLabel = spanDays >= 330 ? "52주 고저" : spanDays >= 20 ? `최근 ${Math.max(1, Math.round(spanDays / 30))}개월 고저` : "고저";
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.55)", zIndex: 80, display: "grid", placeItems: "center", padding: 18 }}>
      <div onClick={(e) => e.stopPropagation()} className="ph-card" style={{ width: "min(640px,100%)", maxHeight: "92vh", overflowY: "auto", background: th.panel, border: `1px solid ${th.border}`, borderRadius: 16, padding: 20, boxShadow: th.cardShadow }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
          <span style={{ fontSize: 19, fontWeight: 700 }}>{bareCode(info.ticker)}</span>
          <span style={{ fontSize: 13, color: th.textDim }}>{info.name || ""}</span>
          <div style={{ flex: 1 }} />
          <button className="ph-btn" onClick={onClose} style={iconBtn(th)}>✕</button>
        </div>
        {holding && (
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 12, fontSize: 13 }}>
            {holding.price != null && <span>현재가 <b className="num">{cur}{fmt(holding.price, 2)}</b></span>}
            {holding.chg != null && <span style={{ color: holding.chg >= 0 ? th.heatPos : th.heatNeg }} className="num">{holding.chg >= 0 ? "+" : ""}{fmt(holding.chg)}% (1일)</span>}
            {holding.rsi != null && <span>RSI <b className="num">{fmt(holding.rsi, 0)}</b></span>}
            {holding.bbPos != null && <span>BB <b className="num">{fmt(holding.bbPos, 0)}%</b></span>}
          </div>
        )}
        {hi != null && lo != null && hi > lo && (
          <div style={{ margin: "4px 0 16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: th.textFaint, marginBottom: 7 }}>
              <span>{rangeLabel}</span>
              {pricePos != null && <span className="num">현재 {cur}{fmt(price, price < 10 ? 4 : 2)} · 범위 내 {fmt(pricePos * 100, 0)}%</span>}
            </div>
            <div style={{ position: "relative", height: 8, borderRadius: 9999, background: th.panelAlt, border: `1px solid ${th.border}` }}>
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${(pricePos ?? 0) * 100}%`, background: th.accent, opacity: 0.28, borderRadius: 9999 }} />
              {avgPos != null && <div title={`내 평단 ${cur}${fmt(avg, avg < 10 ? 4 : 2)}`} style={{ position: "absolute", left: `${avgPos * 100}%`, top: -3, bottom: -3, width: 2, background: th.textDim, transform: "translateX(-1px)" }} />}
              {pricePos != null && <div title="현재가" style={{ position: "absolute", left: `${pricePos * 100}%`, top: "50%", width: 12, height: 12, borderRadius: 9999, background: th.accent, border: `2px solid ${th.panel}`, transform: "translate(-50%,-50%)" }} />}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, color: th.textFaint, marginTop: 6 }} className="num">
              <span>{cur}{fmt(lo, lo < 10 ? 4 : 2)}</span>
              {avgPos != null && <span style={{ color: th.textDim }}>● 현재 &nbsp; ｜ 내 평단</span>}
              <span>{cur}{fmt(hi, hi < 10 ? 4 : 2)}</span>
            </div>
          </div>
        )}
        <StockChart th={th} sym={sym} cur={cur} initialData={initialData} />
        <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
          <LinkBtn th={th} href={yahooUrl(info.ticker)} color={th.accent}>Yahoo Finance ↗</LinkBtn>
          <LinkBtn th={th} href={tossUrl(info.ticker)} color={th.accent}>토스증권 ↗</LinkBtn>
          <LinkBtn th={th} href={redditUrl(info.ticker)} color="#fc6e51">Reddit ↗</LinkBtn>
        </div>
      </div>
    </div>
  );
}

/* mobile card view for holdings (#10) */
function PortfolioCards({ holdings, th, displayCur, valueOf, totalAssets, onUpdate, onRemove, onMove, onReorder, onAutoFill, advanced }) {
  const drag = useDragSort(onReorder || (() => {}));
  if (!holdings.length) return <div style={{ textAlign: "center", color: th.textFaint, padding: 24, fontSize: 13 }}>"종목 추가"를 눌러 입력하세요</div>;
  const fld = (label, node) => <div style={{ display: "flex", flexDirection: "column", gap: 3 }}><span style={{ fontSize: 10, color: th.textFaint, fontWeight: 600 }}>{label}</span>{node}</div>;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {holdings.map((h, idx) => {
        const v = valueOf(h), wpct = totalAssets ? (v / totalAssets) * 100 : 0, ret = returnPct(h);
        const metric = (label, val, color) => <div style={{ display: "flex", flexDirection: "column", gap: 2 }}><span style={{ fontSize: 10, color: th.textFaint }}>{label}</span><span className="num" style={{ fontSize: 12.5, fontWeight: 700, color: color || th.text }}>{val}</span></div>;
        const dragging = drag.dragId === h.id;
        return (
          <div key={h.id} data-holding-id={h.id} className="ph-card" style={{ border: `1px solid ${dragging ? th.accent : th.border}`, borderRadius: 16, padding: 13, background: dragging ? th.rowHover : th.panel, opacity: dragging ? 0.7 : h.included === false ? 0.5 : 1 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10 }}>
              {onReorder && <span onPointerDown={drag.start(h.id)} title="드래그해서 순서 변경" style={{ display: "inline-flex", color: th.textFaint, cursor: "grab", touchAction: "none", flexShrink: 0, padding: "2px 1px" }}><GripVertical size={18} /></span>}
              <input type="checkbox" checked={h.included !== false} onChange={(e) => onUpdate(h.id, { included: e.target.checked })} style={{ accentColor: th.accent, cursor: "pointer", width: 18, height: 18, flexShrink: 0 }} title="집계·히트맵 포함" />
              <div style={{ flex: 1 }}>
                <TickerInput th={th} value={h.ticker} type={h.type} width={110} placeholder={h.type === "kr" ? "삼성전자" : h.type === "crypto" ? "BTC" : h.type === "commodity" ? "금 / GC=F" : h.type === "reit" ? "O / 맥쿼리인프라" : "AAPL"}
                  onText={(val) => onUpdate(h.id, { ticker: val, live: false })}
                  onPick={(sym) => { const s = (sym || h.ticker || "").toUpperCase(); if (s !== h.ticker) onUpdate(h.id, { ticker: s, live: false }); onAutoFill(h.id, s, h.type); }} />
              </div>
              <select value={h.type} onChange={(e) => onUpdate(h.id, typeChangePatch(e.target.value, h.sector, h.cur))} style={selStyle(th, 96)}>{TYPE_OPTIONS}</select>
              {onMove && <div style={{ display: "flex", flexDirection: "column", flexShrink: 0 }}>
                <button className="ph-btn" disabled={idx === 0} onClick={() => onMove(h.id, -1)} aria-label="위로" style={{ background: "transparent", border: "none", color: th.textDim, cursor: "pointer", fontSize: 13, lineHeight: 1, padding: "4px 6px", opacity: idx === 0 ? 0.3 : 1 }}>▲</button>
                <button className="ph-btn" disabled={idx === holdings.length - 1} onClick={() => onMove(h.id, 1)} aria-label="아래로" style={{ background: "transparent", border: "none", color: th.textDim, cursor: "pointer", fontSize: 13, lineHeight: 1, padding: "4px 6px", opacity: idx === holdings.length - 1 ? 0.3 : 1 }}>▼</button>
              </div>}
              <button className="ph-btn" onClick={() => onRemove(h.id)} aria-label="종목 삭제" style={{ ...iconBtn(th), width: 44, height: 44, flexShrink: 0, color: th.heatNeg }}><Trash2 size={17} /></button>
            </div>
            <input value={h.name} placeholder="이름 (자동)" onChange={(e) => onUpdate(h.id, { name: e.target.value })} style={{ ...inpStyle(th, 0), width: "100%", marginBottom: 8 }} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 10 }}>
              {fld("섹터/테마", <input list="ph-sectors" value={h.sector} placeholder="섹터" onChange={(e) => onUpdate(h.id, { sector: e.target.value })} style={{ ...inpStyle(th, 0), width: "100%" }} />)}
              {fld("수량", <NumInput value={h.qty || null} placeholder="0" onChange={(v) => onUpdate(h.id, { qty: v || 0 })} style={{ ...inpStyle(th, 0), width: "100%", textAlign: "right" }} className="num" />)}
              {fld(`평단가(${h.cur === "KRW" ? "₩" : "$"})`, <NumInput value={h.avgCost ?? null} allowEmpty placeholder="평단" onChange={(v) => onUpdate(h.id, { avgCost: v })} style={{ ...inpStyle(th, 0), width: "100%", textAlign: "right" }} className="num" />)}
              {fld(`현재가(${h.cur === "KRW" ? "₩" : "$"})`, <NumInput value={h.price ?? null} allowEmpty placeholder="자동" onChange={(v) => onUpdate(h.id, { price: v, live: false })} style={{ ...inpStyle(th, 0), width: "100%", textAlign: "right", color: h.live ? th.accent : th.text }} className="num" />)}
              {advanced && fld("매수일", <input type="date" value={h.buyDate || ""} onChange={(e) => onUpdate(h.id, { buyDate: e.target.value || null })} style={{ ...inpStyle(th, 0), width: "100%" }} />)}
              {advanced && fld("배당률(%)", <NumInput value={h.divYield ?? null} allowEmpty placeholder="0" onChange={(v) => onUpdate(h.id, { divYield: v })} style={{ ...inpStyle(th, 0), width: "100%", textAlign: "right" }} className="num" />)}
            </div>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", paddingTop: 9, borderTop: `1px solid ${th.border}` }}>
              {metric("일간", h.chg == null ? "—" : `${h.chg >= 0 ? "+" : ""}${fmt(h.chg)}%`, h.chg == null ? th.textFaint : h.chg >= 0 ? th.heatPos : th.heatNeg)}
              {advanced && metric("RSI", h.rsi == null ? "—" : fmt(h.rsi, 0), h.rsi == null ? th.textFaint : h.rsi >= 70 ? th.heatNeg : h.rsi <= 30 ? th.heatPos : th.text)}
              {advanced && metric("BB%", h.bbPos == null ? "—" : fmt(h.bbPos, 0) + "%", th.textDim)}
              {metric("수익률", ret == null ? "—" : `${ret >= 0 ? "+" : ""}${fmt(ret)}%`, ret == null ? th.textFaint : ret >= 0 ? th.heatPos : th.heatNeg)}
              {metric("평가액", fmtMoney(v, displayCur))}
              {metric("비중", `${fmt(wpct, 1)}%`, th.textDim)}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 *  MVP: welcome banner + feedback/waitlist modal                      *
 * ------------------------------------------------------------------ */
function WelcomeBanner({ th, onSample, onAdd, onClose }) {
  // Wise "hero-band-dark": near-black ink surface with a lime headline — the brand's
  // signature polarity-flipped hero moment.
  return (
    <div className="hero-band" style={{ position: "relative", borderRadius: 20, padding: "52px 44px", background: th.panel, border: `1px solid ${th.border}`, overflow: "hidden" }}>
      <div style={{ position: "absolute", right: -120, top: -120, width: 360, height: 360, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,255,255,.035), transparent 70%)", pointerEvents: "none" }} />
      <button className="ph-btn" onClick={onClose} style={{ display: "grid", placeItems: "center", width: 38, height: 38, borderRadius: 9999, background: th.panelAlt, border: `1px solid ${th.border}`, color: th.textDim, cursor: "pointer", position: "absolute", right: 16, top: 16 }}>✕</button>
      <div style={{ position: "relative", maxWidth: 760 }}>
        <div className="hero-title" style={{ fontSize: "clamp(34px, 5vw, 58px)", color: th.text, marginBottom: 18, ...DISP_HERO }}>내 모든 자산을<br />한 화면에.</div>
        <p style={{ fontSize: 16.5, color: th.textDim, lineHeight: 1.6, maxWidth: 620, margin: "0 0 28px" }}>
          미국·한국 주식과 코인을 넣으면 <b style={{ color: th.text, fontWeight: 600 }}>히트맵·섹터 비중·목표·벤치마크·RSI/볼린저</b>가 자동으로 그려져요.
          티커만 입력하면 이름·섹터·시세가 알아서 채워집니다. 처음이라면 예시로 먼저 둘러보세요.
        </p>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <button className="ph-btn ph-primary" onClick={onSample} style={{ ...primaryBtn(th), padding: "13px 26px", fontSize: 15 }}>예시로 둘러보기</button>
          <button className="ph-btn" onClick={() => { onAdd(); onClose(); }} style={{ display: "flex", alignItems: "center", gap: 6, background: "transparent", color: th.text, border: `1px solid ${th.borderHover}`, padding: "13px 24px", borderRadius: 9999, fontWeight: 600, fontSize: 15, cursor: "pointer" }}><Plus size={16} /> 내 종목 추가</button>
        </div>
      </div>
    </div>
  );
}

/* Polymarket-style feedback call-to-action card shown at the bottom of the page. */
/* ------------------------------------------------------------------ *
 *  FOOTER (Polymarket-style link columns + legal)                     *
 * ------------------------------------------------------------------ */
const FOOTER_NAV = [
  ["둘러보기", [["sec-heatmap", "히트맵"], ["sec-news", "뉴스 렌즈"], ["sec-portfolio", "포트폴리오"], ["sec-allocation", "섹터·현금"], ["sec-goal", "목표·벤치마크"]]],
  ["더 보기", [["sec-trend", "자산 추이"], ["sec-ideas", "투자 아이디어"], ["sec-whales", "부자들의 포트폴리오"]]],
];
function LegalContent({ th }) {
  return (
    <div style={{ fontSize: 12.5, color: th.textDim, lineHeight: 1.75 }}>
      <div style={{ fontSize: 14, fontWeight: 600, color: th.text, margin: "4px 0 6px" }}>서비스 이용약관 (요약)</div>
      <p style={{ margin: "0 0 14px" }}>· 본 서비스는 보유 자산을 직접 입력·관리해 한눈에 보여주는 <b style={{ color: th.text }}>개인용 포트폴리오 시각화 도구</b>입니다.<br />· 표시되는 시세·지표는 외부 데이터(야후 파이낸스 등)를 기반으로 하며, <b style={{ color: th.text }}>지연·오차가 있을 수 있습니다.</b><br />· 본 서비스는 <b style={{ color: th.text }}>투자 자문·권유가 아니며</b>, 모든 투자 판단과 책임은 이용자 본인에게 있습니다.<br />· 서비스는 사전 고지 후 변경·중단될 수 있습니다.</p>
      <div style={{ fontSize: 14, fontWeight: 600, color: th.text, margin: "4px 0 6px" }}>개인정보 처리방침 (요약)</div>
      <p style={{ margin: "0 0 14px" }}>· 수집 항목: 이메일·이름(계정), 이용자가 입력한 보유 종목·수량·평단가 등 <b style={{ color: th.text }}>포트폴리오 데이터</b>, 그리고 AI 분석을 위해 전송되는 뉴스 링크·투자 근거·스크린샷.<br />· 이용 목적: 로그인 인증·기기 간 동기화, AI 뉴스 판독·종목 분류·브리핑 제공.<br />· 보관: 클라우드 동기화 사용 시 Supabase에 저장되며, <b style={{ color: th.text }}>본인만 접근 가능</b>하도록 행 단위 보안(RLS)이 적용됩니다. 미사용 시 데이터는 이 기기에만 저장됩니다.<br />· AI 처리: 입력한 내용은 판독·분류를 위해 Google Gemini API로 전송됩니다. 실명·계좌번호 등 개인정보는 입력하지 마세요.<br />· 삭제: 로그아웃·회원 탈퇴 또는 데이터 초기화로 언제든 삭제할 수 있습니다.<br />· 제3자에게 판매·공유하지 않습니다.</p>
      <p style={{ margin: "0 0 10px" }}><a href="/privacy" style={{ color: th.accentText, fontWeight: 600 }}>개인정보 처리방침 전문 보기 →</a></p>
      <p style={{ margin: 0, color: th.textFaint }}>문의: {CONFIG.feedbackEmail}</p>
    </div>
  );
}
function LegalModal({ th, onClose }) {
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.6)", zIndex: 90, display: "grid", placeItems: "center", padding: 18 }}>
      <div onClick={(e) => e.stopPropagation()} className="ph-card" style={{ width: "min(480px,100%)", maxHeight: "90vh", overflowY: "auto", background: th.panel, border: `1px solid ${th.border}`, borderRadius: 20, padding: "20px 22px 26px", boxShadow: th.cardShadow }}>
        <div style={{ display: "flex", alignItems: "center", marginBottom: 14 }}><div style={{ fontSize: 18, ...DISP }}>약관 및 개인정보</div><div style={{ flex: 1 }} /><button className="ph-btn" onClick={onClose} aria-label="닫기" style={iconBtn(th)}>✕</button></div>
        <LegalContent th={th} />
      </div>
    </div>
  );
}
function Footer({ th, user, onFeedback, onAccount, onLegal }) {
  const go = (id) => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const colTitle = { fontSize: 12, fontWeight: 700, color: th.textFaint, letterSpacing: ".4px", marginBottom: 14, textTransform: "uppercase" };
  const link = (label, onClick, key) => <button key={key || label} className="footlink" onClick={onClick} style={{ display: "block", background: "none", border: "none", padding: 0, marginBottom: 12, color: th.textDim, fontSize: 14, fontWeight: 500, cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>{label}</button>;
  const legalBtn = (label) => <button onClick={onLegal} style={{ background: "none", border: "none", padding: 0, color: th.textFaint, fontSize: 12, cursor: "pointer", fontFamily: "inherit" }} className="footlink">{label}</button>;
  const legalLink = (label, href) => <a href={href} style={{ background: "none", border: "none", padding: 0, color: th.textFaint, fontSize: 12, cursor: "pointer", fontFamily: "inherit", textDecoration: "none" }} className="footlink">{label}</a>;
  return (
    <footer style={{ background: th.panel, borderTop: `1px solid ${th.border}` }}>
      <div className="footer-inner" style={{ maxWidth: 1200, margin: "0 auto", padding: "48px 24px 28px" }}>
        <div className="footer-grid" style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr 1fr", gap: 32 }}>
          <div className="footer-brand">
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 13 }}>
              <div style={{ width: 32, height: 32, borderRadius: 9, background: th.accent, display: "grid", placeItems: "center", color: th.onAccent, fontWeight: 700, fontSize: 16 }}>P</div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>나만의 포트폴리오 히트맵</div>
            </div>
            <div style={{ fontSize: 13, color: th.textFaint, lineHeight: 1.65, maxWidth: 260 }}>미국·한국 주식과 코인을 한 화면에서.<br />한눈에 보는 내 자산 현황.</div>
          </div>
          {FOOTER_NAV.map(([title, items]) => (
            <div key={title}><div style={colTitle}>{title}</div>{items.map(([id, label]) => link(label, () => go(id), id))}</div>
          ))}
          <div>
            <div style={colTitle}>지원</div>
            {link("의견 보내기", onFeedback)}
            {link(user ? "마이페이지" : "로그인 / 회원가입", onAccount)}
            {link("약관 및 개인정보", onLegal)}
          </div>
        </div>
        <div style={{ borderTop: `1px solid ${th.border}`, marginTop: 36, paddingTop: 20, display: "flex", flexWrap: "wrap", gap: "8px 14px", alignItems: "center", fontSize: 12, color: th.textFaint }}>
          <span>© {new Date().getFullYear()} 나만의 포트폴리오 히트맵</span>
          <span style={{ opacity: .5 }}>·</span>{legalLink("개인정보 처리방침", "/privacy")}<span style={{ opacity: .5 }}>·</span>{legalBtn("이용약관")}
          <span style={{ opacity: .5 }}>·</span><span>투자 자문이 아니며 모든 책임은 이용자 본인에게 있습니다.</span>
        </div>
      </div>
    </footer>
  );
}
function FeedbackCard({ onOpen }) {
  const [hover, setHover] = useState(false);
  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        maxWidth: 480,
        boxSizing: "border-box",
        padding: "44px 32px 32px",
        borderRadius: 24,
        border: "0.5px solid #23262c",
        background: "#16181c",
        boxShadow: "0 4px 12px rgba(0,0,0,.40)",
        textAlign: "center",
        overflow: "hidden",
      }}
    >
      {/* beta badge */}
      <span
        style={{
          position: "absolute",
          top: 18,
          right: 18,
          fontSize: 13,
          fontWeight: 600,
          color: "#4d8bff",
          background: "rgba(0,82,255,.14)",
          border: "none",
          padding: "5px 14px",
          borderRadius: 9999,
        }}
      >
        베타
      </span>

      {/* logo icon */}
      <div
        style={{
          width: 72,
          height: 72,
          margin: "0 auto 22px",
          borderRadius: 9999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0052ff",
        }}
      >
        <svg width="38" height="38" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"
            stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      {/* title */}
      <div style={{ fontSize: 30, color: "#ffffff", marginBottom: 12, fontWeight: 500, letterSpacing: "-0.02em" }}>
        의견 보내기
      </div>

      {/* subtitle */}
      <div style={{ fontSize: 16, lineHeight: 1.5, color: "#a8acb3", maxWidth: 340, margin: "0 auto 28px" }}>
        쓰면서 불편한 점이나 더 있으면 좋겠는 기능을 알려주시면 빠르게 반영할게요
      </div>

      {/* pill button */}
      <button
        onClick={onOpen}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        style={{
          width: "100%",
          padding: "15px 32px",
          borderRadius: 9999,
          border: "none",
          cursor: "pointer",
          fontSize: 16,
          fontWeight: 600,
          color: "#ffffff",
          background: hover ? "#003ecc" : "#0052ff",
          transition: "all .18s ease",
        }}
      >
        시작하기
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 *  ACCOUNT (Supabase auth when configured, local demo otherwise)       *
 * ------------------------------------------------------------------ */
function translateAuthError(m) {
  m = (m || "").toLowerCase();
  if (m.includes("invalid login")) return "이메일 또는 비밀번호가 올바르지 않아요.";
  if (m.includes("already registered") || m.includes("already been")) return "이미 가입된 이메일이에요. 로그인해 주세요.";
  if (m.includes("password") && (m.includes("6") || m.includes("short") || m.includes("weak"))) return "비밀번호는 6자 이상이어야 해요.";
  if (m.includes("not confirmed") || (m.includes("email") && m.includes("confirm"))) return "이메일 확인이 필요해요. 메일함을 확인해 주세요.";
  if (m.includes("rate limit")) return "잠시 후 다시 시도해 주세요.";
  return "처리에 실패했어요. 다시 시도해 주세요.";
}
function AuthScreen({ th, onClose, onDemoLogin, onAuthed }) {
  const [tab, setTab] = useState("login"); // login | signup
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const submit = async () => {
    setErr(""); setNote("");
    if (!supabaseEnabled) {
      const em = email.trim() || "demo@portfolio.app";
      const nm = (tab === "signup" ? name.trim() : "") || em.split("@")[0] || "투자자";
      onDemoLogin({ name: nm, email: em, joined: new Date().toISOString().slice(0, 10), demo: true });
      return;
    }
    if (!email.trim() || !pw) { setErr("이메일과 비밀번호를 입력해 주세요."); return; }
    setBusy(true);
    try {
      if (tab === "signup") {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: pw, options: { data: { name: name.trim() || email.trim().split("@")[0] } } });
        if (error) setErr(translateAuthError(error.message));
        else if (data.session) onAuthed();
        else setNote("확인 메일을 보냈어요. 메일의 링크를 눌러 가입을 완료해 주세요.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
        if (error) setErr(translateAuthError(error.message)); else onAuthed();
      }
    } catch { setErr("문제가 발생했어요. 잠시 후 다시 시도해 주세요."); }
    setBusy(false);
  };
  const oauth = async (provider) => {
    setErr(""); setNote("");
    if (!supabaseEnabled) { onDemoLogin({ name: provider === "google" ? "Google 사용자" : "Apple 사용자", email: `${provider}@demo.app`, joined: new Date().toISOString().slice(0, 10), demo: true }); return; }
    try { await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: window.location.origin } }); }
    catch { setErr("소셜 로그인에 실패했어요."); }
  };
  const inp = (props) => <input {...props} onKeyDown={(e) => { if (e.key === "Enter") submit(); }} style={{ width: "100%", background: th.inputBg, border: `1px solid ${th.border}`, color: th.text, borderRadius: 12, padding: "12px 14px", fontSize: 14, fontFamily: "inherit" }} />;
  const field = (label, node) => <label style={{ display: "block", marginBottom: 12 }}><span style={{ display: "block", fontSize: 12.5, color: th.textDim, marginBottom: 6, fontWeight: 600 }}>{label}</span>{node}</label>;
  const social = (label, provider) => <button className="ph-btn" onClick={() => oauth(provider)} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", background: "transparent", color: th.text, border: `1px solid ${th.border}`, borderRadius: 9999, padding: "12px 16px", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>{label}</button>;
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.6)", zIndex: 90, display: "grid", placeItems: "center", padding: 18 }}>
      <div onClick={(e) => e.stopPropagation()} className="ph-card" style={{ width: "min(420px,100%)", maxHeight: "94vh", overflowY: "auto", background: th.panel, border: `1px solid ${th.border}`, borderRadius: 20, padding: "20px 26px 28px", boxShadow: th.cardShadow }}>
        <div style={{ display: "flex", justifyContent: "flex-end" }}><button className="ph-btn" onClick={onClose} aria-label="닫기" style={iconBtn(th)}>✕</button></div>
        <div style={{ width: 46, height: 46, borderRadius: 13, background: th.accent, display: "grid", placeItems: "center", color: th.onAccent, fontSize: 24, ...DISP, margin: "0 auto 16px" }}>P</div>
        <div style={{ textAlign: "center", marginBottom: 22 }}>
          <div style={{ fontSize: 23, ...DISP, marginBottom: 6 }}>{tab === "login" ? "다시 만나서 반가워요" : "계정 만들기"}</div>
          <div style={{ fontSize: 13.5, color: th.textDim, lineHeight: 1.5 }}>{CONFIG.productName}에 {tab === "login" ? "로그인" : "가입"}하고<br />내 포트폴리오를 어디서나 보세요.</div>
        </div>
        <div style={{ display: "flex", background: th.panelAlt, borderRadius: 9999, padding: 3, marginBottom: 20 }}>
          {[["login", "로그인"], ["signup", "회원가입"]].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} style={{ flex: 1, border: "none", borderRadius: 9999, padding: "8px 0", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", background: tab === k ? th.accent : "transparent", color: tab === k ? th.onAccent : th.textDim }}>{l}</button>
          ))}
        </div>
        {tab === "signup" && field("이름", inp({ value: name, onChange: (e) => setName(e.target.value), placeholder: "홍길동" }))}
        {field("이메일", inp({ type: "email", value: email, onChange: (e) => setEmail(e.target.value), placeholder: "you@example.com" }))}
        {field("비밀번호", inp({ type: "password", value: pw, onChange: (e) => setPw(e.target.value), placeholder: "••••••••" }))}
        {tab === "login" && <div style={{ textAlign: "right", marginTop: -4, marginBottom: 14 }}><button onClick={async () => { setErr(""); setNote(""); if (!supabaseEnabled) { setNote("데모 모드에선 지원하지 않아요."); return; } if (!email.trim()) { setErr("이메일을 먼저 입력해 주세요."); return; } try { await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin }); setNote("비밀번호 재설정 메일을 보냈어요."); } catch { setErr("메일 발송에 실패했어요."); } }} style={{ background: "none", border: "none", color: th.accentText, fontSize: 12.5, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>비밀번호를 잊으셨나요?</button></div>}
        {err && <div style={{ fontSize: 12.5, color: th.heatNeg, marginBottom: 12, textAlign: "center" }}>{err}</div>}
        {note && <div style={{ fontSize: 12.5, color: th.accentText, marginBottom: 12, textAlign: "center", lineHeight: 1.5 }}>{note}</div>}
        <button className="ph-btn ph-primary" onClick={submit} disabled={busy} style={{ ...primaryBtn(th), width: "100%", justifyContent: "center", padding: "13px", fontSize: 15, opacity: busy ? 0.7 : 1 }}>{busy ? "처리 중…" : tab === "login" ? "로그인" : "가입하고 시작하기"}</button>
        <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "18px 0", color: th.textFaint, fontSize: 12 }}><div style={{ flex: 1, height: 1, background: th.border }} />또는<div style={{ flex: 1, height: 1, background: th.border }} /></div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>{social("Google로 계속하기", "google")}{social("Apple로 계속하기", "apple")}</div>
        {!supabaseEnabled && <p style={{ fontSize: 11.5, color: th.textFaint, textAlign: "center", lineHeight: 1.6, marginTop: 18 }}>데모 모드예요 — 아직 서버 계정이 연결되지 않았어요. 아무 값이나 입력하고 {tab === "login" ? "로그인" : "가입"}하면 마이페이지를 둘러볼 수 있어요.</p>}
      </div>
    </div>
  );
}

const TITLE = { main: "마이페이지", edit: "회원 정보 수정", notify: "알림 설정", connections: "연결된 계좌·거래소", legal: "약관 및 개인정보" };
function MyPage({ th, user, onClose, onLogout, onUpdate }) {
  const [view, setView] = useState("main"); // main | edit | notify | connections | legal
  const [name, setName] = useState(user.name || "");
  const [nickname, setNickname] = useState(user.nickname || "");
  const [email, setEmail] = useState(user.email || "");
  const [toast, setToast] = useState("");
  const [notif, setNotif] = useState(() => { try { return { price: true, goal: true, daily: false, email: false, ...JSON.parse(localStorage.getItem("ph_notif") || "{}") }; } catch { return { price: true, goal: true, daily: false, email: false }; } });
  const setN = (k, v) => setNotif((p) => { const next = { ...p, [k]: v }; try { localStorage.setItem("ph_notif", JSON.stringify(next)); } catch { /* ignore */ } return next; });
  const showToast = (m) => { setToast(m); setTimeout(() => setToast(""), 1900); };
  const save = () => { onUpdate({ name: name.trim() || user.name, nickname: nickname.trim(), email: email.trim() || user.email }); setView("main"); showToast("회원 정보가 저장됐어요"); };
  const inp = (props) => <input {...props} style={{ width: "100%", background: th.inputBg, border: `1px solid ${th.border}`, color: th.text, borderRadius: 12, padding: "11px 13px", fontSize: 14, fontFamily: "inherit" }} />;
  const fld = (label, node) => <label style={{ display: "block", marginBottom: 12 }}><span style={{ display: "block", fontSize: 12, color: th.textDim, marginBottom: 6, fontWeight: 600 }}>{label}</span>{node}</label>;
  const Row = ({ icon: Icon, label, sub, danger, onClick }) => (
    <button className="ph-row" onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 13, width: "100%", textAlign: "left", background: "transparent", border: "none", borderRadius: 12, padding: "12px", cursor: "pointer", fontFamily: "inherit" }}>
      <span style={{ width: 36, height: 36, borderRadius: 9999, background: danger ? th.negBg : th.panelAlt, display: "grid", placeItems: "center", color: danger ? th.heatNeg : th.textDim, flexShrink: 0 }}><Icon size={17} /></span>
      <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 14, fontWeight: 600, color: danger ? th.heatNeg : th.text }}>{label}</span>{sub && <span style={{ display: "block", fontSize: 12, color: th.textFaint, marginTop: 1 }}>{sub}</span>}</span>
      <ChevronRight size={17} color={th.textFaint} />
    </button>
  );
  const Toggle = ({ on, onChange }) => (
    <button onClick={() => onChange(!on)} aria-pressed={on} style={{ width: 46, height: 27, borderRadius: 9999, background: on ? th.accent : th.panelAlt, border: `1px solid ${on ? th.accent : th.border}`, position: "relative", cursor: "pointer", flexShrink: 0, transition: "background .15s", padding: 0 }}>
      <span style={{ position: "absolute", top: 2, left: on ? 21 : 2, width: 21, height: 21, borderRadius: 9999, background: "#fff", transition: "left .15s" }} />
    </button>
  );
  const NotifRow = ({ k, label, sub }) => (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 4px", borderBottom: `1px solid ${th.border}` }}>
      <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 14, fontWeight: 600 }}>{label}</div><div style={{ fontSize: 12, color: th.textFaint, marginTop: 1 }}>{sub}</div></div>
      <Toggle on={!!notif[k]} onChange={(v) => setN(k, v)} />
    </div>
  );
  const BrokerRow = ({ name: bn, kind }) => (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 4px", borderBottom: `1px solid ${th.border}` }}>
      <span style={{ width: 34, height: 34, borderRadius: 9999, background: avatarColor(bn), display: "grid", placeItems: "center", color: "#fff", fontSize: 13, fontWeight: 700, flexShrink: 0 }}>{bn[0]}</span>
      <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 14, fontWeight: 600 }}>{bn}</div><div style={{ fontSize: 11.5, color: th.textFaint }}>{kind}</div></div>
      <span style={{ fontSize: 11, fontWeight: 700, color: th.textDim, background: th.panelAlt, padding: "4px 10px", borderRadius: 9999 }}>준비 중</span>
    </div>
  );
  const back = () => setView("main");
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.6)", zIndex: 90, display: "grid", placeItems: "center", padding: 18 }}>
      <div onClick={(e) => e.stopPropagation()} className="ph-card" style={{ width: "min(480px,100%)", maxHeight: "94vh", overflowY: "auto", background: th.panel, border: `1px solid ${th.border}`, borderRadius: 20, padding: "20px 22px 26px", boxShadow: th.cardShadow }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
          {view !== "main" && <button className="ph-btn" onClick={back} aria-label="뒤로" style={{ ...iconBtn(th), width: 32, height: 32 }}>‹</button>}
          <div style={{ fontSize: 18, ...DISP }}>{TITLE[view]}</div><div style={{ flex: 1 }} /><button className="ph-btn" onClick={onClose} aria-label="닫기" style={iconBtn(th)}>✕</button>
        </div>

        {view === "main" && (<>
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "4px 2px 18px" }}>
            <div style={{ width: 60, height: 60, borderRadius: 9999, background: avatarColor(user.email || user.name), display: "grid", placeItems: "center", color: "#fff", fontSize: 26, fontWeight: 700, flexShrink: 0 }}>{initials(user.name || user.email)}</div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 18, fontWeight: 600, color: th.text }}>{user.nickname || user.name}</div>
              <div style={{ fontSize: 13, color: th.textDim, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.email}</div>
              <div style={{ fontSize: 11.5, color: th.textFaint, marginTop: 2 }}>{user.joined ? `${user.joined} 가입` : "데모 계정"}</div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, color: supabaseEnabled && user.id ? th.heatPos : th.textFaint, padding: "0 2px 14px" }}>
            <Cloud size={13} />{supabaseEnabled && user.id ? "클라우드에 동기화돼요 — 어느 기기에서나 같은 포트폴리오" : "이 기기에만 저장돼요 (데모 계정)"}
          </div>
          <div style={{ borderTop: `1px solid ${th.border}`, paddingTop: 8 }}>
            <Row icon={User} label="회원 정보 수정" sub="이름·닉네임·이메일" onClick={() => setView("edit")} />
            <Row icon={Lock} label="비밀번호 변경" sub={supabaseEnabled ? "재설정 메일을 보내드려요" : "보안을 위해 주기적으로 변경하세요"} onClick={async () => { if (supabaseEnabled && user.email) { try { await supabase.auth.resetPasswordForEmail(user.email, { redirectTo: window.location.origin }); showToast("비밀번호 재설정 메일을 보냈어요"); } catch { showToast("메일 발송에 실패했어요"); } } else showToast("데모에선 준비 중인 기능이에요"); }} />
            <Row icon={Bell} label="알림 설정" sub="가격·목표 도달 알림" onClick={() => setView("notify")} />
            <Row icon={Link2} label="연결된 계좌·거래소" sub="증권사/거래소 연동" onClick={() => setView("connections")} />
            <Row icon={ShieldCheck} label="약관 및 개인정보 처리방침" onClick={() => setView("legal")} />
          </div>
          <div style={{ borderTop: `1px solid ${th.border}`, marginTop: 10, paddingTop: 10 }}>
            <Row icon={LogOut} label="로그아웃" onClick={onLogout} />
            <Row icon={Trash2} label="회원 탈퇴" danger onClick={() => showToast(supabaseEnabled ? "회원 탈퇴는 고객센터로 문의해 주세요" : "데모에선 탈퇴가 비활성화돼 있어요")} />
          </div>
        </>)}

        {view === "edit" && (
          <div style={{ paddingTop: 4 }}>
            {fld("이름", inp({ value: name, onChange: (e) => setName(e.target.value) }))}
            {fld("닉네임 (표시 이름)", inp({ value: nickname, onChange: (e) => setNickname(e.target.value), placeholder: "선택" }))}
            {fld("이메일", inp({ type: "email", value: email, onChange: (e) => setEmail(e.target.value) }))}
            {supabaseEnabled && email.trim() !== (user.email || "") && <div style={{ fontSize: 11.5, color: th.textFaint, marginTop: -4, marginBottom: 12 }}>이메일을 바꾸면 확인 메일이 발송돼요.</div>}
            <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
              <button className="ph-btn ph-primary" onClick={save} style={{ ...primaryBtn(th), flex: 1, justifyContent: "center" }}>저장</button>
              <button className="ph-btn" onClick={back} style={{ ...secondaryBtn(th), flex: 1, justifyContent: "center" }}>취소</button>
            </div>
          </div>
        )}

        {view === "notify" && (
          <div style={{ paddingTop: 4 }}>
            <div style={{ fontSize: 12.5, color: th.textFaint, lineHeight: 1.6, marginBottom: 8 }}>받고 싶은 알림을 선택하세요. 설정은 자동 저장돼요.</div>
            <NotifRow k="price" label="가격 급변동 알림" sub="보유 종목이 크게 움직일 때" />
            <NotifRow k="goal" label="목표 도달 알림" sub="목표 자산·배분에 도달하면" />
            <NotifRow k="daily" label="일간 요약" sub="매일 장 마감 후 내 포트폴리오 요약" />
            <NotifRow k="email" label="이메일로도 받기" sub="앱 알림과 함께 메일 발송" />
            <div style={{ fontSize: 11.5, color: th.textFaint, lineHeight: 1.6, marginTop: 14, background: th.panelAlt, borderRadius: 12, padding: "12px 14px" }}>
              💡 실제 푸시·이메일 발송은 곧 연결될 예정이에요. 지금은 알림 받을 항목을 미리 저장해 둘 수 있어요.
            </div>
          </div>
        )}

        {view === "connections" && (
          <div style={{ paddingTop: 4 }}>
            <div style={{ fontSize: 12.5, color: th.textFaint, lineHeight: 1.6, marginBottom: 10 }}>증권사·거래소 <b style={{ color: th.textDim }}>자동 연동</b>은 준비 중이에요. 지금은 <b style={{ color: th.text }}>포트폴리오 탭의 "가져오기"</b>에서 CSV 붙여넣기·스크린샷으로 한 번에 불러올 수 있어요.</div>
            <BrokerRow name="토스증권" kind="국내 주식" />
            <BrokerRow name="키움증권" kind="국내·해외 주식" />
            <BrokerRow name="미래에셋증권" kind="국내·해외 주식" />
            <BrokerRow name="삼성증권" kind="국내·해외 주식" />
            <BrokerRow name="업비트" kind="크립토" />
            <BrokerRow name="바이낸스" kind="크립토" />
            <button className="ph-btn" onClick={() => showToast("출시되면 알림으로 알려드릴게요")} style={{ ...secondaryBtn(th), width: "100%", justifyContent: "center", marginTop: 14 }}>연동 출시되면 알림 받기</button>
          </div>
        )}

        {view === "legal" && <div style={{ paddingTop: 4 }}><LegalContent th={th} /></div>}

        {toast && <div style={{ position: "fixed", left: "50%", bottom: 34, transform: "translateX(-50%)", background: th.text, color: th.bg, fontSize: 13, fontWeight: 600, padding: "10px 18px", borderRadius: 9999, zIndex: 99, boxShadow: th.cardShadow }}>{toast}</div>}
      </div>
    </div>
  );
}

function FeedbackModal({ th, onClose }) {
  const [msg, setMsg] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState("idle"); // idle | sending | done
  const send = async () => {
    if (!msg.trim() && !email.trim()) { onClose(); return; }
    setState("sending");
    const meta = { url: typeof location !== "undefined" ? location.href : "", from: getSource(), ua: typeof navigator !== "undefined" ? navigator.userAgent : "" };
    const r = await submitFeedback({ type: email && !msg ? "waitlist" : "feedback", message: msg, email, meta });
    track("feedback_submit", { hasEmail: !!email });
    if (r.ok) { setState("done"); return; }
    // fallback: open the user's email client
    const subject = encodeURIComponent(`[${CONFIG.productName}] 의견`);
    const body = encodeURIComponent(`${msg}\n\n(연락처: ${email || "-"})`);
    window.location.href = `mailto:${CONFIG.feedbackEmail}?subject=${subject}&body=${body}`;
    setState("done");
  };
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.55)", zIndex: 90, display: "grid", placeItems: "center", padding: 18 }}>
      <div onClick={(e) => e.stopPropagation()} className="ph-card" style={{ width: "min(440px,100%)", background: th.panel, border: `1px solid ${th.border}`, borderRadius: 16, padding: 20, boxShadow: th.cardShadow }}>
        <div style={{ display: "flex", alignItems: "center", marginBottom: 4 }}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>의견 보내기</span>
          <div style={{ flex: 1 }} />
          <button className="ph-btn" onClick={onClose} style={iconBtn(th)}>✕</button>
        </div>
        {state === "done" ? (
          <div style={{ padding: "20px 0", textAlign: "center" }}>
            <div style={{ fontSize: 30, marginBottom: 8 }}>🙏</div>
            <div style={{ fontSize: 14, color: th.text, fontWeight: 700, marginBottom: 4 }}>의견 감사합니다!</div>
            <div style={{ fontSize: 12.5, color: th.textDim }}>보내주신 내용은 다음 업데이트에 큰 도움이 돼요.</div>
            <button className="ph-btn ph-primary" onClick={onClose} style={{ ...primaryBtn(th), margin: "16px auto 0" }}>닫기</button>
          </div>
        ) : (
          <>
            <p style={{ fontSize: 12.5, color: th.textDim, lineHeight: 1.6, margin: "4px 0 12px" }}>
              필요한 기능, 불편한 점, 무엇이든 적어주세요. 이메일을 남기면 업데이트·정식 출시 소식을 알려드려요(선택).
            </p>
            <textarea value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="예: 배당 캘린더가 있으면 좋겠어요 / 표가 모바일에서 좁아요 / 이런 기능 원해요…"
              style={{ width: "100%", minHeight: 110, background: th.inputBg, border: `1px solid ${th.border}`, color: th.text, borderRadius: 8, padding: 11, fontSize: 13, fontFamily: "inherit", resize: "vertical", marginBottom: 10 }} />
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="이메일 (선택 · 출시 알림 받기)" type="email"
              style={{ width: "100%", background: th.inputBg, border: `1px solid ${th.border}`, color: th.text, borderRadius: 8, padding: "10px 11px", fontSize: 13, marginBottom: 14 }} />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button className="ph-btn" onClick={onClose} style={secondaryBtn(th)}>취소</button>
              <button className="ph-btn ph-primary" onClick={send} disabled={state === "sending"} style={{ ...primaryBtn(th), opacity: state === "sending" ? 0.6 : 1 }}>{state === "sending" ? "보내는 중…" : "보내기"}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 *  PER-HOLDING WEIGHTS (cost vs value)  +  FX P&L                      *
 * ------------------------------------------------------------------ */
function WeightCard({ th, rows }) {
  if (!rows.length) return (
    <Panel th={th} title="종목별 비중" sub="원금 기준 · 평가액 기준">
      <div style={{ height: 90, display: "grid", placeItems: "center", color: th.textFaint, fontSize: 13 }}>종목과 수량·평단가를 입력하면 비중이 표시돼요.</div>
    </Panel>
  );
  return (
    <Panel th={th} title="종목별 비중" sub="원금(평단가) 기준 · 평가액(현재가) 기준">
      <div style={{ display: "flex", gap: 10, fontSize: 10.5, color: th.textFaint, fontWeight: 700, padding: "0 2px 6px" }}>
        <span style={{ width: 88 }}>종목</span>
        <span style={{ flex: 1 }}>원금 비중</span>
        <span style={{ flex: 1 }}>평가액 비중</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 9, maxHeight: 280, overflowY: "auto" }}>
        {rows.map((r) => (
          <div key={r.id} style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <span className="num" style={{ width: 88, fontWeight: 700, fontSize: 12.5, color: th.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={r.name || r.ticker}>{bareCode(r.ticker)}</span>
            <div style={{ flex: 1 }}>
              <div style={{ height: 14, borderRadius: 4, background: th.inputBg, overflow: "hidden" }}><div style={{ width: `${r.costW}%`, height: "100%", background: th.textDim, opacity: 0.6 }} /></div>
              <span className="num" style={{ fontSize: 10.5, color: th.textDim }}>{fmt(r.costW, 1)}%</span>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ height: 14, borderRadius: 4, background: th.inputBg, overflow: "hidden" }}><div style={{ width: `${r.valW}%`, height: "100%", background: th.accent }} /></div>
              <span className="num" style={{ fontSize: 10.5, color: th.accentText, fontWeight: 700 }}>{fmt(r.valW, 1)}%</span>
            </div>
          </div>
        ))}
      </div>
      <p style={{ fontSize: 11, color: th.textFaint, marginTop: 10 }}>회색=내가 넣은 원금 기준, 파랑=현재 평가액 기준 비중이에요.</p>
    </Panel>
  );
}

function FxCard({ th, fx, displayCur }) {
  const has = fx.n > 0;
  const row = (label, v, strong) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderTop: strong ? `1px solid ${th.border}` : "none" }}>
      <span style={{ fontSize: strong ? 13 : 12.5, fontWeight: strong ? 800 : 600, color: strong ? th.text : th.textDim }}>{label}</span>
      <span className="num" style={{ fontSize: strong ? 14.5 : 13, fontWeight: 700, color: v == null ? th.textFaint : v >= 0 ? th.heatPos : th.heatNeg }}>{v == null ? "—" : `${v >= 0 ? "+" : ""}${fmtMoney(v, displayCur)}`}</span>
    </div>
  );
  return (
    <Panel th={th} title="환차손익" sub={`해외 종목 손익을 주가 vs 환율로 분해 (${displayCur} 기준)`}>
      {has ? (
        <>
          {row("주가 손익", fx.priceP)}
          {row("환차 손익", fx.fxP)}
          {row("합계", fx.total, true)}
          <p style={{ fontSize: 11, color: th.textFaint, marginTop: 10, lineHeight: 1.6 }}>
            매수일·평단가가 입력된 해외 종목 <b style={{ color: th.textDim }}>{fx.n}개</b> 기준이에요.
            {fx.skipped > 0 && <> 매수일이 없는 {fx.skipped}개는 빠졌어요 — 표에서 <b style={{ color: th.textDim }}>매수일</b>을 넣으면 포함됩니다.</>}
          </p>
        </>
      ) : (
        <div style={{ height: 120, display: "grid", placeItems: "center", color: th.textFaint, fontSize: 12.5, textAlign: "center", lineHeight: 1.7 }}>
          해외 종목(예: 미국주식)에 <b style={{ color: th.textDim }}>매수일·평단가</b>를 넣으면<br />주가로 번 돈과 환율로 번 돈을 나눠서 보여드려요.
          {!fx.hasFxHist && <><br /><span style={{ color: th.textFaint }}>(환율 데이터 로딩 중일 수 있어요 — 새로고침 후 표시)</span></>}
        </div>
      )}
    </Panel>
  );
}

function DividendCard({ th, dv, displayCur, hideAmt }) {
  const m = (v) => (hideAmt ? "••••" : fmtMoney(v, displayCur));
  return (
    <Panel th={th} title="배당 수익" sub="종목별 배당률(%)을 입력하면 예상 배당 수익을 계산해요">
      {dv.n > 0 ? (
        <>
          <div style={{ display: "flex", gap: 18, marginBottom: 14 }}>
            <div>
              <div style={{ fontSize: 11, color: th.textFaint, marginBottom: 3 }}>연간 예상 배당</div>
              <div className="num" style={{ fontSize: 19, fontWeight: 700, color: th.heatPos }}>{m(dv.totalAnnual)}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: th.textFaint, marginBottom: 3 }}>월 평균</div>
              <div className="num" style={{ fontSize: 19, fontWeight: 700, color: th.text }}>{m(dv.totalMonthly)}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: th.textFaint, marginBottom: 3 }}>평균 배당률</div>
              <div className="num" style={{ fontSize: 19, fontWeight: 700, color: th.text }}>{fmt(dv.avgYield, 2)}%</div>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
            {dv.rows.map((r) => (
              <div key={r.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 12.5 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
                  <b style={{ color: th.text }}>{bareCode(r.ticker)}</b>
                  <span style={{ color: th.textFaint, fontSize: 11 }}>{fmt(r.divYield, 2)}%</span>
                </span>
                <span className="num" style={{ color: th.heatPos, fontWeight: 700 }}>{m(r.annual)}<span style={{ color: th.textFaint, fontWeight: 500 }}> /년</span></span>
              </div>
            ))}
          </div>
          <p style={{ fontSize: 10.5, color: th.textFaint, marginTop: 10, lineHeight: 1.6 }}>
            종목을 입력하면 배당률을 AI가 자동으로 추정해 채워드려요. 실제 지급 배당률·시점은 종목마다 다르니, 부정확하면 표(심화 모드)의 <b style={{ color: th.textDim }}>배당률%</b>를 직접 수정해 주세요.
          </p>
        </>
      ) : (
        <div style={{ height: 110, display: "grid", placeItems: "center", color: th.textFaint, fontSize: 12.5, textAlign: "center", lineHeight: 1.7 }}>
          종목을 추가하면 AI가 배당률을 자동으로 추정해 채워드려요.<br />(심화 모드에서 <b style={{ color: th.textDim }}>배당률%</b> 칸으로 직접 수정도 가능)
        </div>
      )}
    </Panel>
  );
}
/* ------------------------------------------------------------------ *
 *  SUMMARY BAND (big top stats, Finviz-style overview)                *
 * ------------------------------------------------------------------ */
const PERIODS = [["all", "전체"], ["1d", "1일"], ["1w", "1주"], ["1m", "1달"], ["ytd", "YTD"]];
function SummaryBand({ th, totalAssets, cost, value, ret, pnl, dayPnl, periodReturns, count, displayCur, hideAmt, onToggleHide, divAnnual }) {
  const [period, setPeriod] = useState("all");
  const pr = periodReturns || { all: ret };
  const rv = pr[period];
  const m = (v) => (hideAmt ? "••••" : fmtMoney(v, displayCur));
  const am = (v) => <AnimatedMoney value={v} displayCur={displayCur} hidden={hideAmt} dots="••••" />;
  const sign = (v) => (v >= 0 ? "+" : "−");
  /* 1px gaps over a border-colored backdrop draw crisp gridlines between cells —
     reads far cleaner on mobile (2-up) than per-cell borderRight that breaks on wrap. */
  const Cell = ({ label, children, color, strong }) => (
    <div className="sum-cell" style={{ background: th.panel, padding: "15px 16px" }}>
      <div style={{ fontSize: 11.5, color: th.textFaint, fontWeight: 600, marginBottom: 6 }}>{label}</div>
      <div className="num sum-val" style={{ fontSize: 26, fontWeight: 700, letterSpacing: "-0.04em", color: color || th.text }}>{children}</div>
    </div>
  );
  return (
    <div className="ph-card" style={{ borderRadius: 16, border: `1px solid ${th.border}`, background: th.border, boxShadow: th.cardShadow, overflow: "hidden" }}>
      <div className="summary-grid" style={{ display: "grid", gap: 1, background: th.border }}>
        <Cell label="오늘 손익" strong color={dayPnl == null ? th.text : dayPnl >= 0 ? th.heatPos : th.heatNeg}>{dayPnl == null ? "—" : <>{sign(dayPnl)}{am(Math.abs(dayPnl))}</>}</Cell>
        <Cell label="투자 원금">{am(cost)}</Cell>
        <Cell label="평가 손익" strong color={pnl == null ? th.text : pnl >= 0 ? th.heatPos : th.heatNeg}>{pnl == null ? "—" : <>{sign(pnl)}{am(Math.abs(pnl))}</>}</Cell>
        <div className="sum-cell" style={{ background: th.panel, padding: "15px 16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6, flexWrap: "wrap" }}>
            <span style={{ fontSize: 11.5, color: th.textFaint, fontWeight: 600 }}>수익률</span>
            <select value={period} onChange={(e) => setPeriod(e.target.value)} title="기간 선택" style={{ background: th.panelAlt, color: th.textDim, border: `1px solid ${th.border}`, borderRadius: 9999, padding: "2px 8px", fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
              {PERIODS.map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
            </select>
          </div>
          <div className="num sum-val" style={{ fontSize: 26, fontWeight: 700, letterSpacing: "-0.04em", color: rv == null ? th.textFaint : rv >= 0 ? th.heatPos : th.heatNeg }}>{rv == null ? "—" : `${rv >= 0 ? "+" : ""}${fmt(rv)}%`}</div>
          {rv == null && period !== "all" && period !== "1d" && <div style={{ fontSize: 10, color: th.textFaint, marginTop: 3 }}>데이터 쌓이는 중</div>}
        </div>
        <Cell label="보유 종목">{count}개</Cell>
        <Cell label="연간 배당 수익" color={divAnnual > 0 ? th.heatPos : th.textFaint}>{divAnnual > 0 ? am(divAnnual) : "—"}</Cell>
        <div className="sum-cell sum-btn" style={{ background: th.panel, display: "flex", alignItems: "center", padding: "12px 16px" }}>
          <button className="ph-btn" onClick={onToggleHide} title="스크린샷 공유용 — 금액 숨기기" style={{ ...secondaryBtn(th), display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 14px", fontSize: 12.5 }}>
            {hideAmt ? <><Eye size={14} /> 금액 보이기</> : <><EyeOff size={14} /> 금액 가리기</>}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 *  ALLOCATION DONUT — 섹터별 / 종목별(원금·평가액) 토글                 *
 * ------------------------------------------------------------------ */
/* Target asset-class allocation + rebalancing gap (#7). Set a target % per asset class;
   shows current vs target and the buy/sell amount to get there. */
function TargetAllocationCard({ th, assetClassData, targets, setTargets, displayCur, hideAmt }) {
  const total = assetClassData.reduce((s, d) => s + d.value, 0);
  const curMap = {}; assetClassData.forEach((d) => { curMap[d.sector] = d; });
  const classesWith = ASSET_CLASS_ORDER.filter((c) => (curMap[c]?.value > 0) || (targets[c] != null && targets[c] !== ""));
  const shown = classesWith.length ? classesWith : ASSET_CLASS_ORDER;
  const hasTargets = ASSET_CLASS_ORDER.some((c) => targets[c] != null && targets[c] !== "");
  const targetSum = ASSET_CLASS_ORDER.reduce((s, c) => s + (Number(targets[c]) || 0), 0);
  const m = (v) => (hideAmt ? "••••" : fmtMoney(v, displayCur));
  const setT = (c, v) => setTargets((p) => ({ ...p, [c]: v }));
  const fillEqual = () => { const n = shown.length, each = Math.round(100 / n), obj = {}; shown.forEach((c, i) => (obj[c] = i === n - 1 ? 100 - each * (n - 1) : each)); setTargets(obj); };
  const fillCurrent = () => { const obj = {}; shown.forEach((c) => (obj[c] = +(curMap[c]?.pct || 0).toFixed(0))); setTargets(obj); };
  return (
    <Panel th={th} title="목표 자산배분" sub="목표 비중을 정하면 현재와의 차이·리밸런싱 금액을 알려줘요"
      right={total > 0 && <div style={{ display: "flex", gap: 6 }}>
        <button className="ph-btn" onClick={fillCurrent} title="현재 비중으로 채우기" style={{ ...secondaryBtn(th), padding: "6px 12px", fontSize: 12 }}>현재값</button>
        <button className="ph-btn" onClick={fillEqual} title="똑같이 나누기" style={{ ...secondaryBtn(th), padding: "6px 12px", fontSize: 12 }}>균등</button>
      </div>}>
      {total <= 0 ? (
        <EmptyState th={th} icon={Target} title="종목을 추가하면 목표를 설정할 수 있어요" hint="현금·주식·채권 등 자산군별 목표 비중을 정해두면, 지금 무엇을 더 사고/팔아야 하는지 알려드려요." height={150} />
      ) : (
        <>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {shown.map((c) => {
              const cur = curMap[c]?.pct || 0, curVal = curMap[c]?.value || 0;
              const t = targets[c], set = t != null && t !== "", tNum = Number(t) || 0;
              const gap = tNum - cur, amt = (total * tNum / 100) - curVal;
              return (
                <div key={c} style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "center", paddingBottom: 10, borderBottom: `1px solid ${th.border}` }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 6 }}>
                      <span style={{ width: 9, height: 9, borderRadius: 9999, background: ASSET_CLASS_COLORS[c], flexShrink: 0 }} />
                      <span style={{ fontSize: 13, fontWeight: 600 }}>{c}</span>
                      <span className="num" style={{ fontSize: 11.5, color: th.textFaint }}>현재 {fmt(cur, 1)}%</span>
                    </div>
                    <div style={{ position: "relative", height: 6, borderRadius: 9999, background: th.panelAlt, overflow: "hidden" }}>
                      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${Math.min(100, cur)}%`, background: ASSET_CLASS_COLORS[c] }} />
                      {set && <div style={{ position: "absolute", left: `${Math.min(100, tNum)}%`, top: -2, bottom: -2, width: 2, background: th.text, transform: "translateX(-1px)" }} title={`목표 ${tNum}%`} />}
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
                      <NumInput value={t ?? null} allowEmpty placeholder="목표" onChange={(v) => setT(c, v)} style={{ ...inpStyle(th, 50), textAlign: "right" }} className="num" />
                      <span style={{ fontSize: 11, color: th.textFaint }}>%</span>
                    </div>
                    <div style={{ width: 102, textAlign: "right" }}>
                      {set ? (
                        <>
                          <div className="num" style={{ fontSize: 12.5, fontWeight: 700, color: Math.abs(gap) < 0.5 ? th.textDim : gap > 0 ? th.heatPos : th.heatNeg, whiteSpace: "nowrap" }}>{Math.abs(gap) < 0.5 ? "딱 맞음 ✓" : `${gap > 0 ? "▲" : "▼"} ${fmt(Math.abs(gap), 1)}%`}</div>
                          {Math.abs(gap) >= 0.5 && <div className="num" style={{ fontSize: 10.5, color: th.textFaint, whiteSpace: "nowrap" }}>{amt >= 0 ? "+매수 " : "−매도 "}{m(Math.abs(amt))}</div>}
                        </>
                      ) : <span style={{ fontSize: 11, color: th.textFaint }}>목표 입력</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {hasTargets && (
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 11, fontSize: 12.5 }}>
              <span style={{ color: th.textFaint }}>목표 합계</span>
              <span className="num" style={{ fontWeight: 700, color: Math.abs(targetSum - 100) < 0.5 ? th.heatPos : "#f4b000" }}>{fmt(targetSum, 0)}% {Math.abs(targetSum - 100) < 0.5 ? "✓" : "· 100% 권장"}</span>
            </div>
          )}
        </>
      )}
    </Panel>
  );
}
function AllocationDonut({ th, sectorData, assetClassData, assetClassColors, sectorColorMap, holdingValue, holdingCost, holdingColorMap }) {
  const [mode, setMode] = useState("sector");  // sector | holding
  const [basis, setBasis] = useState("value"); // value | cost
  const [detail, setDetail] = useState(false); // false = 자산군 buckets, true = 세부 섹터
  const sectorView = mode === "sector";
  const data = sectorView ? (detail ? sectorData : assetClassData) : (basis === "value" ? holdingValue : holdingCost);
  const cmap = sectorView ? (detail ? sectorColorMap : assetClassColors) : holdingColorMap;
  const title = sectorView ? (detail ? "세부 섹터 비중" : "자산군 비중") : "종목별 자산 비중";
  const sub = sectorView
    ? (detail ? `${sectorData.length}개 세부 섹터` : `${assetClassData.length}개 자산군 · 현금·주식·부동산·채권·현물자산`)
    : (basis === "value" ? "평가액(현재가) 기준" : "원금(평단가) 기준");
  return (
    <Panel th={th} title={title} sub={sub}
      titleExtra={<Segmented th={th} value={mode} onChange={setMode} options={[["sector", "자산별"], ["holding", "종목별"]]} />}>
      {sectorView ? (
        <div style={{ marginBottom: 12 }}>
          <button className="ph-btn" onClick={() => setDetail((d) => !d)} style={{ ...secondaryBtn(th), padding: "7px 14px", fontSize: 12.5 }}>
            {detail ? "◂ 자산군으로 보기" : "세부내용 보기 ▸"}
          </button>
        </div>
      ) : (
        <div style={{ marginBottom: 12 }}>
          <Segmented th={th} value={basis} onChange={setBasis} options={[["value", "평가액 기준"], ["cost", "원금 기준"]]} />
        </div>
      )}
      <Donut data={data} th={th} colorMap={cmap} />
    </Panel>
  );
}
