/**
 * Overflow charge logic, ported from Arcane Overflow (systems/120_update_report.js, combat triggerOverflow):
 * charge clamps to [0, max]; at max it is ready unless locked out (held at max − 1 while locked);
 * triggering zeroes the charge and starts the active window; a short lockout follows.
 * Bastion change (GDD §6): triggering is the player's F press, not automatic.
 */
export interface OverflowState { charge: number; active: number; lockout: number; count: number }

export const newOverflow = (): OverflowState => ({ charge: 0, active: 0, lockout: 0, count: 0 });

export function addCharge(o: OverflowState, amount: number, max = 100): void {
  if (o.active > 0) return;
  o.charge = Math.max(0, Math.min(max, o.charge + amount));
  if (o.charge >= max && o.lockout > 0) o.charge = max - 1;
}

export const overflowReady = (o: OverflowState, max = 100): boolean => o.charge >= max && o.active <= 0 && o.lockout <= 0;

export function triggerOverflow(o: OverflowState, durationFrames: number, max = 100): boolean {
  if (!overflowReady(o, max)) return false;
  o.charge = 0; o.active = durationFrames; o.count++;
  return true;
}

export function tickOverflow(o: OverflowState, lockoutFrames = 60): void {
  if (o.active > 0) { o.active--; if (o.active === 0) o.lockout = lockoutFrames; }
  else if (o.lockout > 0) o.lockout--;
}
