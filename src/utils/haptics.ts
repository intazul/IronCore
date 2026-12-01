export type HapticStyle = 'tap' | 'complete' | 'milestone' | 'water' | 'toggle';

let audioCtx: AudioContext | null = null;

function playTactileTone(style: HapticStyle) {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (style === 'tap' || style === 'toggle') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.025);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
      osc.start(now);
      osc.stop(now + 0.03);
    } else if (style === 'water') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.055);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.start(now);
      osc.stop(now + 0.065);
    } else if (style === 'complete') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(330, now + 0.07);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (style === 'milestone') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.11);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.125);
    }
  } catch {
    // Audio playback safely ignored if restricted
  }
}

export function triggerHaptic(
  style: HapticStyle,
  options: { hapticsEnabled: boolean; soundEnabled: boolean }
) {
  if (options.hapticsEnabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      const patterns: Record<HapticStyle, number | number[]> = {
        tap: 8,
        toggle: 10,
        water: [8, 22, 12],
        complete: [12, 28, 18],
        milestone: [16, 28, 16, 28, 32],
      };
      navigator.vibrate(patterns[style]);
    } catch {
      // Ignore if vibration API blocked
    }
  }

  if (options.soundEnabled) {
    playTactileTone(style);
  }
}
