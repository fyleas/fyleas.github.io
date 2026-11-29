/* Pure-JS Offline QR Code SVG Generator (ISO/IEC 18004 Byte Mode, Versions 1-6, ECC Level L) */
(function () {
    'use strict';

    // GF(256) exp/log tables with primitive polynomial 0x11d
    const EXP = new Uint8Array(512);
    const LOG = new Uint8Array(256);
    for (let i = 0, x = 1; i < 255; i++) {
        EXP[i] = x;
        LOG[x] = i;
        x = (x << 1) ^ (x & 0x80 ? 0x11d : 0);
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

    function gfMul(a, b) {
        return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];
    }

    function rsGenPoly(deg) {
        let poly = [1];
        for (let i = 0; i < deg; i++) {
            const next = new Array(poly.length + 1).fill(0);
            for (let j = 0; j < poly.length; j++) {
                next[j] ^= poly[j];
                next[j + 1] ^= gfMul(poly[j], EXP[i]);
            }
            poly = next;
        }
        return poly;
    }

    function rsRemainder(data, ecLen) {
        const gen = rsGenPoly(ecLen);
        const buf = new Uint8Array(data.length + ecLen);
        buf.set(data);
        for (let i = 0; i < data.length; i++) {
            const coef = buf[i];
            if (coef !== 0) {
                for (let j = 0; j < gen.length; j++) buf[i + j] ^= gfMul(gen[j], coef);
            }
        }
        return buf.slice(data.length);
    }

    // Version 1-6 Level L table: [totalDataBytes, ecBytesPerBlock, numBlocks, alignmentCoords]
    const VERSIONS = [
        null,
        [19, 7, 1, []],
        [34, 10, 1, [6, 18]],
        [55, 15, 1, [6, 22]],
        [80, 20, 1, [6, 26]],
        [108, 26, 1, [6, 30]],
        [136, 18, 2, [6, 34]],
    ];

    function buildQrMatrix(text) {
        const bytes = new TextEncoder().encode(String(text || 'https://fyleas.github.io/'));
        let ver = 1;
        while (ver < VERSIONS.length && (bytes.length + 2) > VERSIONS[ver][0]) ver++;
        if (ver >= VERSIONS.length) ver = VERSIONS.length - 1;

        const [dataCap, ecLen, blocks, align] = VERSIONS[ver];
        const size = ver * 4 + 17;

        // Encode Byte Mode (0100) + length (8-bit for v1-9) + payload + terminator + pad
        const bits = [];
        const pushBits = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
        pushBits(0b0100, 4);
        pushBits(Math.min(bytes.length, dataCap - 2), 8);
        for (let i = 0; i < Math.min(bytes.length, dataCap - 2); i++) pushBits(bytes[i], 8);
        pushBits(0, Math.min(4, dataCap * 8 - bits.length));
        while (bits.length % 8) bits.push(0);

        const cw = [];
        for (let i = 0; i < bits.length; i += 8) {
            let b = 0;
            for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
            cw.push(b);
        }
        for (let i = 0; cw.length < dataCap; i++) cw.push(i % 2 === 0 ? 0xec : 0x11);

        // Interleave RS blocks (Version 1-5: 1 block, Version 6: 2 equal 68-byte blocks)
        const blkSize = Math.floor(dataCap / blocks);
        const dataBlks = [];
        const ecBlks = [];
        for (let b = 0; b < blocks; b++) {
            const slice = cw.slice(b * blkSize, (b + 1) * blkSize);
            dataBlks.push(slice);
            ecBlks.push(Array.from(rsRemainder(slice, ecLen)));
        }
        const finalBytes = [];
        for (let i = 0; i < blkSize; i++) for (let b = 0; b < blocks; b++) finalBytes.push(dataBlks[b][i]);
        for (let i = 0; i < ecLen; i++) for (let b = 0; b < blocks; b++) finalBytes.push(ecBlks[b][i]);

        const finalBits = [];
        finalBytes.forEach((v) => { for (let i = 7; i >= 0; i--) finalBits.push((v >> i) & 1); });

        // Initialize grid (-1 = unset, 0/1 = light/dark) and reserved map
        const grid = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
        const res = Array.from({ length: size }, () => new Uint8Array(size));

        function putFinder(r0, c0) {
            for (let r = -1; r <= 7; r++) {
                for (let c = -1; c <= 7; c++) {
                    const rr = r0 + r, cc = c0 + c;
                    if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
                    const on = r >= 0 && r <= 6 && c >= 0 && c <= 6 &&
                        (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
                    grid[rr][cc] = on ? 1 : 0;
                    res[rr][cc] = 1;
                }
            }
        }
        putFinder(0, 0);
        putFinder(0, size - 7);
        putFinder(size - 7, 0);

        if (align.length >= 2) {
            for (const r0 of align) {
                for (const c0 of align) {
                    if (res[r0][c0]) continue;
                    for (let r = -2; r <= 2; r++) {
                        for (let c = -2; c <= 2; c++) {
                            grid[r0 + r][c0 + c] = (Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0)) ? 1 : 0;
                            res[r0 + r][c0 + c] = 1;
                        }
                    }
                }
            }
        }

        for (let i = 8; i < size - 8; i++) {
            grid[6][i] = i % 2 === 0 ? 1 : 0; res[6][i] = 1;
            grid[i][6] = i % 2 === 0 ? 1 : 0; res[i][6] = 1;
        }
        grid[size - 8][8] = 1; res[size - 8][8] = 1;

        // Reserve format info spots
        for (let i = 0; i < 9; i++) {
            if (i < size) { res[8][i] = 1; res[i][8] = 1; }
        }
        for (let i = 0; i < 8; i++) {
            res[8][size - 1 - i] = 1;
            if (i < 7) res[size - 1 - i][8] = 1;
        }

        // Place data bits with mask 0 ((r + c) % 2 === 0) directly and cleanly
        let bitIdx = 0;
        let up = true;
        for (let col = size - 1; col >= 1; col -= 2) {
            if (col === 6) col--;
            for (let step = 0; step < size; step++) {
                const r = up ? size - 1 - step : step;
                for (let dc = 0; dc < 2; dc++) {
                    const c = col - dc;
                    if (res[r][c]) continue;
                    const bit = bitIdx < finalBits.length ? finalBits[bitIdx++] : 0;
                    const masked = ((r + c) % 2 === 0) ? (bit ^ 1) : bit;
                    grid[r][c] = masked;
                }
            }
            up = !up;
        }

        // Format info for ECC L (01) + Mask 0 (000) -> 15-bit BCH + XOR 0x5412 => 0b111011111000100 (0x77c4)
        const fmt = 0x77c4;
        const fmtBits = Array.from({ length: 15 }, (_, i) => (fmt >> (14 - i)) & 1);
        for (let i = 0; i < 6; i++) grid[8][i] = fmtBits[i];
        grid[8][7] = fmtBits[6];
        grid[8][8] = fmtBits[7];
        grid[7][8] = fmtBits[8];
        for (let i = 0; i < 6; i++) grid[5 - i][8] = fmtBits[9 + i];

        for (let i = 0; i < 7; i++) grid[size - 1 - i][8] = fmtBits[i];
        for (let i = 0; i < 8; i++) grid[8][size - 8 + i] = fmtBits[7 + i];

        return grid;
    }

    function createQrSvg(url, pxSize) {
        const grid = buildQrMatrix(url);
        const n = grid.length;
        const pad = 4;
        const vb = n + pad * 2;
        const svgNS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('viewBox', `0 0 ${vb} ${vb}`);
        svg.setAttribute('width', String(pxSize || 160));
        svg.setAttribute('height', String(pxSize || 160));
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', `Κωδικός QR για ${url}`);

        const bg = document.createElementNS(svgNS, 'rect');
        bg.setAttribute('width', String(vb));
        bg.setAttribute('height', String(vb));
        bg.setAttribute('fill', '#ffffff');
        svg.append(bg);

        let d = '';
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                if (grid[r][c] === 1) d += `M${c + pad},${r + pad}h1v1h-1z`;
            }
        }
        const path = document.createElementNS(svgNS, 'path');
        path.setAttribute('d', d);
        path.setAttribute('fill', '#17130f');
        svg.append(path);
        return svg;
    }

    window.AthosQR = { createSvg: createQrSvg };
})();
