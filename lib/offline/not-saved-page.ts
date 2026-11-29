// The page the worker answers with, status 503, when the phone is offline and
// the page was never saved (ADR 0013, docs/design.md "Offline reading (v5)").
// Self-contained: inline CSS, no script, no stamp (so it can never be saved as
// a page), no tab bar, no data. Colours are the app's tokens for light and dark
// by `prefers-color-scheme` only; not-saved-page.test.ts keeps them equal to
// app/globals.css, and the banner rules equal to OfflineBanner.module.css.
export const NOT_SAVED_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>Not saved · Leonida Log</title>
<style>
:root {
  --ground: #ffffff;
  --ink: #22101c;
  --teal-fill: #0e8486;
  --on-teal: #ffffff;
  --pink-text: #cf2e63;
  color-scheme: light;
}
@media (prefers-color-scheme: dark) {
  :root {
    --ground: #1c0f1a;
    --ink: #fbeef3;
    --teal-fill: #3cc7c2;
    --on-teal: #1c0f1a;
    --pink-text: #ff5c8a;
    color-scheme: dark;
  }
}
*, *::before, *::after { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--ground);
  color: var(--ink);
  font-family: "Work Sans", system-ui, sans-serif;
  font-size: 16px;
}
.banner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 6px 10px 5px;
  background: var(--teal-fill);
  color: var(--on-teal);
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.banner::before {
  content: "";
  flex: none;
  width: 7px;
  height: 7px;
  border: 1.6px solid currentColor;
  border-radius: 50%;
}
main { padding: 32px 20px; }
p { margin: 0 0 16px; font-size: 18px; line-height: 1.4; }
a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 4px;
  color: var(--pink-text);
  font-weight: 600;
  text-decoration: underline;
}
</style>
</head>
<body>
<div role="status">
<div class="banner">Offline</div>
</div>
<main>
<p>This page isn't saved on this phone.</p>
<a href="/">Home</a>
</main>
</body>
</html>
`;
