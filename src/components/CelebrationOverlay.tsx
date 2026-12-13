import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Award, Swords, X } from 'lucide-react';

interface CelebrationOverlayProps {
  bossDefeatedName: string | null;
  unlockedTitles: string[];
  onClose: () => void;
}

export function CelebrationOverlay({
  bossDefeatedName,
  unlockedTitles,
  onClose,
}: CelebrationOverlayProps) {
  const open = Boolean(bossDefeatedName) || unlockedTitles.length > 0;

  useEffect(() => {
    if (!open) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    confetti({
      particleCount: bossDefeatedName ? 110 : 55,
      spread: 75,
      origin: { y: 0.6 },
      colors: ['#8B5CF6', '#EC4899', '#38BDF8', '#FACC15'],
    });
  }, [open, bossDefeatedName, unlockedTitles]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#090914]/85 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="surface-card rounded-2xl max-w-md w-full p-7 text-center space-y-5 relative border-[#FACC15]/40">
        <button
          onClick={onClose}
          aria-label="Close celebration"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F8FAFC] hover:bg-white/5 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center bg-gradient-to-br from-[#8B5CF6]/25 to-[#FACC15]/20 border border-[#FACC15]/40">
          {bossDefeatedName ? (
            <Swords className="w-8 h-8 text-[#FACC15]" />
          ) : (
            <Award className="w-8 h-8 text-[#38BDF8]" />
          )}
        </div>

        {bossDefeatedName ? (
          <div className="space-y-2">
            <p className="font-mono text-xs text-[#FACC15] font-semibold">
              +100 BC · FEARLESS UNLOCKED
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC]">
              FINAL BOSS DEFEATED!
            </h2>
            <p className="text-sm font-semibold text-[#EC4899]">YOU ACTUALLY DID IT.</p>
            <p className="text-xs sm:text-sm text-[#A1A1AA] pt-1">
              Your verified interaction with <span className="text-[#F8FAFC]">{bossDefeatedName}</span>{' '}
              has been confirmed and added to your BCI.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="font-mono text-xs text-[#38BDF8] font-semibold">BADGE UNLOCKED</p>
            <h2 className="font-display text-2xl font-bold text-[#F8FAFC]">
              Achievement Earned
            </h2>
            <p className="text-sm text-[#A1A1AA]">
              {unlockedTitles.join(', ')}
            </p>
          </div>
        )}

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Continue Climbing
        </button>
      </div>
    </div>
  );
}
