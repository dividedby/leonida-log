// One committed flag, read by the worker (sw/sw.ts) and, from the next
// release, by the page that registers it. Set it to true in a PR to retire the
// worker on every phone that loads a page online (deploy/README.md, "Kill
// switch"); flip it back to un-kill.
export const SW_KILLED = false;
