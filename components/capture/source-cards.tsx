"use client";

import { useState } from "react";

import { Button, buttonClass } from "@/components/ui/button";
import type { CaptureFlyer } from "@/lib/capture/load";
import { t, type Lang } from "@/lib/i18n";

// The material the suggestions come from, beside the result and the steps
// (Figma EVT-00g, 00h, 01d, 02d, 04e: "Dein Flyer" and "Dein Text", 298 px).
// Desktop: a card with the image or the first lines of the text. Mobile: a
// compact banner (Figma 00g2, 01d2 for the text; the flyer banner has no frame
// yet and follows the text banner).

const CARD =
  "border-border bg-card flex flex-col gap-3 rounded-lg border p-4 lg:p-4";

export function FlyerCard({
  lang,
  flyers,
  viewBase,
  openTab = false,
}: {
  lang: Lang;
  flyers: CaptureFlyer[];
  // Where the mobile banner leads (the flyer view, Figma EVT-00k), without the
  // number of the flyer. A text, not a function: this is a client module.
  viewBase: string;
  // "Bild in neuem Tab öffnen" under the image (00g, 00h; not in the steps).
  openTab?: boolean;
}) {
  if (flyers.length === 0) return null;

  return (
    <section className={CARD}>
      <h2 className="text-sm leading-5 font-medium">
        {t(lang, "Z37.side.title.flyer")}
      </h2>
      <ul className="flex flex-col gap-4">
        {flyers.map((flyer, index) => (
          <li key={flyer.assetId} className="flex flex-col gap-2">
            {/* Mobile: thumbnail, name and the way to the view. */}
            <div className="flex items-center gap-3 lg:hidden">
              {flyer.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={flyer.url}
                  alt=""
                  draggable={false}
                  className="size-14 shrink-0 rounded object-cover"
                />
              ) : null}
              <p className="text-muted-foreground min-w-0 flex-1 text-xs leading-4 break-all">
                {flyer.fileName}
              </p>
              <a
                href={`${viewBase}&n=${index + 1}`}
                className={buttonClass("secondary", "shrink-0")}
              >
                {t(lang, "Z39.material.view")}
              </a>
            </div>
            {/* Desktop: the image in the card. */}
            <div className="hidden flex-col gap-2 lg:flex">
              {flyer.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={flyer.url}
                  alt=""
                  draggable={false}
                  className="w-full rounded object-cover"
                />
              ) : null}
              {flyer.fileName ? (
                <p className="text-muted-foreground text-xs leading-4 break-all">
                  {flyer.fileName}
                </p>
              ) : null}
              {openTab && flyer.url ? (
                <a
                  href={flyer.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClass("secondary", "w-full")}
                >
                  {t(lang, "Z37.side.openTab")}
                </a>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function TextCard({ lang, text }: { lang: Lang; text: string }) {
  const [open, setOpen] = useState(false);

  return (
    <section className={`${CARD} lg:gap-3`}>
      <div className="flex items-center gap-3 lg:flex-col lg:items-stretch">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="text-sm leading-5 font-medium">
            {t(lang, "Z37.side.title.text")}
          </h2>
          <p
            className={`text-muted-foreground text-xs leading-4 break-words whitespace-pre-line ${open ? "max-h-64 overflow-y-auto" : "line-clamp-2 lg:line-clamp-5"}`}
          >
            {text}
          </p>
        </div>
        <Button
          variant="secondary"
          className="shrink-0 lg:w-full"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {t(lang, open ? "Z37.side.showLess" : "Z37.side.showAll")}
        </Button>
      </div>
    </section>
  );
}

// The column beside the result and the steps: the flyers and, when there is
// one, the text, one card below the other.
export function SourceColumn({
  lang,
  flyers,
  text,
  viewBase,
  openTab,
}: {
  lang: Lang;
  flyers: CaptureFlyer[];
  text: string | null;
  viewBase: string;
  openTab?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <FlyerCard
        lang={lang}
        flyers={flyers}
        viewBase={viewBase}
        openTab={openTab}
      />
      {text ? <TextCard lang={lang} text={text} /> : null}
    </div>
  );
}
