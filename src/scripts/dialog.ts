let opener: HTMLElement | null = null;

const getDialog = () => document.querySelector<HTMLDialogElement>('[data-brief]');

export function openBrief(note?: string): void {
  const dialog = getDialog();
  if (!dialog || dialog.open) return;
  const noteEl = dialog.querySelector<HTMLElement>('[data-brief-note]');
  if (noteEl) {
    noteEl.textContent = note ?? '';
    noteEl.hidden = !note;
  }
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  dialog.showModal();
}

export function initDialog(): void {
  const dialog = getDialog();
  if (!dialog) return;
  dialog.addEventListener('close', () => {
    opener?.focus({ preventScroll: true });
    opener = null;
  });
  dialog.querySelector('[data-brief-close]')?.addEventListener('click', () => dialog.close());
  // A click on the backdrop lands on the <dialog> itself; the content sits in an inner wrapper.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  document.addEventListener('click', (event) => {
    const trigger = (event.target as Element | null)?.closest('[data-open-brief]');
    if (trigger) openBrief();
  });
}
