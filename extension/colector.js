/* Huelsan · colector de BCA (misma lógica que la recogida con Claude). Se ejecuta en la pestaña de BCA con la sesión del usuario. */
window.__huelsan = (() => {
  const fetch = (u, o) => globalThis.fetch(typeof u === "string" && u.startsWith("/") ? location.origin + u : u, Object.assign({ credentials: "include" }, o || {}));
  // Presenciales: solo estas ciudades. Online: todas las de España ("España Online" = Alphabet y otros; "BCA Direct Multicentro").
  const CIUDADES_DEF = ["Madrid", "Sevilla", "Alicante", "Barcelona"];
  const ES_ONLINE = s => /online|multicentro|internet/i.test(String(s || ""));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // El portal nuevo (www.bca.com/sales) da las fechas sin zona y en UTC: "2026-12-10T13:00:00" = 14:00 en Madrid
  const utc = x => { if (!x) return null; const t = String(x); const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? t : t + "Z"); return isNaN(d) ? null : d.toISOString(); };
  const fmtMad = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
  const madHM = iso => { if (!iso) return null; const p = Object.fromEntries(fmtMad.formatToParts(new Date(iso)).map(x => [x.type, x.value])); return p.day + "/" + p.month + " " + (p.hour === "24" ? "00" : p.hour) + ":" + p.minute; };
  const bonita = s => String(s || "").trim().replace(/[^\s-]+/g, w => (w.length <= 3 && !/^kia$/i.test(w)) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1).toLowerCase());
  const J = async path => { const r = await fetch(path); if (!r.ok) throw new Error("BCA respondió " + r.status + " en " + path.split("?")[0]); const t = await r.text(); try { return JSON.parse(t); } catch (e) { throw new Error("BCA no devolvió datos (¿sesión cerrada?) en " + path.split("?")[0]); } };
  const zona = u => { if (!u) return null; let z = String(u).split(/[;,]/)[0].trim(); if (/^bca\s/i.test(z)) z = "BCA " + z.slice(4).replace(/\b\w/g, c => c.toUpperCase()); return z || null; };
  const normFuel = s => { s = String(s || "").toLowerCase(); if (/enchuf|plug|phev/.test(s)) return "Híbrido enchufable"; if (/h[ií]brid|hev|mhev/.test(s)) return "Híbrido"; if (/bev|100% el|el[eé]ctric|electric/.test(s)) return "Eléctrico"; if (/bifuel|bicombustible|glp|gnc|lpg|cng/.test(s)) return "GLP/GNC"; if (/di[eé]sel/.test(s)) return "Diésel"; if (/gasol|petrol/.test(s)) return "Gasolina"; return s ? s[0].toUpperCase() + s.slice(1) : null; };
  const VAN_RE = /^(?:\S+\s+)?(berlingo|partner|rifter|kangoo|express|caddy|combo|dobl[oó]|fiorino|citan|townstar|transit|tourneo|jumpy|jumper|expert|boxer|scudo|ducato|proace|vito|sprinter|trafic|master|vivaro|movano|transporter|crafter|spacetourer|traveller|daily|nv200|primastar|talento|deliver|dokker|nemo|bipper|qubo|inca|zafira life|e-?nv200|e-?berlingo|e-?partner|e-?expert|e-?jumpy|e-?transit)\b/i;
  const tipoOf = (carr, txt, plazas, tv, modelo) => { const c = (carr || "").toLowerCase(), m = (txt || "").toLowerCase();
    if (VAN_RE.test(String(modelo || "").trim()) && !/grand c4|\bc4\b|chasis|cami[oó]n/i.test(String(modelo || "") + " " + c)) return "Furgoneta";
    if (/van|furg|comercial|chasis|cami|pick/.test(c) || /lcv|van/i.test(tv || "")) return "Comercial";
    if (/4x4|4motion|quattro|xdrive|4wd|awd|allgrip|4matic/.test(m)) return "4x4";
    if (/todoterreno|suv|crossover/.test(c + " " + m)) return "SUV";
    if (/familiar|break|estate|station|touring|ranchera/.test(c)) return "Familiar";
    if (/cabrio|descapot|roadster|convertible/.test(c)) return "Descapotable";
    if (/coup[eé]|deportiv/.test(c)) return "Deportivo";
    if (/monovol|mpv/.test(c) || (+plazas >= 7)) return "Monovolumen";
    if (/fiesta|ibiza|polo|corsa|clio|\b20[678]\b|\bc3\b|yaris|i10|i20|picanto|\brio\b|sandero|micra|\bup\b|aygo|twingo|panda|\b500\b|swift|citigo|fabia|mazda2|\bka\b|toledo/.test(m)) return "Utilitario";
    if (/golf|le[oó]n|astra|focus|m[eé]gane|\bc4\b|\b308\b|auris|corolla|civic|i30|ceed|octavia|\ba3\b|serie 1|clase a|mazda3|scala|tipo|pulsar|kamiq/.test(m)) return "Compacto";
    return c && c !== "other" ? "Berlina" : null; };
  const yn = v => v == null ? null : (/^(s[ií]|yes)/i.test(v) ? true : (/^no/i.test(v) ? false : null));
  const pos = v => (+v > 0 ? +v : null);
  async function pool(items, n, fn) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const it = items[i++]; try { await fn(it); } catch (e) { it._err = String(e); } await sleep(100); } })); }
  async function thumb(src) {
    // En la extensión, si la pestaña no puede leer la imagen, la pide el proceso de fondo (tiene permiso para bcaimage)
    try { return await thumbLocal(src); } catch (e) {
      if (globalThis.chrome && chrome.runtime && chrome.runtime.sendMessage) { const r = await chrome.runtime.sendMessage({ tipo: "miniatura", src }); if (r && r.ok) return r.dataUrl; }
      throw e; }
  }
  async function thumbLocal(src) {
    const r = await fetch(src); if (!r.ok) throw new Error("img");
    const bm = await createImageBitmap(await r.blob()); const W = 220, H = Math.round(bm.height * W / bm.width);
    const c = document.createElement("canvas"); c.width = W; c.height = H; c.getContext("2d").drawImage(bm, 0, 0, W, H); return c.toDataURL("image/jpeg", 0.55);
  }
  // Subastas abiertas y próximas del portal nuevo (www.bca.com/sales)
  async function subastasBCA() {
    const out = new Map();
    for (const q of ["live", "upcoming"]) { const j = await J("/sales/api/auction/" + q); for (const a of (j.Auctions || [])) if (!out.has(a.Id)) out.set(a.Id, a); }
    return [...out.values()];
  }
  // Todos los lotes de una subasta (hasta 200 por página)
  async function lotesDeSubasta(id, cerrados) {
    // Ojo: con pageSize alto la API repite la página 1 en las siguientes; se corta al llegar al total y se descartan repetidos
    const res = [], vistos = new Set();
    for (let p = 1; p <= 40; p++) {
      const r = await J("/sales/api/vehicle/all?sorting=LotNoFirst&auctionId=" + id + "&pageSize=200&includeClosedLots=" + (cerrados ? "true" : "false") + "&currentPage=" + p);
      const nuevos = (r.Items || []).filter(v => !vistos.has(v.LotId)); nuevos.forEach(v => vistos.add(v.LotId)); res.push(...nuevos);
      if (!nuevos.length || res.length >= (r.TotalRecords || 0)) break;
    }
    return res;
  }
  // El campo «tipo de carrocería» de BCA viene con nombres engañosos (a un Audi Q7 le pone «Furgoneta techo alto»): se interpreta junto con la clase de vehículo
  const carroceriaDe = (clase, b) => { b = String(b || "");
    if (clase === "Cross Country Vehicle") return /convertible/i.test(b) ? "Convertible" : /^suv$/i.test(b) ? "SUV" : "Todoterreno";
    if (/furg[oó]n(?!eta)/i.test(b)) return "Furgón";
    if (/doble cabina|pick/i.test(b)) return "Pick-up";
    if (/furgoneta/i.test(b)) return clase === "Light Commercial Vehicle" ? "Furgoneta" : (/techo alto/i.test(b) ? null : "Monovolumen");
    if (/sedan/i.test(b)) return "Berlina"; if (/station/i.test(b)) return "Familiar";
    if (/^(otro|other|turismo|)$/i.test(b)) return null;
    return b; };
  // "Etiqueta: valor" de la lista de equipamiento → mapa en minúsculas
  const accMap = acc => { const m = {}; for (const a of (acc || [])) { const d = String(a.Description || ""); const i = d.indexOf(":"); if (i > 0) { const k = d.slice(0, i).trim().toLowerCase(); if (!(k in m)) m[k] = d.slice(i + 1).trim(); } } return m; };
  const PROC = { lease: "Renting", fleet: "Flota", "daily rental": "Rent a car", dealer: "Concesionario", private: "Particular", finance: "Financiera" };
  const MEC = [[/buen estado/i, "A"], [/leves?/i, "B"], [/moderad/i, "C"], [/considerabl/i, "D"], [/important|graves?/i, "E"]];
  async function run(opts = {}) {
    const ciudades = (opts.ciudades || CIUDADES_DEF).map(s => s.toLowerCase()); const dias = opts.dias || 7;
    const H = window.__H = { inicio: new Date().toISOString(), estado: "calendario", sesion: null, subastas: [], lotes: [], minis: {} };
    const limite = Date.now() + dias * 86400000;
    // Sesión: en el portal nuevo, sin sesión las llamadas de datos no devuelven JSON o no traen usuario
    try { const u = await J("/sales/api/traderUser/"); H.sesion = u && u.Id ? "iniciada" : "anonima"; } catch (e) { H.sesion = "anonima"; }
    if (H.sesion === "anonima") return resumen();
    const cal = await subastasBCA();
    const sales = cal.filter(x => { const on = ES_ONLINE(x.SalesLocation) || x.AuctionType === "OpenBid"; if (on && opts.online === false) return false; if (!on && !ciudades.includes(String(x.SalesLocation || "").toLowerCase())) return false;
      const ref = utc(on ? x.EndDateTime : x.StartDateTime); return !ref || new Date(ref).getTime() <= limite; });
    for (const x of sales) { const on = ES_ONLINE(x.SalesLocation) || x.AuctionType === "OpenBid"; const ini = utc(x.StartDateTime), fin = utc(x.EndDateTime);
      H.subastas.push({ id: "bca-" + x.Id, saleId: x.Id, portal: "BCA", nombre: String(x.Name || "").trim(), ubicacion: x.SalesLocation, online: on, tipo: x.SalesChannel || null,
        canal: on ? "Online" : "Subasta Física & Live Online", comienzo: on ? "Final: " + madHM(fin) : "Comienzo: " + madHM(ini), lotes: x.NumberOfVehicles, inicio: ini, fin }); }
    H.estado = "lotes";
    const raw = [];
    for (const s of H.subastas) { for (const v of await lotesDeSubasta(s.saleId, false)) raw.push({ v, s }); await sleep(100); }
    H.estado = "fichas"; H.total = raw.length; H.hechas = 0;
    await pool(raw, 5, async it => {
      const v = it.v; it.key = String(v.LotId); it.aid = it.s.saleId;
      it.url = "https://www.bca.com/sales/#LotDetails/?AuctionId=" + it.aid + "&VehicleId=" + v.Id;
      const [det, im] = await Promise.all([
        J("/sales/api/lot?AuctionId=" + it.aid + "&VehicleId=" + v.Id),
        J("/sales/api/vehiclemedia/images/" + v.Id).catch(() => ({ Images: [] }))]);
      it.d = det.Vehicle || {};
      it.fotoIds = [...new Set((im.Images || []).map(u => (String(u).match(/docId=(\d+)/) || [])[1]).filter(Boolean))];
      if (opts.fotos !== false) {
        const src = it.fotoIds.length ? "https://www1.bcaimage.com/Document?DocType=VehicleImage&docId=" + it.fotoIds[0] + "&width=320" : (v.MainImageUrl || null);
        if (src) { try { it.thumb = await thumb(src); } catch (e) { } }
      }
      H.hechas++;
    });
    const fallos = raw.filter(x => x._err);
    if (raw.length && fallos.length > raw.length * 0.2) throw new Error("BCA falló al dar la ficha de " + fallos.length + " de " + raw.length + " lotes (" + fallos[0]._err.slice(0, 120) + "). Vuelve a intentarlo en unos minutos.");
    for (let k = raw.length - 1; k >= 0; k--) if (raw[k]._err) raw.splice(k, 1); // lotes sin ficha: se omiten antes que guardarlos a medias
    H.fallos = fallos.length;
    H.estado = "montando";
    const porSubasta = {};
    for (const it of raw) {
      const v = it.v, d = it.d || {}, s = it.s, kv = accMap(d.Accessories); const com = String(d.Comments || v.Comments || "").split(">>>")[0].trim(); const lc = com.toLowerCase();
      const fi = d.Firstuse || v.Firstuse; const fm = fi && +String(fi).slice(0, 4) >= 1950 ? String(fi).slice(0, 10) + "T00:00:00.000Z" : null;
      const av = /no arranca|aver[ií]a|motor (roto|gripado|da[ñn]ado)|caja de cambios|junta de culata|embrague|testigo motor|fallo motor|turbo|no funciona|ruido (motor|cadena|caja)|p[eé]rdida de aceite/.test(lc) || /non runner|not moveable/i.test(kv["vehicle condition"] || "") || null;
      const ac = /siniestr|accidente|airbag(s)? (disparad|saltad|abiert)|estructural|golpe (fuerte|importante|frontal|lateral)/.test(lc) ? true : null;
      const mk = /millas|kil[oó]metros? no (garantizad|reales)|cuentakil[oó]metros (cambiad|sustituid)|km no reales/.test(lc) ? true : null;
      const plz = +(d.NrOfSeats || v.NrOfSeats) || null; const cc = +(d.EngineSizeCC || d.CylinderCapacity || v.EngineSizeCC) || null;
      const carrOk = carroceriaDe(v.VehicleKind, d.BodyType || v.BodyType);
      const own = d.NrOfPreviousOwners; const id = "bca-" + it.key;
      const ubV = String(d.VehicleAddressFormatted || "").split(/<br\s*\/?>/i)[0].replace(/<[^>]*>/g, "").trim() || null;
      porSubasta[s.id] = (porSubasta[s.id] || 0) + 1; const pack = "m-" + String(s.saleId) + "-" + Math.floor((porSubasta[s.id] - 1) / 20);
      if (it.thumb) { (H.minis[pack] = H.minis[pack] || {})[id] = it.thumb; }
      const marca = bonita(d.Make || String(v.MakeAndModel || "").split(" ")[0]); let modelo = String(d.Model || "").trim() || String(v.MakeAndModel || "").replace(/^\S+\s*/, "").trim();
      const tipoV = String(d.Type || v.CarType || "").trim(); const kw = (tipoV.match(/(\d{2,3})\s*kw/i) || [])[1];
      const cv = +(d.HorsePower || v.HorsePower) || (kw ? Math.round(+kw * 1.36) : null);
      const puja = pos(v.CurrentHighestBid); const inc = (v.BidIncrements && v.BidIncrements[0] && +v.BidIncrements[0].Increment) || null; const sinPujas = !puja;
      const ivaS = String(d.VatType || ""); const cos = (String(d.CosmeticVehicleGrading || "").match(/^\d/) || [])[0];
      const mec = MEC.find(([re]) => re.test(String(d.MechanicalVehicleGrading || ""))); const src = (kv["vehicle source"] || "").toLowerCase();
      const serv = kv["service history present"] || ""; const uso = kv["usage"] || "";
      const informes = (d.Reports || []).map(r => ({ titulo: r.Title, url: r.Url })).filter(r => r.url);
      H.lotes.push({ id, fuente: "BCA", subastaId: s.id, online: s.online,
        subasta: { nombre: s.nombre, canal: s.canal, ubicacion: s.ubicacion, online: s.online, tipo: s.tipo, inicio: s.inicio, fin: s.fin },
        cierreLote: s.online ? utc(v.LotEndDateTime || v.AuctionEndDateTime) : null,
        lote: v.LotNumber || null, matricula: (v.RegistrationNumber || "").replace(/[\s-]/g, "").toUpperCase() || null, vin: d.VinNumber || null, marca, modelo,
        derivado: [marca, modelo, tipoV].filter(Boolean).join(" "), motor: cc ? Math.round(cc / 100) / 10 : null, cv, km: +(d.TotalMileageValue || v.TotalMileageValue) > 0 ? +(d.TotalMileageValue || v.TotalMileageValue) : null,
        fechaMatric: fm, anio: fm ? +fm.slice(0, 4) : null, carroceria: carrOk, tipo: tipoOf(carrOk, tipoV, plz, v.VehicleKind === "Light Commercial Vehicle" ? "LCV" : "", modelo),
        combustible: normFuel(d.FuelType || v.FuelType), combustibleOrig: d.FuelType || v.FuelType || null, color: d.Color || v.Color || null, danosClasif: cos ? +cos : null, gradoMecanico: mec ? mec[1] : null,
        plazas: plz, ubicacion: zona(ubV) || s.ubicacion, ubicacionVehiculo: ubV, iva: /rebu|marginal/i.test(ivaS) ? "REBU" : (ivaS ? "General" : null), procedencia: PROC[src] || null,
        importado: yn(d.Imported), libro: /^(present|full|complete|yes)/i.test(serv) ? true : /^(missing|no)/i.test(serv) ? false : null, duenos: own != null && /^\d+$/.test(String(own)) ? +own : null,
        averias: av, accidentes: ac, manipKm: mk, autoDetectado: (av || ac || mk) ? true : null, notasVendedor: com ? com.slice(0, 400) : null,
        danosAccidente: /^(yes|s[ií])/i.test(kv["accident damage"] || "") ? "Daños de accidente registrados por el vendedor (sin detalle de gravedad)" : null,
        precioReserva: pos(v.ReservePriceAmount), precioSalida: sinPujas ? pos(v.StartingBid) : null, siguientePuja: puja && inc ? puja + inc : null, precioCompraYa: pos(v.FixedPrice) || pos(v.FixedPriceAmount),
        pujaActual: puja, numPujas: puja ? 1 : 0, sobreCerrado: null, uso: uso ? (/normal/i.test(uso) ? "Uso Normal" : uso) : null,
        fotoIds: it.fotoIds || [], informes: informes.length ? informes : undefined, miniPack: it.thumb ? pack : null, url: it.url, revisadoEn: H.inicio });
    }
    H.subastas.forEach(s => { delete s.saleId; });
    H.estado = "listo";
    return resumen();
  }
  function resumen() { const H = window.__H; return { estado: H.estado, sesion: H.sesion, subastas: H.subastas.map(s => (s.online ? "[online] " : "") + s.nombre + " · " + s.ubicacion + " · " + s.comienzo + " · " + s.lotes), lotes: H.lotes.length, conFoto: H.lotes.filter(l => l.miniPack).length, conSalida: H.lotes.filter(l => l.precioSalida).length, paquetes: partes().length }; }
  // Divide el resultado en paquetes para la base de datos de la app (cada uno < 230 KB)
  function partes() {
    const H = window.__H; const out = [];
    const day = H.inicio.slice(0, 16).replace(/[-:T]/g, "");
    let cur = [], size = 0, n = 0;
    const flush = () => { if (cur.length) { out.push({ coleccion: "entrantes", id: "e-" + day + "-" + (n++), data: { subastas: n === 1 ? H.subastas : [], lotes: cur } }); cur = []; size = 0; } };
    for (const l of H.lotes) { const sz = JSON.stringify(l).length; if (size + sz > 200000) flush(); cur.push(l); size += sz; }
    flush(); if (!out.length) out.push({ coleccion: "entrantes", id: "e-" + day + "-0", data: { subastas: H.subastas, lotes: [] } });
    for (const [k, v] of Object.entries(H.minis)) out.push({ coleccion: "miniaturas", id: k, data: { img: v } });
    return out;
  }
  // Devuelve un bloque de paquetes como texto JSON (para pasarlo a la base de datos)
  function bloque(i, porBloque = 4) { const p = partes(); return JSON.stringify({ bloque: i, total: Math.ceil(p.length / porBloque), paquetes: p.slice(i * porBloque, (i + 1) * porBloque) }); }
  // Foto rápida de pujas/estado de los lotes de unas subastas (para el seguimiento de resultados).
  // saleIds: ids de BCA sin el prefijo "bca-". Devuelve por lote los campos de precio y estado que trae BCA.
  async function instantanea(saleIds) {
    const out = [];
    for (const sid of saleIds) {
      let items; try { items = await lotesDeSubasta(sid, true); } catch (e) { out.push({ saleId: sid, error: String(e) }); continue; }
      if (!items.length) { out.push({ saleId: sid, lotes: 0 }); continue; }
      const rt = {};
      for (let i = 0; i < items.length; i += 60) {
        const q = items.slice(i, i + 60).map(v => "lotIds=" + v.LotId).join("&");
        try { for (const r of await J("/sales/api/realtimedata?" + q)) rt[r.LotId] = r; } catch (e) { }
      }
      for (const v of items) {
        const o = { id: "bca-" + v.LotId, saleId: sid, vin: null, matricula: v.RegistrationNumber || null };
        for (const src of [v, rt[v.LotId] || {}]) for (const [k, x] of Object.entries(src)) if (x != null && x !== "" && typeof x !== "object" && /bid|price|sold|status|phase|state|result|winning|hammer|closed|withdraw|cancel|pending/i.test(k)) o[k] = x;
        out.push(o);
      }
    }
    return out;
  }
  return { run, resumen, partes, bloque, instantanea, estado: () => window.__H && { estado: window.__H.estado, hechas: window.__H.hechas, total: window.__H.total } };
})();
