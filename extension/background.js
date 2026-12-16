/* Huelsan · Recogida BCA — trabajo de fondo.
   Abre BCA en una ventana, espera a que haya sesión, recibe los lotes del colector y los guarda en Supabase
   (colección «entrantes», que la app de gestión incorpora sola al abrirse). */
"use strict";
const SB_URL = "https://ajxdzchffqaphkmetswx.supabase.co";
const SB_KEY = "sb_publishable_8n9P6btJois-b7B3-kNTTQ_YG6D4S1X";
const URL_NUEVO = "https://www.bca.com/sales/#LiveAuctions";
const URL_ANTIGUO = "https://es.bca-europe.com/buyer/facetedSearch/saleCalendar";
const MAX_MIN = 90; // una recogida que lleva más de esto se da por muerta

/* ---------- sesión propia de la extensión (se inicia una vez desde el icono) ---------- */
async function getSes() { return (await chrome.storage.local.get("sesion")).sesion || null; }
async function setSes(s) { s ? await chrome.storage.local.set({ sesion: s }) : await chrome.storage.local.remove("sesion"); }
async function auth(grant, body) {
  const r = await fetch(`${SB_URL}/auth/v1/token?grant_type=${grant}`, { method: "POST", headers: { apikey: SB_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error_description || j.msg || j.message || "HTTP " + r.status), { status: r.status });
  return { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), email: j.user && j.user.email };
}
let refrescando = null;
async function token() {
  const s = await getSes();
  if (!s) throw new Error("La extensión no tiene sesión: pulsa el icono de Huelsan y entra con tu usuario.");
  if (s.expires_at - Date.now() / 1000 > 120) return s.access_token;
  if (!refrescando) refrescando = auth("refresh_token", { refresh_token: s.refresh_token })
    .then(async n => { await setSes({ ...n, email: n.email || s.email }); return n.access_token; })
    .catch(async e => { if (e.status === 400 || e.status === 401) await setSes(null); throw e; })
    .finally(() => { refrescando = null; });
  return refrescando;
}
async function rest(path, opt = {}) {
  const r = await fetch(SB_URL + path, { ...opt, headers: { apikey: SB_KEY, Authorization: "Bearer " + await token(), "Content-Type": "application/json", ...(opt.headers || {}) } });
  if (!r.ok) throw new Error(`${r.status} ${await r.text().catch(() => "")}`);
  return r;
}
const upsert = (tabla, filas) => rest(`/rest/v1/${tabla}?on_conflict=id`, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(filas) });
const ajuste = (id, data) => upsert("ajustes", [{ id, data }]);

/* ---------- trabajo en curso ---------- */
async function getJob() { return (await chrome.storage.session.get("job")).job || null; }
async function setJob(j) { j ? await chrome.storage.session.set({ job: j }) : await chrome.storage.session.remove("job"); }
const vivo = j => j && !j.terminado && Date.now() - j.inicio < MAX_MIN * 60000;

async function iniciar(origen) {
  const j = await getJob();
  if (vivo(j)) { try { await chrome.windows.update(j.windowId, { focused: true }); } catch (e) {} return { ok: false, msg: "Ya hay una recogida en marcha." }; }
  await token(); // falla pronto si no hay sesión
  const cola = await colaPortales();
  const w = await chrome.windows.create({ url: cola[0], type: "popup", width: 1150, height: 820, focused: origen !== "alarma" });
  const tabId = w.tabs && w.tabs[0] && w.tabs[0].id;
  await setJob({ tabId, windowId: w.id, origen, inicio: Date.now(), terminado: false, cola, fase: 0, vistos: [], acum: { subastas: 0, lotes: 0, conSalida: 0, duplicados: 0 }, avisos: [] });
  await ajuste("recogida/actual", { estado: "solicitada", solicitada: new Date().toISOString(), mensaje: "Abriendo BCA…" }).catch(() => {});
  return { ok: true, msg: "Recogida lanzada: se ha abierto BCA en una ventana." };
}
/* BCA mantiene dos portales a la vez (el antiguo, es.bca-europe.com, y el nuevo, www.bca.com/sales) con sesiones separadas.
   Se abre aquel en el que ya hay sesión; si no hay en ninguno, el nuevo (el antiguo acabará desapareciendo). */
