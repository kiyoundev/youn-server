"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import { Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Carousel, CarouselContent, CarouselItem, CarouselPrevious, CarouselNext, type CarouselApi } from "@/components/ui/carousel";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/loading-screen";
import { Separator } from "@/components/ui/separator";
import { TickerLogo } from "@/components/ui/ticker-logo";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TRENDING_KEY, getTrending, type TrendingAsset } from "@/lib/api/market";
import { fmtCompact, fmtPrice } from "@/lib/format";
import { POLL_INTERVAL_MS } from "@/lib/polling";
import { cn } from "@/lib/utils";

// The time alone for today's data, with the date once it is older: the backend
// can serve the same list for days if Yahoo keeps failing.
function fmtFetchedAt(iso: string) {
  const at = new Date(iso);
  const time = at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return at.toDateString() === new Date().toDateString() ? time : `${at.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${time}`;
}

// staleNote is null while the data is fresh. The whole list goes stale at once,
// so every card gets the same note.
function AssetCard({ asset, staleNote }: { asset: TrendingAsset; staleNote: string | null }) {
  // The API sends the day's change as a percentage only (1.23 = +1.23%).
  const changePercent = asset.change_pct;
  const changeAmount = asset.price - asset.price / (1 + changePercent / 100);
  const isChangeUp = changePercent > 0;
  const changeColor = isChangeUp ? "var(--status-success)" : "var(--status-error)";
  const hasSize = asset.size !== null && asset.size > 0;

  return (
    <Card className={cn("p-3 bg-muted/50 ring-inset border border-transparent", staleNote && "border-dashed border-muted-foreground/60 ring-0")}>
      <div className="flex items-stretch gap-2">
        <TickerLogo symbol={asset.ticker} currency="USD" className="h-[50px] w-[50px] text-[12px]" />
        {/* Each line is as tall as its text, so these gaps are the whole space between lines. */}
        <div className="flex min-w-0 flex-col flex-1 gap-1 p-1">
          <div className="mb-1 flex h-3.5 items-center gap-2">
            <Label className="h-3.5 items-center text-[14px] font-normal">
              {asset.ticker}
            </Label>
            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
              {asset.asset_type === "etf" ? "ETF" : "Stock"}
            </Badge>
            {staleNote && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button type="button" aria-label={staleNote} className="shrink-0 text-muted-foreground">
                      <Info className="size-3.5" />
                    </button>
                  }
                />
                <TooltipContent>{staleNote}</TooltipContent>
              </Tooltip>
            )}
          </div>
          {/* leading-4: truncate clips descenders at the Label's own tight line height. */}
          <Label className="h-3 min-w-0 items-center text-[12px] font-normal text-brand-500" title={asset.name}>
            <span className="truncate leading-4">{asset.name}</span>
          </Label>
          <div className="flex h-3 items-stretch gap-1.5">
            {hasSize && (
              <Label className="items-center whitespace-nowrap text-[12px] font-normal text-brand-500">
                {fmtCompact(asset.size as number)} {asset.asset_type === "etf" ? "AUM" : "Cap"}
              </Label>
            )}
            {hasSize && asset.volume > 0 && <Separator orientation="vertical" />}
            {asset.volume > 0 && (
              <Label className="items-center whitespace-nowrap text-[12px] font-normal text-brand-500">Vol {fmtCompact(asset.volume)}</Label>
            )}
          </div>
        </div>
        <div className="flex flex-col justify-center gap-1">
          <Label className="h-3.5 items-center whitespace-nowrap text-[14px] font-normal">
            {fmtPrice(asset.price, "USD")}
          </Label>
          <Label className="h-3 items-center whitespace-nowrap text-[12px] font-normal" style={{ color: changeColor }}>
            {isChangeUp ? "+" : ""}
            {changePercent.toFixed(2)}% ({isChangeUp ? "+" : ""}
            {changeAmount.toFixed(2)})
          </Label>
        </div>
      </div>
      <Button variant="outline" className="border-0" render={<Link href={`/market/${encodeURIComponent(asset.ticker)}`} />}>
        View Details
      </Button>
    </Card>
  );
}

export function PopularAssetsTile() {
  const { data, error } = useSWR(TRENDING_KEY, getTrending, { refreshInterval: POLL_INTERVAL_MS });

  const [api, setApi] = useState<CarouselApi>();
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  // Tracks the carousel's own prev/next state to decide which edges fade.
  // reInit also fires when the cards arrive after the first fetch.
  useEffect(() => {
    if (!api) return;
    const onSelect = () => {
      setCanScrollPrev(api.canScrollPrev());
      setCanScrollNext(api.canScrollNext());
    };
    onSelect();
    api.on("select", onSelect);
    api.on("reInit", onSelect);
    return () => {
      api.off("select", onSelect);
      api.off("reInit", onSelect);
    };
  }, [api]);

  // Two ways to be stale: the backend couldn't reach Yahoo (data.stale), or the
  // browser couldn't reach the backend and SWR kept the old list (error).
  const staleNote =
    data && (data.stale || error)
      ? `Couldn't refresh. Showing data from ${fmtFetchedAt(data.fetched_at)}.`
      : null;

  const message = !data ? (error ? "Couldn't load popular assets." : null) : data.items.length === 0 ? "No popular assets right now." : null;
  const fade = `linear-gradient(to right, ${canScrollPrev ? "transparent, black 32px" : "black"}, ${
    canScrollNext ? "black calc(100% - 32px), transparent" : "black"
  })`;

  return (
    <Carousel opts={{ align: "start" }} setApi={setApi} className="w-full">
      <div className="flex items-center justify-between">
        <Label className="text-lg font-medium">Popular Assets</Label>
        <div className="flex gap-2">
          <CarouselPrevious className="static rounded-lg" />
          <CarouselNext className="static rounded-lg" />
        </div>
      </div>
      {!data && !error ? (
        <div className="flex items-center justify-center p-8">
          <Spinner className="size-5 text-muted-foreground" />
        </div>
      ) : message ? (
        <div className="flex items-center justify-center p-8">
          <Label className="text-[14px] font-normal">{message}</Label>
        </div>
      ) : (
        <div style={{ maskImage: fade, WebkitMaskImage: fade }}>
          <CarouselContent className="-ml-4 mt-2">
            {data?.items.map((asset) => (
              <CarouselItem key={asset.ticker} className="basis-[350px]">
                <AssetCard asset={asset} staleNote={staleNote} />
              </CarouselItem>
            ))}
          </CarouselContent>
        </div>
      )}
    </Carousel>
  );
}
