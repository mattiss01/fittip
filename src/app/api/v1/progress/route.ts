import { toCompletionView } from "@/app/home/progress/completion-view";
import {
  accountMonth,
  monthOf,
  monthWindow,
  readRequestedMonth,
} from "@/app/home/progress/month";
import { isoDateInTimezone } from "@/lib/date/local-date";
import { createCompletionLog } from "@/server/repositories/completion-log-repository";
import { createProfileRepository } from "@/server/repositories/profile-repository";
import { forAppUser } from "../respond";

/**
 * One month of the training record, or the current one. Only logs are read:
 * looking at history never writes plan sessions.
 */
export async function GET(request: Request) {
  const requested = readRequestedMonth(
    new URL(request.url).searchParams.get("month") ?? undefined,
  );
  return await forAppUser(request, async () => {
    const profile = await (await createProfileRepository()).getCurrentProfile();
    const timezoneName = profile?.timezoneName ?? null;
    if (timezoneName === null) return Response.json({ timezoneName });
    const today = isoDateInTimezone(new Date(), timezoneName);
    const month = requested ?? monthOf(today);
    const { startDate, endDate } = monthWindow(month);
    const log = await createCompletionLog();
    const [completions, sportUse] = await Promise.all([
      log.list(startDate, endDate),
      log.sportUse(),
    ]);
    return Response.json({
      timezoneName,
      today,
      month,
      accountMonth: accountMonth(profile?.createdAt ?? null, timezoneName),
      /** Every sport ever logged, most logged first. */
      sports: sportUse.map(({ sport }) => sport),
      entries: completions.map(toCompletionView),
    });
  });
}
