import { Bell, CheckCheck } from 'lucide-react';
import { AppPage, NotificationItem } from '../types/game';

interface NotificationsPageProps {
  notifications: NotificationItem[];
  onMarkAllRead: () => Promise<void>;
  onNavigate: (page: AppPage) => void;
}

export function NotificationsPage({
  notifications,
  onMarkAllRead,
  onNavigate,
}: NotificationsPageProps) {
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#38BDF8]">Live Activity Feed</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
            NOTIFICATIONS
          </h1>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#121225] hover:bg-white/10 border border-white/15 text-xs font-semibold text-[#F8FAFC] self-start cursor-pointer"
          >
            <CheckCheck className="w-4 h-4 text-[#38BDF8]" />
            <span>Mark all as read ({unreadCount})</span>
          </button>
        )}
      </div>

      <div className="surface-card rounded-2xl overflow-hidden">
        {notifications.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Bell className="w-6 h-6 text-[#A1A1AA] mx-auto" />
            <p className="text-sm text-[#A1A1AA]">You have no notifications yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-white/8">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  !n.is_read ? 'bg-[#8B5CF6]/5' : ''
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono text-[#8B5CF6]">
                      {n.type.replace(/_/g, ' ')}
                    </span>
                    <span className="text-[#A1A1AA]">·</span>
                    <span className="text-[#A1A1AA]">
                      {new Date(n.created_at).toLocaleString()}
                    </span>
                  </div>
                  <h2 className="font-display font-semibold text-base text-[#F8FAFC]">{n.title}</h2>
                  <p className="text-sm text-[#A1A1AA]">{n.message}</p>
                </div>

                {n.type === 'INTERACTION_REQUEST' && (
                  <button
                    onClick={() => onNavigate('interact')}
                    className="px-4 py-2 rounded-lg bg-[#8B5CF6] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Respond Now
                  </button>
                )}
                {n.type === 'MYSTERY_ENCOUNTER_REQUEST' && (
                  <button
                    onClick={() => onNavigate('mystery-hunt')}
                    className="px-4 py-2 rounded-lg bg-[#EC4899] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Review Encounter
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
