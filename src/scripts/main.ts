import { initAfterHours, restoreNightPage } from './after-hours';
import { initDialog } from './dialog';
import { initHeader } from './header';
import { initPhotoStacks } from './photo-stack';
import { isNightPage, restoreTheme, settleTransitions, transitionsRunning } from './site';
import { deepenOnScroll, sunrise } from './sunrise';
import { initTerminal, resetTerminal } from './terminal';

initDialog();
initTerminal();
initHeader();
initPhotoStacks();
initAfterHours();
sunrise();
deepenOnScroll();

// Escape skips a running nightfall or sunrise; the button that appears does the same.
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && transitionsRunning()) settleTransitions();
});

// A page kept in the back/forward cache must not come back mid-animation.
window.addEventListener('pagehide', settleTransitions);

window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  // Back or Forward brought a cached page back: it must follow the same rules as a fresh one.
  const { crossing, unlocked } = restoreTheme();
  if (isNightPage()) {
    restoreNightPage(crossing, unlocked);
    return;
  }
  resetTerminal();
  if (crossing === 'sunrise') sunrise();
});
