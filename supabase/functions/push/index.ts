// Astro Sky App — Web Push sender.
// Modes: test (one device), cron (reminders, tonight's celestial events, contest), forum / social (from database triggers),
// admin (feedback and reports, to moderators), broadcast (Astro Mauritius events: cron key or a signed-in admin).
import * as webpush from "jsr:@negrel/webpush@0.5.0";
import { createClient } from "jsr:@supabase/supabase-js@2";
import * as A from "npm:astronomy-engine@2.1.19";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-push-key", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const MU = 4 * 3600e3; // Mauritius time, UTC+4, no daylight saving
const hhmm = (d: Date) => { const x = new Date(d.getTime() + MU), h = x.getUTCHours(); return `${h % 12 || 12}:${String(x.getUTCMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
const h24 = (d: Date) => { const x = new Date(d.getTime() + MU); return `${x.getUTCHours()} h ${String(x.getUTCMinutes()).padStart(2, "0")}`; };
const dayKey = (d: Date) => new Date(d.getTime() + MU).toISOString().slice(0, 10);

let secrets: { vapid: string; key: string } | null = null, server: webpush.ApplicationServer | null = null;
async function init() {
  if (server && secrets) return;
  const { data, error } = await sb.rpc("push_secrets"); if (error) throw error;
  secrets = data as { vapid: string; key: string };
  const vapidKeys = await webpush.importVapidKeys(JSON.parse(secrets.vapid), { extractable: false });
  server = await webpush.ApplicationServer.new({ contactInformation: "mailto:hello@astromauritius.com", vapidKeys });
}

type Sub = { id: string; endpoint: string; p256dh: string; auth: string; user_id: string | null; topics: Record<string, boolean>; lang?: string; lat: number | null; lon: number | null; reminders: { name: string; t: number; sent?: boolean }[]; fails: number };
type Msg = { title: string; body: string; url?: string; tag?: string; actions?: { action: string; title: string }[]; fr?: { title?: string; body?: string; actions?: { action: string; title: string }[] } }; // fr: the French words, for phones set to French

async function send(s: Sub, m0: Msg): Promise<boolean> {
  const { fr, ...en } = m0, m = s.lang === "fr" && fr ? { ...en, ...fr } : en;
  try {
    const sub = server!.subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } } as PushSubscriptionJSON as never);
    await sub.pushTextMessage(JSON.stringify(m), { ttl: 6 * 3600, urgency: webpush.Urgency.Normal } as never);
    return true;
  } catch (e) {
    const st = (e as { response?: Response }).response?.status;
    if (st === 404 || st === 410 || (e as { isGone?: () => boolean }).isGone?.()) await sb.from("push_subs").delete().eq("id", s.id);
    else { console.error("push fail", st, String(e).slice(0, 200)); await sb.from("push_subs").update({ fails: (s.fails || 0) + 1 }).eq("id", s.id); }
    return false;
  }
}
async function subs(filter: (q: any) => any = (q) => q): Promise<Sub[]> {
  const { data, error } = await filter(sb.from("push_subs").select("*").lt("fails", 20)); if (error) throw error; return (data || []) as Sub[];
}
async function fanout(list: Sub[], m: Msg) { let n = 0; for (let i = 0; i < list.length; i += 20) { const r = await Promise.all(list.slice(i, i + 20).map((s) => send(s, m))); n += r.filter(Boolean).length; } return n; }
async function once(kind: string, key: string) { const { error } = await sb.from("push_log").insert({ kind, key }); return !error; } // false if already done
const logSent = (kind: string, key: string, n: number) => sb.from("push_log").update({ sent: n }).eq("kind", kind).eq("key", key);

// ---------- sky ----------
const REG = { mru: { lat: -20.25, lon: 57.55, name: "Mauritius", fr: "Maurice" }, rod: { lat: -19.7, lon: 63.42, name: "Rodrigues", fr: "Rodrigues" } } as const;
const regionOf = (s: Sub) => (s.lon ?? 57.5) > 60 ? "rod" : "mru";
const DIRS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
const DIRF = ["vers le nord", "vers le nord-est", "vers l’est", "vers le sud-est", "vers le sud", "vers le sud-ouest", "vers l’ouest", "vers le nord-ouest"];
const dirF = (az: number) => DIRF[Math.round(((az % 360) + 360) % 360 / 45) % 8];
const SHF: Record<string, string> = { Geminids: "Géminides", Ursids: "Ursides", Quadrantids: "Quadrantides", Lyrids: "Lyrides", "Eta Aquariids": "Êta Aquarides", "Southern Delta Aquariids": "Delta Aquarides Sud", Perseids: "Perséides", Orionids: "Orionides", Leonids: "Léonides" };
const ECL: Record<string, string> = { partial: "partielle", total: "totale", annular: "annulaire", penumbral: "par la pénombre" };
const dir = (az: number) => DIRS[Math.round(((az % 360) + 360) % 360 / 45) % 8];
const SHOWERS: [string, string, number, number, number][] = [
  ["Geminids", "2026-12-14T07:00Z", 7.47, 32.2, 150], ["Ursids", "2026-12-22T09:00Z", 14.47, 75.4, 10], ["Quadrantids", "2027-01-04T02:00Z", 15.33, 49.7, 110],
  ["Lyrids", "2027-04-23T00:00Z", 18.07, 33.3, 18], ["Eta Aquariids", "2027-05-06T00:00Z", 22.53, -1.0, 50], ["Southern Delta Aquariids", "2027-07-30T00:00Z", 22.7, -16.4, 25],
  ["Perseids", "2027-08-13T00:00Z", 3.2, 58.0, 100], ["Orionids", "2027-10-21T00:00Z", 6.33, 15.6, 20], ["Leonids", "2027-11-17T00:00Z", 10.27, 21.6, 15], ["Geminids", "2027-12-14T12:00Z", 7.47, 32.2, 150],
];
async function cloud(r: { lat: number; lon: number }, from: Date, to: Date): Promise<number | null> {
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${r.lat}&longitude=${r.lon}&hourly=cloud_cover&forecast_days=3&timezone=UTC`;
    const j = await (await fetch(u)).json(); const v: number[] = [];
    j.hourly.time.forEach((t: string, i: number) => { const d = new Date(t + ":00Z"); if (d >= from && d <= to) v.push(j.hourly.cloud_cover[i]); });
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  } catch { return null; }
}
function tonight(r: { lat: number; lon: number; name: string; fr: string }, now: Date) {
  const obs = new A.Observer(r.lat, r.lon, 0), day = dayKey(now);
  const start = new Date(Date.parse(day + "T18:00:00Z") - MU), end = new Date(start.getTime() + 12 * 3600e3);
  const out: { key: string; title: string; body: string; always?: boolean; url: string; fr: { title: string; body: string } }[] = [];
  const inNight = (d: Date) => d >= new Date(start.getTime() - 6 * 3600e3) && d <= new Date(end.getTime() + 3 * 3600e3);
  const sunAlt = (d: Date) => { const e = A.Equator("Sun" as A.Body, d, obs, true, true); return A.Horizon(d, obs, e.ra, e.dec, "normal").altitude; };
  // Moon phases
  let q = A.SearchMoonQuarter(new Date(start.getTime() - 24 * 3600e3));
  for (let i = 0; i < 3; i++) {
    const t = q.time.date;
    if (inNight(t) && q.quarter === 0) out.push({ key: "newmoon", title: "New Moon tonight", body: `No moonlight: the darkest sky of the month over ${r.name}. Perfect for the Milky Way and faint stars.`, url: "#/Events", fr: { title: "Nouvelle Lune ce soir", body: `Pas de Lune : le ciel le plus noir du mois à ${r.fr}. Parfait pour la Voie lactée et les étoiles faibles.` } });
    if (inNight(t) && q.quarter === 2) { const rise = A.SearchRiseSet("Moon" as A.Body, obs, +1, new Date(start.getTime() - 3 * 3600e3), 1); out.push({ key: "fullmoon", title: "Full Moon tonight", body: `The Full Moon rises${rise ? " at " + hhmm(rise.date) : ""}. Look east after sunset.`, url: "#/Moon", fr: { title: "Pleine Lune ce soir", body: `La Pleine Lune se lève${rise ? " à " + h24(rise.date) : ""}. Regardez vers l’est après le coucher du soleil.` } }); }
    q = A.NextMoonQuarter(q);
  }
  // meteor showers (radiant must climb above 20° in full darkness)
  for (const [n, iso, ra, dec, zhr] of SHOWERS) {
    const pk = new Date(iso); if (pk < new Date(start.getTime() - 12 * 3600e3) || pk > new Date(end.getTime() + 12 * 3600e3)) continue; // peak within half a day of this night
    let best = { alt: -90, t: start, az: 0 };
    for (let t = start.getTime(); t <= end.getTime(); t += 900e3) { const d = new Date(t); if (sunAlt(d) > -18) continue; const h = A.Horizon(d, obs, ra, dec, "normal"); if (h.altitude > best.alt) best = { alt: h.altitude, t: d, az: h.azimuth }; }
    if (best.alt < 20) continue;
    const rate = Math.round(zhr * Math.sin(best.alt * Math.PI / 180));
    out.push({ key: "meteor-" + n, title: `${n} meteor shower tonight`, body: `Peak night over ${r.name}: up to ${rate} meteors an hour from a dark site. Best around ${hhmm(best.t)}, look ${dir(best.az)}.`, url: "#/Events", fr: { title: `${SHF[n] || n} : étoiles filantes ce soir`, body: `Nuit du maximum à ${r.fr} : jusqu’à ${rate} étoiles filantes par heure depuis un coin sombre. Au mieux vers ${h24(best.t)}, regardez ${dirF(best.az)}.` } });
  }
  // lunar eclipse tonight
  try { const le = A.SearchLunarEclipse(new Date(start.getTime() - 24 * 3600e3)); const pk = le.peak.date;
    if (pk >= start && pk <= end) { const e = A.Equator("Moon" as A.Body, pk, obs, true, true); if (A.Horizon(pk, obs, e.ra, e.dec, "normal").altitude > 0)
      out.push({ key: "lunar", always: true, title: `${le.kind[0].toUpperCase() + le.kind.slice(1)} lunar eclipse tonight`, body: `Greatest eclipse at ${hhmm(pk)}, visible from ${r.name}. Safe to watch with your eyes.`, url: "#/Events", fr: { title: `Éclipse de Lune ${ECL[le.kind] || ""} ce soir`, body: `Maximum à ${h24(pk)}, visible depuis ${r.fr}. Sans danger pour les yeux.` } }); } } catch { /* none */ }
  // solar eclipse tomorrow (alert the evening before)
  try { const se = A.SearchLocalSolarEclipse(start, obs); const pk = se.peak.time.date;
    if (pk > end && pk.getTime() - end.getTime() < 14 * 3600e3) out.push({ key: "solar", always: true, title: `${se.kind[0].toUpperCase() + se.kind.slice(1)} solar eclipse tomorrow`, body: `Maximum at ${hhmm(pk)} from ${r.name}. Never look at the Sun without a certified solar filter.`, url: "#/Events", fr: { title: `Éclipse de Soleil ${ECL[se.kind] || ""} demain`, body: `Maximum à ${h24(pk)} à ${r.fr}. Ne regardez jamais le Soleil sans filtre solaire certifié.` } }); } catch { /* none */ }
  // planet at opposition
  for (const b of ["Mars", "Jupiter", "Saturn"]) { try { const o = A.SearchRelativeLongitude(b as A.Body, 0, new Date(start.getTime() - 36 * 3600e3)); if (o && inNight(o.date)) out.push({ key: "opp-" + b, title: `${b} at its brightest tonight`, body: `${b} is opposite the Sun: it rises at sunset and shines all night. Look east after dark.`, url: "skymap/?q=" + b, fr: { title: `${b === "Saturn" ? "Saturne" : b} au plus brillant ce soir`, body: `${b === "Saturn" ? "Saturne" : b} est à l’opposé du Soleil : elle se lève au coucher du soleil et brille toute la nuit. Regardez vers l’est à la nuit tombée.` } }); } catch { /* none */ } }
  return { out, start, end };
}

