from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class MarketHistoryPoint(BaseModel):
    date: str
    close: float


class TrendingAsset(BaseModel):
    ticker: str
    name: str
    price: float
    change_pct: float
    volume: int
    dollar_volume: float  # price * volume, the ranking key
    size: float | None  # market cap for a stock, net assets for an ETF
    asset_type: Literal["stock", "etf"]


class TrendingResponse(BaseModel):
    items: list[TrendingAsset]
    stale: bool
    fetched_at: datetime
