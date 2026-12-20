// Per-ticker price history (issue #23). Mirrors backend/app/schemas/market.py,
// snake_case on the wire. Reached through the catch-all proxy
// (api/proxy/[...path]/route.ts), which adds the X-API-Key server-side.
import { request } from "@/lib/api/api-client";

// Canonical range vocabulary — the single source of truth for both
// /market/[ticker] and /portfolio's charts. Replaces mock-market.ts's old
// 8-value DateRange (1Y/10Y, no ALL) and /portfolio's own local 7-value one.
export type DateRange = "1D" | "1W" | "1M" | "3M" | "6M" | "YTD" | "ALL";
export const DATE_RANGES: DateRange[] = ["1D", "1W", "1M", "3M", "6M", "YTD", "ALL"];

export type NativeCurrency = "USD" | "CAD";

// date is an ISO datetime for 1D/1W (intraday), a plain YYYY-MM-DD otherwise.
export interface MarketHistoryPoint {
  date: string;
  close: number;
}

export function getMarketHistory(ticker: string, range: DateRange, nativeCurrency?: NativeCurrency) {
  const params = new URLSearchParams({ range });
  if (nativeCurrency) params.set("native_currency", nativeCurrency);
  return request<MarketHistoryPoint[]>(`/api/proxy/market/${encodeURIComponent(ticker)}/history?${params}`);
}

// Popular Assets (issue #30): one blended stock + ETF list, ranked by dollar volume.
export type TrendingAssetType = "stock" | "etf";

export interface TrendingAsset {
  ticker: string;
  name: string;
  price: number; // USD
  change_pct: number; // 1.23 means +1.23%
  volume: number; // shares
  dollar_volume: number; // price * volume, the ranking key
  size: number | null; // market cap for a stock, net assets (AUM) for an ETF
  asset_type: TrendingAssetType;
}

export interface TrendingResponse {
  items: TrendingAsset[];
  stale: boolean; // true when Yahoo failed and this is the last good list
  fetched_at: string; // ISO datetime of the fetch this list came from
}

export const TRENDING_KEY = "/api/proxy/market/trending";

export function getTrending() {
  return request<TrendingResponse>(TRENDING_KEY);
}
