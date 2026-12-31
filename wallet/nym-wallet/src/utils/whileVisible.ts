/** Repeats `job` while the app is on screen. Out of sight it rests, and on return it catches up at once. */
export const whileVisible = (job: () => void, ms: number): (() => void) => {
  let last = Date.now();
  const run = () => {
    if (document.hidden) return;
    last = Date.now();
    job();
  };
  const timer = window.setInterval(run, ms);
  const back = () => {
    if (!document.hidden && Date.now() - last >= ms) run();
  };
  document.addEventListener('visibilitychange', back);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', back);
  };
};
