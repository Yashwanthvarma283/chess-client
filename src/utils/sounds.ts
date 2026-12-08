let audioCtx: AudioContext | null = null;
let soundsEnabled = true;

export function setSoundsEnabled(enabled: boolean) {
  soundsEnabled = enabled;
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined' || !soundsEnabled) return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType = 'triangle', gain = 0.08) {
  if (!soundsEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const vol = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  vol.gain.setValueAtTime(gain, ctx.currentTime);
  vol.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

  osc.connect(vol);
  vol.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

export function playChessSound(kind: 'move' | 'capture' | 'check' | 'castle' | 'blunder' | 'gameover') {
  if (!soundsEnabled) return;
  switch (kind) {
    case 'move':
      playTone(210, 0.06, 'triangle', 0.09);
      break;
    case 'capture':
      playTone(150, 0.08, 'sawtooth', 0.08);
      setTimeout(() => playTone(110, 0.05, 'triangle', 0.06), 20);
      break;
    case 'castle':
      playTone(230, 0.05, 'triangle', 0.07);
      setTimeout(() => playTone(280, 0.06, 'triangle', 0.07), 65);
      break;
    case 'check':
      playTone(440, 0.11, 'sine', 0.09);
      break;
    case 'blunder':
      playTone(180, 0.14, 'sawtooth', 0.07);
      setTimeout(() => playTone(135, 0.18, 'sawtooth', 0.07), 90);
      break;
    case 'gameover':
      playTone(330, 0.12, 'triangle', 0.08);
      setTimeout(() => playTone(440, 0.16, 'triangle', 0.08), 110);
      break;
  }
}
