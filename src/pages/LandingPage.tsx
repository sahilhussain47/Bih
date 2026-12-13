import { ArrowRight, Crown, ShieldCheck, Sparkles, Swords, Trophy, UserPlus } from 'lucide-react';
import { AppPage, FirebaseHealth, LeaderboardEntry } from '../types/game';
import { ConfigNoticeBanner } from '../components/ConfigNoticeBanner';
import { PlayerAvatar } from '../components/PlayerAvatar';

interface LandingPageProps {
  onNavigate: (page: AppPage, authMode?: 'signup' | 'login') => void;
  leaderboard: LeaderboardEntry[];
  stats: { totalPlayers: number; totalVerifiedInteractions: number };
  health: FirebaseHealth | null;
}

const howItWorksSteps = [
  {
    num: '01.',
    title: 'Create your account',
    description: 'Claim a unique campus handle, verify your college, and customize your public privacy controls.',
    icon: UserPlus,
  },
  {
    num: '02.',
    title: 'Choose your Final Boss',
    description: 'Lock in one campus rival as your high-stakes target worth +100 BC on your first verified meetup.',
    icon: Swords,
  },
  {
    num: '03.',
    title: 'Interact with registered students',
    description: 'Start real conversations across libraries, quads, and cafés—then search their handle in the Interaction Centre.',
    icon: Sparkles,
  },
  {
    num: '04.',
    title: 'Get your interactions verified',
    description: 'No one-sided farming: your partner receives an instant confirmation prompt and verifies it happened.',
    icon: ShieldCheck,
  },
  {
    num: '05.',
    title: 'Earn BC points',
    description: 'Receive +10 BC for normal interactions, +100 BC for your Final Boss, and bonus rewards for the Mystery Hunt.',
    icon: Crown,
  },
  {
    num: '06.',
    title: 'Climb the leaderboard',
    description: 'Your BisCashing Index (BCI) updates automatically on the global, weekly, and monthly campus rankings.',
    icon: Trophy,
  },
];

