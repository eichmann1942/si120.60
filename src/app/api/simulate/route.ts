import { NextRequest, NextResponse } from "next/server";

interface Candle {
  date: string;
  close: number;
  ma60: number | null;
  ma120: number | null;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const ticker = searchParams.get("ticker") || "012450.KS";
  const range = searchParams.get("range") || "3y";
  const initialCash = Number(searchParams.get("cash") || 10000000);

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=${range}&interval=1d`;
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      return NextResponse.json({ error: "종목 데이터를 불러오지 못했습니다." }, { status: 400 });
    }

    const json = await res.json();
    const result = json.chart?.result?.[0];
    if (!result) {
      return NextResponse.json({ error: "유효하지 않은 종목 코드입니다." }, { status: 404 });
    }

    const timestamps: number[] = result.timestamp || [];
    const closes: (number | null)[] = result.indicators?.quote?.[0]?.close || [];

    const rawData: { date: string; close: number }[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      if (closes[i] !== null && closes[i] !== undefined) {
        const d = new Date(timestamps[i] * 1000).toISOString().split("T")[0];
        rawData.push({ date: d, close: Number(closes[i]) });
      }
    }

    const candles: Candle[] = rawData.map((item, idx) => {
      const calcSMA = (period: number) => {
        if (idx < period - 1) return null;
        let sum = 0;
        for (let j = 0; j < period; j++) sum += rawData[idx - j].close;
        return sum / period;
      };
      return {
        date: item.date,
        close: item.close,
        ma60: calcSMA(60),
        ma120: calcSMA(120),
      };
    });

    let cash = initialCash;
    let shares = 0;
    let inPosition = false;
    const trades: {
      type: "BUY" | "SELL";
      date: string;
      price: number;
      shares: number;
      balance: number;
    }[] = [];

    for (let i = 1; i < candles.length; i++) {
      const prev = candles[i - 1];
      const curr = candles[i];

      if (prev.ma120 === null || curr.ma120 === null || prev.ma60 === null || curr.ma60 === null) {
        continue;
      }

      if (!inPosition && prev.close >= prev.ma120 && curr.close < curr.ma120) {
        shares = Math.floor(cash / curr.close);
        if (shares > 0) {
          cash -= shares * curr.close;
          inPosition = true;
          trades.push({
            type: "BUY",
            date: curr.date,
            price: Math.round(curr.close),
            shares,
            balance: Math.round(cash + shares * curr.close),
          });
        }
      } else if (inPosition && prev.close >= prev.ma60 && curr.close < curr.ma60) {
        cash += shares * curr.close;
        trades.push({
          type: "SELL",
          date: curr.date,
          price: Math.round(curr.close),
          shares,
          balance: Math.round(cash),
        });
        shares = 0;
        inPosition = false;
      }
    }

    const lastPrice = candles[candles.length - 1]?.close || 0;
    const finalValue = Math.round(cash + shares * lastPrice);
    const returnRate = (((finalValue - initialCash) / initialCash) * 100).toFixed(2);

    return NextResponse.json({
      ticker: result.meta?.symbol || ticker,
      currency: result.meta?.currency || "KRW",
      initialCash,
      finalValue,
      returnRate: Number(returnRate),
      holdingShares: shares,
      candles,
      trades,
    });
  } catch {
    return NextResponse.json({ error: "서버 오류가 발생했습니다." }, { status: 500 });
  }
}
