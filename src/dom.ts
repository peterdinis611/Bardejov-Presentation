/** Tiny typed DOM helpers shared by main / err. */

export function $<E extends Element = Element>(
  selectors: string,
  root?: ParentNode | Document | null
): E | null {
  return (root || document).querySelector(selectors) as E | null;
}

export function $$<E extends Element = Element>(
  selectors: string,
  root?: ParentNode | Document | null
): E[] {
  return Array.from((root || document).querySelectorAll(selectors)) as E[];
}
