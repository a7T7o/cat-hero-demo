// 音效：WebAudio 合成；默认关；无音频文件；任何失败静默不阻塞演出。
export type SfxName = 'select' | 'damage' | 'combo' | 'shield' | 'heal' | 'heavy' | 'charge' | 'down' | 'turn' | 'win' | 'lose';

const TONES: Record<SfxName, { freq: number; to?: number; ms: number; type: OscillatorType; gain: number }[]> = {
  select: [{ freq: 660, ms: 50, type: 'triangle', gain: 0.05 }],
  damage: [{ freq: 190, to: 110, ms: 150, type: 'square', gain: 0.06 }, { freq: 520, ms: 70, type: 'triangle', gain: 0.04 }],
  combo: [{ freq: 880, ms: 120, type: 'triangle', gain: 0.07 }, { freq: 1320, ms: 160, type: 'sine', gain: 0.06 }],
  shield: [{ freq: 320, to: 240, ms: 90, type: 'square', gain: 0.05 }],
  heal: [{ freq: 660, ms: 140, type: 'sine', gain: 0.06 }, { freq: 990, ms: 180, type: 'sine', gain: 0.05 }],
  heavy: [{ freq: 110, to: 55, ms: 300, type: 'square', gain: 0.09 }, { freq: 70, to: 40, ms: 260, type: 'triangle', gain: 0.08 }],
  charge: [{ freq: 300, to: 600, ms: 220, type: 'triangle', gain: 0.05 }],
  down: [{ freq: 420, to: 180, ms: 340, type: 'sine', gain: 0.06 }],
  turn: [{ freq: 784, ms: 160, type: 'sine', gain: 0.06 }, { freq: 1047, ms: 240, type: 'sine', gain: 0.05 }],
  win: [{ freq: 523, ms: 180, type: 'triangle', gain: 0.07 }, { freq: 659, ms: 200, type: 'triangle', gain: 0.07 }, { freq: 784, ms: 320, type: 'triangle', gain: 0.07 }],
  lose: [{ freq: 392, ms: 260, type: 'sine', gain: 0.07 }, { freq: 262, ms: 380, type: 'sine', gain: 0.06 }],
};

let ctx: AudioContext | null = null;
let enabled = false;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try { return ctx ?? (ctx = new Ctor()); } catch { return null; }
}

export function setSoundEnabled(on: boolean): void {
  enabled = on;
  if (on) { try { void getCtx()?.resume(); } catch { /* 静默 */ } }
}

export function isSoundEnabled(): boolean { return enabled; }

export function playSfx(name: SfxName, pitchStep = 0): void {
  if (!enabled) return;
  const audio = getCtx();
  if (!audio) return;
  try {
    const now = audio.currentTime;
    for (const tone of TONES[name]) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = tone.type;
      const f = tone.freq * Math.pow(2, pitchStep / 12);
      osc.frequency.setValueAtTime(f, now);
      if (tone.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, tone.to * Math.pow(2, pitchStep / 12)), now + tone.ms / 1000);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(tone.gain, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + tone.ms / 1000);
      osc.connect(gain).connect(audio.destination);
      osc.start(now);
      osc.stop(now + tone.ms / 1000 + 0.02);
    }
  } catch { /* 音效失败不阻塞 */ }
}

/** 仅测试/诊断用：返回当前开关与可用性，不触发播放。 */
export function sfxStatus(): { enabled: boolean; available: boolean } {
  const Ctor = typeof window !== 'undefined' ? (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) : undefined;
  return { enabled, available: !!Ctor };
}
