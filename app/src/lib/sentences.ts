const ABBREVIATIONS = new Set(['mr', 'mrs', 'ms', 'dr', 'st', 'vs', 'etc', 'e.g', 'i.e', 'no']);
const MAX_UNSPLIT_CHARS = 220;

/**
 * Accumulates streamed text and emits complete sentences as soon as they are available,
 * so TTS can start on the first sentence while the rest is still streaming.
 */
export class SentenceSplitter {
  private buf = '';

  push(delta: string): string[] {
    this.buf += delta;
    const out: string[] = [];
    for (;;) {
      const end = this.findBoundary();
      if (end === -1) break;
      const sentence = this.buf.slice(0, end).trim();
      this.buf = this.buf.slice(end);
      if (sentence) out.push(sentence);
    }
    return out;
  }

  /** Emit whatever is left at the end of the stream. */
  flush(): string[] {
    const rest = this.buf.trim();
    this.buf = '';
    return rest ? [rest] : [];
  }

  private findBoundary(): number {
    const re = /[.!?]+["')\]]*(\s+|$)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(this.buf))) {
      // A terminator at the very end of the buffer may be followed by more text
      // ("3." then "5"), so only accept it when whitespace follows.
      if (!m[1]) break;
      const before = this.buf.slice(0, m.index);
      const lastWord = (before.match(/([A-Za-z.]+)$/)?.[1] ?? '').toLowerCase();
      if (m[0].startsWith('.') && ABBREVIATIONS.has(lastWord)) continue;
      return m.index + m[0].length;
    }
    // Safety valve: a very long run with no sentence end. Split at the last comma/semicolon.
    if (this.buf.length > MAX_UNSPLIT_CHARS) {
      const cut = Math.max(this.buf.lastIndexOf(', '), this.buf.lastIndexOf('; '));
      if (cut > 40) return cut + 2;
    }
    return -1;
  }
}
