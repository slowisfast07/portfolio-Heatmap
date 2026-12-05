/* 투자 근거 자동완성 — 비워 둔 칸에 흐리게 보여 주고 Tab으로 채우는 '시장의 일반적인 근거' 초안.
   매수 권유가 아니라, 사용자가 자기 말로 고쳐 쓰기 위한 출발점이다. */

const KO = {
  NVDA: "AI 데이터센터 GPU를 사실상 독점 + CUDA 소프트웨어 생태계 해자. AI 투자가 늘수록 직접 수혜.",
  AVGO: "빅테크 맞춤형 AI 칩(ASIC)과 네트워크 칩 선두 + VMware 소프트웨어로 안정적인 현금흐름.",
  AMD: "AI GPU 2인자로 엔비디아 대안 수요를 흡수 + 서버 CPU 점유율 상승.",
  MU: "AI 서버에 필요한 고대역폭 메모리(HBM) 수요 급증의 수혜, 메모리 업황 회복.",
  MSFT: "클라우드(Azure)와 오피스에 AI를 붙여 기존 고객에게 더 비싸게 파는 구조.",
  GOOGL: "검색 광고 현금흐름 + 클라우드 성장 + 자체 AI 칩·모델 보유.",
  PLTR: "정부·기업용 데이터 분석 플랫폼에서 AI 도입이 빨라지며 매출 성장 가속.",
  AMZN: "AWS 클라우드의 AI 수요 + 커머스·광고의 이익률 개선.",
  META: "광고 타기팅이 AI로 정교해지며 매출 성장 + 압도적인 사용자 기반.",
  TSLA: "전기차를 넘어 자율주행·로보택시·에너지 저장으로 확장할 소프트웨어 기업.",
  LLY: "비만·당뇨 치료제(GLP-1) 시장 선두, 공급이 수요를 따라가는 동안 고성장.",
  IONQ: "양자컴퓨팅 상용화 초기 선점 기업, 기술이 무르익으면 성장 옵션이 큼.",
  SCHD: "꾸준히 배당을 늘려 온 우량 미국 기업에 분산 투자, 배당 재투자로 장기 복리.",
  "005930": "메모리 반도체 1위 + 파운드리, AI 메모리(HBM) 경쟁력 회복 여부가 핵심.",
  "000660": "AI 서버용 HBM 선두 공급사로 엔비디아 수요의 직접 수혜.",
  "373220": "전기차·에너지저장장치(ESS) 배터리 수요 장기 성장 + 미국 현지 생산.",
  "055550": "안정적인 이자이익과 주주환원 확대(배당·자사주), 저평가 해소 기대.",
  BTC: "공급이 2,100만 개로 고정된 디지털 금, 기관·ETF 자금 유입.",
  ETH: "스마트 계약·스테이블코인·토큰화 자산이 돌아가는 기반 네트워크.",
  GLD: "인플레이션·달러 약세·지정학 위험에 대비하는 안전자산, 중앙은행 매입.",
  SLV: "귀금속 수요에 태양광·전자 등 산업 수요가 더해진 원자재.",
  O: "장기 임대 상업 부동산에서 나오는 꾸준한 월 배당.",
  TLT: "금리가 내려가면 가격이 오르는 장기 국채, 경기 둔화 대비.",
  IEF: "중기 국채로 주식 하락기에 포트폴리오 변동성 완충.",
  IREN: "저렴한 전력과 부지를 확보한 AI 데이터센터 사업자로 전환, 전력 병목의 수혜.",
  NBIS: "GPU 연산을 빌려주는 네오클라우드로 AI 인프라 수요의 직접 수혜.",
  RKLB: "소형 발사체 2위 + 중형 발사체(Neutron)와 위성으로 우주 인프라 확장.",
  CRCL: "스테이블코인 USDC 발행사로 제도화가 진행될수록 결제 인프라 선점.",
  AAPL: "충성도 높은 아이폰 사용자 기반 위에서 서비스 매출이 꾸준히 성장.",
  COIN: "미국 최대 가상자산 거래소로 시장이 커지고 규제가 정비될수록 수혜.",
  NFLX: "세계 최대 구독자 기반 + 광고 요금제와 가격 인상으로 이익 성장.",
};

const EN = {
  NVDA: "Near-monopoly on AI data center GPUs + the CUDA software moat. Benefits directly as AI spending grows.",
  AVGO: "Leader in custom AI chips (ASICs) and networking for big tech + steady cash flow from VMware software.",
  AMD: "No. 2 in AI GPUs, catching demand for an NVIDIA alternative + gaining server CPU share.",
  MU: "Benefits from surging demand for high-bandwidth memory (HBM) in AI servers.",
  MSFT: "Adds AI to Azure and Office and sells it to an existing customer base at higher prices.",
  GOOGL: "Search ad cash flow + growing cloud + its own AI chips and models.",
  PLTR: "AI adoption speeds up its data platform sales to governments and companies.",
  AMZN: "AI demand on AWS + improving margins in retail and ads.",
  META: "AI makes ad targeting sharper on a massive user base.",
  TSLA: "A software company expanding from EVs into self-driving, robotaxis and energy storage.",
  LLY: "Leads obesity and diabetes drugs (GLP-1) while supply catches up with demand.",
  IONQ: "Early mover in quantum computing with a big growth option if the tech matures.",
  SCHD: "Diversified US companies with long dividend growth, compounding through reinvestment.",
  BTC: "Digital gold with a fixed 21M supply and growing institutional/ETF inflows.",
  ETH: "The base network for smart contracts, stablecoins and tokenized assets.",
  GLD: "A hedge against inflation, a weaker dollar and geopolitical risk, with central bank buying.",
  IREN: "Turning cheap power and land into AI data centers as power becomes the bottleneck.",
  AAPL: "Services revenue keeps growing on top of a loyal iPhone user base.",
};

const SECTOR_KO = (h) => `${h.name || h.ticker}: ${h.sector || "해당 산업"}의 장기 성장 수혜 + 경쟁사보다 앞선 위치를 유지할 것.`;
const SECTOR_EN = (h) => `${h.name || h.ticker}: benefits from long-term growth in ${h.sector || "its industry"} and keeps an edge over competitors.`;

export function thesisHint(h, en) {
  const key = String(h.ticker || "").toUpperCase().replace(/\.(KS|KQ)$/, "");
  const d = en ? EN : KO;
  return d[key] || (en ? SECTOR_EN(h) : SECTOR_KO(h));
}
