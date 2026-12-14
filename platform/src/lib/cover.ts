// Project cover: mobile image compression and tone detection (light/dark) — app/js/projects.js (shrink, coverTone).

const toneCache = new Map<string, boolean>();

/** Whether cover image edges are light: samples 24×24 brightness around the border (skips center). */
export function coverTone(src: string, cb: (light: boolean) => void): void {
  const key = src.length + ":" + src.slice(-48);
  if (toneCache.has(key)) {
    cb(toneCache.get(key)!);
    return;
  }
  const img = new Image();
  img.onload = () => {
    try {
      const cv = document.createElement("canvas");
      cv.width = 24;
      cv.height = 24;
      const g = cv.getContext("2d");
      if (!g) {
        cb(false);
        return;
      }
      g.drawImage(img, 0, 0, 24, 24);
      const d = g.getImageData(0, 0, 24, 24).data;
      let sum = 0;
      let n = 0;
      for (let y = 0; y < 24; y++) {
        for (let x = 0; x < 24; x++) {
          if (y > 5 && y < 14) continue;
          const i = (y * 24 + x) * 4;
          sum += 0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!;
          n++;
        }
      }
      const light = sum / n / 255 > 0.62;
      toneCache.set(key, light);
      cb(light);
    } catch {
      cb(false);
    }
  };
  img.onerror = () => cb(false);
  img.src = src;
}

/** Compress phone photo to a JPEG data URL under ~160 KB (matches shrink in prototype). */
export function shrinkCover(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      let w = 900;
      let q = 0.78;
      let out = "";
      for (let i = 0; i < 6; i++) {
        const k = Math.min(1, w / img.naturalWidth);
        const cv = document.createElement("canvas");
        cv.width = Math.round(img.naturalWidth * k);
        cv.height = Math.round(img.naturalHeight * k);
        cv.getContext("2d")!.drawImage(img, 0, 0, cv.width, cv.height);
        out = cv.toDataURL("image/jpeg", q);
        if (out.length < 160_000) break;
        w = Math.round(w * 0.8);
        q = Math.max(0.55, q - 0.06);
      }
      URL.revokeObjectURL(url);
      res(out);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      rej(new Error("img"));
    };
    img.src = url;
  });
}
