type FsDocument = Document & {
  webkitFullscreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
};

type FsElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
};

function fsDocument(): FsDocument {
  return document as FsDocument;
}

export function fullscreenElement(): Element | null {
  const doc = fsDocument();
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? doc.msFullscreenElement ?? null;
}

export function isFullscreen(): boolean {
  return fullscreenElement() != null;
}

function settle(result: Promise<void> | void): Promise<void> {
  if (result && typeof (result as Promise<void>).then === "function") {
    return (result as Promise<void>).catch(() => undefined);
  }
  return Promise.resolve();
}

export function enterFullscreen(): Promise<void> {
  try {
    if (isFullscreen()) return Promise.resolve();
    const el = document.documentElement as FsElement;
    const request = el.requestFullscreen ?? el.webkitRequestFullscreen ?? el.msRequestFullscreen;
    if (!request) return Promise.resolve();
    return settle(request.call(el));
  } catch {
    return Promise.resolve();
  }
}

export function exitFullscreen(): Promise<void> {
  try {
    if (!isFullscreen()) return Promise.resolve();
    const doc = fsDocument();
    const exit = doc.exitFullscreen ?? doc.webkitExitFullscreen ?? doc.msExitFullscreen;
    if (!exit) return Promise.resolve();
    return settle(exit.call(doc));
  } catch {
    return Promise.resolve();
  }
}

export function toggleFullscreen(): Promise<void> {
  return isFullscreen() ? exitFullscreen() : enterFullscreen();
}

export function enterFullscreenFromGesture(): void {
  void enterFullscreen();
}

export function onFullscreenChange(handler: () => void): void {
  document.addEventListener("fullscreenchange", handler);
  document.addEventListener("webkitfullscreenchange", handler);
}

export function syncFullscreenButton(btn: HTMLButtonElement): void {
  const active = isFullscreen();
  btn.setAttribute("aria-pressed", active ? "true" : "false");
  btn.setAttribute("aria-label", active ? "خروج از تمام‌صفحه" : "تمام‌صفحه");
  btn.title = active ? "خروج از تمام‌صفحه" : "تمام‌صفحه";
  const label = btn.querySelector(".fs-label");
  if (label) label.textContent = active ? "خروج" : "تمام‌صفحه";
  btn.classList.toggle("is-active", active);
}
