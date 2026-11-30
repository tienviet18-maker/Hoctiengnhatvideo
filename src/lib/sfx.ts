"use client";
/** Âm báo nhỏ cho mini game và chấm điểm nói (tạo bằng WebAudio, không cần file âm thanh). */
let ctx: AudioContext | null = null;

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, at: number, dur: number, type: OscillatorType = "sine", vol = 0.12) {
  const c = ac();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t = c.currentTime + at;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function buzz(ms: number | number[]) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* không hỗ trợ rung */
  }
}

export const sfx = {
  ok(combo = 1) {
    const up = Math.min(combo - 1, 5) * 60;
    tone(660 + up, 0, 0.12, "triangle");
    tone(990 + up, 0.08, 0.16, "triangle");
    buzz(12);
  },
  bad() {
    tone(220, 0, 0.18, "square", 0.06);
    tone(170, 0.1, 0.22, "square", 0.05);
    buzz([30, 40, 30]);
  },
  tap() {
    tone(880, 0, 0.05, "sine", 0.06);
  },
  finish() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.22, "triangle"));
    buzz([20, 60, 20, 60, 40]);
  },
};
