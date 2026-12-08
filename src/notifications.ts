let hideTimer: number | undefined;

export function notify(message: string): void {
  const output = document.querySelector<HTMLElement>('#notification');
  if (!output) return;
  window.clearTimeout(hideTimer);
  output.textContent = message;
  hideTimer = window.setTimeout(() => { output.textContent = ''; }, 3500);
}
