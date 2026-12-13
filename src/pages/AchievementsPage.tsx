import { Award, Crown, Eye, Handshake, Lock, Swords, TrendingUp, Users, Zap } from 'lucide-react';
import { AchievementItem } from '../types/game';

interface AchievementsPageProps {
  achievements: AchievementItem[];
}

const iconMap: Record<string, typeof Award> = {
  Handshake,
  Users,
  Swords,
  TrendingUp,
  Zap,
  Eye,
  Crown,
  Award,
};

export function AchievementsPage({ achievements }: AchievementsPageProps) {
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#FACC15]">Badge Collection</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
            ACHIEVEMENTS
          </h1>
        </div>
        <p className="font-mono tabular-nums text-sm text-[#A1A1AA]">
          <span className="text-[#F8FAFC] font-bold">{unlockedCount}</span> / {achievements.length}{' '}
          unlocked
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {achievements.map((ach) => {
          const Icon = iconMap[ach.icon_name] || Award;
          const pct = Math.min(100, Math.round((ach.progress / Math.max(1, ach.target_count)) * 100));
          const rarityColor =
            ach.rarity === 'LEGENDARY'
              ? 'text-[#FACC15]'
              : ach.rarity === 'EPIC'
              ? 'text-[#EC4899]'
              : ach.rarity === 'RARE'
              ? 'text-[#38BDF8]'
              : 'text-[#8B5CF6]';

          return (
            <div
              key={ach.id}
              className={`surface-card rounded-2xl p-6 flex flex-col justify-between gap-5 transition-colors ${
                ach.unlocked ? 'border-[#8B5CF6]/45' : 'opacity-80'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center border ${
                    ach.unlocked
                      ? 'bg-[#8B5CF6]/15 border-[#8B5CF6]/50 text-[#FACC15]'
                      : 'bg-[#121225] border-white/10 text-[#A1A1AA]'
                  }`}
                >
                  {ach.unlocked ? <Icon className="w-6 h-6" /> : <Lock className="w-5 h-5" />}
                </div>
                <span className={`font-mono text-xs font-semibold ${rarityColor}`}>
                  {ach.rarity}
                </span>
              </div>

              <div className="space-y-1.5">
                <h2 className="font-display text-lg font-bold text-[#F8FAFC]">{ach.title}</h2>
                <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
                  {ach.description}
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className={ach.unlocked ? 'text-[#38BDF8]' : 'text-[#A1A1AA]'}>
                    {ach.unlocked ? 'Unlocked' : 'Locked'}
                  </span>
                  <span className="text-[#A1A1AA]">
                    {ach.progress} / {ach.target_count}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#121225] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      ach.unlocked
                        ? 'bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8]'
                        : 'bg-white/20'
                    }`}
                    style={{ width: `${ach.unlocked ? 100 : pct}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
