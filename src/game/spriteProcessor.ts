import type { BarFillBounds, LoadedAssets, SpriteAsset } from './types';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(new Error(`Failed to load ${src}: ${String(e)}`));
    img.src = src;
  });
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function edgeFloodRemove(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  isBg: (r: number, g: number, b: number, a: number) => boolean,
  seeds?: Array<[number, number]>
) {
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const tryPush = (x: number, y: number) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const idx = y * w + x;
    if (visited[idx]) return;
    const p = idx * 4;
    if (isBg(data[p], data[p + 1], data[p + 2], data[p + 3])) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  if (seeds && seeds.length > 0) {
    for (const [sx, sy] of seeds) tryPush(sx, sy);
  } else {
    for (let x = 0; x < w; x++) {
      tryPush(x, 0);
      tryPush(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      tryPush(0, y);
      tryPush(w - 1, y);
    }
  }

  while (head < tail) {
    const idx = queue[head++];
    const p = idx * 4;
    data[p + 3] = 0;
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) tryPush(x - 1, y);
    if (x < w - 1) tryPush(x + 1, y);
    if (y > 0) tryPush(x, y - 1);
    if (y < h - 1) tryPush(x, y + 1);
  }
}

function removeEnclosedBgPockets(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  isBg: (r: number, g: number, b: number, a: number) => boolean,
  minClusterSize = 20
) {
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const start = y * w + x;
      if (visited[start]) continue;
      const sp = start * 4;
      if (data[sp + 3] <= 20 || !isBg(data[sp], data[sp + 1], data[sp + 2], data[sp + 3])) continue;

      let head = 0;
      let tail = 0;
      visited[start] = 1;
      queue[tail++] = start;

      while (head < tail) {
        const idx = queue[head++];
        const cx = idx % w;
        const cy = (idx - cx) / w;
        const neighbors: Array<[number, number]> = [
          [cx - 1, cy],
          [cx + 1, cy],
          [cx, cy - 1],
          [cx, cy + 1],
        ];
        for (const [nx, ny] of neighbors) {
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          const nIdx = ny * w + nx;
          if (visited[nIdx]) continue;
          const np = nIdx * 4;
          if (data[np + 3] <= 20 || !isBg(data[np], data[np + 1], data[np + 2], data[np + 3])) continue;
          visited[nIdx] = 1;
          queue[tail++] = nIdx;
        }
      }

      if (tail >= minClusterSize) {
        for (let k = 0; k < tail; k++) {
          data[queue[k] * 4 + 3] = 0;
        }
      }
    }
  }
}

function trimCanvas(srcCanvas: HTMLCanvasElement, pad = 0): SpriteAsset {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const ctx = srcCanvas.getContext('2d', { willReadFrequently: true })!;
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (d[p + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (d[p] + d[p + 1] + d[p + 2] > 90) {
          rSum += d[p];
          gSum += d[p + 1];
          bSum += d[p + 2];
          count++;
        }
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { canvas: srcCanvas, width: w, height: h, accentColor: '#ef4444' };
  }

  const cw = maxX - minX + 1 + pad * 2;
  const ch = maxY - minY + 1 + pad * 2;
  const [out, outCtx] = makeCanvas(cw, ch);
  outCtx.drawImage(srcCanvas, minX, minY, maxX - minX + 1, maxY - minY + 1, pad, pad, maxX - minX + 1, maxY - minY + 1);

  const avgR = count > 0 ? Math.round(rSum / count) : 239;
  const avgG = count > 0 ? Math.round(gSum / count) : 68;
  const avgB = count > 0 ? Math.round(bSum / count) : 68;

  return {
    canvas: out,
    width: cw,
    height: ch,
    accentColor: `rgb(${avgR},${avgG},${avgB})`,
  };
}

function extractConnectedSprites(
  canvas: HTMLCanvasElement,
  minSize: number,
  mergeGap: number
): SpriteAsset[] {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const d = ctx.getImageData(0, 0, w, h).data;
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);

  interface Box {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    pixels: number;
  }

  const rawBoxes: Box[] = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const startIdx = y * w + x;
      if (visited[startIdx]) continue;
      if (d[startIdx * 4 + 3] <= 24) continue;

      let head = 0;
      let tail = 0;
      visited[startIdx] = 1;
      queue[tail++] = startIdx;

      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let pixels = 0;

      while (head < tail) {
        const idx = queue[head++];
        pixels++;
        const cx = idx % w;
        const cy = (idx - cx) / w;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = cx + dx;
            const ny = cy + dy;
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
            const nIdx = ny * w + nx;
            if (visited[nIdx] || d[nIdx * 4 + 3] <= 24) continue;
            visited[nIdx] = 1;
            queue[tail++] = nIdx;
          }
        }
      }

      if (pixels >= 16) {
        rawBoxes.push({ minX, minY, maxX, maxY, pixels });
      }
    }
  }

  // Merge boxes that are within mergeGap pixels (keeps detached weapon tips / horns together)
  const boxes = [...rawBoxes];
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        const overlapX = a.minX - mergeGap <= b.maxX && b.minX - mergeGap <= a.maxX;
        const overlapY = a.minY - mergeGap <= b.maxY && b.minY - mergeGap <= a.maxY;
        if (overlapX && overlapY) {
          a.minX = Math.min(a.minX, b.minX);
          a.minY = Math.min(a.minY, b.minY);
          a.maxX = Math.max(a.maxX, b.maxX);
          a.maxY = Math.max(a.maxY, b.maxY);
          a.pixels += b.pixels;
          boxes.splice(j, 1);
          merged = true;
          break;
        }
      }
      if (merged) break;
    }
  }

  const results: SpriteAsset[] = [];
  for (const box of boxes) {
    const bw = box.maxX - box.minX + 1;
    const bh = box.maxY - box.minY + 1;
    if (bw < minSize || bh < minSize) continue;
    const [sub, subCtx] = makeCanvas(bw, bh);
    subCtx.drawImage(canvas, box.minX, box.minY, bw, bh, 0, 0, bw, bh);
    results.push(trimCanvas(sub));
  }
  return results;
}

function removeFringeHalos(data: Uint8ClampedArray, w: number, h: number, bgR: number, bgG: number, bgB: number) {
  const alphaCopy = new Uint8ClampedArray(w * h);
  for (let i = 0; i < w * h; i++) alphaCopy[i] = data[i * 4 + 3];

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (alphaCopy[idx] === 0) continue;
      const hasTransparentNeighbor =
        alphaCopy[idx - 1] === 0 ||
        alphaCopy[idx + 1] === 0 ||
        alphaCopy[idx - w] === 0 ||
        alphaCopy[idx + w] === 0;
      if (!hasTransparentNeighbor) continue;
      const dr = Math.abs(data[p] - bgR);
      const dg = Math.abs(data[p + 1] - bgG);
      const db = Math.abs(data[p + 2] - bgB);
      if (dr + dg + db < 110) {
        data[p + 3] = 0;
      }
    }
  }
}