async function sesionNueva() {
  try {
    const r = await fetch("https://www.bca.com/sales/api/traderUser/", { credentials: "include" });
    if (!r.ok) return false;
    const j = await r.json(); return !!(j && j.Id);
  } catch (e) { return false; }
}
async function sesionAntigua() {
  try {
    const O = "https://es.bca-europe.com";
    const cal = await fetch(O + "/buyer/facetedSearch/GetSaleCalendarViewModel?page=1&bq=salecountry_exact:ES&cultureCode=es", { method: "POST", credentials: "include" }).then(x => x.json());
    const sale = (cal.SaleCalendarViewModel || []).flatMap(g => g.Values)[0];
    if (!sale) return true;
    const v = await fetch(O + "/buyer/facetedsearch/GetViewModel?bq=saleid_exact:" + sale.SaleId + "&saleHeader=true&cultureCode=es&sort=LotNumber&page=1", { method: "POST", credentials: "include" }).then(x => x.json());
    return !v.IsUserAnonymous;
  } catch (e) { return false; }
}
async function colaPortales() {
  const pref = (await chrome.storage.local.get("portal")).portal || "auto";
  if (pref === "nuevo") return [URL_NUEVO];
  if (pref === "antiguo") return [URL_ANTIGUO];
  const [n, a] = await Promise.all([sesionNueva(), sesionAntigua()]);
  const cola = []; if (n) cola.push(URL_NUEVO); if (a) cola.push(URL_ANTIGUO);
  return cola.length ? cola : [URL_NUEVO]; // sin sesión en ninguno: se abre el nuevo y se espera el login
}
async function elegirPortal() { return (await colaPortales())[0]; }
async function docsAntiguo(m) {
        // Documentos PDF de la ficha de un lote de BCA (peritaje, historial de mantenimiento…), con la sesión del usuario
        const u = new URL(String(m.url || ""), "https://es.bca-europe.com"); if (u.origin !== "https://es.bca-europe.com") throw new Error("URL no válida");
        if (!(await sesionAntigua())) return { ok: true, sinSesion: true, docs: [] };
        const h = await (await fetch(u.href, { credentials: "include" })).text();
        const cand = new Map();
        for (const x of h.matchAll(/(?:href|src|data-[a-z-]*url|data-href)\s*=\s*["']([^"']+)["']/gi)) {
          let a = x[1].replace(/&amp;/g, "&"); if (/VehicleImage/i.test(a) || /\.(?:png|jpe?g|gif|svg|css|js|ico|woff2?)(?:\?|$)/i.test(a)) continue;
          if (/DocType=|\.pdf|\/Document|Download|Report|Informe|Peritaj|Valoraci|Tasaci|Service|Mantenim|Historial/i.test(a)) { try { a = new URL(a, u.href).href } catch (e) { continue } if (/^https:\/\/(es\.bca-europe\.com|www1\.bcaimage\.com)\//.test(a)) cand.set(a, 1); }
        }
        const docs = [];
        for (const a of [...cand.keys()].slice(0, 12)) {
          try {
            const r = await fetch(a, { credentials: "include" }); if (!r.ok) continue;
            const bytes = new Uint8Array(await r.arrayBuffer()); if (bytes.length < 200 || String.fromCharCode(...bytes.subarray(0, 4)) !== "%PDF") continue;
            let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
            docs.push({ nombre: a.slice(-60), base64: btoa(bin) });
          } catch (e) { }
        }
        return { ok: true, docs, candidatos: cand.size };
}
async function abrirBCA(portal) {
  const w = await chrome.windows.create({ url: portal === "antiguo" ? URL_ANTIGUO : portal === "nuevo" ? URL_NUEVO : await elegirPortal(), type: "popup", width: 1150, height: 820, focused: true });
  return { ok: true, msg: "BCA (" + (portal === "antiguo" ? "portal antiguo" : portal === "nuevo" ? "portal nuevo" : "portal con sesión") + ") abierto. Inicia sesión en esa ventana." };
}
function aviso(titulo, texto) {
  try { chrome.notifications.create({ type: "basic", iconUrl: "icono128.png", title: titulo, message: texto }); } catch (e) {}
}
let ultimoProgreso = 0;
const PORTALES = ["wallapop.com", "milanuncios.com", "facebook.com", "coches.net", "autoscout24.es", "autocasion.com", "coches.com"];

chrome.runtime.onMessage.addListener((m, sender, responder) => {
  (async () => {
    const tabId = sender.tab && sender.tab.id;
    switch (m && m.tipo) {
      case "login": { const s = await auth("password", { email: m.email, password: m.password }); await setSes(s); return { ok: true, email: s.email }; }
      case "logout": await setSes(null); return { ok: true };
      case "info": { const s = await getSes(); const { auto, hora } = await chrome.storage.local.get(["auto", "hora"]); return { email: s && s.email, auto: !!auto, hora: hora || "08:45", job: await getJob(), bcaNuevo: await sesionNueva(), bcaAntiguo: await sesionAntigua() }; }
      case "auto": { await chrome.storage.local.set({ auto: !!m.auto, hora: m.hora || "08:45" }); await programar(); return { ok: true }; }
      case "cola": { const j = await getJob(); return { ok: true, vistos: j && j.vistos || [] }; }
      case "recoger": return await iniciar(m.origen || "app");
      case "abrir-bca": return await abrirBCA(m.portal);
      case "trabajo?": { const j = await getJob(); return { trabajo: !!(vivo(j) && j.tabId === tabId) }; }
      case "sesion-bca": {
        await ajuste("recogida/sesion", { estado: m.estado, comprobada: new Date().toISOString(), mensaje: m.mensaje || "" }).catch(() => {});
        if (m.estado === "iniciada") await ajuste("recogida/actual", { estado: "en curso", inicio: new Date().toISOString(), mensaje: "Recogiendo subastas y lotes de BCA…" }).catch(() => {});
        return { ok: true };
      }
      case "progreso": {
        if (Date.now() - ultimoProgreso > 30000) { ultimoProgreso = Date.now(); const j = await getJob();
          await ajuste("recogida/actual", { estado: "en curso", inicio: new Date(j ? j.inicio : Date.now()).toISOString(), mensaje: m.mensaje }).catch(() => {}); }
        return { ok: true };
      }
      case "anuncio": {
        // Anuncio preparado en gestion.huelsanautomocion.com/anuncios: se guarda y se abre el portal; allí lo muestra portales.js
        const org = sender.url ? new URL(sender.url).origin : "";
        if (!/^https:\/\/(gestion\.huelsanautomocion\.com|(?:[\w-]+--)?huelsan-gestion\.netlify\.app)$/.test(org)) throw new Error("origen no permitido");
        const u = new URL(String(m.url || ""));
        if (u.protocol !== "https:" || !PORTALES.some(h => u.hostname === h || u.hostname.endsWith("." + h))) throw new Error("portal no permitido");
        await chrome.storage.local.set({ anuncio: { ...(m.anuncio || {}), guardado: Date.now() } });
        await chrome.tabs.create({ url: u.href });
        return { ok: true };
      }
      case "anuncio?": { const { anuncio } = await chrome.storage.local.get("anuncio"); return { anuncio: anuncio && Date.now() - anuncio.guardado < 12 * 3600e3 ? anuncio : null }; }
      case "anuncio-borrar": await chrome.storage.local.remove("anuncio"); return { ok: true };
      case "foto-bca": {
        // Foto de BCA a buen tamaño para el estudio de folletos (la web no puede leer bcaimage directamente)
        const id = String(m.docId || "").replace(/\D/g, ""); if (!id) throw new Error("Falta el id de la foto");
        const r = await fetch("https://www1.bcaimage.com/Document?DocType=VehicleImage&docId=" + id + "&width=" + (+m.ancho || 1600));
        if (!r.ok) throw new Error("BCA respondió " + r.status);
        const bytes = new Uint8Array(await r.arrayBuffer());
        let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        return { ok: true, tipo: r.headers.get("content-type") || "image/jpeg", base64: btoa(bin) };
      }
      case "docs-bca": {
        // Documentos PDF de la ficha de un lote de BCA (peritaje, Car Check, historial de servicio…), con la sesión del usuario.
        // La URL del lote es https://www.bca.com/sales/#LotDetails/?AuctionId=…&VehicleId=… (los lotes antiguos, de es.bca-europe.com, ya no tienen ficha).
        const ids = String(m.url || "").match(/AuctionId=(\d+).*?VehicleId=(\d+)/);
        if (!ids) return await docsAntiguo(m);
        if (!(await sesionNueva())) return { ok: true, sinSesion: true, docs: [] };
        const det = await (await fetch("https://www.bca.com/sales/api/lot?AuctionId=" + ids[1] + "&VehicleId=" + ids[2], { credentials: "include" })).json();
        const rep = ((det.Vehicle || {}).Reports || []).filter(r => /^https:\/\/(www1?\.)?bcaimage\.com\//.test(r.Url || "")).slice(0, 12);
        const docs = [];
        for (const r of rep) {
          try {
            const x = await fetch(r.Url, { credentials: "include" }); if (!x.ok) continue;
            const bytes = new Uint8Array(await x.arrayBuffer()); if (bytes.length < 200 || String.fromCharCode(...bytes.subarray(0, 4)) !== "%PDF") continue;
            let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
            docs.push({ nombre: (r.Title || "documento").slice(0, 60), base64: btoa(bin) });
          } catch (e) { }
        }
        return { ok: true, docs, candidatos: rep.length };
      }
      case "miniatura": {
        const r = await fetch(m.src); if (!r.ok) throw new Error("img " + r.status);
        const bm = await createImageBitmap(await r.blob()); const W = 220, H = Math.round(bm.height * W / bm.width);
        const c = new OffscreenCanvas(W, H); c.getContext("2d").drawImage(bm, 0, 0, W, H);
        const bytes = new Uint8Array(await (await c.convertToBlob({ type: "image/jpeg", quality: 0.55 })).arrayBuffer());
        let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        return { ok: true, dataUrl: "data:image/jpeg;base64," + btoa(bin) };
      }
      case "paquete": {
        const p = m.paquete;
        if (p.coleccion === "miniaturas") await upsert("miniaturas", [{ id: p.id, data: p.data }]);
        else await upsert("ajustes", [{ id: "entrantes/" + p.id, data: p.data }]);
        return { ok: true };
      }
      case "fin": {
        const j = await getJob(); const r = m.resumen || {};
        const nombre = u => /bca-europe/.test(u || "") ? "portal antiguo" : "portal nuevo";
        if (j && j.cola && j.fase < j.cola.length - 1) {
          // Quedan portales por recoger: se acumula lo hecho y se pasa al siguiente en la misma ventana
          const acum = { ...j.acum }; const avisos = [...j.avisos]; let vistos = j.vistos;
          if (m.error) avisos.push(nombre(j.cola[j.fase]) + ": " + m.error);
          else { acum.subastas += (r.subastas || []).length; acum.lotes += r.lotes || 0; acum.conSalida += r.conSalida || 0; acum.duplicados += r.duplicados || 0; vistos = vistos.concat(r.claves || []); }
          const fase = j.fase + 1;
          await setJob({ ...j, fase, acum, avisos, vistos });
          await ajuste("recogida/actual", { estado: "en curso", inicio: new Date(j.inicio).toISOString(), mensaje: "Pasando al " + nombre(j.cola[fase]) + "…" }).catch(() => {});
          await chrome.tabs.update(j.tabId, { url: j.cola[fase] });
          return { ok: true };
        }
        let acum = j && j.acum ? { ...j.acum } : { subastas: 0, lotes: 0, conSalida: 0, duplicados: 0 }; const avisos = j && j.avisos ? [...j.avisos] : [];
        if (m.error) avisos.push((j && j.cola ? nombre(j.cola[j.fase]) + ": " : "") + m.error);
        else { acum.subastas += (r.subastas || []).length; acum.lotes += r.lotes || 0; acum.conSalida += r.conSalida || 0; acum.duplicados += r.duplicados || 0; }
        const hecho = acum.lotes > 0 || acum.subastas > 0;
        const doc = !hecho
          ? { estado: m.sinSesion ? "sin sesión" : "error", fin: new Date().toISOString(), mensaje: avisos.join(" · ") || m.error || "No se recogió nada." }
          : { estado: "listo", inicio: new Date(j ? j.inicio : Date.now()).toISOString(), fin: new Date().toISOString(), subastas: acum.subastas, lotes: acum.lotes, conSalida: acum.conSalida,
              mensaje: `${acum.subastas} subastas y ${acum.lotes.toLocaleString("es-ES")} lotes (${acum.conSalida} con precio de salida)` + (j && j.cola && j.cola.length > 1 ? `, de ${j.cola.length} portales` + (acum.duplicados ? `, ${acum.duplicados} repetidos descartados` : "") : "") + ". Se incorporan al abrir la app." + (avisos.length ? " Avisos: " + avisos.join(" · ") : "") };
        await ajuste("recogida/actual", doc).catch(() => {});
        if (j) { await setJob({ ...j, terminado: true }); if (hecho && !avisos.length && j.windowId) { try { await chrome.windows.remove(j.windowId); } catch (e) {} } }
        aviso(hecho ? "Recogida de BCA terminada" : "Recogida de BCA sin terminar", doc.mensaje);
        return { ok: true };
      }
      default: return { ok: false, msg: "Mensaje desconocido" };
    }
  })().then(responder, e => responder({ ok: false, msg: String(e && e.message || e) }));
  return true;
});

/* ---------- recogida automática diaria (si el navegador está abierto) ---------- */
async function programar() {
  await chrome.alarms.clear("diaria");
  const { auto, hora } = await chrome.storage.local.get(["auto", "hora"]);
  if (!auto) return;
  const [hh, mm] = String(hora || "08:45").split(":").map(Number);
  const t = new Date(); t.setHours(hh, mm, 0, 0); if (t.getTime() <= Date.now()) t.setDate(t.getDate() + 1);
  chrome.alarms.create("diaria", { when: t.getTime(), periodInMinutes: 24 * 60 });
}
chrome.alarms.onAlarm.addListener(a => { if (a.name === "diaria") iniciar("alarma").catch(e => aviso("Recogida automática de BCA", String(e.message || e))); });
chrome.runtime.onInstalled.addListener(programar);
chrome.runtime.onStartup.addListener(programar);
