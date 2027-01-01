// Big moments, told to whoever wants to know. The game says what happened and doesn't care who listens, so nothing in here can slow it down or break it.
//   emit('coin_collected', { count: 3 })    say that something happened
//   listen((name, data) => ...)             hear all of it
const bus = new EventTarget();
export const emit = (name, data = {}) => { bus.dispatchEvent(new CustomEvent('moment', { detail: [name, data] })); };
export const listen = fn => bus.addEventListener('moment', e => fn(...e.detail));