function keepLargestComponent(data: Uint8ClampedArray, w: number, h: number) {
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let bestPixels: number[] = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const start = y * w + x;
      if (visited[start] || data[start * 4 + 3] <= 20) continue;
      let head = 0;
      let tail = 0;
      visited[start] = 1;
      queue[tail++] = start;
      const comp: number[] = [];

      while (head < tail) {
        const idx = queue[head++];
        comp.push(idx);
        const cx = idx % w;
        const cy = (idx - cx) / w;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = cx + dx;
            const ny = cy + dy;
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
            const nIdx = ny * w + nx;
            if (visited[nIdx] || data[nIdx * 4 + 3] <= 20) continue;
            visited[nIdx] = 1;
            queue[tail++] = nIdx;
          }
        }
      }

      if (comp.length > bestPixels.length) {
        for (const oldIdx of bestPixels) data[oldIdx * 4 + 3] = 0;
        bestPixels = comp;
      } else {
        for (const oldIdx of comp) data[oldIdx * 4 + 3] = 0;
      }
    }
  }
}

function pixelateSprite(asset: SpriteAsset, targetWidth: number): SpriteAsset {
  const tw = Math.max(16, Math.min(asset.width, targetWidth));
  const th = Math.max(1, Math.round(asset.height * (tw / asset.width)));
  const [pc, pCtx] = makeCanvas(tw, th);
  pCtx.imageSmoothingEnabled = false;
  pCtx.drawImage(asset.canvas, 0, 0, asset.width, asset.height, 0, 0, tw, th);
  const pId = pCtx.getImageData(0, 0, tw, th);
  const pd = pId.data;
  for (let i = 0; i < pd.length; i += 4) {
    pd[i + 3] = pd[i + 3] < 130 ? 0 : 255;
  }
  pCtx.putImageData(pId, 0, 0);
  return {
    canvas: pc,
    width: tw,
    height: th,
    accentColor: asset.accentColor,
  };
}

export interface LoadingGraphicAsset {
  empty: SpriteAsset;
  full: SpriteAsset;
  barBounds: BarFillBounds;
}

export async function loadLoadingGraphic(): Promise<LoadingGraphicAsset> {
  const img = await loadImage('/assets/aistudio/loading-screen-pixel-style-progress-260nw-2725793813_09e3c8b7.jpg');
  const w = img.width;
  const h = img.height;
  const [c, ctx] = makeCanvas(w, h);
  ctx.drawImage(img, 0, 0);
  const id = ctx.getImageData(0, 0, w, h);
  const d = id.data;

  // 1. Detect and remove bottom Shutterstock white watermark strip
  let wmTop = Math.floor(h * 0.87);
  for (let y = h - 1; y >= Math.floor(h * 0.72); y--) {
    let bright = 0;
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (d[p] > 170 && d[p + 1] > 170 && d[p + 2] > 170) bright++;
    }
    if (bright > w * 0.25) {
      wmTop = y;
    } else if (y < wmTop - 2) {
      break;
    }
  }
  const clearStart = Math.max(0, wmTop - 3);
  for (let y = clearStart; y < h; y++) {
    for (let x = 0; x < w; x++) {
      d[(y * w + x) * 4 + 3] = 0;
    }
  }

  // 2. Flood-remove solid outer black background
  edgeFloodRemove(d, w, h, (r, g, b, a) => a < 20 || (r < 34 && g < 34 && b < 34));
  removeFringeHalos(d, w, h, 0, 0, 0);

  // 3. Find the empty gap between "LOADING" text and the progress bar below it,
  //    then punch out enclosed black holes inside O, A, D in the text region only.
  let firstBrightY = -1;
  let splitY = Math.floor(h * 0.44);
  for (let y = 0; y < clearStart; y++) {
    let hasBright = false;
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (d[p + 3] > 20 && (d[p] > 110 || d[p + 1] > 110 || d[p + 2] > 110)) {
        hasBright = true;
        break;
      }
    }
    if (hasBright && firstBrightY === -1) {
      firstBrightY = y;
    } else if (!hasBright && firstBrightY !== -1 && y > firstBrightY + 6) {
      splitY = y;
      break;
    }
  }

  for (let y = 0; y < splitY; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (d[p + 3] > 20 && d[p] < 46 && d[p + 1] < 46 && d[p + 2] < 46) {
        d[p + 3] = 0;
      }
    }
  }

  ctx.putImageData(id, 0, 0);
  const fullBase = trimCanvas(c, 1);
  const tw = fullBase.width;
  const th = fullBase.height;

  // Locate the white-framed progress bar in the lower half of the trimmed image
  const [emptyC, emptyCtx] = makeCanvas(tw, th);
  emptyCtx.drawImage(fullBase.canvas, 0, 0);
  const emptyId = emptyCtx.getImageData(0, 0, tw, th);
  const ed = emptyId.data;

  const [fullC, fullCtx] = makeCanvas(tw, th);
  fullCtx.drawImage(fullBase.canvas, 0, 0);
  const fullId = fullCtx.getImageData(0, 0, tw, th);
  const fd = fullId.data;

  const barSearchY0 = Math.floor(th * 0.48);
  let barTop = th;
  let barBot = 0;
  let barLeft = tw;
  let barRight = 0;
  for (let y = barSearchY0; y < th; y++) {
    for (let x = 0; x < tw; x++) {
      const p = (y * tw + x) * 4;
      if (ed[p + 3] > 20 && ed[p] > 200 && ed[p + 1] > 200 && ed[p + 2] > 200) {
        if (y < barTop) barTop = y;
        if (y > barBot) barBot = y;
        if (x < barLeft) barLeft = x;
        if (x > barRight) barRight = x;
      }
    }
  }

  const innerLeft = Math.min(tw - 1, barLeft + 3);
  const innerRight = Math.max(innerLeft + 1, barRight - 3);
  const innerTop = Math.min(th - 1, barTop + 3);
  const innerBot = Math.max(innerTop + 1, barBot - 3);

  // Build empty variant (dark recessed inner track while preserving LOADING + white frame)
  for (let y = innerTop; y <= innerBot; y++) {
    for (let x = innerLeft; x <= innerRight; x++) {
      const p = (y * tw + x) * 4;
      ed[p] = 8;
      ed[p + 1] = 12;
      ed[p + 2] = 22;
      ed[p + 3] = 255;
    }
  }

  // Find last colorful block column in full variant & extend blocks cleanly to innerRight for 100% fill
  let lastBlockX = innerLeft;
  for (let x = innerRight; x >= innerLeft; x--) {
    let colLit = 0;
    for (let y = innerTop + 2; y <= innerBot - 2; y++) {
      const p = (y * tw + x) * 4;
      if (fd[p] + fd[p + 1] + fd[p + 2] > 180) colLit++;
    }
    if (colLit >= Math.max(3, (innerBot - innerTop) * 0.45)) {
      lastBlockX = x;
      break;
    }
  }

  const sampleSpan = Math.max(12, Math.min(28, lastBlockX - innerLeft));
  const blockSrcStart = Math.max(innerLeft, lastBlockX - sampleSpan);
  if (lastBlockX > innerLeft + 20 && lastBlockX < innerRight - 4) {
    for (let x = lastBlockX + 1; x <= innerRight; x++) {
      const t = (x - lastBlockX) / Math.max(1, innerRight - lastBlockX);
      const srcX = blockSrcStart + ((x - lastBlockX) % sampleSpan);
      for (let y = innerTop; y <= innerBot; y++) {
        const dp = (y * tw + x) * 4;
        const sp = (y * tw + srcX) * 4;
        const lum = fd[sp] + fd[sp + 1] + fd[sp + 2];
        if (lum < 90) {
          fd[dp] = 8;
          fd[dp + 1] = 12;
          fd[dp + 2] = 22;
        } else {
          // Smoothly shift cyan-blue blocks into bright emerald-cyan toward 100%
          fd[dp] = Math.max(0, Math.round(fd[sp] * (1 - t * 0.45)));
          fd[dp + 1] = Math.min(255, Math.round(fd[sp + 1] + t * 28));
          fd[dp + 2] = Math.min(255, Math.round(fd[sp + 2] + t * 35));
        }
        fd[dp + 3] = 255;
      }
    }
  }

  emptyCtx.putImageData(emptyId, 0, 0);
  fullCtx.putImageData(fullId, 0, 0);

  return {
    empty: { canvas: emptyC, width: tw, height: th, accentColor: '#facc15' },
    full: { canvas: fullC, width: tw, height: th, accentColor: '#38bdf8' },
    barBounds: {
      startPct: innerLeft / tw,
      endPct: (innerRight + 1) / tw,
    },
  };
}

