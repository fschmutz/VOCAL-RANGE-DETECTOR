/** Resolves once `worker` has stored its files and taken over, or failed to. */
const settled = (worker) => new Promise((done) => {
  const check = () => { if (['activated', 'redundant'].includes(worker.state)) done(); };
  worker.addEventListener('statechange', check);
  check();
});

async function fetchLatest(workers) {
  const mine = await workers.getRegistration();
  await mine.update();
  const next = mine.installing ?? mine.waiting;
  if (next) await settled(next);
}

/**
 * Loads the latest build through its service worker. Nothing is unregistered: without a
 * worker the page would come from the browser's cache, up to 10 minutes old, and the list
 * of workers is shared by every game of the site. Offline, or when the server has not
 * answered after `patience` ms, the stored game opens again.
 */
export async function reloadLatest(workers = navigator.serviceWorker, page = location, patience = 5000) {
  let timer;
  const enough = new Promise((done) => { timer = setTimeout(done, patience); });
  try {
    await Promise.race([fetchLatest(workers), enough]);
  } catch { /* offline, or no service worker here: a plain reload is all there is */ }
  clearTimeout(timer);
  page.reload();
}
