import { loadOwnerEvents } from "@/lib/event/load";
import { loadOwnerProfileView } from "@/lib/profile/load";

// The progress bar and the wording of the start belong to the first event of a
// profile that is not live yet. Later events (EVT-00a2) have neither.
export async function isFirstEvent(
  profileId: string,
  currentPath: string,
): Promise<boolean> {
  const events = await loadOwnerEvents([profileId]);

  if (events.length > 0) return false;

  const view = await loadOwnerProfileView(profileId, currentPath);
  return !view.live;
}
