'use strict';
/*
 * Quiet test mode. With LIFELINE_TEST_QUIET=1 in a dev (unpackaged) run, LifeLine's
 * window never comes to the front, never takes keyboard focus and is see-through, so
 * tests can run while Ali works. The shipped app ignores the switch.
 */
const { app } = require('electron');

const QUIET = process.env.LIFELINE_TEST_QUIET === '1' && !app.isPackaged;

if (QUIET) {
  // Windows stops drawing windows it thinks are hidden; keep this one drawing.
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
}

function windowOptions(opts) {
  if (!QUIET) return opts;
  return { ...opts, focusable: false, opacity: 0, skipTaskbar: true, show: false };
}

function showWindow(win) {
  if (!QUIET) {
    win.show();
    return;
  }
  win.setIgnoreMouseEvents(true);
  win.showInactive();
}

function focusWindow(win) {
  if (QUIET) return;
  if (win.isMinimized()) win.restore();
  win.focus();
}

module.exports = { QUIET, windowOptions, showWindow, focusWindow };