async function celestial(now: Date) {
  const h = new Date(now.getTime() + MU).getUTCHours(); if (h < 17 || h >= 21) return 0; // early evening in Mauritius
  let total = 0; const all = await subs((q) => q.eq("topics->>celestial", "true"));
  for (const [id, r] of Object.entries(REG)) {
    const { out, start, end } = tonight(r, now); if (!out.length) continue;
    const cc = await cloud(r, start, new Date(start.getTime() + 8 * 3600e3));
    const wx = cc == null ? "" : cc < 30 ? " Clear sky expected." : cc < 60 ? " Some cloud expected." : " Cloudy forecast, check the Weather tab.";
    const wxF = cc == null ? "" : cc < 30 ? " Ciel dégagé prévu." : cc < 60 ? " Quelques nuages prévus." : " Temps nuageux prévu, consultez Météo.";
    const list = all.filter((s) => regionOf(s) === id);
    for (const e of out) {
      if (!e.always && cc != null && cc >= 80) continue; // not worth an alert under full cloud
      const key = `${dayKey(now)}-${id}-${e.key}`; if (!(await once("celestial", key))) continue;
      const n = await fanout(list, { title: e.title, body: e.body + wx, url: e.url, tag: "celestial-" + e.key, fr: { title: e.fr.title, body: e.fr.body + wxF } }); await logSent("celestial", key, n); total += n;
    }
  }
  return total;
}
async function reminders(now: Date) {
  const all = await subs((q) => q.neq("reminders", "[]")); let n = 0;
  for (const s of all) {
    let changed = false;
    for (const r of s.reminders || []) {
      if (r.sent || r.t - now.getTime() > 60 * 60e3 || r.t < now.getTime() - 2 * 3600e3) continue;
      const reg = REG[regionOf(s)], cc = await cloud({ lat: s.lat ?? reg.lat, lon: s.lon ?? reg.lon }, new Date(r.t - 3600e3), new Date(r.t + 2 * 3600e3));
      const body = `Starts at ${hhmm(new Date(r.t))}.` + (cc == null ? "" : cc < 40 ? " The sky looks clear: step outside!" : cc < 75 ? " Some cloud around, gaps likely." : " Clouds expected: check the Weather tab.");
      if (await send(s, { title: r.name, body, url: "#/Events", tag: "rem-" + r.name, fr: { body: `Début à ${h24(new Date(r.t))}.` + (cc == null ? "" : cc < 40 ? " Le ciel semble dégagé : sortez !" : cc < 75 ? " Quelques nuages, des éclaircies probables." : " Nuages prévus : consultez Météo.") } })) n++;
      r.sent = true; changed = true;
    }
    if (changed) await sb.from("push_subs").update({ reminders: s.reminders }).eq("id", s.id);
  }
  return n;
}
async function contest(now: Date) { // only a contest that is switched on
  const { data } = await sb.from("contests").select("month, theme, ends_at").eq("active", true).gt("ends_at", now.toISOString()).order("ends_at").limit(1);
  const c = data && data[0]; if (!c) return 0; const left = Date.parse(c.ends_at) - now.getTime();
  if (left > 26 * 3600e3 || left < 20 * 3600e3) return 0;
  if (!(await once("contest", String(c.month)))) return 0;
  const n = await fanout(await subs((q) => q.eq("topics->>contest", "true")), { title: "Last day for the monthly contest", body: `“${c.theme}” closes tomorrow. Share your best night-sky photo in Astro Community.`, url: "#/Contest", tag: "contest", fr: { title: "Dernier jour du concours du mois", body: `« ${c.theme} » se termine demain. Partagez votre plus belle photo du ciel dans Astro Community.` } });
  await logSent("contest", String(c.month), n); return n;
}
async function name(uid: string | null) { if (!uid) return "Someone"; const { data } = await sb.from("profiles").select("full_name, username").eq("id", uid).maybeSingle(); return (data?.full_name || data?.username || "Someone").split(" ")[0]; }

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    await init();
    const b = await req.json().catch(() => ({}));
    const keyOk = req.headers.get("x-push-key") === secrets!.key;
    if (b.mode === "test") {
      const { data } = await sb.from("push_subs").select("*").eq("endpoint", String(b.endpoint || "")).maybeSingle(); if (!data) return json({ sent: 0 }, 404);
      return json({ sent: (await send(data as Sub, { title: "Notifications are on", body: "You will get alerts for the night sky over Mauritius and Rodrigues.", url: "#/Tonight", tag: "test", fr: { title: "Notifications activées", body: "Vous recevrez des alertes sur le ciel nocturne de Maurice et Rodrigues." } })) ? 1 : 0 });
    }
    if (b.mode === "broadcast") { // Astro Mauritius events: cron key, or a signed-in admin
      let ok = keyOk;
      if (!ok) { const tok = (req.headers.get("authorization") || "").replace(/^Bearer /, ""); const { data: u } = await sb.auth.getUser(tok); if (u?.user) { const { data: p } = await sb.from("profiles").select("is_admin").eq("id", u.user.id).maybeSingle(); ok = !!p?.is_admin; } }
      if (!ok) return json({ error: "forbidden" }, 403);
      const topic = ["events", "celestial", "forum", "contest", "social"].includes(b.topic) ? b.topic : "events";
      if (!b.title) return json({ error: "title required" }, 400);
      return json({ sent: await fanout(await subs((q) => q.eq(`topics->>${topic}`, "true")), { title: String(b.title).slice(0, 80), body: String(b.body || "").slice(0, 200), url: b.url || "#/Tonight", tag: "events", ...(b.title_fr ? { fr: { title: String(b.title_fr).slice(0, 80), body: String(b.body_fr || b.body || "").slice(0, 200) } } : {}) }) });
    }
    if (!keyOk) return json({ error: "forbidden" }, 403);
    const now = new Date();
    if (b.mode === "cron") return json({ reminders: await reminders(now), celestial: await celestial(now), contest: await contest(now) });
    if (b.mode === "admin") { // feedback or a report: tell the moderators
      const { data: ad } = await sb.from("profiles").select("id").eq("is_admin", true); const ids = (ad || []).map((x) => x.id); if (!ids.length) return json({ sent: 0 });
      return json({ sent: await fanout(await subs((q) => q.in("user_id", ids)), { title: b.kind === "feedback" ? "New feedback" : "New report to review", body: String(b.text || "").slice(0, 120), url: "#/Community", tag: "admin-" + (b.kind === "feedback" ? "feedback" : "report"), fr: { title: b.kind === "feedback" ? "Nouvel avis" : "Nouveau signalement à vérifier" } }) });
    }
    if (b.mode === "forum") {
      const { data: t } = await sb.from("forum_threads").select("id, user_id, title").eq("id", b.id).maybeSingle(); if (!t) return json({ sent: 0 });
      const list = (await subs((q) => q.eq("topics->>forum", "true"))).filter((s) => s.user_id !== t.user_id);
      return json({ sent: await fanout(list, { title: "New discussion: " + t.title.slice(0, 70), body: "Want to participate?", url: "#/Thread?id=" + t.id, tag: "forum-" + t.id, actions: [{ action: "open", title: "Participate" }, { action: "later", title: "Later" }], fr: { title: "Nouvelle discussion : " + t.title.slice(0, 70), body: "Envie de participer ?", actions: [{ action: "open", title: "Participer" }, { action: "later", title: "Plus tard" }] } }) });
    }
    if (b.mode === "social") { // comment / like on a photo, reply in a discussion: tell the owner
      let owner: string | null = null, msg: Msg | null = null; const who = await name(b.actor), whoF = who === "Someone" ? "Quelqu’un" : who;
      if (b.kind === "comment" || b.kind === "like") { const { data: p } = await sb.from("posts").select("id, user_id").eq("id", b.id).maybeSingle(); if (p) { owner = p.user_id; msg = { title: b.kind === "like" ? `${who} liked your photo` : `${who} commented on your photo`, body: b.kind === "like" ? "Your shot is shining in Astro Community." : String(b.text || "").slice(0, 120), url: "#/Photo?id=" + p.id, tag: "post-" + p.id, fr: b.kind === "like" ? { title: `${whoF} aime votre photo`, body: "Votre photo brille dans Astro Community." } : { title: `${whoF} a commenté votre photo` } }; } }
      if (b.kind === "reply") { const { data: t } = await sb.from("forum_threads").select("id, user_id, title").eq("id", b.id).maybeSingle(); if (t) { owner = t.user_id; msg = { title: `${who} replied: ${t.title.slice(0, 50)}`, body: String(b.text || "").slice(0, 120) || "Sent a photo", url: "#/Thread?id=" + t.id, tag: "thread-" + t.id, fr: { title: `${whoF} a répondu : ${t.title.slice(0, 50)}`, body: String(b.text || "").slice(0, 120) || "A envoyé une photo" } }; } }
      if (!owner || !msg || owner === b.actor) return json({ sent: 0 });
      return json({ sent: await fanout(await subs((q) => q.eq("user_id", owner).eq("topics->>social", "true")), msg) });
    }
    return json({ error: "unknown mode" }, 400);
  } catch (e) { console.error(e); return json({ error: String(e).slice(0, 200) }, 500); }
});
