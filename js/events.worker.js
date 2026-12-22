/* works out the visible events of the next 12 months away from the screen thread */
self.window = self; self.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
importScripts('astronomy.browser.min.js', 'sky.js');
onmessage = m => { try { postMessage(self.Sky.buildEvents(m.data.loc, new Date(m.data.now))); } catch (e) { console.error(e); postMessage(null); } };
