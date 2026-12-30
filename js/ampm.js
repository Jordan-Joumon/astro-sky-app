// Every time in the app reads "7:46 pm". Loaded straight after sky.js so each screen picks it up.
(function () {
  const S = window.Sky, f = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: S.TZ });
  const old = S.fmtHead;
  S.fmtT = d => d ? f.format(d).replace(/\s*([AP])M/i, (_, x) => '\u00a0' + x.toLowerCase() + 'm') : '–';
  S.fmtHead = d => old(d).split(' · ')[0] + ' · ' + S.fmtT(d);
  S.fmtH = h => { h = ((h % 24) + 24) % 24; return (h % 12 || 12) + '\u00a0' + (h < 12 ? 'am' : 'pm'); };
})();
