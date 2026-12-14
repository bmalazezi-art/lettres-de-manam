// A small QR code maker (byte mode, medium error correction, versions 1 to 6: links up to about 100 characters).
// Used for the Wish Library sign, in the browser preview and in the print files.
//   QR.make(text) → { size, d }   d is an SVG path of the dark squares, one unit per square, without the quiet border.
(function (root) {
  // [data codewords, error codewords per block, blocks] for level M
  const V = [null, [16, 10, 1], [28, 16, 1], [44, 26, 1], [64, 18, 2], [86, 24, 2], [108, 16, 4]];
  const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34]];
  const EXP = new Array(512), LOG = new Array(256);
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
  function ecc(data, n) {
    let gen = [1];
    for (let i = 0; i < n; i++) { const g = new Array(gen.length + 1).fill(0); gen.forEach((c, j) => { g[j] ^= c; g[j + 1] ^= mul(c, EXP[i]); }); gen = g; }
    const r = data.concat(new Array(n).fill(0));
    for (let i = 0; i < data.length; i++) { const c = r[i]; if (c) for (let j = 0; j < gen.length; j++) r[i + j] ^= mul(gen[j], c); }
    return r.slice(data.length);
  }
  function make(text) {
    const bytes = Array.from(new TextEncoder().encode(String(text)));
    let ver = 1;
    while (ver < 7 && 4 + 8 + bytes.length * 8 > V[ver][0] * 8) ver++;
    if (ver > 6) throw new Error('Link too long for the QR code');
    const [total, ecn, blocks] = V[ver], size = 17 + ver * 4;
    // the bits: mode, length, bytes, end, padding
    const bits = [];
    const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
    put(4, 4); put(bytes.length, 8); bytes.forEach((b) => put(b, 8));
    put(0, Math.min(4, total * 8 - bits.length));
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    for (let p = 0; data.length < total; p++) data.push(p % 2 ? 0x11 : 0xec);
    // split into blocks, add error correction, interleave
    const per = total / blocks, dataB = [], eccB = [];
    for (let b = 0; b < blocks; b++) { const d = data.slice(b * per, (b + 1) * per); dataB.push(d); eccB.push(ecc(d, ecn)); }
    const words = [];
    for (let i = 0; i < per; i++) dataB.forEach((d) => words.push(d[i]));
    for (let i = 0; i < ecn; i++) eccB.forEach((e) => words.push(e[i]));
    // the grid
    const m = Array.from({ length: size }, () => new Array(size).fill(null));
    const fn = Array.from({ length: size }, () => new Array(size).fill(false));
    const set = (r, c, v) => { m[r][c] = v; fn[r][c] = true; };
    const finder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
        const rr = r0 + r, cc = c0 + c;
        if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
        const on = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        set(rr, cc, on);
      }
    };
    finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
    for (let i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    const al = ALIGN[ver];
    for (const r of al) for (const c of al) {
      if (fn[r][c]) continue;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
    }
    set(size - 8, 8, true); // the dark module
    for (let i = 0; i < 9; i++) { if (!fn[8][i]) fn[8][i] = true; if (!fn[i][8]) fn[i][8] = true; }
    for (let i = 0; i < 8; i++) { fn[8][size - 1 - i] = true; fn[size - 1 - i][8] = true; }
    // the data, zig-zagging up and down in pairs of columns, with mask 0 ((r + c) even flips)
    const stream = [];
    words.forEach((w) => { for (let i = 7; i >= 0; i--) stream.push((w >> i) & 1); });
    let k = 0;
    for (let c = size - 1; c > 0; c -= 2) {
      if (c === 6) c--;
      for (let i = 0; i < size; i++) {
        const r = ((c + 1) & 2) === 0 ? size - 1 - i : i;
        for (const cc of [c, c - 1]) {
          if (fn[r][cc]) continue;
          const bit = k < stream.length ? stream[k++] : 0;
          m[r][cc] = Boolean(bit ^ ((r + cc) % 2 === 0 ? 1 : 0));
        }
      }
    }
    // format information: level M (00), mask 0
    let fmt = (0 << 3) | 0, rem = fmt;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
    fmt = ((fmt << 10) | rem) ^ 0x5412;
    const bit = (i) => ((fmt >> i) & 1) === 1;
    // (rows are m[row][column]: the first copy runs down column 8 then along row 8, the second is split by the corners)
    for (let i = 0; i <= 5; i++) m[i][8] = bit(i);
    m[7][8] = bit(6); m[8][8] = bit(7); m[8][7] = bit(8);
    for (let i = 9; i < 15; i++) m[8][14 - i] = bit(i);
    for (let i = 0; i < 8; i++) m[8][size - 1 - i] = bit(i);
    for (let i = 8; i < 15; i++) m[size - 15 + i][8] = bit(i);
    // one path of squares, joined along each row
    let d = '';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!m[r][c]) continue;
        let w = 1;
        while (c + w < size && m[r][c + w]) w++;
        d += `M${c} ${r}h${w}v1h${-w}z`;
        c += w - 1;
      }
    }
    return { size, d };
  }
  root.QR = { make };
})(typeof window !== 'undefined' ? window : globalThis);
