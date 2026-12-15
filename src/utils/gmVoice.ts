import type { GmCoachProfile } from '../types/chess';

export interface VoiceStateSnapshot {
  supported: boolean;
  isSpeaking: boolean;
  currentText: string;
  currentGmId: string | null;
}

type VoiceListener = (snapshot: VoiceStateSnapshot) => void;

export class GmVoiceEngine {
  private listeners = new Set<VoiceListener>();
  private state: VoiceStateSnapshot = {
    supported: typeof window !== 'undefined' && 'speechSynthesis' in window,
    isSpeaking: false,
    currentText: '',
    currentGmId: null,
  };
  private lastSpoken: { text: string; gm: GmCoachProfile; rateMultiplier: number } | null = null;
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private activeToken = 0;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const load = () => {
        try {
          this.cachedVoices = window.speechSynthesis.getVoices();
        } catch {
          this.cachedVoices = [];
        }
      };
      load();
      window.speechSynthesis.onvoiceschanged = load;
    }
  }

  subscribe(listener: VoiceListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): VoiceStateSnapshot {
    return this.state;
  }

  private emit(patch: Partial<VoiceStateSnapshot>) {
    this.state = { ...this.state, ...patch };
    for (const l of this.listeners) {
      l(this.state);
    }
  }

  private pickVoice(gm: GmCoachProfile): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    if (this.cachedVoices.length === 0) {
      try {
        this.cachedVoices = window.speechSynthesis.getVoices();
      } catch {
        this.cachedVoices = [];
      }
    }
    const englishVoices = this.cachedVoices.filter((v) => v.lang.toLowerCase().startsWith('en'));
    const pool = englishVoices.length > 0 ? englishVoices : this.cachedVoices;
    if (pool.length === 0) return null;

    for (const hint of gm.voiceConfig.preferredVoiceNames) {
      const found = pool.find((v) => v.name.toLowerCase().includes(hint.toLowerCase()));
      if (found) return found;
    }

    // Deterministically pick a distinct voice index per GM if specific names aren't installed
    const gmIndexMap: Record<string, number> = {
      magnus: 0,
      hikaru: 1,
      vishy: 2,
      judit: 3,
      tal: 4,
    };
    const idx = (gmIndexMap[gm.id] ?? 0) % pool.length;
    return pool[idx] ?? pool[0];
  }

  /**
   * Formats chess SAN notation into natural spoken chess English so speechSynthesis
   * reads "Knight f3" instead of "N-f-3" or "captures" instead of "x".
   */
  static formatChessSpeech(rawText: string): string {
    return rawText
      .replace(/\bO-O-O\b/g, 'castles queenside')
      .replace(/\bO-O\b/g, 'castles kingside')
      .replace(/\b([KQRBN])x([a-h][1-8])\+/g, (_, p, sq) => `${pieceWord(p)} takes ${sq} check`)
      .replace(/\b([KQRBN])x([a-h][1-8])#/g, (_, p, sq) => `${pieceWord(p)} takes ${sq} checkmate`)
      .replace(/\b([KQRBN])x([a-h][1-8])\b/g, (_, p, sq) => `${pieceWord(p)} takes ${sq}`)
      .replace(/\b([a-h])x([a-h][1-8])\b/g, (_, f, sq) => `${f} takes ${sq}`)
      .replace(/\b([KQRBN])([a-h1-8]?)([a-h][1-8])\+/g, (_, p, d, sq) => `${pieceWord(p)} ${d ? d + ' ' : ''}to ${sq} check`)
      .replace(/\b([KQRBN])([a-h1-8]?)([a-h][1-8])\b/g, (_, p, d, sq) => `${pieceWord(p)} ${d ? d + ' ' : ''}${sq}`)
      .replace(/\+/g, ' check')
      .replace(/#/g, ' checkmate');
  }

  speak(
    text: string,
    gm: GmCoachProfile,
    opts?: { muted?: boolean; rateMultiplier?: number },
  ): void {
    const cleanText = text.trim();
    if (!cleanText) return;
    const rateMultiplier = opts?.rateMultiplier ?? 1;
    this.lastSpoken = { text: cleanText, gm, rateMultiplier };

    if (opts?.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.stopSpeechOnly();
      this.emit({ isSpeaking: false, currentText: cleanText, currentGmId: gm.id });
      return;
    }

    const token = ++this.activeToken;
    try {
      window.speechSynthesis.cancel();
      const spoken = GmVoiceEngine.formatChessSpeech(cleanText);
      const utterance = new SpeechSynthesisUtterance(spoken);
      const voice = this.pickVoice(gm);
      if (voice) utterance.voice = voice;
      utterance.pitch = gm.voiceConfig.pitch;
      utterance.rate = Math.max(0.75, Math.min(1.45, gm.voiceConfig.rate * rateMultiplier));
      utterance.volume = 0.95;

      utterance.onstart = () => {
        if (this.activeToken === token) {
          this.emit({ isSpeaking: true, currentText: cleanText, currentGmId: gm.id });
        }
      };
      utterance.onend = () => {
        if (this.activeToken === token) {
          this.emit({ isSpeaking: false });
        }
      };
      utterance.onerror = () => {
        if (this.activeToken === token) {
          this.emit({ isSpeaking: false });
        }
      };

      this.emit({ isSpeaking: true, currentText: cleanText, currentGmId: gm.id });
      window.speechSynthesis.speak(utterance);
    } catch {
      this.emit({ isSpeaking: false, currentText: cleanText, currentGmId: gm.id });
    }
  }

  replay(rateMultiplier?: number): void {
    if (!this.lastSpoken) return;
    this.speak(this.lastSpoken.text, this.lastSpoken.gm, {
      muted: false,
      rateMultiplier: rateMultiplier ?? this.lastSpoken.rateMultiplier,
    });
  }

  private stopSpeechOnly(): void {
    ++this.activeToken;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  stop(): void {
    this.stopSpeechOnly();
    this.emit({ isSpeaking: false });
  }
}

function pieceWord(letter: string): string {
  switch (letter) {
    case 'K':
      return 'King';
    case 'Q':
      return 'Queen';
    case 'R':
      return 'Rook';
    case 'B':
      return 'Bishop';
    case 'N':
      return 'Knight';
    default:
      return letter;
  }
}

export const gmVoiceEngine = new GmVoiceEngine();
