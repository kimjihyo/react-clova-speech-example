export function makeWorkletURL(): string {
  const code = `
    class MicTap extends AudioWorkletProcessor {
      process(inputs) {
        const input = inputs[0];
        if (input && input[0] && input[0].length) {
          // mono: channel 0
          this.port.postMessage(input[0]);
        }
        return true;
      }
    }
    registerProcessor("mic-tap", MicTap);
  `;
  return URL.createObjectURL(
    new Blob([code], { type: "application/javascript" })
  );
}

// 48k(or 44.1k) -> 16k 최소 리샘플(선형 보간)
export function resampleLinear(
  input: Float32Array,
  inRate: number,
  outRate: number
): Float32Array {
  if (inRate === outRate) return input;

  const ratio = inRate / outRate;
  const outLen = Math.floor(input.length / ratio);
  const out = new Float32Array(outLen);

  let pos = 0;
  for (let i = 0; i < outLen; i++) {
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[idx + 1] ?? s0;
    out[i] = s0 + (s1 - s0) * frac;
    pos += ratio;
  }
  return out;
}

// RMS는 오디오 신호의 “평균적인 크기(에너지)”를 구하는 함수다.
export function rms(input: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
  return Math.sqrt(sum / input.length);
}

export function concatFloat32(chunks: Float32Array[]): Float32Array {
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Float32Array(total);

  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}
