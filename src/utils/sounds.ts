let audioCtx: AudioContext | null = null;
let soundsEnabled = true;

export function setSoundsEnabled(enabled: boolean) {
  soundsEnabled = enabled;
}

function getOrCreateCtx(): AudioContext | null {
  if (typeof window === 'undefined' || !soundsEnabled) return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  return audioCtx;
}

function unlockAudio() {
  const ctx = getOrCreateCtx();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

if (typeof window !== 'undefined') {
  const events = ['pointerdown', 'mousedown', 'touchstart', 'keydown'] as const;
  for (const ev of events) {
    window.addEventListener(ev, unlockAudio, { passive: true, capture: true });
  }
}

async function ensureReadyCtx(): Promise<AudioContext | null> {
  const ctx = getOrCreateCtx();
  if (!ctx || !soundsEnabled) return null;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return null;
    }
  }
  return ctx;
}

function triggerWoodTap(ctx: AudioContext, freq: number, endFreq: number, duration: number, gain: number, delaySec = 0) {
  const start = ctx.currentTime + delaySec;

  // Warm wooden body thud
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration);

  vol.gain.setValueAtTime(0.001, start);
  vol.gain.linearRampToValueAtTime(gain, start + 0.006);
  vol.gain.exponentialRampToValueAtTime(0.001, start + duration);

  osc.connect(vol);
  vol.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.01);

  // Subtle percussive click transient
  const clickOsc = ctx.createOscillator();
  const clickGain = ctx.createGain();
  clickOsc.type = 'sine';
  clickOsc.frequency.setValueAtTime(freq * 2.4, start);
  clickOsc.frequency.exponentialRampToValueAtTime(freq * 0.9, start + 0.022);
  clickGain.gain.setValueAtTime(gain * 0.45, start);
  clickGain.gain.exponentialRampToValueAtTime(0.001, start + 0.025);
  clickOsc.connect(clickGain);
  clickGain.connect(ctx.destination);
  clickOsc.start(start);
  clickOsc.stop(start + 0.03);
}

export async function playChessSound(
  kind: 'move' | 'capture' | 'check' | 'castle' | 'blunder' | 'gameover',
) {
  if (!soundsEnabled) return;
  const ctx = await ensureReadyCtx();
  if (!ctx) return;

  switch (kind) {
    case 'move':
      triggerWoodTap(ctx, 260, 125, 0.075, 0.34);
      break;
    case 'capture':
      triggerWoodTap(ctx, 210, 85, 0.095, 0.4);
      triggerWoodTap(ctx, 340, 140, 0.055, 0.25, 0.02);
      break;
    case 'castle':
      triggerWoodTap(ctx, 250, 120, 0.07, 0.3);
      triggerWoodTap(ctx, 310, 145, 0.075, 0.32, 0.08);
      break;
    case 'check':
      triggerWoodTap(ctx, 520, 320, 0.14, 0.32);
      break;
    case 'blunder':
      triggerWoodTap(ctx, 200, 140, 0.12, 0.28);
      triggerWoodTap(ctx, 150, 95, 0.16, 0.28, 0.1);
      break;
    case 'gameover':
      triggerWoodTap(ctx, 330, 330, 0.11, 0.26);
      triggerWoodTap(ctx, 440, 440, 0.18, 0.28, 0.11);
      break;
  }
}
