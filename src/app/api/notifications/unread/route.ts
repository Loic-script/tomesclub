import { countUnreadForMember } from "@/lib/coach-chat";
import { countGroupUnread } from "@/lib/group-chat";
import { countUnread, countUnreadByTab } from "@/lib/notifications";
import { getCurrentUser } from "@/lib/session";
import { getWallet } from "@/lib/tickets";

// GET /api/notifications/unread → { unread: 3, tabs: { home, calls, rooms, events, messages } }
// Les pastilles de la barre du bas (Alerts = le total ; Messages = le groupe + le coach, pas lus).
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ unread: 0, tabs: null }, { status: 401 });
  const [unread, tabs, group, coach, wallet] = await Promise.all([
    countUnread(user.id),
    countUnreadByTab(user.id),
    countGroupUnread({ userId: user.id }),
    countUnreadForMember(user.id),
    getWallet(user.id),
  ]);
  // tickets : le solde du membre (les deux sortes de tickets ensemble), affiché dans la navigation
  return Response.json({ unread, tabs: { ...tabs, messages: group + coach }, tickets: wallet?.total ?? null });
}
