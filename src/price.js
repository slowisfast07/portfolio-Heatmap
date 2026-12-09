/* 가격 실험: 방문자마다 월 가격 1개를 무작위로 고정해 보여 주고, 가격별 클릭·이메일 제출률을 비교 */
import { isEN } from "./i18n.js";

export const PRICES = [4900, 9900, 14900];
const USD = { 4900: "$3.99", 9900: "$6.99", 14900: "$9.99" };
const KEY = "ph_price_v1";

export function priceVariant() {
  let p = 0;
  try { p = Number(localStorage.getItem(KEY)) || 0; } catch { /* ignore */ }
  if (!PRICES.includes(p)) {
    p = PRICES[Math.floor(Math.random() * PRICES.length)];
    try { localStorage.setItem(KEY, String(p)); } catch { /* ignore */ }
  }
  try { window.posthog?.register?.({ price_variant: p }); } catch { /* ignore */ }
  return p;
}

/* "월 9,900원" / "$6.99/month" */
export function priceText(p = priceVariant()) {
  return isEN() ? `${USD[p]}/month` : `월 ${p.toLocaleString("ko-KR")}원`;
}
