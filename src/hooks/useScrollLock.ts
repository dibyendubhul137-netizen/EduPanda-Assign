import { useEffect } from 'react';

let activeLockCount = 0;
let savedScrollY = 0;

/**
 * Locks background document scrolling while ANY modal/dialog/drawer/popup is open.
 * Uses reference counting so nested dialogs never unlock too early, and restores
 * the exact scroll position on close without jumping to the top.
 */
export function useScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked || typeof document === 'undefined' || typeof window === 'undefined') return;

    if (activeLockCount === 0) {
      savedScrollY = window.scrollY || window.pageYOffset || 0;
      const body = document.body;
      const html = document.documentElement;
      html.style.overflow = 'hidden';
      html.style.overscrollBehavior = 'none';
      body.style.position = 'fixed';
      body.style.top = `-${savedScrollY}px`;
      body.style.left = '0';
      body.style.right = '0';
      body.style.width = '100%';
      body.style.overflow = 'hidden';
      body.style.touchAction = 'none';
    }
    activeLockCount += 1;

    return () => {
      activeLockCount = Math.max(0, activeLockCount - 1);
      if (activeLockCount === 0) {
        const body = document.body;
        const html = document.documentElement;
        html.style.overflow = '';
        html.style.overscrollBehavior = '';
        body.style.position = '';
        body.style.top = '';
        body.style.left = '';
        body.style.right = '';
        body.style.width = '';
        body.style.overflow = '';
        body.style.touchAction = '';
        window.scrollTo({ top: savedScrollY, behavior: 'auto' });
      }
    };
  }, [locked]);
}