export async function loadAndProcessAssets(onProgress?: (progress: number) => void): Promise<LoadedAssets> {
  const urls = [
    '/assets/aistudio/original-487e7fe4e35afef3d8f4af1123609fa2_0730216c.png',
    '/assets/aistudio/images__4__b3cc723d.png',
    '/assets/aistudio/Level-Logo-Maker_ad4cdb5b.png',
    '/assets/aistudio/pixel-art-ui-button_735839-1396_d8a055e6.jpg',
    '/assets/aistudio/creative-design-retro-button-new-game-message-retro-button-new-game-message-121736909_17eef6b9.jpg',
    '/assets/aistudio/1-2-resume-png-picture-200x200_4dba312e.png',
    '/assets/aistudio/images__5__62da7b6c.png',
    '/assets/aistudio/images__5__e932c879.png',
    '/assets/aistudio/images__6__32f70ed8.jpeg',
    '/assets/aistudio/images__7__b4014526.jpeg',
    '/assets/aistudio/images__8__9d9e2c7e.jpeg',
    '/assets/aistudio/images__4__61a88871.jpeg',
    '/assets/aistudio/images__3__3bf21f42.png',
    '/assets/aistudio/dfvc9su-727f1fd8-8f58-4a2b-a0b6-241a37809666_ef1b84a8.png',
    '/assets/aistudio/game-over-red-icon-ui-vector-cartoon-design-header-transparent-background-371640585_5b36b296.jpg',
    '/assets/aistudio/1d791fb60573b2371f7ca8b94a29dfe2_7e075d09.jpg',
    '/assets/aistudio/images__2__f28e6306.png',
    '/assets/aistudio/cd91e381b014efc3095a841687533ac6_976c9f1f.jpg',
    '/assets/aistudio/top-down-alien-space-ship-shooter-game-sprite-vector_dfceac60.jpg',
    '/assets/aistudio/images__6__39941737.png',
    '/assets/aistudio/images__11__ef67655d.jpeg',
    '/assets/aistudio/b9718fbe055c86ade6c2c590e5065c54_e1abe5d9.jpg',
    '/assets/aistudio/cHJpdmF0ZS9sci9pbWFnZXMvd2Vic2l0ZS8yMDIyLTA1L2Zyc3Vuc2V0X2FmdGVyZ2xvd19icmlnaHRfc2t5XzEtaW1hZ2Uta3liY2tyMXEuanBn_8a93a518.jpg',
    '/assets/aistudio/360_F_788648684_4OKAxQxeUQ36Cc6DxxSLJCvFg3tT48py_b1d6029d.jpg',
    '/assets/aistudio/images__11__5a91593d.jpeg',
    '/assets/aistudio/st_small_507x507-pad_600x600_f8f8f8_0b45be11.jpg',
    '/assets/aistudio/images__14__c9d64cc3.jpeg',
    '/assets/aistudio/images__13__09545249.jpeg',
    '/assets/aistudio/images__15__48d1e7c1.jpeg',
    '/assets/aistudio/pixel-art-2d-male-human-character-full-body-64x64-pixel-art-c0a2_4714b569.png',
    '/assets/aistudio/images__16__8c2a94d0.jpeg',
    '/assets/aistudio/2018100120304900-04ea7795f2895453ff601f3c5a95acf5-e1538515850354_72812228.jpg',
    '/assets/aistudio/images__12__1b9a0859.jpeg',
    '/assets/aistudio/images__11__e131c9fc.jpeg',
  ];

  let loadedCount = 0;
  const totalCount = urls.length;
  const [
    logoImg,
    playImg,
    levelImg,
    saveImg,
    newGameImg,
    resumeImg,
    exitImg,
    winImg,
    nextImg,
    healthBarImg,
    shieldBarImg,
    bulletImg,
    reloadImg,
    pistolImg,
    gameOverImg,
    monsters1Img,
    monsters2Img,
    aliensImg,
    shipsImg,
    bg1Img,
    bg2Img,
    bg3Img,
    bg4Img,
    bg5Img,
    bossSheetImg,
    barrelImg,
    soundImg,
    pauseImg,
    genieImg,
    manImg,
    skullImg,
    thanksLogoImg,
    storyBgFirstImg,
    storyBgLastImg,
  ] = await Promise.all(
    urls.map((url) =>
      loadImage(url).then((img) => {
        loadedCount += 1;
        onProgress?.(loadedCount / totalCount);
        return img;
      })
    )
  );

  // 1. DANGER AREA Logo (lavender-grey outer bg)
  const logo = (() => {
    const [c, ctx] = makeCanvas(logoImg.width, logoImg.height);
    ctx.drawImage(logoImg, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    const br = id.data[0], bg = id.data[1], bb = id.data[2];
    edgeFloodRemove(id.data, c.width, c.height, (r, g, b) => {
      return Math.abs(r - br) + Math.abs(g - bg) + Math.abs(b - bb) < 75;
    });
    ctx.putImageData(id, 0, 0);
    return trimCanvas(c, 2);
  })();

  // 2. PLAY Button (remove fake grey/white checkerboard, preserve black frame + green PLAY)
  const playBtn = (() => {
    const [c, ctx] = makeCanvas(playImg.width, playImg.height);
    ctx.drawImage(playImg, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    edgeFloodRemove(id.data, c.width, c.height, (r, g, b) => {
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      return sat < 24 && r > 155;
    });
    ctx.putImageData(id, 0, 0);
    return trimCanvas(c, 0);
  })();

  // 2a-0. LEVEL Button (remove white outer background + FLAMINGTEXT.COM bottom-right watermark while preserving interior white gradient)
  const levelBtn = (() => {
    const w = levelImg.width;
    const h = levelImg.height;
    const [c, ctx] = makeCanvas(w, h);
    ctx.drawImage(levelImg, 0, 0);
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;
    edgeFloodRemove(d, w, h, (r, g, b, a) => a < 20 || (r > 215 && g > 215 && b > 215));
    // Remove small disconnected watermark glyphs (FLAMINGTEXT.COM) while keeping all 5 LEVEL letters
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const start = y * w + x;
        if (visited[start] || d[start * 4 + 3] <= 20) continue;
        let head = 0;
        let tail = 0;
        visited[start] = 1;
        queue[tail++] = start;
        const comp: number[] = [];
        while (head < tail) {
          const idx = queue[head++];
          comp.push(idx);
          const cx = idx % w;
          const cy = (idx - cx) / w;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              const nx = cx + dx;
              const ny = cy + dy;
              if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
              const nIdx = ny * w + nx;
              if (visited[nIdx] || d[nIdx * 4 + 3] <= 20) continue;
              visited[nIdx] = 1;
              queue[tail++] = nIdx;
            }
          }
        }
        if (comp.length < 450) {
          for (const idx of comp) d[idx * 4 + 3] = 0;
        }
      }
    }
    removeFringeHalos(d, w, h, 255, 255, 255);
    ctx.putImageData(id, 0, 0);
    return trimCanvas(c, 1);
  })();

  // 2a-1. SAVE Button (remove pure white outer background while keeping interior corner highlights)
  const saveBtn = (() => {
    const [c, ctx] = makeCanvas(saveImg.width, saveImg.height);
    ctx.drawImage(saveImg, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    edgeFloodRemove(id.data, c.width, c.height, (r, g, b, a) => a < 20 || (r > 224 && g > 224 && b > 224));
    removeFringeHalos(id.data, c.width, c.height, 255, 255, 255);
    ctx.putImageData(id, 0, 0);
    return trimCanvas(c, 0);
  })();

  // 2a-2. NEW GAME Button (remove outer white background + clean faint dreamstime watermark on grey face)
  const newGameBtn = (() => {
    const [c, ctx] = makeCanvas(newGameImg.width, newGameImg.height);
    ctx.drawImage(newGameImg, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    edgeFloodRemove(id.data, c.width, c.height, (r, g, b, a) => a < 20 || (r > 224 && g > 224 && b > 224));
    removeFringeHalos(id.data, c.width, c.height, 255, 255, 255);
    ctx.putImageData(id, 0, 0);
    const trimmed = trimCanvas(c, 0);
    const tw = trimmed.width;
    const th = trimmed.height;
    const tCtx = trimmed.canvas.getContext('2d', { willReadFrequently: true })!;
    const tId = tCtx.getImageData(0, 0, tw, th);
    const d = tId.data;
    const x0 = Math.floor(tw * 0.08);
    const x1 = Math.ceil(tw * 0.92);
    const y0 = Math.floor(th * 0.18);
    const y1 = Math.ceil(th * 0.82);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const p = (y * tw + x) * 4;
        if (d[p + 3] < 20) continue;
        const r = d[p], g = d[p + 1], b = d[p + 2];
        const minC = Math.min(r, g, b);
        const maxC = Math.max(r, g, b);
        if (minC > 165 && maxC - minC < 26) {
          d[p] = 220;
          d[p + 1] = 219;
          d[p + 2] = 214;
        } else if (maxC < 85) {
          d[p] = 0;
          d[p + 1] = 0;
          d[p + 2] = 0;
        }
      }
    }
    tCtx.putImageData(tId, 0, 0);
    return trimmed;
  })();

  // 2a-3. RESUME Button (strip outer white/drop-shadow outside black border & lightly pixelate)
  const resumeBtn = (() => {
    const [c, ctx] = makeCanvas(resumeImg.width, resumeImg.height);
    ctx.drawImage(resumeImg, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    edgeFloodRemove(id.data, c.width, c.height, (r, g, b, a) => {
      if (a < 210) return true;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      return sat < 24 && Math.min(r, g, b) > 105;
    });
    removeFringeHalos(id.data, c.width, c.height, 255, 255, 255);
    ctx.putImageData(id, 0, 0);
    return pixelateSprite(trimCanvas(c, 0), 84);
  })();

  // 2a-4. EXIT Button (remove white outer background & lightly pixelate)
  const exitBtn = (() => {
    const [c, ctx] = makeCanvas(exitImg.width, exitImg.height);
    ctx.drawImage(exitImg, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    edgeFloodRemove(id.data, c.width, c.height, (r, g, b, a) => a < 20 || (r > 218 && g > 218 && b > 218));
    removeFringeHalos(id.data, c.width, c.height, 255, 255, 255);
    ctx.putImageData(id, 0, 0);
    return pixelateSprite(trimCanvas(c, 0), 96);
  })();

  // 2b. WIN! Banner (remove white outer background)
  const winTitle = (() => {
    const [c, ctx] = makeCanvas(winImg.width, winImg.height);
    ctx.drawImage(winImg, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    edgeFloodRemove(id.data, c.width, c.height, (r, g, b, a) => a < 20 || (r > 224 && g > 224 && b > 224));
    removeFringeHalos(id.data, c.width, c.height, 255, 255, 255);
    ctx.putImageData(id, 0, 0);
    return trimCanvas(c, 2);
  })();

  // 2c. NEXT Button (remove white outer background)
  const nextBtn = (() => {
    const [c, ctx] = makeCanvas(nextImg.width, nextImg.height);
    ctx.drawImage(nextImg, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    edgeFloodRemove(id.data, c.width, c.height, (r, g, b) => r > 222 && g > 222 && b > 222);
    removeFringeHalos(id.data, c.width, c.height, 255, 255, 255);
    ctx.putImageData(id, 0, 0);
    return trimCanvas(c, 2);
  })();

  // 2d. Health Bar UI (strip purple halftone bg + keep largest arrow component + dynamic empty/full fill)
  const { healthBarEmpty, healthBarFull, healthFillBounds } = (() => {
    const [c, ctx] = makeCanvas(healthBarImg.width, healthBarImg.height);
    ctx.drawImage(healthBarImg, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    // Remove blue/purple/lavender background outside the white sticker border
    edgeFloodRemove(id.data, c.width, c.height, (r, g, b) => {
      const isStickerWhite = r > 228 && g > 228 && b > 228;
      const isGreen = g > r + 15 && g >= 55;
      const isRed = r > g + 45 && r > 120;
      return !isStickerWhite && !isGreen && !isRed && b > g + 6;
    });
    // Drop isolated halftone dots completely
    keepLargestComponent(id.data, c.width, c.height);
    removeFringeHalos(id.data, c.width, c.height, 145, 145, 225);
    ctx.putImageData(id, 0, 0);

    const trimmed = trimCanvas(c, 1);
    const tw = trimmed.width;
    const th = trimmed.height;

    const [emptyC, emptyCtx] = makeCanvas(tw, th);
    emptyCtx.drawImage(trimmed.canvas, 0, 0);
    const emptyId = emptyCtx.getImageData(0, 0, tw, th);
    const ed = emptyId.data;

    const [fullC, fullCtx] = makeCanvas(tw, th);
    fullCtx.drawImage(trimmed.canvas, 0, 0);
    const fullId = fullCtx.getImageData(0, 0, tw, th);
    const fd = fullId.data;

    let minTrackX = tw;
    let maxTrackX = -1;
    let maxRedX = -1;

    // Locate red bar and inner dark-green recessed track bounds
    for (let y = 0; y < th; y++) {
      for (let x = 0; x < tw; x++) {
        const p = (y * tw + x) * 4;
        if (ed[p + 3] < 20) continue;
        const r = ed[p], g = ed[p + 1], b = ed[p + 2];
        const isRed = r > g + 45 && r > 130;
        const isInnerTrack = g > r + 18 && r < 42 && g >= 62 && g <= 142 && b < 110;
        if (isRed) {
          if (x < minTrackX) minTrackX = x;
          if (x > maxTrackX) maxTrackX = x;
          if (x > maxRedX) maxRedX = x;
          // Empty variant converts red fill into recessed dark-green track
          ed[p] = 12;
          ed[p + 1] = 112;
          ed[p + 2] = 74;
        } else if (isInnerTrack) {
          if (x < minTrackX) minTrackX = x;
          if (x > maxTrackX) maxTrackX = x;
        }
      }
    }

    // Extend red fill cleanly across the empty right portion of the recessed track for 100% HP
    if (maxRedX > 0 && maxTrackX > maxRedX) {
      for (let y = 0; y < th; y++) {
        for (let x = Math.max(0, maxRedX - 6); x <= maxTrackX; x++) {
          const p = (y * tw + x) * 4;
          if (fd[p + 3] < 20) continue;
          const r = fd[p], g = fd[p + 1], b = fd[p + 2];
          const isInnerTrack = g > r + 18 && r < 42 && g >= 62 && g <= 142 && b < 110;
          if (isInnerTrack) {
            fd[p] = 235;
            fd[p + 1] = 24;
            fd[p + 2] = 72;
          }
        }
      }
    }

    emptyCtx.putImageData(emptyId, 0, 0);
    fullCtx.putImageData(fullId, 0, 0);

    const startPct = maxTrackX > minTrackX ? minTrackX / tw : 0.12;
    const endPct = maxTrackX > minTrackX ? (maxTrackX + 1) / tw : 0.88;

    return {
      healthBarEmpty: { canvas: emptyC, width: tw, height: th, accentColor: '#10b981' },
      healthBarFull: { canvas: fullC, width: tw, height: th, accentColor: '#ef4444' },
      healthFillBounds: { startPct, endPct },
    };
  })();

  // 2e. Shield Bar UI (remove white bg + shutterstock watermark at bottom + dynamic empty/full fill)
  const { shieldBarEmpty, shieldBarFull, shieldFillBounds } = (() => {
    const [c, ctx] = makeCanvas(shieldBarImg.width, shieldBarImg.height);
    ctx.drawImage(shieldBarImg, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    edgeFloodRemove(id.data, c.width, c.height, (r, g, b) => r > 220 && g > 220 && b > 220);
    // Keep only the single largest connected component (shield + bar) so bottom shutterstock watermark disappears
    keepLargestComponent(id.data, c.width, c.height);
    removeFringeHalos(id.data, c.width, c.height, 255, 255, 255);
    ctx.putImageData(id, 0, 0);

    const trimmed = trimCanvas(c, 1);
    const tw = trimmed.width;
    const th = trimmed.height;

    const [emptyC, emptyCtx] = makeCanvas(tw, th);
    emptyCtx.drawImage(trimmed.canvas, 0, 0);
    const emptyId = emptyCtx.getImageData(0, 0, tw, th);
    const ed = emptyId.data;

    let minFillX = tw;
    let maxFillX = -1;
    for (let y = 0; y < th; y++) {
      for (let x = 0; x < tw; x++) {
        const p = (y * tw + x) * 4;
        if (ed[p + 3] < 20) continue;
        const r = ed[p], g = ed[p + 1], b = ed[p + 2];
        const isShieldFill = b > r + 40 && g > 60 && b > 120;
        if (isShieldFill) {
          if (x < minFillX) minFillX = x;
          if (x > maxFillX) maxFillX = x;
          ed[p] = 15;
          ed[p + 1] = 30;
          ed[p + 2] = 52;
        }
      }
    }
    emptyCtx.putImageData(emptyId, 0, 0);

    const startPct = maxFillX > minFillX ? minFillX / tw : 0.24;
    const endPct = maxFillX > minFillX ? (maxFillX + 1) / tw : 0.95;

    return {
      shieldBarEmpty: { canvas: emptyC, width: tw, height: th, accentColor: '#38bdf8' },
      shieldBarFull: trimmed,
      shieldFillBounds: { startPct, endPct },
    };
  })();

  // 3. Bullet Icon
  const bulletIcon = (() => {
    const [c, ctx] = makeCanvas(bulletImg.width, bulletImg.height);
    ctx.drawImage(bulletImg, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    const br = id.data[0], bg = id.data[1], bb = id.data[2];
    edgeFloodRemove(id.data, c.width, c.height, (r, g, b) => {
      return Math.abs(r - br) + Math.abs(g - bg) + Math.abs(b - bb) < 65;
    });
    removeFringeHalos(id.data, c.width, c.height, br, bg, bb);
    ctx.putImageData(id, 0, 0);
    return trimCanvas(c, 2);
  })();

  // 4. Reload Arrow Icon (remove white, tint crisp HUD cyan-white)
  const reloadIcon = (() => {
    const [c, ctx] = makeCanvas(reloadImg.width, reloadImg.height);
    ctx.drawImage(reloadImg, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    edgeFloodRemove(id.data, c.width, c.height, (r, g, b) => r > 200 && g > 200 && b > 200);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 20) {
        // Recolor dark pixels to glowing tactical cyan-amber
        d[i] = 56;
        d[i + 1] = 220;
        d[i + 2] = 255;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(id, 0, 0);
    return trimCanvas(c, 2);
  })();

  // 4b. Sound Button UI (remove white bg + Adobe Stock watermark on left/diagonal)
  const soundBtn = (() => {
    const w = soundImg.width;
    const h = soundImg.height;
    const [c, ctx] = makeCanvas(w, h);
    ctx.drawImage(soundImg, 0, 0);
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;
    // Clear left-edge Adobe Stock | #928733237 watermark strip
    const stripX = Math.floor(w * 0.16);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < stripX; x++) {
        d[(y * w + x) * 4 + 3] = 0;
      }
    }
    edgeFloodRemove(d, w, h, (r, g, b, a) => {
      if (a < 20) return true;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      // Remove pure white and faint grey diagonal watermark while keeping green speaker face (g - r > 12)
      return Math.min(r, g, b) > 224 || (sat < 14 && r > 205);
    });
    removeFringeHalos(d, w, h, 255, 255, 255);
    ctx.putImageData(id, 0, 0);
    return trimCanvas(c, 2);
  })();

  // 4c. Pause Button UI (remove white outer background)
  const pauseBtn = (() => {
    const w = pauseImg.width;
    const h = pauseImg.height;
    const [c, ctx] = makeCanvas(w, h);
    ctx.drawImage(pauseImg, 0, 0);
    const id = ctx.getImageData(0, 0, w, h);
    edgeFloodRemove(id.data, w, h, (r, g, b) => r > 224 && g > 224 && b > 224);
    removeFringeHalos(id.data, w, h, 255, 255, 255);
    ctx.putImageData(id, 0, 0);
    return trimCanvas(c, 1);
  })();

  // 4d. Genie Sprite for Story (remove white bg + bottom shutterstock watermark while preserving golden lamp)
  const genieSprite = (() => {
    const w = genieImg.width;
    const h = genieImg.height;
    const [c, ctx] = makeCanvas(w, h);
    ctx.drawImage(genieImg, 0, 0);
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;
    const wmY = Math.floor(h * 0.85);
    for (let y = wmY; y < h; y++) {
      for (let x = 0; x < w; x++) {
        d[(y * w + x) * 4 + 3] = 0;
      }
    }
    edgeFloodRemove(d, w, h, (r, g, b, a) => a < 20 || (r > 224 && g > 224 && b > 224));
    removeFringeHalos(d, w, h, 255, 255, 255);
    ctx.putImageData(id, 0, 0);
    return trimCanvas(c, 2);
  })();

  // 4e. Man Sprite for Story (remove pink frame + outer white bg + enclosed white arm/torso gap)
  const manSprite = (() => {
    const w = manImg.width;
    const h = manImg.height;
    const [c, ctx] = makeCanvas(w, h);
    ctx.drawImage(manImg, 0, 0);
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;
    edgeFloodRemove(d, w, h, (r, g, b, a) => {
      if (a < 20) return true;
      const isPinkBorder = r > 175 && b > 70 && g < 75;
      const isWhite = r > 232 && g > 232 && b > 232;
      return isPinkBorder || isWhite;
    });
    // Clear pure white trapped holes inside the silhouette (e.g. between arm and jacket)
    for (let i = 0; i < w * h; i++) {
      const p = i * 4;
      if (d[p + 3] > 20 && d[p] > 246 && d[p + 1] > 246 && d[p + 2] > 246) {
        d[p + 3] = 0;
      }
    }
    removeFringeHalos(d, w, h, 255, 255, 255);
    ctx.putImageData(id, 0, 0);
    return trimCanvas(c, 2);
  })();

  // 5. First-Person Pistol Hand
  const fpPistol = (() => {
    const [c, ctx] = makeCanvas(pistolImg.width, pistolImg.height);
    ctx.drawImage(pistolImg, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    edgeFloodRemove(id.data, c.width, c.height, (r, g, b, a) => a < 20 || (r > 230 && g > 230 && b > 230));
    removeFringeHalos(id.data, c.width, c.height, 255, 255, 255);
    ctx.putImageData(id, 0, 0);
    return trimCanvas(c, 0);
  })();

  // 6. GAME OVER Artwork + Watermark Removal + Clickable RESTART / EXIT extraction
  const { gameOverTitle, gameOverRestart, gameOverExit } = (() => {
    const w = gameOverImg.width;
    const h = gameOverImg.height;
    const [fullC, fullCtx] = makeCanvas(w, h);
    fullCtx.drawImage(gameOverImg, 0, 0);
    const id = fullCtx.getImageData(0, 0, w, h);
    const d = id.data;

    // Remove faint 'dreamstime' watermark over red letters and black outlines
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        const r = d[p];
        const g = d[p + 1];
        const b = d[p + 2];
        // Clean pinkish watermark tint over red letters (preserving true white highlights where r,g,b are all > 220)
        if (r > 135 && r - g > 34 && r - b > 34 && (g > 35 || b > 35)) {
          d[p] = Math.min(255, Math.max(210, r));
          d[p + 1] = 10;
          d[p + 2] = 10;
        } else if (
          y > h * 0.42 &&
          y < h * 0.72 &&
          r < 125 &&
          g < 125 &&
          b < 125 &&
          Math.max(r, g, b) - Math.min(r, g, b) < 22
        ) {
          // Snap grey-tinted watermark on black outlines back to solid black
          d[p] = 0;
          d[p + 1] = 0;
          d[p + 2] = 0;
        }
      }
    }

    // Remove white outer background via edge flood-fill
    edgeFloodRemove(d, w, h, (r, g, b) => r > 218 && g > 218 && b > 218);
    fullCtx.putImageData(id, 0, 0);

    // Split top GAME OVER! graphic (strip outer halftone dot speckles by keeping largest connected clusters)
    const topH = Math.floor(h * 0.78);
    const [topC, topCtx] = makeCanvas(w, topH);
    topCtx.drawImage(fullC, 0, 0, w, topH, 0, 0, w, topH);
    const topId = topCtx.getImageData(0, 0, w, topH);
    const td = topId.data;
    // Remove small detached halftone dots (black pixels surrounded mostly by transparency)
    const visited = new Uint8Array(w * topH);
    const queue = new Int32Array(w * topH);
    for (let y = 0; y < topH; y++) {
      for (let x = 0; x < w; x++) {
        const start = y * w + x;
        if (visited[start] || td[start * 4 + 3] < 20) continue;
        let head = 0;
        let tail = 0;
        visited[start] = 1;
        queue[tail++] = start;
        const comp: number[] = [];
        while (head < tail) {
          const idx = queue[head++];
          comp.push(idx);
          const cx = idx % w;
          const cy = (idx - cx) / w;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const nx = cx + dx;
              const ny = cy + dy;
              if (nx < 0 || nx >= w || ny < 0 || ny >= topH) continue;
              const nIdx = ny * w + nx;
              if (visited[nIdx] || td[nIdx * 4 + 3] < 20) continue;
              visited[nIdx] = 1;
              queue[tail++] = nIdx;
            }
          }
        }
        // Any small isolated halftone dot (< 350 px) is erased
        if (comp.length < 350) {
          for (const idx of comp) td[idx * 4 + 3] = 0;
        }
      }
    }
    topCtx.putImageData(topId, 0, 0);
    const gameOverTitle = trimCanvas(topC, 2);

    // Extract RESTART and EXIT buttons cleanly from the bottom row
    const btnY0 = Math.floor(h * 0.785);
    const btnY1 = Math.floor(h * 0.915);
    const btnH = btnY1 - btnY0;

    const extractBottomWord = (xFrac0: number, xFrac1: number) => {
      const x0 = Math.floor(w * xFrac0);
      const x1 = Math.floor(w * xFrac1);
      const bw = x1 - x0;
      const [bc, bCtx] = makeCanvas(bw, btnH);
      bCtx.drawImage(fullC, x0, btnY0, bw, btnH, 0, 0, bw, btnH);
      const bId = bCtx.getImageData(0, 0, bw, btnH);
      // Erase outer white/transparent halftone edge dots
      edgeFloodRemove(bId.data, bw, btnH, (r, g, b, a) => a < 20 || (r > 215 && g > 215 && b > 215));
      // Keep only the primary connected word outline cluster
      const bVis = new Uint8Array(bw * btnH);
      const bQ = new Int32Array(bw * btnH);
      const clusters: number[][] = [];
      for (let yy = 0; yy < btnH; yy++) {
        for (let xx = 0; xx < bw; xx++) {
          const st = yy * bw + xx;
          if (bVis[st] || bId.data[st * 4 + 3] < 20) continue;
          let hd = 0;
          let tl = 0;
          bVis[st] = 1;
          bQ[tl++] = st;
          const cl: number[] = [];
          while (hd < tl) {
            const idx = bQ[hd++];
            cl.push(idx);
            const cx = idx % bw;
            const cy = (idx - cx) / bw;
            for (let dy = -2; dy <= 2; dy++) {
              for (let dx = -2; dx <= 2; dx++) {
                const nx = cx + dx;
                const ny = cy + dy;
                if (nx < 0 || nx >= bw || ny < 0 || ny >= btnH) continue;
                const nIdx = ny * bw + nx;
                if (bVis[nIdx] || bId.data[nIdx * 4 + 3] < 20) continue;
                bVis[nIdx] = 1;
                bQ[tl++] = nIdx;
              }
            }
          }
          clusters.push(cl);
        }
      }
      clusters.sort((a, b) => b.length - a.length);
      for (let i = 1; i < clusters.length; i++) {
        if (clusters[i].length < 240) {
          for (const idx of clusters[i]) bId.data[idx * 4 + 3] = 0;
        }
      }
      bCtx.putImageData(bId, 0, 0);
      return trimCanvas(bc, 2);
    };

    const gameOverRestart = extractBottomWord(0.21, 0.562);
    const gameOverExit = extractBottomWord(0.618, 0.82);
    return { gameOverTitle, gameOverRestart, gameOverExit };
  })();

  // 8. Skull Icon for HUD Enemy Counter (remove outer white + bottom shutterstock watermark while preserving white cranium)
  const skullIcon = (() => {
    const w = skullImg.width;
    const h = skullImg.height;
    const [c, ctx] = makeCanvas(w, h);
    ctx.drawImage(skullImg, 0, 0);
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;
    const wmY = Math.floor(h * 0.93);
    for (let y = wmY; y < h; y++) {
      for (let x = 0; x < w; x++) {
        d[(y * w + x) * 4 + 3] = 0;
      }
    }
    edgeFloodRemove(d, w, h, (r, g, b, a) => a < 20 || (r > 224 && g > 224 && b > 224));
    keepLargestComponent(d, w, h);
    removeFringeHalos(d, w, h, 255, 255, 255);
    ctx.putImageData(id, 0, 0);
    return trimCanvas(c, 1);
  })();

  // 8b. Ground Enemies Sheet 1 (6x4 fantasy/sci-fi monsters on white)
  const groundEnemies: SpriteAsset[] = [];
  (() => {
    const cols = 6;
    const rows = 4;
    const cellW = Math.floor(monsters1Img.width / cols);
    const cellH = Math.floor(monsters1Img.height / rows);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        // Skip the wooden treasure chest at row 1, col 5
        if (row === 1 && col === 5) continue;
        const [c, ctx] = makeCanvas(cellW, cellH);
        ctx.drawImage(monsters1Img, col * cellW, row * cellH, cellW, cellH, 0, 0, cellW, cellH);
        const id = ctx.getImageData(0, 0, cellW, cellH);
        edgeFloodRemove(id.data, cellW, cellH, (r, g, b) => r > 215 && g > 215 && b > 215);
        removeFringeHalos(id.data, cellW, cellH, 255, 255, 255);
        ctx.putImageData(id, 0, 0);
        groundEnemies.push(trimCanvas(c, 1));
      }
    }
  })();

  // 9. Ground Enemies Sheet 2 (monsters/demons on white)
  (() => {
    const [c, ctx] = makeCanvas(monsters2Img.width, monsters2Img.height);
    ctx.drawImage(monsters2Img, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    edgeFloodRemove(id.data, c.width, c.height, (r, g, b, a) => a < 20 || (r > 224 && g > 224 && b > 224));
    removeFringeHalos(id.data, c.width, c.height, 255, 255, 255);
    ctx.putImageData(id, 0, 0);
    const extracted = extractConnectedSprites(c, 22, 4);
    groundEnemies.push(...extracted);
  })();

  // 10. Ground Enemies Sheet 3 (Sci-fi aliens on grey #7c7c7c)
  (() => {
    const [c, ctx] = makeCanvas(aliensImg.width, aliensImg.height);
    ctx.drawImage(aliensImg, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    // Erase bottom-right WWW.IDRACULA watermark strip
    for (let y = c.height - 20; y < c.height; y++) {
      for (let x = c.width - 140; x < c.width; x++) {
        const p = (y * c.width + x) * 4;
        id.data[p] = 124;
        id.data[p + 1] = 124;
        id.data[p + 2] = 124;
      }
    }
    const br = id.data[0], bg = id.data[1], bb = id.data[2];
    edgeFloodRemove(id.data, c.width, c.height, (r, g, b) => {
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      const dist = Math.abs(r - br) + Math.abs(g - bg) + Math.abs(b - bb);
      return sat < 18 && dist < 68;
    });
    removeFringeHalos(id.data, c.width, c.height, br, bg, bb);
    ctx.putImageData(id, 0, 0);
    const extracted = extractConnectedSprites(c, 22, 5);
    // Prioritize sci-fi aliens at front
    groundEnemies.unshift(...extracted);
  })();

  // 11. Alien Spaceships Sheet (white bg)
  const airEnemies: SpriteAsset[] = (() => {
    const [c, ctx] = makeCanvas(shipsImg.width, shipsImg.height);
    ctx.drawImage(shipsImg, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    edgeFloodRemove(id.data, c.width, c.height, (r, g, b) => r > 224 && g > 224 && b > 224);
    removeFringeHalos(id.data, c.width, c.height, 255, 255, 255);
    ctx.putImageData(id, 0, 0);
    return extractConnectedSprites(c, 70, 8);
  })();

  // 12. Dedicated Boss Sprites (4-boss pixel sheet with full purple bg + interior pocket removal, plus Apex Crimson Overlord for Stage 5)
  const bossEnemies: SpriteAsset[] = (() => {
    const w = bossSheetImg.width;
    const h = bossSheetImg.height;
    const [c, ctx] = makeCanvas(w, h);
    ctx.drawImage(bossSheetImg, 0, 0);
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;
    const br = d[0], bg = d[1], bb = d[2];

    edgeFloodRemove(d, w, h, (r, g, b, a) => {
      if (a < 20) return true;
      return Math.abs(r - br) + Math.abs(g - bg) + Math.abs(b - bb) < 44;
    });
    removeEnclosedBgPockets(
      d,
      w,
      h,
      (r, g, b, a) => a >= 20 && Math.abs(r - br) + Math.abs(g - bg) + Math.abs(b - bb) < 24,
      20
    );
    removeFringeHalos(d, w, h, br, bg, bb);
    ctx.putImageData(id, 0, 0);

    // Extract connected components cleanly without slicing overhanging axes/staffs
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    interface BossBox {
      minX: number;
      minY: number;
      maxX: number;
      maxY: number;
      pixels: number;
    }
    const boxes: BossBox[] = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const start = y * w + x;
        if (visited[start] || d[start * 4 + 3] <= 24) continue;
        let head = 0;
        let tail = 0;
        visited[start] = 1;
        queue[tail++] = start;
        let minX = x, maxX = x, minY = y, maxY = y, pixels = 0;
        while (head < tail) {
          const idx = queue[head++];
          pixels++;
          const cx = idx % w;
          const cy = (idx - cx) / w;
          if (cx < minX) minX = cx;
          if (cx > maxX) maxX = cx;
          if (cy < minY) minY = cy;
          if (cy > maxY) maxY = cy;
          for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
              if (dx === 0 && dy === 0) continue;
              const nx = cx + dx;
              const ny = cy + dy;
              if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
              const nIdx = ny * w + nx;
              if (visited[nIdx] || d[nIdx * 4 + 3] <= 24) continue;
              visited[nIdx] = 1;
              queue[tail++] = nIdx;
            }
          }
        }
        if (pixels >= 1200) {
          boxes.push({ minX, minY, maxX, maxY, pixels });
        }
      }
    }

    const extractBox = (box: BossBox): SpriteAsset => {
      const bw = box.maxX - box.minX + 1;
      const bh = box.maxY - box.minY + 1;
      const [sub, subCtx] = makeCanvas(bw, bh);
      subCtx.drawImage(c, box.minX, box.minY, bw, bh, 0, 0, bw, bh);
      return trimCanvas(sub, 0);
    };

    const topRow = boxes.filter((b) => (b.minY + b.maxY) * 0.5 < h * 0.5).sort((a, b) => a.minX - b.minX);
    const botRow = boxes.filter((b) => (b.minY + b.maxY) * 0.5 >= h * 0.5).sort((a, b) => a.minX - b.minX);

    const orderedBoxes: BossBox[] = [];
    if (topRow[1]) orderedBoxes.push(topRow[1]); // Stage 1: Goblin Chief
    if (topRow[0]) orderedBoxes.push(topRow[0]); // Stage 2: Axe Jester Demon
    if (botRow[0]) orderedBoxes.push(botRow[0]); // Stage 3: Antlered Necromancer
    if (botRow[1]) orderedBoxes.push(botRow[1]); // Stage 4: Golden Fire Drake

    const extracted = orderedBoxes.map(extractBox);

    // Stage 5 Apex Boss: Crimson-Obsidian Overlord Drake derived cleanly from the Fire Drake
    const drake = extracted[3] ?? extracted[extracted.length - 1];
    if (drake) {
      const [oc, oCtx] = makeCanvas(drake.width, drake.height);
      oCtx.drawImage(drake.canvas, 0, 0);
      const oId = oCtx.getImageData(0, 0, drake.width, drake.height);
      const od = oId.data;
      for (let i = 0; i < od.length; i += 4) {
        if (od[i + 3] < 20) continue;
        const r = od[i], g = od[i + 1], b = od[i + 2];
        // Shift warm gold/orange scales into menacing crimson-blood & obsidian-violet while keeping black outlines
        if (r > 30 || g > 30 || b > 30) {
          od[i] = Math.min(255, Math.round(r * 0.92 + 28));
          od[i + 1] = Math.max(0, Math.round(g * 0.32));
          od[i + 2] = Math.min(255, Math.round(b * 0.55 + (r > 180 ? 45 : 18)));
        }
      }
      oCtx.putImageData(oId, 0, 0);
      extracted.push({
        canvas: oc,
        width: drake.width,
        height: drake.height,
        accentColor: '#dc2626',
      });
    }

    return extracted;
  })();

  // 13. Red Explosive Barrel Sprite (remove white/grey sticker border cleanly)
  const redBarrel: SpriteAsset = (() => {
    const [c, ctx] = makeCanvas(barrelImg.width, barrelImg.height);
    ctx.drawImage(barrelImg, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    edgeFloodRemove(id.data, c.width, c.height, (r, g, b, a) => {
      if (a < 20) return true;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      return sat < 34 && Math.min(r, g, b) > 188;
    });
    keepLargestComponent(id.data, c.width, c.height);
    removeFringeHalos(id.data, c.width, c.height, 255, 255, 255);
    ctx.putImageData(id, 0, 0);
    return trimCanvas(c, 0);
  })();

  const makeFallback = (color: string): SpriteAsset => {
    const [c, ctx] = makeCanvas(32, 32);
    ctx.fillStyle = color;
    ctx.fillRect(4, 4, 24, 24);
    return { canvas: c, width: 32, height: 32, accentColor: color };
  };

  if (groundEnemies.length === 0) groundEnemies.push(makeFallback('#22c55e'));
  if (airEnemies.length === 0) airEnemies.push(makeFallback('#38bdf8'));
  if (bossEnemies.length === 0) bossEnemies.push(makeFallback('#ef4444'));

  const toFullCanvas = (img: HTMLImageElement, accentColor: string): SpriteAsset => {
    const [c, ctx] = makeCanvas(img.width, img.height);
    ctx.drawImage(img, 0, 0);
    return { canvas: c, width: img.width, height: img.height, accentColor };
  };

  const skyBackgrounds: SpriteAsset[] = [
    toFullCanvas(bg1Img, '#dc2626'),
    toFullCanvas(bg2Img, '#be123c'),
    toFullCanvas(bg3Img, '#ef4444'),
    toFullCanvas(bg4Img, '#f97316'),
    toFullCanvas(bg5Img, '#dc2626'),
  ];

  // 14. THANK YOU FOR PLAYING Logo (strip black background + enclosed black holes)
  const thanksForPlayingLogo: SpriteAsset = (() => {
    const w = thanksLogoImg.width;
    const h = thanksLogoImg.height;
    const [c, ctx] = makeCanvas(w, h);
    ctx.drawImage(thanksLogoImg, 0, 0);
    const id = ctx.getImageData(0, 0, w, h);
    const isDark = (r: number, g: number, b: number, a: number) =>
      a < 20 || (r < 32 && g < 32 && b < 32);
    edgeFloodRemove(id.data, w, h, isDark);
    removeEnclosedBgPockets(id.data, w, h, isDark, 4);
    removeFringeHalos(id.data, w, h, 0, 0, 0);
    ctx.putImageData(id, 0, 0);
    return trimCanvas(c, 2);
  })();

  // 15. Story Mode First BG (purple pixel grid — cleanly remove bottom-right pixers watermark box)
  const storyBgFirst: SpriteAsset = (() => {
    const w = storyBgFirstImg.width;
    const h = storyBgFirstImg.height;
    const [c, ctx] = makeCanvas(w, h);
    ctx.drawImage(storyBgFirstImg, 0, 0);
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;
    const wmX = Math.floor(w * 0.67);
    const wmY = Math.floor(h * 0.80);
    const refY = Math.max(0, wmY - 2);
    for (let y = wmY; y < h; y++) {
      const fade = Math.max(0, 1 - (y - wmY) / Math.max(1, h - wmY)) * 0.72;
      for (let x = wmX; x < w; x++) {
        const refP = (refY * w + x) * 4;
        const p = (y * w + x) * 4;
        d[p] = Math.round(d[refP] * fade);
        d[p + 1] = Math.round(d[refP + 1] * fade);
        d[p + 2] = Math.round(d[refP + 2] * fade);
      }
    }
    ctx.putImageData(id, 0, 0);
    return { canvas: c, width: w, height: h, accentColor: '#a855f7' };
  })();

  // 16. Story Mode Last BG (pixel sunset cityscape)
  const storyBgLast: SpriteAsset = toFullCanvas(storyBgLastImg, '#f472b6');

  return {
    logo,
    playBtn,
    levelBtn,
    saveBtn,
    newGameBtn,
    resumeBtn,
    exitBtn,
    winTitle,
    nextBtn,
    healthBarEmpty,
    healthBarFull,
    healthFillBounds,
    shieldBarEmpty,
    shieldBarFull,
    shieldFillBounds,
    bulletIcon,
    reloadIcon,
    soundBtn,
    pauseBtn,
    skullIcon,
    genieSprite,
    manSprite,
    fpPistol,
    gameOverTitle,
    gameOverRestart,
    gameOverExit,
    groundEnemies,
    airEnemies,
    bossEnemies,
    redBarrel,
    skyBackgrounds,
    thanksForPlayingLogo,
    storyBgFirst,
    storyBgLast,
  };
}
