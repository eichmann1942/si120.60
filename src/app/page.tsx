"use client";

import { useState, useEffect } from "react";

interface Candle {
  date: string;
  close: number;
  ma60: number | null;
  ma120: number | null;
}

interface Trade {
  type: "BUY" | "SELL";
  date: string;
  price: number;
  shares: number;
  balance: number;
}

export default function SimulatorPage() {
  const [ticker, setTicker] = useState("012450.KS");
  const [range, setRange] = useState("3y");
  const [cash, setCash] = useState(10000000);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const presets = [
    { name: "한화에어로스페이스", code: "012450.KS" },
    { name: "현대로템", code: "064350.KS" },
    { name: "LIG넥스원", code: "079550.KS" },
    { name: "삼성전자", code: "005930.KS" },
    { name: "엔비디아 (NVDA)", code: "NVDA" },
  ];

  const runSimulation = async (targetTicker = ticker) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/simulate?ticker=${encodeURIComponent(targetTicker)}&range=${range}&cash=${cash}`
      );
      const json = await res.json();
      setData(json);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSimulation();
  }, []);

  const renderChart = (candles: Candle[], trades: Trade[]) => {
    if (!candles || candles.length === 0) return null;
    const width = 900;
    const height = 340;
    const pad = 30;

    const prices = candles.flatMap((c) =>
      [c.close, c.ma60, c.ma120].filter((v): v is number => v !== null)
    );
    const minP = Math.min(...prices) * 0.97;
    const maxP = Math.max(...prices) * 1.03;

    const getX = (idx: number) => pad + (idx / (candles.length - 1)) * (width - pad * 2);
    const getY = (val: number) =>
      height - pad - ((val - minP) / (maxP - minP)) * (height - pad * 2);

    const makePath = (getter: (c: Candle) => number | null) => {
      let d = "";
      candles.forEach((c, i) => {
        const val = getter(c);
        if (val === null) return;
        const cmd = d === "" ? "M" : "L";
        d += `${cmd} ${getX(i).toFixed(1)} ${getY(val).toFixed(1)} `;
      });
      return d;
    };

    const dateIndexMap = new Map(candles.map((c, i) => [c.date, i]));

    return (
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto bg-slate-950 rounded-xl border border-slate-800">
        <path d={makePath((c) => c.close)} fill="none" stroke="#94a3b8" strokeWidth="1.5" />
        <path d={makePath((c) => c.ma60)} fill="none" stroke="#10b981" strokeWidth="2" />
        <path d={makePath((c) => c.ma120)} fill="none" stroke="#f59e0b" strokeWidth="2" />

        {trades.map((t, idx) => {
          const cIdx = dateIndexMap.get(t.date);
          if (cIdx === undefined) return null;
          const x = getX(cIdx);
          const y = getY(candles[cIdx].close);
          const isBuy = t.type === "BUY";
          return (
            <g key={idx}>
              <circle cx={x} cy={y} r="5" fill={isBuy ? "#3b82f6" : "#ef4444"} />
              <text
                x={x}
                y={isBuy ? y + 16 : y - 10}
                fill={isBuy ? "#60a5fa" : "#f87171"}
                fontSize="11"
                fontWeight="bold"
                textAnchor="middle"
              >
                {isBuy ? "매수" : "매도"}
              </text>
            </g>
          );
        })}
      </svg>
    );
  };

  return (
    <main className="min-h-screen bg-slate-900 text-slate-100 p-6 md:p-10">
      <div className="max-w-5xl mx-auto space-y-6">
        <header>
          <h1 className="text-2xl md:text-3xl font-bold text-white">
            이동평균선 백테스팅 시뮬레이터
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            전략 규칙: <span className="text-amber-400 font-semibold">120일선 하향 돌파 시 매수</span> /{" "}
            <span className="text-emerald-400 font-semibold">60일선 하향 돌파 시 매도</span>
          </p>
        </header>

        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p.code}
              onClick={() => {
                setTicker(p.code);
                runSimulation(p.code);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                ticker === p.code
                  ? "bg-blue-600 border-blue-500 text-white"
                  : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-800/70 p-4 rounded-xl border border-slate-700">
          <div>
            <label className="text-xs text-slate-400 block mb-1">종목 코드 (Yahoo 기준)</label>
            <input
              value={ticker}
              onChange={(e) => setTicker(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm"
              placeholder="예: 012450.KS"
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">백테스팅 기간</label>
            <select
              value={range}
              onChange={(e) => setRange(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm"
            >
              <option value="1y">최근 1년</option>
              <option value="2y">최근 2년</option>
              <option value="3y">최근 3년</option>
              <option value="5y">최근 5년</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">초기 투자금</label>
            <input
              type="number"
              value={cash}
              onChange={(e) => setCash(Number(e.target.value))}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-end">
            <button
              onClick={() => runSimulation()}
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold py-2 rounded-lg text-sm transition"
            >
              {loading ? "계산 중..." : "시뮬레이션 실행"}
            </button>
          </div>
        </div>

        {data?.error ? (
          <div className="p-4 bg-red-950/60 border border-red-800 rounded-xl text-red-300 text-sm">
            {data.error}
          </div>
        ) : (
          data && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
                  <div className="text-xs text-slate-400">최종 평가 자산</div>
                  <div className="text-2xl font-bold mt-1">
                    {data.finalValue.toLocaleString()} {data.currency}
                  </div>
                </div>
                <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
                  <div className="text-xs text-slate-400">누적 수익률</div>
                  <div
                    className={`text-2xl font-bold mt-1 ${
                      data.returnRate >= 0 ? "text-emerald-400" : "text-red-400"
                    }`}
                  >
                    {data.returnRate >= 0 ? `+${data.returnRate}%` : `${data.returnRate}%`}
                  </div>
                </div>
                <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
                  <div className="text-xs text-slate-400">총 매매 횟수 / 현재 보유</div>
                  <div className="text-2xl font-bold mt-1">
                    {data.trades.length}회{" "}
                    <span className="text-sm font-normal text-slate-400">
                      ({data.holdingShares > 0 ? `${data.holdingShares}주 보유중` : "현금 보유"})
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex gap-4 text-xs text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-slate-400 inline-block" /> 종가
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-emerald-500 inline-block" /> 60일선 (하향돌파 매도)
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-amber-500 inline-block" /> 120일선 (하향돌파 매수)
                  </span>
                </div>
                {renderChart(data.candles, data.trades)}
              </div>

              <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-700 font-semibold text-sm">
                  매매 체결 내역 ({data.trades.length}건)
                </div>
                <div className="max-h-60 overflow-y-auto divide-y divide-slate-700/60 text-sm">
                  {data.trades.length === 0 ? (
                    <div className="p-4 text-slate-400">해당 기간에 조건을 만족한 매매가 없습니다.</div>
                  ) : (
                    data.trades.map((t: Trade, idx: number) => (
                      <div key={idx} className="px-4 py-2.5 flex justify-between items-center">
                        <div className="flex items-center gap-3">
                          <span
                            className={`px-2 py-0.5 rounded text-xs font-bold ${
                              t.type === "BUY"
                                ? "bg-blue-500/20 text-blue-400"
                                : "bg-red-500/20 text-red-400"
                            }`}
                          >
                            {t.type === "BUY" ? "매수" : "매도"}
                          </span>
                          <span className="text-slate-300">{t.date}</span>
                        </div>
                        <div className="text-right">
                          <span className="font-medium">{t.price.toLocaleString()}</span>
                          <span className="text-slate-400 text-xs ml-2">({t.shares}주)</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )
        )}
      </div>
    </main>
  );
}
