function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const Ctx = Win.AudioContext ?? Win.webkitAudioContext;
  if (!Ctx) return null;
  try {
    const ctx = new Ctx();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    return ctx;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  peakGain = 0.16
) {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/**
 * Bunyi notifikasi singkat untuk klien saat status berubah ke "Menuju Lokasi".
 */
export function playEnrouteNotificationSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 587.33, 0, 0.14, 'sine', 0.14);
    playTone(ctx, 880, 0.15, 0.24, 'sine', 0.16);
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 900);
  } catch {
    // Abaikan jika browser memblokir autoplay audio
  }
}

/**
 * Nada peringatan berulang + getar untuk tukang saat klien membatalkan pesanan.
 * Mengembalikan fungsi stop() untuk menghentikan alarm.
 */
export function startCancelAlarm(): () => void {
  let stopped = false;
  let cycle = 0;

  const triggerBurst = () => {
    if (stopped) return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([320, 120, 320, 120, 420]);
      } catch {
        // Abaikan jika tidak didukung
      }
    }
    const ctx = getAudioContext();
    if (ctx) {
      try {
        playTone(ctx, 880, 0, 0.16, 'triangle', 0.2);
        playTone(ctx, 660, 0.2, 0.16, 'triangle', 0.2);
        playTone(ctx, 880, 0.4, 0.22, 'triangle', 0.22);
        window.setTimeout(() => {
          void ctx.close().catch(() => undefined);
        }, 1000);
      } catch {
        // Abaikan error AudioContext
      }
    }
  };

  triggerBurst();
  const intervalId = window.setInterval(() => {
    cycle += 1;
    if (stopped || cycle >= 9) {
      window.clearInterval(intervalId);
      return;
    }
    triggerBurst();
  }, 2200);

  return () => {
    stopped = true;
    window.clearInterval(intervalId);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(0);
      } catch {
        // Abaikan
      }
    }
  };
}
