/*
 * Sarathi Studio standalone shell: boot data + native message channel.
 * Runs before sdk/core.js (the same official AntiGem mini-app SDK core) and feeds it
 * the BOOT object (theme, storage snapshot, permissions) from the Android side.
 */
(function () {
  'use strict';
  if (window.__AG_BOOT) return;
  var bridge = window.SarathiNative;
  var BOOT = {};
  if (!bridge) {
    console.warn('[Sarathi] native bridge missing');
    window.__AG_BOOT = BOOT;
    return;
  }
  try {
    var text = bridge.boot();
    BOOT = text ? JSON.parse(text) : {};
  } catch (e) {
    console.warn('[Sarathi] boot failed', e);
  }
  window.__AG_BOOT = BOOT;
  window.__antigemNative = {
    onmessage: null,
    postMessage: function (s) {
      try {
        bridge.postMessage(String(s));
      } catch (e) {
        console.warn('[Sarathi] bridge post failed', e);
      }
    }
  };
})();
