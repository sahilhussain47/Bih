import { FormEvent, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CheckCircle2, Eye, KeyRound, QrCode, RefreshCw } from 'lucide-react';
import { apiRequest } from '../lib/firebase';
import { AnnouncementItem, MysteryClue, MysteryPendingEncounter } from '../types/game';
import { PlayerAvatar } from '../components/PlayerAvatar';

interface MysteryHuntPageProps {
  seasonTitle: string;
  isCallerUnknown: boolean;
  pendingEncounters: MysteryPendingEncounter[];
  clues: MysteryClue[];
  announcements: AnnouncementItem[];
  onRefreshState: () => Promise<void>;
}

export function MysteryHuntPage({
  seasonTitle,
  isCallerUnknown,
  pendingEncounters,
  clues,
  announcements,
  onRefreshState,
}: MysteryHuntPageProps) {
  // Hunter scanner state
  const [scannerActive, setScannerActive] = useState(false);
  const [manualToken, setManualToken] = useState('');
  const [submittingToken, setSubmittingToken] = useState(false);
  const [huntFeedback, setHuntFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const scannerRef = useRef<Html5Qrcode | null>(null);

  // Unknown volunteer QR generator state
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [rawToken, setRawToken] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [generatingQr, setGeneratingQr] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  useEffect(() => {
    if (!expiresAt) return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) {
        setQrDataUrl(null);
        setRawToken(null);
      }
    }, 500);
    return () => clearInterval(interval);
  }, [expiresAt]);

  useEffect(() => {
    return () => {
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  const submitQrToken = async (tokenValue: string) => {
    const clean = tokenValue.trim();
    if (!clean) return;
    setSubmittingToken(true);
    setHuntFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/mystery/scan-qr', {
        method: 'POST',
        body: { token: clean },
      });
      setHuntFeedback({ type: 'success', text: res.message });
      setManualToken('');
      await onRefreshState();
    } catch (err: any) {
      setHuntFeedback({ type: 'error', text: err?.message || 'Could not verify QR token.' });
    } finally {
      setSubmittingToken(false);
    }
  };

  const toggleCameraScanner = async () => {
    setHuntFeedback(null);
    if (scannerActive) {
      if (scannerRef.current?.isScanning) {
        await scannerRef.current.stop().catch(() => {});
      }
      setScannerActive(false);
      return;
    }

    try {
      setScannerActive(true);
      setTimeout(async () => {
        try {
          const qr = new Html5Qrcode('mystery-qr-reader');
          scannerRef.current = qr;
          await qr.start(
            { facingMode: 'environment' },
            { fps: 10, qrbox: { width: 220, height: 220 } },
            async (decodedText) => {
              await qr.stop().catch(() => {});
              setScannerActive(false);
              await submitQrToken(decodedText);
            },
            () => {}
          );
        } catch (camErr: any) {
          setScannerActive(false);
          setHuntFeedback({
            type: 'error',
            text: camErr?.message || 'Camera unavailable. You can paste the token manually below.',
          });
        }
      }, 100);
    } catch {
      setScannerActive(false);
    }
  };

  const handleManualSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitQrToken(manualToken);
  };

  const handleGenerateQr = async () => {
    setGeneratingQr(true);
    setHuntFeedback(null);
    try {
      const data = await apiRequest<{ token: string; expiresAt: string }>('/api/mystery/generate-qr', {
        method: 'POST',
      });
      const url = await QRCode.toDataURL(data.token, {
        width: 240,
        margin: 2,
        color: { dark: '#090914', light: '#F8FAFC' },
      });
      setQrDataUrl(url);
      setRawToken(data.token);
      setExpiresAt(new Date(data.expiresAt).getTime());
      setSecondsLeft(90);
    } catch (err: any) {
      setHuntFeedback({ type: 'error', text: err?.message || 'Failed to generate QR code.' });
    } finally {
      setGeneratingQr(false);
    }
  };

  const handleConfirmEncounter = async (tokenId: string) => {
    setConfirmingId(tokenId);
    setHuntFeedback(null);
    try {
      await apiRequest('/api/mystery/confirm-encounter', {
        method: 'POST',
        body: { tokenId },
      });
      setHuntFeedback({
        type: 'success',
        text: 'Encounter confirmed! Hunter unlocked LEGEND HUNTER and +250 BC.',
      });
      await onRefreshState();
    } catch (err: any) {
      setHuntFeedback({ type: 'error', text: err?.message || 'Could not confirm encounter.' });
    } finally {
      setConfirmingId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <div className="surface-card rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center bg-gradient-to-br from-[#19192F] via-[#121225] to-[#8B5CF6]/15">
        <div className="lg:col-span-3 flex justify-center">
          <PlayerAvatar username="THE UNKNOWN" isUnknown size="xl" />
        </div>
        <div className="lg:col-span-9 space-y-3">
          <p className="text-xs font-medium text-[#EC4899]">{seasonTitle}</p>
          <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC]">
            THE HUNT IS ON.
          </h1>
          <p className="text-sm sm:text-base text-[#A1A1AA]">
            Somewhere on campus, someone has infinite points. Find them. Meet them. Become a legend.
          </p>
        </div>
      </div>

      {huntFeedback && (
        <div
          className={`rounded-xl p-4 border text-sm ${
            huntFeedback.type === 'success'
              ? 'bg-[#38BDF8]/10 border-[#38BDF8]/40 text-[#F8FAFC]'
              : 'bg-[#EC4899]/10 border-[#EC4899]/40 text-[#F8FAFC]'
          }`}
        >
          {huntFeedback.text}
        </div>
      )}

      {/* Special Volunteer Panel: Only visible if authenticated user IS THE UNKNOWN */}
      {isCallerUnknown && (
        <div className="surface-card rounded-2xl p-6 border-[#EC4899]/50 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#EC4899]">Classified Volunteer Console</p>
              <h2 className="font-display text-xl font-bold text-[#F8FAFC] flex items-center gap-2">
                <Eye className="w-5 h-5 text-[#8B5CF6]" />
                <span>You Are Currently Designated: THE UNKNOWN</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#A1A1AA] mt-1">
                Generate a single-use 90-second QR code when a hunter meets you in person, then
                confirm their encounter below.
              </p>
            </div>
            <button
              onClick={handleGenerateQr}
              disabled={generatingQr}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{qrDataUrl ? 'Regenerate QR' : 'Generate Live QR'}</span>
            </button>
          </div>

          {qrDataUrl && (
            <div className="rounded-xl p-5 bg-[#121225] border border-white/10 flex flex-col sm:flex-row items-center gap-6">
              <img
                src={qrDataUrl}
                alt="Expiring Mystery Hunt QR Code"
                className="w-44 h-44 rounded-xl bg-white p-2"
              />
              <div className="space-y-2 text-center sm:text-left">
                <p className="font-mono tabular-nums text-sm font-bold text-[#FACC15]">
                  Expires in {secondsLeft}s
                </p>
                <p className="text-xs text-[#A1A1AA]">
                  Your identity stays hidden inside the token. Single-use only.
                </p>
                {rawToken && (
                  <p className="font-mono text-xs text-[#38BDF8] break-all">{rawToken}</p>
                )}
              </div>
            </div>
          )}

          {pendingEncounters.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-display text-sm font-semibold text-[#F8FAFC]">
                Hunters Awaiting Your Confirmation ({pendingEncounters.length})
              </h3>
              <div className="divide-y divide-white/10 rounded-xl bg-[#121225] border border-white/10">
                {pendingEncounters.map((enc) => (
                  <div
                    key={enc.token_id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#F8FAFC]">{enc.hunter_username}</p>
                      <p className="text-xs text-[#A1A1AA]">{enc.hunter_college}</p>
                    </div>
                    <button
                      disabled={confirmingId === enc.token_id}
                      onClick={() => handleConfirmEncounter(enc.token_id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#38BDF8] text-[#090914] text-xs font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirm In-Person Encounter</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Hunter QR Verification Section + Clues Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold flex items-center gap-2">
              <QrCode className="w-4 h-4 text-[#8B5CF6]" />
              <span>Verify an Encounter</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#A1A1AA]">
              Found THE UNKNOWN voluntarily on campus? Scan their live QR code, then wait for
              their confirmation to unlock LEGEND HUNTER.
            </p>
          </div>

          <button
            type="button"
            onClick={toggleCameraScanner}
            className="w-full py-2.5 px-4 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>{scannerActive ? 'Stop Camera Scanner' : 'Open Camera QR Scanner'}</span>
          </button>

          {scannerActive && (
            <div
              id="mystery-qr-reader"
              className="rounded-xl overflow-hidden border border-white/15 bg-[#090914] min-h-[240px]"
            />
          )}

          <form onSubmit={handleManualSubmit} className="space-y-3 pt-3 border-t border-white/10">
            <label htmlFor="manualQrToken" className="text-xs font-medium text-[#A1A1AA] flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              <span>Or enter Mystery QR token</span>
            </label>
            <div className="flex gap-2">
              <input
                id="manualQrToken"
                type="text"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="BCH-..."
                className="flex-1 px-3.5 py-2 rounded-xl bg-[#121225] border border-white/10 font-mono text-xs text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6]"
              />
              <button
                type="submit"
                disabled={submittingToken || !manualToken.trim()}
                className="px-4 py-2 rounded-xl bg-[#121225] hover:bg-white/10 border border-white/15 text-xs font-semibold text-[#F8FAFC] disabled:opacity-50 cursor-pointer"
              >
                {submittingToken ? 'Checking...' : 'Verify'}
              </button>
            </div>
          </form>
        </div>

        {/* Clues & Announcements */}
        <div className="lg:col-span-7 space-y-6">
          <div className="surface-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
              Published Clues
            </h2>
            {clues.length === 0 ? (
              <p className="text-sm text-[#A1A1AA] py-4">
                No clues published yet. Watch this feed for campus drops from administrators.
              </p>
            ) : (
              <div className="space-y-4">
                {clues.map((clue) => (
                  <div
                    key={clue.id}
                    className="p-4 rounded-xl bg-[#121225] border border-white/8 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-[#EC4899] font-semibold">
                        Clue #{clue.clue_number}
                      </span>
                      <span className="text-[#A1A1AA]">
                        {new Date(clue.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <h3 className="font-display font-semibold text-base text-[#F8FAFC]">
                      {clue.title}
                    </h3>
                    <p className="text-sm text-[#A1A1AA] leading-relaxed">{clue.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {announcements.length > 0 && (
            <div className="surface-card rounded-2xl p-6 space-y-3">
              <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
                Campus Announcements
              </h2>
              <div className="divide-y divide-white/8">
                {announcements.map((a) => (
                  <div key={a.id} className="py-3">
                    <p className="text-sm font-semibold text-[#F8FAFC]">{a.title}</p>
                    <p className="text-xs text-[#A1A1AA] mt-1">{a.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
