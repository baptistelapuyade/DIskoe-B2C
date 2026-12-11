import { notFound } from "next/navigation";

import { SourceColumn } from "@/components/capture/source-cards";
import { QuestionNotice } from "@/components/question/question-notice";
import { EventStepScreen } from "@/components/event/step-screen";
import { loadCaptureRunForEvent } from "@/lib/capture/load";
import {
  groupViews,
  pendingSuggestions,
  stepSuggestions,
} from "@/lib/capture/step-suggest";
import {
  EVENT_STEPS,
  type EventStep,
  type StepInput,
} from "@/lib/domain/event-steps";
import { createClient } from "@/lib/supabase/server";
import { getLang } from "@/lib/i18n/server";
import { loadOwnerEventView } from "@/lib/event/load";
import { initialPriceCurrency } from "@/lib/event/values";
import { redirectLiveEvent } from "@/lib/event/live-edit";
import { loadOpenQuestionView } from "@/lib/submit/open-question";

export const dynamic = "force-dynamic";

// The six steps of the first event (Figma EVT-01 to EVT-06, EVT-09 to
// EVT-09c): basics, date and time, place, price and access, event image,
// atmosphere.
const BACK: Record<Exclude<EventStep, "basics">, EventStep> = {
  time: "basics",
  place: "time",
  price: "place",
  image: "price",
  atmosphere: "image",
};

export default async function EditEventStepPage({
  params,
}: {
  params: Promise<{ eventId: string; step: string }>;
}) {
  const { eventId, step } = await params;

  if (!(EVENT_STEPS as readonly string[]).includes(step)) {
    notFound();
  }

  const current = step as EventStep;
  const base = `/organizer/events/${eventId}`;
  const lang = await getLang();
  const view = await loadOwnerEventView(eventId, `${base}/edit/${current}`);
  redirectLiveEvent(view.event, eventId);
  const { form } = view;

  // An event made from a reading goes on checking its suggestions in the steps
  // "date and time", "place" and "price and access" (Figma EVT-02d, 03d, 04e). A suggestion
  // is offered for a group of fields only while the draft holds nothing of it
  // yet; once the group is saved it is the organizer's.
  const run =
    current === "time" ||
    current === "place" ||
    current === "price" ||
    current === "image"
      ? await loadCaptureRunForEvent(await createClient(), eventId)
      : null;
  const suggested: StepInput = {};
  let capture: React.ComponentProps<typeof EventStepScreen>["capture"];

  if (
    run &&
    (current === "time" || current === "place" || current === "price")
  ) {
    const entries = run.result
      ? pendingSuggestions(stepSuggestions(lang, current, run.result), form)
      : [];

    for (const entry of entries) {
      Object.assign(suggested, entry.input);
    }

    const here = `${base}/edit/${current}`;
    const hasSide = run.flyers.length > 0 || run.sourceText !== null;

    capture = {
      runId: run.id,
      variant: run.variant,
      side: hasSide ? (
        <SourceColumn
          lang={lang}
          flyers={run.flyers}
          text={run.sourceText}
          viewBase={`${base}/flyer?back=${encodeURIComponent(here)}`}
        />
      ) : null,
      groups: groupViews(lang, entries),
    };
  }
  const asked = await loadOpenQuestionView(
    lang,
    view.event.organizerId,
    `${base}/edit/${current}`,
  );

  return (
    <EventStepScreen
      lang={lang}
      step={current}
      eventId={eventId}
      notice={asked ? <QuestionNotice question={asked} /> : null}
      profileId={view.event.organizerId}
      capture={capture}
      backHref={
        current === "basics" ? "/organizer" : `${base}/edit/${BACK[current]}`
      }
      image={
        view.image
          ? { url: view.image.signedUrl, fileName: view.image.fileName }
          : null
      }
      // The flyers of the reading are offered as the event image while the
      // draft has none (Figma EVT-05g).
      flyers={current === "image" && !view.image ? (run?.flyers ?? []) : []}
      initial={{
        title: form.title,
        format: form.format,
        description: form.description,
        startDate: form.startDate,
        startTime: form.startTime,
        endDate: form.endDate,
        endTime: form.endTime,
        endUnknown: form.endUnknown,
        placeName: form.placeName,
        addressLine: form.addressLine,
        postalCode: form.postalCode,
        city: form.city,
        priceModel: form.priceModel,
        priceAmount: form.priceAmount,
        priceAmountMax: form.priceAmountMax,
        priceFees: form.priceFees,
        // The stored currency is the database default until the price is
        // checked: an event made from a reading starts without one (UX-01).
        // The manual way shows the stored currency, euros by default.
        priceCurrency: initialPriceCurrency({
          fromReading: capture !== undefined && current === "price",
          priceModel: form.priceModel,
          stored: form.priceCurrency,
        }),
        accessKinds: form.accessKinds,
        onlineTicketUrl: form.onlineTicketUrl,
        onlineRegistrationUrl: form.onlineRegistrationUrl,
        onlineTicketAvailability: form.onlineTicketAvailability,
        altText: view.image?.altText ?? "",
        atmosphereTags: form.atmosphereTags,
        atmosphereDescription: form.atmosphereDescription,
        // What the reading suggested for the groups still to be checked.
        ...suggested,
      }}
    />
  );
}
