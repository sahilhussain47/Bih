import { AlertTriangle, Terminal } from 'lucide-react';
import { FirebaseHealth } from '../types/game';

interface ConfigNoticeBannerProps {
  health: FirebaseHealth | null;
  compact?: boolean;
}

export function ConfigNoticeBanner({ health, compact = false }: ConfigNoticeBannerProps) {
  if (!health) return null;
  const missingClient = !health.configured;
  const missingAdmin = health.adminConfigured === false;

  if (!missingClient && !missingAdmin) return null;

  const missingList = missingClient
    ? health.missing
    : health.missingAdminVars || ['FIREBASE_SERVICE_ACCOUNT_KEY'];

  return (
    <div className="surface-card rounded-xl p-4 sm:p-5 border-[#FACC15]/30 bg-[#19192F]/90">
      <div className="flex items-start gap-3.5">
        <div className="w-9 h-9 rounded-lg bg-[#FACC15]/10 border border-[#FACC15]/30 flex items-center justify-center shrink-0 text-[#FACC15]">
          <AlertTriangle className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display font-semibold text-sm sm:text-base text-[#F8FAFC]">
              {missingClient
                ? 'Firebase Web Configuration Required'
                : 'Server Service Account Required for Protected Actions'}
            </h3>
            <span className="text-xs font-mono text-[#FACC15]">
              {missingList.length} env var{missingList.length === 1 ? '' : 's'} needed
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
            {missingClient ? (
              <>
                BisCasHer runs on the free Firebase Spark plan and Vercel Hobby Serverless Functions.
                Add your Firebase Web SDK variables (<code className="text-[#38BDF8]">VITE_FIREBASE_*</code>)
                in Vercel or <code className="text-[#38BDF8]">.env</code>.
              </>
            ) : (
              <>
                Client Firebase Auth and real-time Firestore listeners are connected. To enable
                server-verified interactions, BCI scoring, Mystery Hunt QR tokens, and Admin tools,
                add your Firebase Spark service account credentials in Vercel environment variables
                (<code className="text-[#38BDF8]">FIREBASE_SERVICE_ACCOUNT_KEY</code> or{' '}
                <code className="text-[#38BDF8]">FIREBASE_CLIENT_EMAIL</code> +{' '}
                <code className="text-[#38BDF8]">FIREBASE_PRIVATE_KEY</code>).
              </>
            )}
          </p>
          {!compact && missingList.length > 0 && (
            <div className="mt-2 rounded-lg bg-[#090914] border border-white/10 p-3 font-mono text-xs text-[#F8FAFC] space-y-1 overflow-x-auto">
              <div className="flex items-center gap-2 text-[#A1A1AA] mb-1">
                <Terminal className="w-3.5 h-3.5 text-[#8B5CF6]" />
                <span>Missing environment variables:</span>
              </div>
              {missingList.map((item) => (
                <div key={item} className="text-[#38BDF8]">
                  {item}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
