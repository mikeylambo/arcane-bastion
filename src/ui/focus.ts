/** Spatial focus navigation for keyboard and gamepad across every menu (constitution #10). */
export class Focus {
  private scope: HTMLElement | null = null;
  current: HTMLElement | null = null;
  back: (() => void) | null = null;
  onMove: (() => void) | null = null;

  set(scope: HTMLElement | null, back: (() => void) | null = null, first?: HTMLElement | null): void {
    this.scope = scope; this.back = back;
    this.focus(first ?? (scope ? this.items()[0] ?? null : null), false);
  }
  items(): HTMLElement[] {
    if (!this.scope) return [];
    return (Array.from(this.scope.querySelectorAll(".nav")) as HTMLElement[]).filter((e) => e.offsetParent !== null && !e.hasAttribute("disabled"));
  }
  focus(el: HTMLElement | null, sound = true): void {
    this.current?.classList.remove("focus");
    this.current = el;
    if (el) { el.classList.add("focus"); el.scrollIntoView?.({ block: "nearest" }); if (sound) this.onMove?.(); }
  }
  move(dx: number, dy: number): void {
    const items = this.items(); if (!items.length) return;
    if (!this.current || !items.includes(this.current)) { this.focus(items[0]); return; }
    const a = this.current.getBoundingClientRect(); const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best: HTMLElement | null = null; let bs = Infinity;
    for (const e of items) {
      if (e === this.current) continue;
      const b = e.getBoundingClientRect(); const bx = b.left + b.width / 2, by = b.top + b.height / 2;
      const vx = bx - ax, vy = by - ay;
      const along = vx * dx + vy * dy; if (along <= 4) continue;
      const across = Math.abs(vx * dy - vy * dx);
      const s = along + across * 2.2;
      if (s < bs) { bs = s; best = e; }
    }
    if (best) this.focus(best);
  }
  activate(): void { this.current?.click(); }
}
