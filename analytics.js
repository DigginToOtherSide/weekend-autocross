/* Optional visitor counter with a world map, for a copy of the game you host yourself (GitHub Pages, for example).
   It is off until you put your Umami website ID between the quotes. The ID is public, not a password.
   Umami works out each visitor's country and city from their internet address, and sets no cookies.
   The game adds which car and course each run used, and how it ended. No times, names or anything typed.
   The copy shared from Claude does not need this file: Claude counts its views, and blocks outside counters. */
const UMAMI_WEBSITE_ID = '';
{
  const queue = [], ready = () => !!(window.umami && window.umami.track), AXA = window.AX = window.AX || {};
  AXA.track = name => {                                         // does nothing while the ID above is empty
    if (!UMAMI_WEBSITE_ID) return;
    try { ready() ? window.umami.track(name) : queue.length < 50 && queue.push(name); } catch {}
  };
  if (UMAMI_WEBSITE_ID) {
    const s = document.createElement('script');
    s.async = true; s.src = 'https://cloud.umami.is/script.js'; s.dataset.websiteId = UMAMI_WEBSITE_ID;
    s.onload = () => { try { while (ready() && queue.length) window.umami.track(queue.shift()); } catch {} };
    document.head.append(s);                                    // a blocked or failed counter never affects the game
  }
}
