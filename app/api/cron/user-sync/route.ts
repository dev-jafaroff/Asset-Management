import { isScheduledRequest, syncOutcomeResponse } from "@/lib/sync/sync-run";
import { syncUsers } from "@/lib/users/user-sync";

// Called by whatever runs the schedule (the scheduler of compose.prod.yaml, or any cron):
// curl -X POST -H "Authorization: Bearer $CRON_SECRET" <app>/api/cron/user-sync
export async function POST(request: Request) {
  if (!isScheduledRequest(request)) {
    return new Response("Unauthorized.", { status: 401 });
  }
  return syncOutcomeResponse(await syncUsers());
}
