/* Pure-JS ISO/IEC 18004 QR Code Generator (Byte mode, ECC Level M, Versions 1-10)
 * Zero external dependencies — works 100% offline on any China server.
 */
(function (root) {
  'use strict';

  // GF(256) log / exp tables with primitive polynomial 0x11D
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(deg) {
    let poly = [1];
    for (let i = 0; i < deg; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const res = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ res[0];
      res.copyWithin(0, 1);
      res[ecLen - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecLen; j++) {
          res[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return res;
  }

  // Version 1..10 table for ECC Level M: [totalDataCodewords, ecPerBlock, blocksG1, dataG1, blocksG2, dataG2, alignCoords]
  const VERSION_M = [
    null,
    [16, 10, 1, 16, 0, 0, []],
    [28, 16, 1, 28, 0, 0, [6, 18]],
    [44, 26, 1, 44, 0, 0, [6, 22]],
    [64, 18, 2, 32, 0, 0, [6, 26]],
    [86, 24, 2, 43, 0, 0, [6, 30]],
    [108, 16, 4, 27, 0, 0, [6, 34]],
    [124, 18, 4, 31, 0, 0, [6, 22, 38]],
    [154, 22, 2, 38, 2, 39, [6, 24, 42]],
    [182, 22, 3, 36, 2, 37, [6, 26, 46]],
    [216, 26, 4, 43, 1, 44, [6, 28, 50]],
  ];

  // Precomputed 15-bit format strings for ECC Level M (00) and masks 0..7
  const FORMAT_M = [
    0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0,
  ];

  // Version info 18-bit codes for versions 7..10
  const VERSION_INFO = {
    7: 0x07c94,
    8: 0x085bc,
    9: 0x09a99,
    10: 0x0a4d3,
  };

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(str));
    }
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return out;
  }

  function encodeMatrix(text) {
    const bytes = utf8Bytes(String(text || ''));
    let ver = 1;
    while (ver <= 10) {
      const lenBits = ver <= 9 ? 8 : 16;
      const cap = VERSION_M[ver][0];
      const neededBits = 4 + lenBits + bytes.length * 8;
      if (neededBits <= cap * 8) break;
      ver++;
    }
    if (ver > 10) throw new Error('QR payload too long');

    const [totalData, ecPerBlock, b1, d1, b2, d2, align] = VERSION_M[ver];
    const bits = [];
    const pushBits = (val, n) => {
      for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };

    // Byte mode indicator (0100)
    pushBits(0x4, 4);
    pushBits(bytes.length, ver <= 9 ? 8 : 16);
    for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

    // Terminator + pad to byte boundary
    const maxBits = totalData * 8;
    const term = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCodewords = new Uint8Array(totalData);
    let cwIdx = 0;
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dataCodewords[cwIdx++] = b;
    }
    const PAD = [0xec, 0x11];
    let padIdx = 0;
    while (cwIdx < totalData) {
      dataCodewords[cwIdx++] = PAD[padIdx++ & 1];
    }

    // Split into RS blocks & interleave
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < b1; i++) {
      const slice = dataCodewords.slice(offset, offset + d1);
      offset += d1;
      dataBlocks.push(slice);
      ecBlocks.push(rsRemainder(slice, ecPerBlock));
    }
    for (let i = 0; i < b2; i++) {
      const slice = dataCodewords.slice(offset, offset + d2);
      offset += d2;
      dataBlocks.push(slice);
      ecBlocks.push(rsRemainder(slice, ecPerBlock));
    }

    const finalBytes = [];
    const maxDataLen = Math.max(d1, d2);
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < dataBlocks.length; b++) {
        if (i < dataBlocks[b].length) finalBytes.push(dataBlocks[b][i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        finalBytes.push(ecBlocks[b][i]);
      }
    }

    const size = ver * 4 + 17;
    const mat = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    function setFunc(r, c, dark) {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      mat[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    }

    function drawFinder(top, left) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = top + dr;
          const c = left + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const dark =
            (dr >= 0 && dr <= 6 && (dc === 0 || dc === 6)) ||
            (dc >= 0 && dc <= 6 && (dr === 0 || dr === 6)) ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
          setFunc(r, c, dark);
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Alignment patterns
    for (let i = 0; i < align.length; i++) {
      for (let j = 0; j < align.length; j++) {
        const cr = align[i];
        const cc = align[j];
        if (isFunc[cr][cc]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dist = Math.max(Math.abs(dr), Math.abs(dc));
            setFunc(cr + dr, cc + dc, dist !== 1);
          }
        }
      }
    }

    // Reserve format info areas + dark module
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        setFunc(8, i, false);
        setFunc(i, 8, false);
      }
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, size - 1 - i, false);
      setFunc(size - 1 - i, 8, false);
    }
    setFunc(size - 8, 8, true);

    // Version info for >= 7
    if (ver >= 7 && VERSION_INFO[ver]) {
      const vbits = VERSION_INFO[ver];
      for (let i = 0; i < 18; i++) {
        const dark = ((vbits >>> i) & 1) === 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setFunc(a, b, dark);
        setFunc(b, a, dark);
      }
    }

    // Place data bits in upward/downward zigzag
    const dataBits = [];
    for (let i = 0; i < finalBytes.length; i++) {
      for (let b = 7; b >= 0; b--) dataBits.push((finalBytes[i] >>> b) & 1);
    }
    let bitIdx = 0;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = right - dx;
          if (!isFunc[r][c]) {
            mat[r][c] = bitIdx < dataBits.length ? dataBits[bitIdx++] : 0;
          }
        }
      }
      upward = !upward;
    }

    function applyFormat(grid, mask) {
      const fmt = FORMAT_M[mask];
      for (let i = 0; i <= 5; i++) grid[8][i] = (fmt >>> (14 - i)) & 1;
      grid[8][7] = (fmt >>> 8) & 1;
      grid[8][8] = (fmt >>> 7) & 1;
      grid[7][8] = (fmt >>> 6) & 1;
      for (let i = 0; i <= 5; i++) grid[5 - i][8] = (fmt >>> (5 - i)) & 1;

      for (let i = 0; i <= 7; i++) grid[8][size - 1 - i] = (fmt >>> i) & 1;
      for (let i = 0; i <= 6; i++) grid[size - 1 - i][8] = (fmt >>> (14 - i)) & 1;
      grid[size - 8][8] = 1;
    }

    function maskPredicate(mask, r, c) {
      switch (mask) {
        case 0: return (r + c) % 2 === 0;
        case 1: return r % 2 === 0;
        case 2: return c % 3 === 0;
        case 3: return (r + c) % 3 === 0;
        case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
        case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
        default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      }
    }

    function penalty(grid) {
      let score = 0;
      // N1: consecutive modules in rows/cols
      for (let r = 0; r < size; r++) {
        let runColor = grid[r][0];
        let runLen = 1;
        for (let c = 1; c < size; c++) {
          if (grid[r][c] === runColor) runLen++;
          else {
            if (runLen >= 5) score += 3 + (runLen - 5);
            runColor = grid[r][c];
            runLen = 1;
          }
        }
        if (runLen >= 5) score += 3 + (runLen - 5);
      }
      for (let c = 0; c < size; c++) {
        let runColor = grid[0][c];
        let runLen = 1;
        for (let r = 1; r < size; r++) {
          if (grid[r][c] === runColor) runLen++;
          else {
            if (runLen >= 5) score += 3 + (runLen - 5);
            runColor = grid[r][c];
            runLen = 1;
          }
        }
        if (runLen >= 5) score += 3 + (runLen - 5);
      }
      // N2: 2x2 blocks
      for (let r = 0; r < size - 1; r++) {
        for (let c = 0; c < size - 1; c++) {
          const v = grid[r][c];
          if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
            score += 3;
          }
        }
      }
      // N4: dark balance
      let dark = 0;
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) dark += grid[r][c];
      const pct = Math.abs(Math.round((dark * 100) / (size * size)) - 50);
      score += Math.floor(pct / 5) * 10;
      return score;
    }

    let bestGrid = null;
    let bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const grid = mat.map((row, r) =>
        row.map((val, c) => (isFunc[r][c] ? val : maskPredicate(mask, r, c) ? val ^ 1 : val))
      );
      applyFormat(grid, mask);
      const p = penalty(grid);
      if (p < bestScore) {
        bestScore = p;
        bestGrid = grid;
      }
    }

    return { version: ver, size, modules: bestGrid };
  }

  function renderSvg(text, opts) {
    const options = opts || {};
    const { size, modules } = encodeMatrix(text);
    const quiet = options.quiet ?? 3;
    const total = size + quiet * 2;
    const fg = options.fg || '#162447';
    const bg = options.bg || '#FFFFFF';
    const rects = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (modules[r][c]) {
          const x = c + quiet;
          const y = r + quiet;
          rects.push(`<rect x="${x}" y="${y}" width="1" height="1" rx="0.22"/>`);
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="geometricPrecision" role="img" aria-label="下载二维码"><rect width="${total}" height="${total}" fill="${bg}" rx="1.6"/><g fill="${fg}">${rects.join('')}</g></svg>`;
  }

  const api = { encodeMatrix, renderSvg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.XiaoanQR = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
