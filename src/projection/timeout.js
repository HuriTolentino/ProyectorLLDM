function createProjectionTimeout({ state, onExpire }) {
  let timer, key;

  function cancel() {
    clearTimeout(timer);
    timer = undefined;
    state.expiresAt = null;
    key = undefined;
  }

  function observe(restart = false) {
    const type = state.contentType;
    if (state.phase !== 'active' || (type !== 'bible' && type !== 'theme')) {
      cancel();
      return;
    }
    const nextKey = JSON.stringify([type, state.activeItem]);
    if (!restart && key === nextKey) return;
    cancel();
    key = nextKey;
    const seconds = state.settings.graphics[type === 'bible' ? 'bibleDurationSeconds' : 'themeDurationSeconds'];
    if (!seconds) return;
    schedule(seconds * 1000);
  }

  function schedule(ms) {
    clearTimeout(timer);
    state.expiresAt = Date.now() + ms;
    timer = setTimeout(() => {
      cancel();
      onExpire();
    }, ms);
    timer.unref();
  }

  return { observe, cancel, adjust(hold) {
    if (!key) return;
    if (hold) { clearTimeout(timer); state.expiresAt = null; }
    else schedule(Math.min(86400000, Math.max(0, (state.expiresAt || 0) - Date.now()) + 30000));
  } };
}

module.exports = { createProjectionTimeout };
