import { redirect } from "next/navigation";

import { ReviewStatus } from "@/components/submit/review-status";
import { getLang } from "@/lib/i18n/server";
import { loadSubmitData } from "@/lib/submit/load";

export const dynamic = "force-dynamic";

// The place where a profile "stands": every state has its own screen, this
// address only sends the owner there (mail links and older links stay valid).
// In review for the first time it is the screen itself (Figma PRF-01a/b).
export default async function ProfileStatusPage({
  params,
}: {
  params: Promise<{ profileId: string }>;
}) {
  const { profileId } = await params;
  const data = await loadSubmitData(
    profileId,
    `/organizer/profiles/${profileId}/status`,
  );
  const view = data.profile;
  const base = `/organizer/profiles/${profileId}`;

  if (view.live) {
    // Changes waiting to be published (LPA-03a); otherwise the home page,
    // where the live profile shows its own card.
    redirect(view.status === "update_ready" ? `${base}/changes` : "/organizer");
  }

  switch (view.status) {
    case "in_review":
      return (
        <ReviewStatus
          lang={await getLang()}
          profileId={profileId}
          data={data}
        />
      );
    // The founder's question has its own screens (Figma RFG-01 to RFG-04).
    case "question":
      redirect(`${base}/question`);
    case "ready":
      redirect(`${base}/preview`);
    default:
      redirect(`${base}/edit`);
  }
}
