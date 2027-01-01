/* Optional visit and run counter, for a copy of the game you host yourself (GitHub Pages, for example).
   It is off until you put your GoatCounter site code between the quotes: 'mygame' for mygame.goatcounter.com.
   It sends the page visit, and which car and course each run used. No times, names or anything typed.
   The copy shared from Claude does not need this file: Claude counts its views, and blocks outside counters. */
const GOATCOUNTER_CODE = '';
{
  const queue = [], send = e => window.goatcounter.count(e);
  const ready = () => !!(window.goatcounter && window.goatcounter.count);
  const AXA = window.AX = window.AX || {};
  AXA.track = name => {                                         // does nothing while the code above is empty
    if (!GOATCOUNTER_CODE) return;
    try { const e = { path: name, title: name, event: true, no_session: true }; ready() ? send(e) : queue.length < 50 && queue.push(e); } catch {}
  };
  if (GOATCOUNTER_CODE) {
    const s = document.createElement('script');
    s.async = true; s.src = 'https://gc.zgo.at/count.js'; s.dataset.goatcounter = `https://${GOATCOUNTER_CODE}.goatcounter.com/count`;
    s.onload = () => { try { while (ready() && queue.length) send(queue.shift()); } catch {} };
    document.head.append(s);                                    // a blocked or failed counter never affects the game
  }
}
