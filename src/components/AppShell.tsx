import { ReactNode, useState } from 'react';
import {
  Award,
  Bell,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquarePlus,
  Settings,
  ShieldAlert,
  Swords,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { AppPage, NotificationItem, PublicProfile } from '../types/game';
import { PlayerAvatar } from './PlayerAvatar';

interface AppShellProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  profile: PublicProfile | null;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onLogout: () => void;
  children: ReactNode;
}

export function AppShell({
  currentPage,
  onNavigate,
  profile,
  notifications,
  onMarkAllRead,
  onLogout,
  children,
}: AppShellProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const navItems: { id: AppPage; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'interact', label: 'Interactions', icon: MessageSquarePlus },
    { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
    { id: 'final-boss', label: 'Final Boss', icon: Swords },
    { id: 'mystery-hunt', label: 'Mystery Hunt', icon: Compass },
    { id: 'achievements', label: 'Achievements', icon: Award },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  if (profile?.is_admin) {
    navItems.push({ id: 'admin', label: 'Admin Panel', icon: ShieldAlert });
  }

  const primaryMobileTabs = navItems.slice(0, 4);

  const handleNav = (page: AppPage) => {
    onNavigate(page);
    setMobileMenuOpen(false);
    setNotifOpen(false);
  };

  return (
    <div className="min-h-screen ambient-arena-bg text-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#121225]/95 border-r border-white/10 z-30">
        <div className="h-16 px-5 flex items-center border-b border-white/10">
          <button
            onClick={() => handleNav('dashboard')}
            aria-label="BisCasHer Dashboard"
            className="flex items-center whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="font-display font-bold text-lg tracking-tight bg-gradient-to-r from-[#8B5CF6] via-[#38BDF8] to-[#EC4899] bg-clip-text text-transparent">
              BisCasHer
            </span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#8B5CF6]/15 text-[#F8FAFC] border border-[#8B5CF6]/40'
                    : 'text-[#A1A1AA] hover:text-[#F8FAFC] hover:bg-white/5 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-[#8B5CF6]' : 'text-[#A1A1AA]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'notifications' && unreadCount > 0 && (
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#EC4899]">
                    {unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {profile && (
          <div className="p-4 border-t border-white/10 space-y-3">
            <button
              onClick={() => handleNav('profile')}
              className="w-full flex items-center gap-3 text-left p-2 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
            >
              <PlayerAvatar
                username={profile.username}
                avatarUrl={profile.show_avatar ? profile.avatar_url : null}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#F8FAFC] truncate">{profile.username}</p>
                <p className="text-xs font-mono tabular-nums text-[#38BDF8]">
                  {Number(profile.bci).toLocaleString()} BCI
                </p>
              </div>
            </button>
            <button
              onClick={onLogout}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#A1A1AA] hover:text-[#F8FAFC] hover:bg-white/5 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Log out</span>
            </button>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen pb-16 lg:pb-0">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 h-16 px-4 sm:px-8 flex items-center justify-between gap-4 bg-[#090914]/85 backdrop-blur-md border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 rounded-lg text-[#A1A1AA] hover:text-[#F8FAFC] hover:bg-white/5 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <span className="lg:hidden font-display font-bold text-base tracking-tight bg-gradient-to-r from-[#8B5CF6] via-[#38BDF8] to-[#EC4899] bg-clip-text text-transparent whitespace-nowrap shrink-0">
              BisCasHer
            </span>
            <span className="hidden lg:inline text-sm font-medium text-[#A1A1AA] capitalize">
              {currentPage.replace('-', ' ')}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => handleNav('interact')}
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>Log Interaction</span>
            </button>

            <div className="relative">
              <button
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Open notifications"
                className="relative p-2.5 rounded-lg bg-[#121225] border border-white/10 text-[#F8FAFC] hover:border-[#8B5CF6]/50 transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EC4899] text-[10px] font-mono font-bold text-white flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-[#19192F] border border-white/15 shadow-2xl overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                    <span className="font-display font-semibold text-sm">Notifications</span>
                    <div className="flex items-center gap-3">
                      {unreadCount > 0 && (
                        <button
                          onClick={onMarkAllRead}
                          className="text-xs text-[#38BDF8] hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                      <button
                        onClick={() => handleNav('notifications')}
                        className="text-xs text-[#A1A1AA] hover:text-[#F8FAFC] cursor-pointer"
                      >
                        View all
                      </button>
                    </div>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-white/5">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[#A1A1AA]">
                        No notifications yet. Log your first interaction to get started.
                      </div>
                    ) : (
                      notifications.slice(0, 6).map((n) => (
                        <button
                          key={n.id}
                          onClick={() =>
                            handleNav(
                              n.type === 'INTERACTION_REQUEST' ? 'interact' : 'notifications'
                            )
                          }
                          className={`w-full text-left px-4 py-3 hover:bg-white/5 transition-colors cursor-pointer ${
                            !n.is_read ? 'bg-[#8B5CF6]/5' : ''
                          }`}
                        >
                          <p className="text-xs font-semibold text-[#F8FAFC] truncate">{n.title}</p>
                          <p className="text-xs text-[#A1A1AA] mt-0.5 line-clamp-2">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-x-0 top-16 bottom-16 bg-[#090914]/95 backdrop-blur-md z-30 p-4 overflow-y-auto border-b border-white/10">
            <div className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = currentPage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-[#8B5CF6]/20 text-[#F8FAFC] border border-[#8B5CF6]/40'
                        : 'text-[#A1A1AA] hover:text-[#F8FAFC] hover:bg-white/5'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'notifications' && unreadCount > 0 && (
                      <span className="font-mono text-xs text-[#EC4899]">{unreadCount}</span>
                    )}
                  </button>
                );
              })}
              <button
                onClick={onLogout}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-[#EC4899] hover:bg-white/5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Log out</span>
              </button>
            </div>
          </div>
        )}

        {/* Page Viewport */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {children}
        </main>
      </div>

      {/* Mobile Compact Bottom Tab Bar (under 15% height) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 h-14 bg-[#121225]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-4 z-30"
        aria-label="Mobile navigation"
      >
        {primaryMobileTabs.map((item) => {
          const Icon = item.icon;
          const active = currentPage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNav(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                active ? 'text-[#8B5CF6]' : 'text-[#A1A1AA]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[72px]">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
