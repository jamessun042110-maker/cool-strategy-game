onmessage = async () => {
  const attempt = async (what) => { try { await what(); return 'kept'; } catch (e) { return e.name === 'SecurityError' ? 'refused' : String(e); } };
  postMessage([await attempt(() => indexedDB.open('x')), await attempt(() => caches.open('x')), await attempt(() => navigator.storage.getDirectory())]);
};
