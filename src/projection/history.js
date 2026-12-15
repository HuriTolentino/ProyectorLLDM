// Keep references to compiled slides. Navigation changes the index, not the slides.
/** @param {import('./contracts').LiveState} state */
function createHistory(state) {
  /** @type {import('./contracts').ProjectionFrame | undefined} */
  let current;
  /** @type {import('./contracts').ProjectionFrame[]} */
  const previous = [];
  function observe() {
    const { phase, activeItem, contentType, slides, currentSlideIndex, isLooping } = state;
    if (current && (current.slides !== slides || current.currentSlideIndex !== currentSlideIndex ||
        current.phase !== phase) && current.phase === 'active' && current.slides.length) {
      previous.push(current);
      if (previous.length > 12) previous.shift();
    }
    current = { phase, activeItem, contentType, slides, currentSlideIndex, isLooping };
    state.canUndo = previous.length > 0;
  }
  function restore() {
    if (!previous.length) return false;
    current = previous.pop();
    Object.assign(state, current);
    return true;
  }
  return { observe, restore };
}
module.exports = { createHistory };
