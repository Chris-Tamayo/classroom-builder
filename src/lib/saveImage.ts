/** Browser helpers for getting a rendered schedule onto a phone or laptop. */

export const isIOS = (): boolean =>
  typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

export const isMobile = (): boolean =>
  typeof navigator !== 'undefined' && (isIOS() || /Android/i.test(navigator.userAgent));

/** True when the browser can hand a PNG to the system share sheet (which has "Save Image" on iOS and Android). */
export function canShareFiles(blob: Blob, filename: string): boolean {
  try {
    const file = new File([blob], filename, { type: blob.type || 'image/png' });
    return typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

/** Opens the share sheet with the image. Returns false if sharing is unsupported or the user cancelled. */
export async function shareImage(blob: Blob, filename: string, title: string): Promise<boolean> {
  if (!canShareFiles(blob, filename)) return false;
  try {
    await navigator.share({ files: [new File([blob], filename, { type: blob.type || 'image/png' })], title });
    return true;
  } catch {
    return false; // AbortError when the sheet is dismissed
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Prints an image through a hidden iframe so the page's own layout and chrome are never printed. */
export function printImage(dataUrl: string, title: string): void {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc) {
    frame.remove();
    return;
  }
  const safeTitle = title.replace(/[<>&"]/g, '');
  doc.open();
  doc.write(
    `<!doctype html><html><head><title>${safeTitle}</title><style>@page{size:landscape;margin:10mm}` +
      `html,body{margin:0;height:100%}img{display:block;max-width:100%;max-height:100vh;margin:0 auto}</style></head>` +
      `<body><img alt="${safeTitle}" src="${dataUrl}"></body></html>`,
  );
  doc.close();
  const img = doc.querySelector('img');
  const go = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 2000);
  };
  if (img && !img.complete) img.addEventListener('load', go, { once: true });
  else go();
}
