// FAKE BROWSER: just enough of a web page for a game's rules to run in the terminal.
// There's no real screen: drawing commands do nothing, and the test presses keys and
// steps frames by hand. Loaded by the test scripts before a game's game.js.
//
// Before loading this, the test sets __ROLE__ to "solo", "host" or "client".
var __listeners = {}, __raf = null, __now = 0, __out = [], __handlers = null, __store = {};
var window = globalThis;
window.addEventListener = function (type, fn) { (__listeners[type] = __listeners[type] || []).push(fn); };
window.devicePixelRatio = 1;
var performance = { now: function () { return __now; } };
function requestAnimationFrame(fn) { __raf = fn; }
var localStorage = {
  getItem: function (k) { return k in __store ? __store[k] : null; },
  setItem: function (k, v) { __store[k] = String(v); },
};
// A paintbrush that accepts any drawing command and does nothing.
var __ctx = new Proxy({}, {
  get: function (o, k) {
    if (k === "createLinearGradient" || k === "createRadialGradient") return function () { return { addColorStop: function () {} }; };
    if (k === "measureText") return function (t) { return { width: String(t).length * 7 }; };
    if (k in o) return o[k];
    return function () {};
  },
  set: function (o, k, v) { o[k] = v; return true; },
});
var document = {
  // Every element is the same pretend box: it can be drawn on, focused, clicked and typed in.
  getElementById: function () {
    return { getContext: function () { return __ctx; }, focus: function () {}, select: function () {}, blur: function () {},
      addEventListener: function () {}, value: "", hidden: true };
  },
  body: { dataset: {} },
};
if (__ROLE__ !== "solo") {
  var GameLink = {
    role: function () { return __ROLE__; },
    start: function (h) { __handlers = h; },
    send: function (data, to) { __out.push([data, to]); },
    backToRoom: function () { __out.push(["BACK"]); },
  };
}
// Press or release a key, the way the browser would.
function __key(type, code) {
  (__listeners[type] || []).forEach(function (fn) { fn({ code: code, repeat: false, preventDefault: function () {} }); });
}
// Move time forward one frame and run the game loop once.
function __frame(ms) { __now += ms; var fn = __raf; __raf = null; if (fn) fn(__now); }