export function LandingPage({ onNavigate, leaderboard, stats, health }: LandingPageProps) {
  const previewRows = leaderboard.slice(0, 6);

  return (
    <div className="min-h-screen ambient-arena-bg text-[#F8FAFC]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#090914]/85 backdrop-blur-md border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            aria-label="BisCasHer Home"
            className="flex items-center whitespace-nowrap shrink-0"
          >
            <span className="font-display font-bold text-lg tracking-tight bg-gradient-to-r from-[#8B5CF6] via-[#38BDF8] to-[#EC4899] bg-clip-text text-transparent">
              BisCasHer
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#A1A1AA]">
            <a href="#how-it-works" className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#leaderboard-preview" className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0">
              Leaderboard
            </a>
            <a href="#mystery-legend" className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0">
              The Legend
            </a>
            <button
              onClick={() => onNavigate('auth', 'login')}
              className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Login
            </button>
          </nav>

          <div className="shrink-0">
            <button
              onClick={() => onNavigate('auth', 'signup')}
              className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Join the Game
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="max-w-6xl mx-auto px-4 sm:px-8 py-10 sm:py-16 space-y-20">
        {/* Optional honest configuration banner when Supabase keys are absent */}
        {health && !health.configured && <ConfigNoticeBanner health={health} />}

        {/* Hero Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-2 space-y-8">
            <div className="space-y-5">
              <div className="space-y-1">
                <span className="font-display font-bold text-2xl sm:text-3xl tracking-tight bg-gradient-to-r from-[#8B5CF6] via-[#38BDF8] to-[#EC4899] bg-clip-text text-transparent">
                  BisCasHer
                </span>
                <p className="text-xs font-mono tracking-widest uppercase text-[#38BDF8]">
                  Your Campus. Your Game. Your BCI.
                </p>
              </div>
              <h1
                className="font-display font-bold tracking-tight text-[#F8FAFC] leading-[1.08]"
                style={{ fontSize: 'clamp(1.85rem, 3.4vw, 2.75rem)', textWrap: 'balance' }}
              >
                Earn real campus reputation with every verified conversation.
              </h1>
              <p className="text-base sm:text-lg text-[#A1A1AA] max-w-xl leading-relaxed">
                Turn every real-world conversation on campus into verified BisCashing Index points.
                Challenge your Final Boss, unlock rare badges, and track down the player with infinite score.
              </p>
            </div>

            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  onClick={() => onNavigate('auth', 'signup')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] text-white transition-transform active:scale-[0.99] whitespace-nowrap cursor-pointer"
                >
                  <span>JOIN THE GAME</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onNavigate('auth', 'login')}
                  className="inline-flex items-center px-6 py-3 rounded-xl text-sm font-semibold bg-[#19192F] hover:bg-[#232342] border border-white/15 text-[#F8FAFC] transition-colors whitespace-nowrap cursor-pointer"
                >
                  LOGIN
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-2 text-xs sm:text-sm text-[#A1A1AA]">
                <div>
                  <span className="font-mono tabular-nums font-semibold text-[#F8FAFC]">
                    {stats.totalPlayers.toLocaleString()}
                  </span>{' '}
                  registered players
                </div>
                <span aria-hidden="true">·</span>
                <div>
                  <span className="font-mono tabular-nums font-semibold text-[#F8FAFC]">
                    {stats.totalVerifiedInteractions.toLocaleString()}
                  </span>{' '}
                  verified interactions
                </div>
                <span aria-hidden="true">·</span>
                <div>
                  <span className="font-mono tabular-nums font-semibold text-[#FACC15]">+100 BC</span>{' '}
                  Final Boss bounty
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-white/10 min-h-[320px] lg:min-h-[440px] bg-[#121225]">
            <img
              src="/src/assets/images/hero_campus_arena_1797171162805.jpg"
              alt="College students socializing across a twilight campus plaza"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover lg:h-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#090914] via-[#090914]/35 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#38BDF8]">Live Mutual Verification</p>
                <p className="font-display text-lg font-semibold text-[#F8FAFC] mt-0.5">
                  Every point requires two-sided confirmation
                </p>
              </div>
              <span className="font-mono tabular-nums text-xs text-[#FACC15] shrink-0">
                +10 BC / match
              </span>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#8B5CF6]">How It Works</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
                Six steps from first hello to top of campus
              </h2>
            </div>
            <p className="text-sm text-[#A1A1AA] max-w-md">
              Built with anti-farming cooldowns, two-way confirmation, and server-verified BCI scoring.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {howItWorksSteps.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="surface-card rounded-2xl p-6 flex flex-col justify-between gap-5 hover:border-[#8B5CF6]/40 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-semibold text-[#38BDF8]">{step.num}</span>
                    <Icon className="w-4 h-4 text-[#A1A1AA]" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-display text-lg font-semibold text-[#F8FAFC]">
                      {step.title}
                    </h3>
                    <p className="text-sm text-[#A1A1AA] leading-relaxed">{step.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Leaderboard Preview */}
        <section id="leaderboard-preview" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#38BDF8]">Live Standings</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
                Global BCI Leaderboard Preview
              </h2>
            </div>
            <button
              onClick={() => onNavigate('auth', 'signup')}
              className="text-sm font-semibold text-[#8B5CF6] hover:text-[#A78BFA] inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
            >
              <span>Enter the rankings</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="surface-card rounded-2xl overflow-hidden">
            <div className="divide-y divide-white/8">
              {previewRows.map((entry) => (
                <div
                  key={entry.id}
                  className={`px-5 py-4 flex items-center justify-between gap-4 ${
                    entry.is_unknown
                      ? 'bg-gradient-to-r from-[#8B5CF6]/15 via-[#19192F] to-[#EC4899]/10'
                      : 'hover:bg-white/[0.02]'
                  }`}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span
                      className={`font-mono tabular-nums font-bold w-8 text-sm ${
                        entry.rank === 1
                          ? 'text-[#FACC15]'
                          : entry.rank === 2
                          ? 'text-slate-200'
                          : entry.rank === 3
                          ? 'text-amber-500'
                          : 'text-[#A1A1AA]'
                      }`}
                    >
                      #{entry.rank}
                    </span>
                    <PlayerAvatar
                      username={entry.username}
                      avatarUrl={entry.avatar_url}
                      isUnknown={entry.is_unknown}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="font-display font-semibold text-sm sm:text-base text-[#F8FAFC] truncate">
                        {entry.username}
                      </p>
                      <p className="text-xs text-[#A1A1AA] truncate">
                        {entry.is_unknown
                          ? 'Hidden identity · Permanent #1 Legend'
                          : `${entry.college_name} · ${entry.verified_interactions_count} verified`}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className={`font-mono tabular-nums font-bold text-sm sm:text-base ${
                        entry.is_unknown ? 'text-[#EC4899]' : 'text-[#38BDF8]'
                      }`}
                    >
                      {entry.bci === 'INFINITY' ? '∞ BCI' : `${Number(entry.bci).toLocaleString()} BCI`}
                    </p>
                    <p className="font-mono tabular-nums text-xs text-[#A1A1AA]">
                      {entry.bc_points === 'INFINITY'
                        ? '∞ BC'
                        : `${entry.bc_points.toLocaleString()} BC`}
                    </p>
                  </div>
                </div>
              ))}

              {previewRows.length <= 1 && (
                <div className="px-6 py-8 text-center text-sm text-[#A1A1AA]">
                  Rank #2 and below populate live as verified campus players join and confirm interactions.
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Mysterious Promotional Section */}
        <section
          id="mystery-legend"
          className="surface-card rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
        >
          <div className="lg:col-span-5 relative min-h-[260px] bg-[#090914]">
            <img
              src="/src/assets/images/mystery_unknown_silhouette_1797171161866.jpg"
              alt="Anonymous silhouette of THE UNKNOWN"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-transparent to-[#19192F]/80 hidden lg:block" />
          </div>

          <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-center space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-medium text-[#EC4899]">Campus Mystery Hunt</p>
              <h2
                className="font-display font-bold tracking-tight text-[#F8FAFC]"
                style={{ fontSize: 'clamp(1.75rem, 3.2vw, 2.75rem)', textWrap: 'balance' }}
              >
                Someone already has INFINITE BC.
              </h2>
              <p className="text-base sm:text-lg text-[#A1A1AA]">
                Think you can find them? Decode live clues, meet them in person, scan their expiring
                QR token, and unlock the Legend Hunter badge.
              </p>
            </div>

            <div>
              <button
                onClick={() => onNavigate('auth', 'signup')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] hover:opacity-95 text-white transition-opacity cursor-pointer"
              >
                <span>DISCOVER THE LEGEND</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 py-8 mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A1A1AA]">
          <span className="font-display font-semibold text-[#F8FAFC]">
            BisCasHer · Your Campus. Your Game. Your BCI.
          </span>
          <span>Mutual verification · Anti-farming protected · Built for college campuses</span>
        </div>
      </footer>
    </div>
  );
}
