/* Huelsan · funciones añadidas a la app de gestión (10/11/2026). Se carga después del código principal (index.html)
   y lo amplía sin tocarlo por dentro:
   · Clientes con seguimiento: etapa, próximo seguimiento, comentarios, coches propuestos, coincidencias que se pueden quitar,
     fecha y hora de llegada de las peticiones de la web.
   · Búsquedas clave (pestaña «Búsquedas»): filtros guardados; la base de datos compara cada recogida y avisa por correo.
   · Ficha del coche: panel «En la web» (mostrar, precio, texto de venta y fotos con un toque), proponer a clientes y pedir reseña.
   Datos: búsquedas en ajustes «busquedas/<id>», coincidencias en «coincidencias/<id>», reseñas en «resenas/<código>»
   (ver supabase/08-busquedas-resenas.sql). */
"use strict";
(function(){
const X={busquedas:new Map(),coinc:new Map(),resenas:new Map(),user:"",cli:null,cliFiltro:"activas",cliQ:"",cliNueva:false,cliEdit:false,cliBusca:"",
  bEdit:null,bAbiertas:new Set(),fotoOcupada:new Set(),fotoMsg:"",iaOcupada:false,resLink:null};
window.HX=X;
const BCA_IMG=(id,w)=>"https://www1.bcaimage.com/Document?DocType=VehicleImage&docId="+id+"&width="+w;
const FOTOS_WEB=()=>(window.HUELSAN_BLOB||"").replace("/fotos/","/fotos-web/");
const hoyISO=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const ahora=()=>new Date().toISOString();
const nid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const fechaHora=iso=>{if(!iso)return"";const d=new Date(iso);if(isNaN(d))return"";return d.toLocaleDateString("es-ES",{day:"2-digit",month:"2-digit",year:"numeric"})+" a las "+d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"})};
const hace=iso=>{const d=new Date(iso);if(isNaN(d))return"";const m=Math.round((Date.now()-d)/60000);if(m<1)return"ahora";if(m<60)return`hace ${m} min`;const h=Math.round(m/60);if(h<24)return`hace ${h} h`;const dd=Math.round(h/24);return dd===1?"ayer":`hace ${dd} días`};
const enfoque=()=>{const a=document.activeElement;return a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)};
const norm=t=>String(t||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]/g,"");
const precioDe=l=>isOwned(l)&&l.precioVenta!=null?l.precioVenta:refPrice(l);
const esAuto=l=>/autom/i.test(l.cambio||"")||/(\baut\b|autom|dsg|tiptronic|s[ -]?tronic|steptronic|\beat\d?\b|\bedc\b|\bdct\b|xtronic|\bcvt\b|powershift|\bat\d\b)/i.test([l.derivado,l.modelo].join(" "));
const cerrado=l=>isPast(l)&&!isOwned(l);

/* ---------- estilos ---------- */
const css=document.createElement("style");css.textContent=`
.xbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}
.xbar input[type=search]{flex:1 1 220px;max-width:340px}
.xcli{display:grid;gap:6px;cursor:pointer;text-align:left;width:100%;font:inherit;color:inherit}
.xcli:hover{border-color:var(--accent)}
.xcli+.xcli{margin-top:10px}
.xcli .top{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;justify-content:space-between}
.xcli .nom{font:650 15px var(--f-display,inherit)}
.xmeta{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12.5px;color:var(--muted)}
.tag.bad{background:var(--bad-soft);color:var(--bad)}.tag.warn{background:var(--warn-soft);color:var(--warn)}.tag.good{background:var(--good-soft);color:var(--good)}
.tag.acc{background:var(--accent-soft);color:var(--accent)}
.xetapa{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;padding:2px 7px;border-radius:4px;border:1px solid var(--line)}
.xetapa.nuevo{border-color:var(--accent);color:var(--accent)}.xetapa.ganado{background:var(--good-soft);color:var(--good);border-color:transparent}.xetapa.perdido{color:var(--muted)}
.xetapa.propuesta,.xetapa.negociando{background:var(--accent-soft);color:var(--accent);border-color:transparent}
.xlist{display:grid;gap:6px}
.xitem{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;justify-content:space-between;border:1px solid var(--line);border-radius:8px;padding:8px 10px;background:var(--bg)}
.xitem .t{font-weight:600;min-width:0;flex:1 1 220px;cursor:pointer}
.xitem .t small{display:block;font-weight:400;color:var(--muted);font-size:12px}
.xitem select{font-size:12.5px;padding:3px 6px}
.xcom{border-left:3px solid var(--accent-soft);padding:4px 0 4px 10px;display:grid;gap:2px}
.xcom small{color:var(--muted);font-size:11.5px}
.xcom p{margin:0;white-space:pre-line;font-size:13.5px}
.xnew{background:var(--accent);color:var(--accent-ink);font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;padding:1px 6px;border-radius:4px}
.xb{display:grid;gap:8px}.xb+.xb{margin-top:12px}
.xb h2{margin:0;font-size:16px}
.xfotos{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px}
.xfoto{position:relative;border:2px solid transparent;border-radius:8px;overflow:hidden;cursor:pointer;background:var(--sunk);aspect-ratio:4/3;padding:0}
.xfoto img{width:100%;height:100%;object-fit:cover;display:block;opacity:.55;transition:opacity .15s}
.xfoto.on{border-color:var(--good)}.xfoto.on img{opacity:1}
.xfoto .n{position:absolute;left:5px;top:5px;background:var(--good);color:#fff;border-radius:999px;font-size:11.5px;font-weight:700;min-width:22px;height:22px;display:grid;place-items:center;padding:0 5px}
.xfoto .ck{position:absolute;right:5px;top:5px;width:22px;height:22px;border-radius:50%;border:2px solid #fff;background:rgba(0,0,0,.35);display:grid;place-items:center;color:#fff;font-size:13px}
.xfoto.on .ck{background:var(--good);border-color:var(--good)}
.xfoto .src{position:absolute;left:0;right:0;bottom:0;font-size:10.5px;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.6));padding:10px 6px 4px;text-align:left}
.xfoto .pri{position:absolute;right:5px;bottom:5px;border:0;border-radius:6px;background:rgba(0,0,0,.55);color:#fff;font-size:11px;padding:2px 6px;cursor:pointer}
.xfoto.busy::after{content:"Preparando…";position:absolute;inset:0;display:grid;place-items:center;background:rgba(0,0,0,.45);color:#fff;font-size:12px;font-weight:600}
.xfoto .mat{position:absolute;left:5px;bottom:22px;font-size:10px;border-radius:4px;padding:1px 5px;background:var(--warn);color:#fff}
.xfoto .mat.ok{background:var(--good)}
#xbdlg{position:fixed;z-index:45;left:50%;top:6vh;transform:translateX(-50%);width:min(620px,calc(100vw - 24px));max-height:88vh;overflow:auto;border-radius:12px;box-shadow:0 20px 60px rgba(0,0,0,.3)}
#xbdlg .card{margin:0!important}#xbscrim{z-index:44}
.xlink{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.xlink input{flex:1 1 240px;font-size:12.5px}
.xpub{border-radius:8px;padding:8px 10px;font-size:13px;display:flex;gap:8px;align-items:flex-start}
.xpub.off{background:var(--sunk);color:var(--muted)}.xpub.ok{background:var(--good-soft);color:var(--good)}.xpub.warn{background:var(--warn-soft);color:var(--warn)}
.xpubbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;border-top:1px solid var(--line);padding-top:12px}
.xrev{border:2px solid var(--accent);border-radius:10px;padding:12px;display:grid;gap:10px;background:var(--surface)}
.xrev-car{display:flex;gap:10px;align-items:center}.xrev-car img,.xrev-nof{width:96px;height:72px;object-fit:cover;border-radius:6px;background:var(--sunk);flex:none;display:grid;place-items:center;font-size:11px;color:var(--muted)}
.xrev ul{margin:0;padding-left:18px;font-size:13px;display:grid;gap:3px}.xrev-ok li::marker{content:"✓  ";color:var(--good)}.xrev-av li::marker{content:"⚠  ";color:var(--warn)}
`;document.head.appendChild(css);

/* ---------- datos ---------- */
const guardar=async(path,data,merge=true)=>{if(!S.db)return;const ref=S.db.doc(path);
  if(merge){try{await ref.update(data)}catch(e){if(e.code!=="not-found")throw e;await ref.set(data)}}else await ref.set(data)};
async function guardarDemanda(id,patch){const d=S.demandas.get(id);if(!d)return;const next={...d,...patch};S.demandas.set(id,next);
  try{await guardar("demandas/"+id,patch)}catch(e){toast("No se ha podido guardar: "+(e.message||e))}refrescar()}
function refrescar(){if(["clientes","busquedas"].includes(S.tab)&&!enfoque())render();else contadores();if(X.cli)pintarCliente();if(S.open&&!enfoque())renderDrawer()}
(async()=>{
  const db=window.claude?await window.claude.use("db").catch(()=>null):null;if(!db)return;
  window.claude.use("user").then(u=>{X.user=(u&&u.email)||""}).catch(()=>{});
  const vigila=(col,mapa)=>db.collection(col).onSnapshot(s=>{X[mapa]=new Map(s.docs.map(d=>[d.id,{...d.data(),id:d.id}]));
    if(["clientes","busquedas"].includes(S.tab)&&!enfoque())render();else contadores();if(X.cli&&!enfoque())pintarCliente()},()=>{});
  vigila("busquedas","busquedas");vigila("coincidencias","coinc");vigila("resenas","resenas");
})();

/* ---------- pestaña nueva y contadores ---------- */
const origRender=window.render;
window.render=function(){origRender.apply(this,arguments);contadores();try{botonGuardar()}catch(e){}};
function nuevasDe(bid){let n=0;for(const c of X.coinc.values())if(c.busqueda===bid&&!c.visto)n++;return n}
function contadores(){
  const e=document.getElementById("c-busquedas");if(e){let n=0;for(const c of X.coinc.values())if(!c.visto&&X.busquedas.has(c.busqueda))n++;e.textContent=n?"("+n+")":"";e.classList.toggle("xnuevas",n>0)}
  const c=document.getElementById("c-clientes");if(c){const hoy=hoyISO();const pend=[...S.demandas.values()].filter(d=>d.estado!=="cerrada"&&d.proximo&&d.proximo.fecha&&d.proximo.fecha<=hoy).length;
    const act=[...S.demandas.values()].filter(d=>d.estado!=="cerrada").length;c.textContent=act?`(${act}${pend?" · "+pend+" hoy":""})`:""}
}

/* ---------- cruce clientes ↔ coches (amplía el de la app: modelo, potencia, cilindrada, cambio y coches quitados) ---------- */
window.matchDemand=function(d,l){
  if(d.estado==="cerrada")return false;
  if(l.estado==="descartado"||l.estado==="vendido")return false;
  if(cerrado(l))return false;
  if((d.ocultos||[]).includes(l.id))return false;
  if(d.tipos&&d.tipos.length&&!(l.tipo&&d.tipos.includes(l.tipo)))return false;
  if(d.combustibles&&d.combustibles.length&&!(l.combustible&&d.combustibles.includes(l.combustible)))return false;
  if(d.anioMin&&l.anio&&l.anio<+d.anioMin)return false;
  if(d.kmMax&&l.km&&l.km>+d.kmMax)return false;
  if(d.plazasMin&&l.plazas&&l.plazas<+d.plazasMin)return false;
  if(d.cvMin&&l.cv&&l.cv<+d.cvMin)return false;
  if(d.motorMin&&l.motor&&l.motor<+d.motorMin-0.05)return false;
  if(d.motorMax&&l.motor&&l.motor>+d.motorMax+0.05)return false;
  if(d.cambio==="Automático"&&!esAuto(l))return false;
  if(d.cambio==="Manual"&&esAuto(l))return false;
  const p=isOwned(l)?l.precioVenta:(l.mercado??refPrice(l));
  if(d.presupuestoMax&&p&&p>+d.presupuestoMax*1.05)return false;
  if(d.marca&&!norm(l.marca).includes(norm(d.marca))&&!norm(titleOf(l)).includes(norm(d.marca)))return false;
  if(d.modelo&&!/^(cualquiera|indiferente|cualquier)/i.test(d.modelo)){const t=norm([l.modelo,l.derivado].join(" "));if(!String(d.modelo).split(/[,;/]/).map(norm).filter(Boolean).some(m=>t.includes(m)))return false}
  return true};

/* ---------- vista: clientes ---------- */
const ETAPAS=[["nuevo","Nuevo"],["contactado","Contactado"],["buscando","Buscando coche"],["propuesta","Propuesta enviada"],["negociando","Negociando"],["ganado","Compró"],["perdido","No compró"]];
const ETAPA_LBL=Object.fromEntries(ETAPAS);
const etapaDe=d=>d.etapa||(d.estado==="cerrada"?"perdido":"nuevo");
const PROP=[["propuesto","Propuesto"],["enviado","Enviado al cliente"],["interesa","Le interesa"],["no","No le interesa"]];
function proximoTag(d){const p=d.proximo;if(!p||!p.fecha||d.estado==="cerrada")return"";const hoy=hoyISO();
  const cls=p.fecha<hoy?"bad":p.fecha===hoy?"warn":"";const txt=p.fecha<hoy?"Seguimiento atrasado":p.fecha===hoy?"Seguimiento hoy":"Seguimiento "+new Date(p.fecha+"T12:00").toLocaleDateString("es-ES",{day:"2-digit",month:"2-digit"});
  return`<span class="tag ${cls}" title="${esc(p.nota||"")}">${txt}${p.nota?" · "+esc(String(p.nota).slice(0,40)):""}</span>`}
function buscaTags(d){return[d.marca||d.modelo?`<span class="tag acc">${esc([d.marca,d.modelo].filter(Boolean).join(" "))}</span>`:"",d.presupuestoMax?`<span class="tag">Hasta ${eur(d.presupuestoMax)}</span>`:"",
  ...(d.tipos||[]).map(t=>`<span class="tag">${esc(t)}</span>`),...(d.combustibles||[]).map(t=>`<span class="tag">${esc(t)}</span>`),d.cambio&&/autom|manual/i.test(d.cambio)?`<span class="tag">${esc(d.cambio)}</span>`:"",
  d.anioMin?`<span class="tag">Desde ${d.anioMin}</span>`:"",d.kmMax?`<span class="tag">Máx. ${num(d.kmMax)} km</span>`:"",d.cvMin?`<span class="tag">${d.cvMin}+ CV</span>`:"",
  d.motorMin||d.motorMax?`<span class="tag">${d.motorMin?d.motorMin+" l":""}${d.motorMin&&d.motorMax?"–":d.motorMax?"hasta ":"+"}${d.motorMax?d.motorMax+" l":""}</span>`:"",d.plazasMin?`<span class="tag">${d.plazasMin}+ plazas</span>`:""].join("")}
function filtroCli(d){const hoy=hoyISO(),f=X.cliFiltro;
  if(f==="activas"&&d.estado==="cerrada")return false;
  if(f==="hoy"&&!(d.estado!=="cerrada"&&d.proximo&&d.proximo.fecha&&d.proximo.fecha<=hoy))return false;
  if(f==="web"&&d.origen!=="web")return false;
  if(f==="cerradas"&&d.estado!=="cerrada")return false;
  if(X.cliQ){const q=norm(X.cliQ);if(!norm([d.nombre,d.telefono,d.email,d.marca,d.modelo,d.notas,d.residencia].join(" ")).includes(q))return false}
  return true}
function formPeticion(d={},pref="xf"){const v=k=>esc(d[k]??"");return`<div class="form">
  <label>Nombre<input name="nombre" required value="${v("nombre")}" autocomplete="off"></label>
  <label>Teléfono<input name="telefono" type="tel" value="${v("telefono")}"></label>
  <label>Email<input name="email" type="email" value="${v("email")}"></label>
  <label>Reside en<input name="residencia" value="${v("residencia")}"></label>
  <label>Marca<input name="marca" value="${v("marca")}" placeholder="Mazda"></label>
  <label>Modelo <span class="muted" style="font-weight:400">(varios con comas)</span><input name="modelo" value="${v("modelo")}" placeholder="MX-5"></label>
  <label>Presupuesto máx. (€)<input type="number" name="presupuestoMax" step="500" value="${v("presupuestoMax")}"></label>
  <label>Año desde<input type="number" name="anioMin" value="${v("anioMin")}"></label>
  <label>Km máx.<input type="number" name="kmMax" step="10000" value="${v("kmMax")}"></label>
  <label>Potencia mín. (CV)<input type="number" name="cvMin" step="10" value="${v("cvMin")}"></label>
  <label>Plazas mín.<input type="number" name="plazasMin" min="2" max="9" value="${v("plazasMin")}"></label>
  <label>Cambio<select name="cambio"><option value="">Indiferente</option>${["Automático","Manual"].map(x=>`<option ${d.cambio===x?"selected":""}>${x}</option>`).join("")}</select></label>
  <label class="wide">Tipo de vehículo<span class="chips">${TIPOS.map(t=>`<label class="chk"><input type="checkbox" name="tipos" value="${t}" ${(d.tipos||[]).includes(t)?"checked":""}>${t}</label>`).join("")}</span></label>
  <label class="wide">Combustible<span class="chips">${COMBUS.map(t=>`<label class="chk"><input type="checkbox" name="combustibles" value="${t}" ${(d.combustibles||[]).includes(t)?"checked":""}>${t}</label>`).join("")}</span></label>
  <label class="wide">Qué busca, en sus palabras<textarea name="notas" placeholder="Ej.: familiar automático para viajes, que gaste poco">${v("notas")}</textarea></label></div>`}
function leerPeticion(form){const fd=new FormData(form);const o={};
  for(const k of["nombre","telefono","email","marca","modelo","notas","residencia","cambio"])o[k]=(fd.get(k)||"").trim()||null;
  for(const k of["presupuestoMax","anioMin","kmMax","plazasMin","cvMin"]){const v=fd.get(k);o[k]=v?+v:null}
  o.tipos=fd.getAll("tipos");o.combustibles=fd.getAll("combustibles");return o}
window.renderClientes=function(){
  const todas=[...S.demandas.values()],hoy=hoyISO();
  const cnt={activas:todas.filter(d=>d.estado!=="cerrada").length,hoy:todas.filter(d=>d.estado!=="cerrada"&&d.proximo&&d.proximo.fecha&&d.proximo.fecha<=hoy).length,web:todas.filter(d=>d.origen==="web").length,cerradas:todas.filter(d=>d.estado==="cerrada").length,todas:todas.length};
  const ds=todas.filter(filtroCli).sort((a,b)=>{const pa=a.estado!=="cerrada"&&a.proximo&&a.proximo.fecha?a.proximo.fecha:"9",pb=b.estado!=="cerrada"&&b.proximo&&b.proximo.fecha?b.proximo.fecha:"9";
    const va=pa<=hoy?0:1,vb=pb<=hoy?0:1;if(va!==vb)return va-vb;if(va===0&&pa!==pb)return pa.localeCompare(pb);return String(b.creado||"").localeCompare(String(a.creado||""))});
  $("#main").innerHTML=`<div class="pagehead"><div><h1>Clientes y seguimiento</h1><p>Cada petición se cruza sola con las subastas y el stock. Abre un cliente para anotar llamadas, fijar el próximo seguimiento y proponerle coches. Las peticiones de la web llegan con su fecha y hora.</p></div>
    <button class="btn primary" id="xcli-nueva">${X.cliNueva?"Cerrar":"Nueva petición"}</button></div>
  ${X.cliNueva?`<form class="card" id="xcli-form" style="display:grid;gap:12px;margin-bottom:16px"><h2 style="margin:0">Nueva petición</h2>${formPeticion()}<div class="row"><button class="btn primary" type="submit">Guardar petición</button><label class="toggle"><input type="checkbox" name="crearBusqueda" checked><span>Crear también una búsqueda clave con avisos</span></label></div></form>`:""}
  <div class="xbar" role="group" aria-label="Filtrar clientes">${[["activas","Activos"],["hoy","Seguimiento para hoy"],["web","Desde la web"],["cerradas","Cerrados"],["todas","Todos"]].map(([k,t])=>`<label class="chk"><input type="radio" name="xcf" value="${k}" ${X.cliFiltro===k?"checked":""} data-xcf>${t} <span class="n tnum">${cnt[k]}</span></label>`).join("")}
    <input type="search" id="xcli-q" placeholder="Buscar por nombre, teléfono, marca…" value="${esc(X.cliQ)}" autocomplete="off"></div>
  ${ds.length?ds.map(d=>{const cs=carsFor(d),pr=(d.propuestos||[]).length,co=(d.comentarios||[]).length,ult=(d.comentarios||[]).slice(-1)[0];const et=etapaDe(d);const b=busquedaDe(d);
    return`<div class="card xcli" role="button" tabindex="0" data-xcli="${esc(d.id)}">
      <div class="top"><span><span class="nom">${esc(d.nombre||"Sin nombre")}</span> <span class="muted" style="font-size:12.5px">${esc([d.telefono,d.residencia].filter(Boolean).join(" · "))}</span></span>
        <span class="row"><span class="xetapa ${et}">${ETAPA_LBL[et]}</span>${d.origen==="web"?`<span class="tag">Desde la web</span>`:""}${proximoTag(d)}</span></div>
      <div class="xmeta"><span>${d.origen==="web"?"Llegó":"Creada"} el ${esc(fechaHora(d.creado)||"—")}${d.creado?" ("+hace(d.creado)+")":""}</span>${pr?`<span>${pr} coche${pr>1?"s":""} propuesto${pr>1?"s":""}</span>`:""}<span>${cs.length} coche${cs.length==1?"":"s"} encaja${cs.length==1?"":"n"} ahora</span>${co?`<span>${co} comentario${co>1?"s":""}</span>`:""}${b?`<span>🔔 Búsqueda clave${nuevasDe(b.id)?" · "+nuevasDe(b.id)+" nuevas":""}</span>`:""}</div>
      <div class="flags">${buscaTags(d)}</div>
      ${ult?`<div class="muted" style="font-size:12.5px">Último comentario (${esc(fdate(ult.fecha))}): ${esc(String(ult.texto).slice(0,140))}</div>`:d.notas?`<div class="muted" style="font-size:12.5px;white-space:pre-line;max-height:3.2em;overflow:hidden">${esc(d.notas)}</div>`:""}
    </div>`}).join(""):`<div class="empty"><strong>${todas.length?"Ningún cliente con este filtro":"Sin peticiones todavía"}</strong>${todas.length?"Prueba con otro filtro.":"Apunta lo que te pide cada cliente; también llegarán las que dejen en la web."}</div>`}`;
  contadores()};

/* ---------- ficha del cliente ---------- */
function busquedaDe(d){if(d.busquedaId&&X.busquedas.has(d.busquedaId))return X.busquedas.get(d.busquedaId);for(const b of X.busquedas.values())if(b.clienteId===d.id)return b;return null}
function abrirCliente(id){X.cli=id;X.cliEdit=false;X.cliBusca="";pintarCliente()}
function cerrarCliente(){X.cli=null;const a=$("#xcdrawer"),b=$("#xcscrim");a&&a.remove();b&&b.remove();if(!S.open)document.body.style.overflow=""}
function filaLote(l,extra=""){return`<div class="xitem"><span class="t" data-open="${esc(l.id)}">${esc(titleOf(l))}${l.matricula?` · ${esc(l.matricula)}`:""}<small>${[l.anio,l.km!=null?num(l.km)+" km":null,l.cv?l.cv+" CV":null,l.combustible,isOwned(l)?(l.estado==="vendido"?"Vendido":"En stock"):cerrado(l)?"Subasta cerrada":(l.subasta?"Subasta "+fdt(cierreOf(l)):null)].filter(Boolean).map(esc).join(" · ")} · <b>${eur(precioDe(l))}</b></small></span>${extra}</div>`}
function pintarCliente(){
  const d=X.cli&&S.demandas.get(X.cli);if(!d){cerrarCliente();return}
  let sc=$("#xcscrim"),dr=$("#xcdrawer");
  if(!sc){sc=document.createElement("div");sc.id="xcscrim";sc.className="scrim";document.body.appendChild(sc);sc.onclick=cerrarCliente}
  if(!dr){dr=document.createElement("aside");dr.id="xcdrawer";dr.className="drawer";dr.setAttribute("role","dialog");dr.setAttribute("aria-modal","true");document.body.appendChild(dr)}
  document.body.style.overflow="hidden";const st=dr.scrollTop;
  const tel=String(d.telefono||"").replace(/\D/g,""),tel34=tel.length===9?"34"+tel:tel,et=etapaDe(d);
  const props=(d.propuestos||[]).map(p=>({...p,l:S.lots.get(p.id)}));
  const propIds=new Set(props.map(p=>p.id));
  const cs=carsFor(d).filter(l=>!propIds.has(l.id)).sort((a,b)=>(isOwned(b)?1:0)-(isOwned(a)?1:0)||String(cierreOf(a)||"").localeCompare(String(cierreOf(b)||"")));
  const ocultos=(d.ocultos||[]).length;const b=busquedaDe(d);
  const q=norm(X.cliBusca);const busq=q.length>=2?[...S.lots.values()].filter(l=>!propIds.has(l.id)&&!cerrado(l)&&l.estado!=="vendido"&&norm([l.matricula,l.marca,l.modelo,l.derivado].join(" ")).includes(q)).slice(0,8):[];
  dr.innerHTML=`<div class="dhead"><div style="display:grid;gap:4px;min-width:0"><h2 style="font-size:21px">${esc(d.nombre||"Sin nombre")}</h2>
      <div class="muted" style="font-size:12.5px">${d.origen==="web"?"Petición desde la web":"Petición interna"} · ${esc(fechaHora(d.creado)||"sin fecha")}</div></div><button class="btn" id="xc-cerrar">Cerrar</button></div>
    <div class="dsec"><div class="row">${tel?`<a class="btn sm" href="tel:+${tel34}">Llamar ${esc(d.telefono)}</a><a class="btn sm" href="https://wa.me/${tel34}" target="_blank" rel="noopener">WhatsApp</a>`:""}${d.email?`<a class="btn sm" href="mailto:${esc(d.email)}">Correo</a>`:""}</div>
      <div class="form"><label>Etapa<select id="xc-etapa">${ETAPAS.map(([k,t])=>`<option value="${k}" ${et===k?"selected":""}>${t}</option>`).join("")}</select></label>
        <label>Próximo seguimiento<input type="date" id="xc-fecha" value="${esc(d.proximo&&d.proximo.fecha||"")}"></label>
        <label class="wide">Qué hay que hacer<input id="xc-nota" value="${esc(d.proximo&&d.proximo.nota||"")}" placeholder="Ej.: llamarle con el Mazda de la subasta del jueves"></label></div>
      <div class="row">${[["1","Mañana"],["3","En 3 días"],["7","En una semana"]].map(([n,t])=>`<button class="btn sm" data-xcdias="${n}">${t}</button>`).join("")}${d.proximo&&d.proximo.fecha?`<button class="btn sm ghost" data-xcdias="0">Quitar fecha</button>`:""}</div></div>
    <div class="dsec"><h3>Lo que busca</h3>
      ${X.cliEdit?`<form id="xc-editar" style="display:grid;gap:10px">${formPeticion(d)}<div class="row"><button class="btn primary sm" type="submit">Guardar cambios</button><button class="btn sm" type="button" id="xc-noeditar">Cancelar</button></div></form>`
        :`<div class="flags">${buscaTags(d)||`<span class="muted" style="font-size:12.5px">Sin filtros: añade marca, presupuesto… para que se crucen coches.</span>`}</div>${d.notas?`<div class="equip" style="white-space:pre-line">${esc(d.notas)}</div>`:""}
        <div class="row"><button class="btn sm" id="xc-editarbtn">Editar petición</button>${b?`<button class="btn sm" data-xbir="${esc(b.id)}">Ver su búsqueda clave${nuevasDe(b.id)?" ("+nuevasDe(b.id)+" nuevas)":""}</button>`:`<button class="btn sm" id="xc-crearb">Crear búsqueda clave con avisos</button>`}</div>`}</div>
    <div class="dsec"><h3>Comentarios y llamadas</h3>
      <div style="display:grid;gap:6px"><textarea id="xc-com" placeholder="Ej.: le he llamado, prefiere gris y que tenga cámara trasera"></textarea><div class="row"><button class="btn primary sm" id="xc-addcom">Añadir comentario</button></div></div>
      ${(d.comentarios||[]).slice().reverse().map(c=>`<div class="xcom"><small>${esc(fechaHora(c.fecha))}${c.autor?" · "+esc(String(c.autor).split("@")[0]):""} <button class="btn sm ghost" data-xcdelcom="${esc(c.id)}" title="Borrar comentario" style="padding:0 4px">✕</button></small><p>${esc(c.texto)}</p></div>`).join("")||`<span class="muted" style="font-size:12.5px">Aún no hay comentarios.</span>`}</div>
    <div class="dsec"><h3>Coches propuestos (${props.length})</h3>
      <div class="xlist">${props.map(p=>p.l?filaLote(p.l,`<span class="row"><select data-xcprop="${esc(p.id)}">${PROP.map(([k,t])=>`<option value="${k}" ${p.estado===k?"selected":""}>${t}</option>`).join("")}</select><button class="btn sm ghost" data-xcquitar="${esc(p.id)}" title="Quitar de la lista">✕</button></span>`)
        :`<div class="xitem"><span class="t">${esc(p.titulo||p.id)}<small>Ya no está cargado en la app (subasta antigua o archivado)</small></span><button class="btn sm ghost" data-xcquitar="${esc(p.id)}">✕</button></div>`).join("")||`<span class="muted" style="font-size:12.5px">Todavía no le has propuesto ninguno. Usa «Proponer» en las coincidencias de abajo, busca un coche, o hazlo desde la ficha del coche.</span>`}</div>
      <input type="search" id="xc-busca" placeholder="Buscar un coche para proponérselo (matrícula, marca, modelo)…" value="${esc(X.cliBusca)}" autocomplete="off">
      ${busq.length?`<div class="xlist">${busq.map(l=>filaLote(l,`<button class="btn sm primary" data-xcproponer="${esc(l.id)}">Proponer</button>`)).join("")}</div>`:q.length>=2?`<span class="muted" style="font-size:12.5px">Nada con «${esc(X.cliBusca)}».</span>`:""}</div>
    <div class="dsec"><h3>Coinciden con lo que busca (${cs.length})</h3>
      <div class="muted" style="font-size:12.5px">Se calculan solos con sus filtros. «Quitar» lo saca de esta lista para este cliente${ocultos?` · ${ocultos} quitado${ocultos>1?"s":""} <button class="btn sm ghost" id="xc-restaurar">Volver a mostrarlos</button>`:""}.</div>
      <div class="xlist">${cs.slice(0,40).map(l=>filaLote(l,`<span class="row"><button class="btn sm primary" data-xcproponer="${esc(l.id)}">Proponer</button><button class="btn sm" data-xcocultar="${esc(l.id)}">Quitar</button></span>`)).join("")||`<span class="muted" style="font-size:12.5px">Ningún coche encaja ahora mismo.</span>`}${cs.length>40?`<span class="muted" style="font-size:12.5px">…y ${cs.length-40} más. Afina los filtros para ver menos.</span>`:""}</div></div>
    <div class="dsec"><h3>Petición</h3><div class="row"><button class="btn sm" id="xc-cerrarpet">${d.estado==="cerrada"?"Reabrir petición":"Cerrar petición"}</button><button class="btn sm ghost" id="xc-borrar">Borrar cliente</button></div></div>`;
  dr.scrollTop=st}
document.addEventListener("click",async e=>{const t=e.target;
  if(t.closest("#xcli-nueva")){X.cliNueva=!X.cliNueva;render();return}
  const cc=t.closest("[data-xcli]");if(cc&&!t.closest("a,button,select,input")){abrirCliente(cc.dataset.xcli);return}
  if(!X.cli)return;
  const d=S.demandas.get(X.cli);if(!d)return;
  if(t.closest("#xc-cerrar")){cerrarCliente();return}
  if(t.closest("[data-open]")&&t.closest("#xcdrawer")){/* la app abre la ficha del coche encima */return}
  const dd=t.closest("[data-xcdias]");if(dd){const n=+dd.dataset.xcdias;if(!n){await guardarDemanda(d.id,{proximo:null});return}
    const f=new Date();f.setDate(f.getDate()+n);const iso=f.getFullYear()+"-"+String(f.getMonth()+1).padStart(2,"0")+"-"+String(f.getDate()).padStart(2,"0");
    await guardarDemanda(d.id,{proximo:{fecha:iso,nota:($("#xc-nota")||{}).value||(d.proximo&&d.proximo.nota)||""}});return}
  if(t.closest("#xc-addcom")){const tx=$("#xc-com").value.trim();if(!tx)return;const c={id:nid(),fecha:ahora(),autor:X.user,texto:tx};
    const patch={comentarios:[...(d.comentarios||[]),c]};if(etapaDe(d)==="nuevo")patch.etapa="contactado";await guardarDemanda(d.id,patch);return}
  const dc=t.closest("[data-xcdelcom]");if(dc){if(dc.dataset.ok!=="1"){dc.dataset.ok="1";dc.textContent="¿Borrar?";setTimeout(()=>{if(dc.isConnected){dc.dataset.ok="";dc.textContent="✕"}},3000);return}
    await guardarDemanda(d.id,{comentarios:(d.comentarios||[]).filter(c=>c.id!==dc.dataset.xcdelcom)});return}
  const pp=t.closest("[data-xcproponer]");if(pp){await proponer(d.id,pp.dataset.xcproponer);X.cliBusca="";pintarCliente();return}
  const pq=t.closest("[data-xcquitar]");if(pq){await guardarDemanda(d.id,{propuestos:(d.propuestos||[]).filter(p=>p.id!==pq.dataset.xcquitar)});return}
  const po=t.closest("[data-xcocultar]");if(po){await guardarDemanda(d.id,{ocultos:[...new Set([...(d.ocultos||[]),po.dataset.xcocultar])]});return}
  if(t.closest("#xc-restaurar")){await guardarDemanda(d.id,{ocultos:[]});return}
  if(t.closest("#xc-editarbtn")){X.cliEdit=true;pintarCliente();return}
  if(t.closest("#xc-noeditar")){X.cliEdit=false;pintarCliente();return}
  if(t.closest("#xc-crearb")){const b=busquedaDesdeCliente(d);await guardar("busquedas/"+b.id,b,false);X.busquedas.set(b.id,b);await guardarDemanda(d.id,{busquedaId:b.id});toast("Búsqueda clave creada: te avisaremos por correo cuando entre un coche que encaje");return}
  if(t.closest("#xc-cerrarpet")){const cerrar=d.estado!=="cerrada";await guardarDemanda(d.id,{estado:cerrar?"cerrada":"activa",etapa:cerrar?(etapaDe(d)==="ganado"?"ganado":"perdido"):"buscando"});return}
  const bd=t.closest("#xc-borrar");if(bd){if(bd.dataset.ok!=="1"){bd.dataset.ok="1";bd.textContent="¿Seguro? Pulsa otra vez";setTimeout(()=>{if(bd.isConnected){bd.dataset.ok="";bd.textContent="Borrar cliente"}},3000);return}
    S.demandas.delete(d.id);cerrarCliente();render();if(S.db)await S.db.doc("demandas/"+d.id).delete().catch(()=>{});return}
},true);
// la ficha del cliente va por encima de la lista; los clics en coches abren la ficha del coche (z-index mayor)
const zcss=document.createElement("style");zcss.textContent=`#xcscrim{z-index:38}#xcdrawer{z-index:39}`;document.head.appendChild(zcss);
async function proponer(did,lid){const d=S.demandas.get(did),l=S.lots.get(lid);if(!d||!l)return;if((d.propuestos||[]).some(p=>p.id===lid)){toast("Ya estaba propuesto");return}
  const patch={propuestos:[...(d.propuestos||[]),{id:lid,fecha:ahora(),estado:"propuesto",titulo:titleOf(l)}]};if(["nuevo","contactado","buscando"].includes(etapaDe(d)))patch.etapa="propuesta";
  await guardarDemanda(did,patch);toast(`${titleOf(l)} propuesto a ${d.nombre||"el cliente"}`)}
document.addEventListener("change",async e=>{const t=e.target;
  if(t.matches("[data-xcf]")){X.cliFiltro=t.value;render();return}
  if(!X.cli)return;const d=S.demandas.get(X.cli);if(!d)return;
  if(t.id==="xc-etapa"){const v=t.value;await guardarDemanda(d.id,{etapa:v,estado:["ganado","perdido"].includes(v)?"cerrada":"activa"});return}
  if(t.id==="xc-fecha"){await guardarDemanda(d.id,{proximo:t.value?{fecha:t.value,nota:($("#xc-nota")||{}).value||""}:null});return}
  if(t.id==="xc-nota"){await guardarDemanda(d.id,{proximo:{fecha:(d.proximo&&d.proximo.fecha)||"",nota:t.value.trim()}});return}
  if(t.matches("[data-xcprop]")){await guardarDemanda(d.id,{propuestos:(d.propuestos||[]).map(p=>p.id===t.dataset.xcprop?{...p,estado:t.value}:p)});return}
});
let qT;document.addEventListener("input",e=>{const t=e.target;
  if(t.id==="xcli-q"){X.cliQ=t.value;clearTimeout(qT);qT=setTimeout(()=>{render();const i=$("#xcli-q");if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}},300);return}
  if(t.id==="xc-busca"){X.cliBusca=t.value;clearTimeout(qT);qT=setTimeout(()=>{pintarCliente();const i=$("#xc-busca");if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}},250);return}
  if(t.closest("#xb-form"))previewBusqueda();
});
document.addEventListener("submit",async e=>{const f=e.target;
  if(f.id==="xcli-form"){e.preventDefault();const o=leerPeticion(f);if(!o.nombre){toast("Escribe el nombre");return}
    const d={...o,id:"d-"+Date.now().toString(36),origen:"interno",estado:"activa",etapa:"nuevo",creado:ahora()};
    const crear=f.elements.crearBusqueda&&f.elements.crearBusqueda.checked&&(o.marca||o.modelo);
    S.demandas.set(d.id,d);X.cliNueva=false;
    try{if(S.db)await S.db.doc("demandas/"+d.id).set(d);
      if(crear){const b=busquedaDesdeCliente(d);await guardar("busquedas/"+b.id,b,false);X.busquedas.set(b.id,b);d.busquedaId=b.id;await guardar("demandas/"+d.id,{busquedaId:b.id})}}
    catch(err){toast("No se ha podido guardar: "+(err.message||err))}
    const n=carsFor(d).length;toast(`Petición guardada · ${n} coche${n==1?"":"s"} encaja${n==1?"":"n"} ahora${crear?" · búsqueda clave creada":""}`);render();abrirCliente(d.id);return}
  if(f.id==="xc-editar"&&X.cli){e.preventDefault();const o=leerPeticion(f);X.cliEdit=false;await guardarDemanda(X.cli,o);return}
  if(f.id==="xb-form"){e.preventDefault();await guardarBusqueda(f);return}
  if(f.id==="xbf-form"){e.preventDefault();await guardarBusquedaFiltros(f);return}
},true);
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&$("#xbdlg")){e.stopPropagation();cerrarGuardarBusqueda();return}
  if(e.key==="Escape"&&X.cli&&!S.open&&!S.pubOpen){cerrarCliente();return}
  const t=e.target;if((e.key==="Enter"||e.key===" ")&&t.matches&&t.matches("[data-xcli]")){e.preventDefault();abrirCliente(t.dataset.xcli)}});

/* ---------- búsquedas clave ---------- */
// misma lógica que la base de datos (coincide_busqueda en supabase/08-busquedas-resenas.sql)
function coincide(b,l){
  if(l.estado==="descartado"||l.estado==="vendido")return false;
  if(b.marca&&!norm(l.marca).includes(norm(b.marca)))return false;
  if(b.modelo){const t=norm([l.marca,l.modelo,l.derivado].join(" "));if(!String(b.modelo).split(/\s*[,;/]\s*/).map(norm).filter(Boolean).some(m=>t.includes(m)))return false}
  if((b.combustibles||[]).length&&!b.combustibles.includes(l.combustible||""))return false;
  if((b.tipos||[]).length&&!b.tipos.includes(l.tipo||""))return false;
  const amin=Math.max(+b.anioMin||0,b.antiguedadMax?new Date().getFullYear()-(+b.antiguedadMax):0);if(amin&&(+l.anio||0)<amin)return false;
  if(b.kmMax&&l.km!=null&&+l.km>+b.kmMax)return false;
  if(b.cvMin&&(+l.cv||0)<+b.cvMin)return false;
  if(b.precioMax){const p=precioDe(l);if(p!=null&&p>+b.precioMax)return false}
  if(b.cambio==="Automático"&&!esAuto(l))return false;
  if(b.cambio==="Manual"&&esAuto(l))return false;
  return true}
/* Búsquedas guardadas desde los filtros de Subastas: b.filtros = filtros del panel (los aplicados al guardar).
   En la app se usan tal cual (passes); el aviso por correo los comprueba en la base de datos (pasa_filtros, supabase/10),
   salvo margen y «bajo puja máx.», que dependen de la estimación de precio. */
const FILTROS_CLAVES=["q","anioMin","anioMax","precioMin","precioMax","kmMax","duenosMax","libro","sinAverias","sinAccidentes","sinManip","margenMin","margenMax","margenPctMin","bajoPujaMax","mecMax","comb","cvMin","cvMax","motorMin","motorMax","tipos","plazasMin","iva","proced","sinImportados","danosMax","incluirDesconocidos","modo","subUbic","zonas"];
const FILTROS_VACIOS={q:"",anioMin:"",anioMax:"",precioMin:"",precioMax:"",kmMax:"",duenosMax:"",libro:"any",sinAverias:false,sinAccidentes:false,sinManip:false,margenMin:"",margenMax:"",margenPctMin:"",bajoPujaMax:false,mecMax:"",comb:[],cvMin:"",cvMax:"",motorMin:"",motorMax:"",tipos:[],plazasMin:"",ubic:"",iva:"any",proced:[],sinImportados:false,danosMax:"",estados:[],incluirDesconocidos:true,modo:"todas",subUbic:"",zonas:[]};
const copiaFiltros=f=>{const o={};for(const k of FILTROS_CLAVES)o[k]=JSON.parse(JSON.stringify(f[k]??FILTROS_VACIOS[k]));return o};
const pasaGuardada=(f,l)=>{const F={...FILTROS_VACIOS,...f};
  if(F.modo==="online"&&!lotOnline(l))return false;if(F.subUbic&&(l.subasta||{}).ubicacion!==F.subUbic)return false;
  if(["descartado","vendido"].includes(l.estado))return false;return passes(l,F)};
function resumenFiltros(f){const F={...FILTROS_VACIOS,...f},o=[],r=(a,b,u="",fm=x=>x)=>a!==""&&b!==""?`${fm(a)}–${fm(b)}${u}`:a!==""?`desde ${fm(a)}${u}`:b!==""?`hasta ${fm(b)}${u}`:"";
  if(F.q)o.push(`«${F.q}»`);
  if(F.modo==="online")o.push("Solo online");if(F.subUbic)o.push("Subastas en "+F.subUbic);
  let x=r(F.anioMin,F.anioMax);if(x)o.push("Año "+x);
  x=r(F.precioMin,F.precioMax," €",num);if(x)o.push("Precio BCA "+x);
  if(F.kmMax!=="")o.push("Hasta "+num(F.kmMax)+" km");if(F.duenosMax!=="")o.push("Máx. "+F.duenosMax+" dueños");
  if(F.libro!=="any")o.push(F.libro==="si"?"Con libro":"Sin libro");
  if(F.sinAverias)o.push("Sin averías");if(F.sinAccidentes)o.push("Sin accidentes");if(F.sinManip)o.push("Km fiables");
  (F.comb||[]).forEach(c=>o.push(c));(F.tipos||[]).forEach(c=>o.push(c));
  x=r(F.cvMin,F.cvMax," CV");if(x)o.push(x);x=r(F.motorMin,F.motorMax," l");if(x)o.push("Motor "+x);
  if(F.plazasMin!=="")o.push(F.plazasMin+"+ plazas");if((F.zonas||[]).length)o.push("Zona: "+F.zonas.join(", "));
  if(F.iva!=="any")o.push("IVA "+F.iva);if((F.proced||[]).length)o.push("Procedencia: "+F.proced.join(", "));if(F.sinImportados)o.push("Sin importados");
  if(F.mecMax)o.push("Grado mecánico hasta "+F.mecMax);if(F.danosMax!=="")o.push("Daños hasta "+F.danosMax);
  const mg=[];if(F.margenMin!=="")mg.push("margen ≥ "+num(F.margenMin)+" €");if(F.margenMax!=="")mg.push("margen ≤ "+num(F.margenMax)+" €");if(F.margenPctMin!=="")mg.push("margen ≥ "+F.margenPctMin+" %");if(F.bajoPujaMax)mg.push("bajo puja máx.");
  if(mg.length)o.push(mg.join(", ")+" *");
  if(!F.incluirDesconocidos)o.push("Sin datos desconocidos");
  return o}
const tieneMargen=f=>f&&(f.margenMin!==""&&f.margenMin!=null||f.margenMax!==""&&f.margenMax!=null||f.margenPctMin!==""&&f.margenPctMin!=null||f.bajoPujaMax);
const vivos=b=>[...S.lots.values()].filter(l=>!cerrado(l)&&!(b.ocultos||[]).includes(l.id)&&(b.filtros?(!isOwned(l)&&pasaGuardada(b.filtros,l)):coincide(b,l)));
function busquedaDesdeCliente(d){const id="b-"+nid();
  return{id,nombre:(d.nombre||"Cliente")+(d.marca||d.modelo?" · "+[d.marca,d.modelo].filter(Boolean).join(" "):""),clienteId:d.id,marca:d.marca||null,modelo:d.modelo&&!/^(cualquiera|indiferente)/i.test(d.modelo)?d.modelo:null,
    combustibles:d.combustibles||[],tipos:d.tipos||[],anioMin:d.anioMin||null,antiguedadMax:null,precioMax:d.presupuestoMax||null,kmMax:d.kmMax||null,cvMin:d.cvMin||null,
    cambio:/^(Automático|Manual)$/.test(d.cambio||"")?d.cambio:null,activa:true,correo:true,creado:ahora(),ocultos:[]}}
function formBusqueda(b){const v=k=>esc(b[k]??"");const cli=[...S.demandas.values()].filter(d=>d.estado!=="cerrada"||d.id===b.clienteId).sort((a,c)=>String(a.nombre||"").localeCompare(String(c.nombre||""),"es"));
  return`<form class="card" id="xb-form" style="display:grid;gap:12px;margin-bottom:16px" data-id="${esc(b.id||"")}"><h2 style="margin:0">${b.id?"Editar búsqueda":"Nueva búsqueda clave"}</h2>
  <div class="form"><label class="wide">Nombre<input name="nombre" required value="${v("nombre")}" placeholder="Ej.: Juan · Mazda MX-5 diésel"></label>
    <label class="wide">Cliente <span class="muted" style="font-weight:400">(opcional)</span><select name="clienteId"><option value="">Sin cliente</option>${cli.map(d=>`<option value="${esc(d.id)}" ${b.clienteId===d.id?"selected":""}>${esc(d.nombre||"Sin nombre")}${d.telefono?" · "+esc(d.telefono):""}</option>`).join("")}</select></label>
    <label>Marca<input name="marca" value="${v("marca")}" placeholder="Mazda"></label>
    <label>Modelo <span class="muted" style="font-weight:400">(varios con comas)</span><input name="modelo" value="${v("modelo")}" placeholder="MX5, MX-5"></label>
    <label>Antigüedad máx. (años)<input type="number" name="antiguedadMax" min="1" max="40" value="${v("antiguedadMax")}" placeholder="10"></label>
    <label>o año desde<input type="number" name="anioMin" value="${v("anioMin")}"></label>
    <label>Precio máx. (€)<input type="number" name="precioMax" step="500" value="${v("precioMax")}" placeholder="8000"></label>
    <label>Km máx.<input type="number" name="kmMax" step="10000" value="${v("kmMax")}"></label>
    <label>Potencia mín. (CV)<input type="number" name="cvMin" step="10" value="${v("cvMin")}"></label>
    <label>Cambio<select name="cambio"><option value="">Indiferente</option>${["Automático","Manual"].map(x=>`<option ${b.cambio===x?"selected":""}>${x}</option>`).join("")}</select></label>
    <label class="wide">Combustible<span class="chips">${COMBUS.map(t=>`<label class="chk"><input type="checkbox" name="combustibles" value="${t}" ${(b.combustibles||[]).includes(t)?"checked":""}>${t}</label>`).join("")}</span></label>
    <label class="wide">Tipo de vehículo<span class="chips">${TIPOS.map(t=>`<label class="chk"><input type="checkbox" name="tipos" value="${t}" ${(b.tipos||[]).includes(t)?"checked":""}>${t}</label>`).join("")}</span></label></div>
  <label style="display:grid;gap:4px;font-size:12px;font-weight:600;color:var(--muted)">Comentario <span style="font-weight:400">(opcional)</span><textarea name="comentario" rows="2" placeholder="Ej.: para Juan, lo quiere antes de Navidad">${v("comentario")}</textarea></label>
  <div class="row"><label class="toggle"><input type="checkbox" name="correo" ${b.correo!==false?"checked":""}><span>Avisar por correo (huelsan26@gmail.com) cuando entre un coche que encaje</span></label>
    <label class="toggle"><input type="checkbox" name="activa" ${b.activa!==false?"checked":""}><span>Activa</span></label></div>
  <div class="note" id="xb-prev"></div>
  <div class="row"><button class="btn primary" type="submit">${b.id?"Guardar cambios":"Guardar búsqueda"}</button><button class="btn" type="button" id="xb-cancelar">Cancelar</button></div>
  <div class="muted" style="font-size:12px">El precio se compara con el precio de BCA (salida, puja actual, reserva o compra ya) en subastas y con el precio de venta en el stock.</div></form>`}
function formBusquedaFiltros(b){const v=k=>esc(b[k]??"");const res=resumenFiltros(b.filtros||{});const cambiaron=JSON.stringify(copiaFiltros(S.f))!==JSON.stringify(copiaFiltros(b.filtros||{}));
  return`<form class="card" id="xbf-form" style="display:grid;gap:12px;margin-bottom:16px" data-id="${esc(b.id||"")}"><h2 style="margin:0">${b.id?"Editar búsqueda":"Guardar búsqueda"}</h2>
  <div style="display:grid;gap:6px"><b style="font-size:13px">Filtros guardados</b><div class="flags">${res.map(x=>`<span class="tag">${esc(x)}</span>`).join("")||`<span class="muted" style="font-size:12.5px">Sin filtros (todos los coches)</span>`}</div>
    ${tieneMargen(b.filtros)?`<div class="muted" style="font-size:12px">* Los filtros de margen dependen de la estimación de precio: se usan en la app, pero el aviso por correo no los tiene en cuenta (en una recogida nueva aún no hay estimación).</div>`:""}
    ${b.id&&cambiaron?`<label class="toggle"><input type="checkbox" name="sustituir"><span>Sustituir por los filtros aplicados ahora en Subastas<br><span class="muted">${esc(resumenFiltros(S.f).join(" · ")||"sin filtros")}</span></span></label>`:""}</div>
  <div class="form"><label class="wide">Nombre<input name="nombre" required maxlength="80" value="${v("nombre")}" placeholder="Ej.: Diésel grado A/B hasta 8.000 €"></label>
    <label class="wide">Comentario <span class="muted" style="font-weight:400">(opcional)</span><textarea name="comentario" rows="2" placeholder="Para qué es, para qué cliente…">${v("comentario")}</textarea></label></div>
  <div class="row"><label class="toggle"><input type="checkbox" name="correo" ${b.correo?"checked":""}><span><b>Enviar aviso por correo</b> (huelsan26@gmail.com) cuando en una recogida entre un coche que cumpla los filtros<br><span class="muted">Cada coche se avisa una sola vez, aunque salga en varias recogidas.</span></span></label>
    ${b.id?`<label class="toggle"><input type="checkbox" name="activa" ${b.activa!==false?"checked":""}><span>Activa</span></label>`:""}</div>
  <div class="note" id="xbf-prev">Ahora mismo cumplen estos filtros ${vivos({filtros:b.filtros||{}}).length} coches de las subastas abiertas.</div>
  <div class="row"><button class="btn primary" type="submit">${b.id?"Guardar cambios":"Guardar búsqueda"}</button><button class="btn" type="button" id="xbf-cancelar">Cancelar</button></div></form>`}
function abrirGuardarBusqueda(){const pend=typeof fPend==="function"&&fPend();
  let sc=$("#xbscrim"),dl=$("#xbdlg");if(!sc){sc=document.createElement("div");sc.id="xbscrim";sc.className="scrim";document.body.appendChild(sc);sc.onclick=cerrarGuardarBusqueda}
  if(!dl){dl=document.createElement("div");dl.id="xbdlg";dl.setAttribute("role","dialog");dl.setAttribute("aria-modal","true");document.body.appendChild(dl)}
  dl.innerHTML=(pend?`<div class="note" style="margin-bottom:8px">Tienes cambios en los filtros sin aplicar: se guardan los filtros <b>aplicados</b>. Si quieres incluir los cambios, cierra, pulsa «Aplicar filtros» y vuelve a guardar.</div>`:"")+formBusquedaFiltros({filtros:copiaFiltros(S.f),correo:false});
  const i=dl.querySelector("[name=nombre]");i&&i.focus()}
function cerrarGuardarBusqueda(){const a=$("#xbdlg"),b=$("#xbscrim");a&&a.remove();b&&b.remove()}
function botonGuardar(){if(S.tab!=="subastas")return;const h=document.querySelector("aside.filters .fhead");if(!h||document.getElementById("xb-guardar"))return;
  const d=document.createElement("div");d.style.cssText="display:flex;gap:6px;margin:-2px 0 6px";
  d.innerHTML=`<button class="btn sm" id="xb-guardar" type="button" style="flex:1" title="Guarda los filtros aplicados para seguirlos y, si quieres, recibir avisos">☆ Guardar búsqueda</button>${X.busquedas.size?`<button class="btn sm ghost" type="button" data-xirbusq title="Ver las búsquedas guardadas">Ver guardadas (${X.busquedas.size})</button>`:""}`;h.after(d)}
async function guardarBusquedaFiltros(f){const fd=new FormData(f);const nombre=(fd.get("nombre")||"").trim();if(!nombre){toast("Ponle un nombre");return}
  const id=f.dataset.id||("b-"+nid());const prev=X.busquedas.get(id);
  const b={...(prev||{creado:ahora(),ocultos:[],filtros:copiaFiltros(S.f),creadaPor:X.user||null}),id,tipo:"filtros",nombre,comentario:(fd.get("comentario")||"").trim()||null,
    correo:!!fd.get("correo"),activa:prev?!!fd.get("activa"):true};
  if(prev&&fd.get("sustituir"))b.filtros=copiaFiltros(S.f);
  X.busquedas.set(id,b);X.bEdit=null;X.bAbiertas.add(id);cerrarGuardarBusqueda();
  try{await guardar("busquedas/"+id,b,false);toast(prev?"Búsqueda guardada":`Búsqueda «${nombre}» guardada${b.correo?" con aviso por correo":""}. La tienes en la pestaña «Búsquedas».`)}
  catch(e){toast("No se ha podido guardar: "+(e.message||e))}render()}
function leerBusqueda(f){const fd=new FormData(f);const o={};for(const k of["nombre","clienteId","marca","modelo","cambio","comentario"])o[k]=(fd.get(k)||"").trim()||null;
  for(const k of["antiguedadMax","anioMin","precioMax","kmMax","cvMin"]){const v=fd.get(k);o[k]=v?+v:null}
  o.combustibles=fd.getAll("combustibles");o.tipos=fd.getAll("tipos");o.correo=!!fd.get("correo");o.activa=!!fd.get("activa");return o}
function previewBusqueda(){const f=$("#xb-form"),p=$("#xb-prev");if(!f||!p)return;const b=leerBusqueda(f);const n=vivos(b).length;
  p.textContent=`Ahora mismo encajan ${n} coche${n==1?"":"s"} de las subastas abiertas y el stock. A partir de ahora, cada recogida se compara sola.`}
async function guardarBusqueda(f){const o=leerBusqueda(f);if(!o.nombre){toast("Ponle un nombre");return}
  const id=f.dataset.id||("b-"+nid());const prev=X.busquedas.get(id)||{creado:ahora(),ocultos:[]};const b={...prev,...o,id};
  X.busquedas.set(id,b);X.bEdit=null;X.bAbiertas.add(id);
  try{await guardar("busquedas/"+id,b,false);if(b.clienteId){const d=S.demandas.get(b.clienteId);if(d&&d.busquedaId!==id)await guardarDemanda(d.id,{busquedaId:id})}toast("Búsqueda guardada")}
  catch(e){toast("No se ha podido guardar: "+(e.message||e))}render()}
function resumenB(b){return[b.marca||b.modelo?`<span class="tag acc">${esc([b.marca,b.modelo].filter(Boolean).join(" "))}</span>`:"",...(b.combustibles||[]).map(t=>`<span class="tag">${esc(t)}</span>`),...(b.tipos||[]).map(t=>`<span class="tag">${esc(t)}</span>`),
  b.antiguedadMax?`<span class="tag">Menos de ${b.antiguedadMax} años</span>`:"",b.anioMin?`<span class="tag">Desde ${b.anioMin}</span>`:"",b.precioMax?`<span class="tag">Hasta ${eur(b.precioMax)}</span>`:"",
  b.kmMax?`<span class="tag">Máx. ${num(b.kmMax)} km</span>`:"",b.cvMin?`<span class="tag">${b.cvMin}+ CV</span>`:"",b.cambio?`<span class="tag">${esc(b.cambio)}</span>`:""].join("")}
window.renderBusquedas=function(){
  const bs=[...X.busquedas.values()].sort((a,b)=>(nuevasDe(b.id)-nuevasDe(a.id))||String(b.creado||"").localeCompare(String(a.creado||"")));
  const ed=X.bEdit==="nueva"?{correo:true,activa:true}:(X.bEdit?X.busquedas.get(X.bEdit):null);
  $("#main").innerHTML=`<div class="pagehead"><div><h1>Búsquedas clave</h1><p>Dos formas de crear una: en <b>Subastas</b>, filtra como quieras y pulsa <b>«Guardar búsqueda»</b> (arriba del panel de filtros); o aquí, con «Nueva búsqueda», para algo sencillo (marca, modelo, precio…). Cada recogida de BCA se compara sola con las búsquedas activas: lo que encaja aparece marcado como <span class="xnew">nuevo</span> y, en las que tengan el aviso activado, llega un correo. Cada coche se avisa una sola vez.</p></div>
    ${ed?"":`<button class="btn primary" id="xb-nueva">Nueva búsqueda</button>`}</div>
  ${ed?(ed.filtros?formBusquedaFiltros(ed):formBusqueda(ed)):""}
  ${bs.length?bs.map(b=>{const live=vivos(b),cli=b.clienteId&&S.demandas.get(b.clienteId);const nuevas=[...X.coinc.values()].filter(c=>c.busqueda===b.id&&!c.visto);
    const nuevasIds=new Set(nuevas.map(c=>c.lote));const nuevasVin=new Set(nuevas.map(c=>c.vin).filter(Boolean));
    const esNueva=l=>nuevasIds.has(l.id)||(l.vin&&nuevasVin.has(l.vin));
    const pend=nuevas.filter(c=>!S.lots.has(c.lote)&&!live.some(l=>l.vin&&l.vin===c.vin));
    const lista=live.slice().sort((x,y)=>(esNueva(y)?1:0)-(esNueva(x)?1:0)||String(cierreOf(x)||"9").localeCompare(String(cierreOf(y)||"9")));
    const abierta=X.bAbiertas.has(b.id)||nuevas.length>0;
    return`<div class="card xb"><div class="row" style="justify-content:space-between"><div><h2>${esc(b.nombre||"Búsqueda")} ${nuevas.length?`<span class="xnew">${nuevas.length} nueva${nuevas.length>1?"s":""}</span>`:""}</h2>
        <div class="muted" style="font-size:12.5px">${cli?`Cliente: <a href="#" data-xcliabrir="${esc(cli.id)}">${esc(cli.nombre||"")}</a> · `:""}${b.activa===false?"<b>En pausa</b> · ":""}${b.correo!==false?"Aviso por correo":"Sin correo"} · creada el ${esc(fdate(b.creado))}</div></div>
      <div class="row">${b.filtros?`<button class="btn sm" data-xbaplicar="${esc(b.id)}" title="Pone estos filtros en Subastas">Ver en Subastas</button>`:""}<button class="btn sm" data-xbeditar="${esc(b.id)}">Editar</button><button class="btn sm" data-xbpausa="${esc(b.id)}">${b.activa===false?"Activar":"Pausar"}</button>${nuevas.length?`<button class="btn sm" data-xbvisto="${esc(b.id)}">Marcar como vistas</button>`:""}<button class="btn sm ghost" data-xbborrar="${esc(b.id)}">Borrar</button></div></div>
      <div class="flags">${b.filtros?resumenFiltros(b.filtros).map(x=>`<span class="tag">${esc(x)}</span>`).join("")||`<span class="muted" style="font-size:12.5px">Sin filtros</span>`:(resumenB(b)||`<span class="muted" style="font-size:12.5px">Sin filtros</span>`)}</div>
      ${b.comentario?`<div class="xcom"><p>${esc(b.comentario)}</p></div>`:""}
      <button class="btn sm ghost" data-xbtoggle="${esc(b.id)}" style="justify-self:start">${abierta?"▾":"▸"} ${live.length} coche${live.length==1?"":"s"} encaja${live.length==1?"":"n"} ahora${pend.length?` · ${pend.length} pendiente${pend.length>1?"s":""} de incorporar`:""}</button>
      ${abierta?`<div class="xlist">${pend.map(c=>`<div class="xitem"><span class="t">${esc(c.titulo||"")} <span class="xnew">nuevo</span><small>${[c.anio,c.km!=null?num(c.km)+" km":null,c.cv?c.cv+" CV":null,c.subasta,c.cierre?"cierra "+fdt(c.cierre):null].filter(Boolean).map(esc).join(" · ")} · <b>${eur(c.precio)}</b> · aún no incorporado (se añade al abrir la recogida)</small></span>${c.url?`<a class="btn sm" href="${esc(c.url)}" target="_blank" rel="noopener">BCA ↗</a>`:""}</div>`).join("")}
        ${lista.slice(0,60).map(l=>filaLote(l,`<span class="row">${esNueva(l)?`<span class="xnew">nuevo</span>`:""}${cli?`<button class="btn sm" data-xbproponer="${esc(b.id)}|${esc(l.id)}">Proponer a ${esc(String(cli.nombre||"cliente").split(" ")[0])}</button>`:""}<button class="btn sm ghost" data-xbocultar="${esc(b.id)}|${esc(l.id)}" title="No volver a mostrar este coche en esta búsqueda">Quitar</button></span>`)).join("")}
        ${!lista.length&&!pend.length?`<span class="muted" style="font-size:12.5px">Ahora mismo no encaja ningún coche. Te avisaremos cuando entre uno.</span>`:""}${lista.length>60?`<span class="muted" style="font-size:12.5px">…y ${lista.length-60} más: afina los filtros.</span>`:""}</div>`:""}
    </div>`}).join(""):ed?"":`<div class="empty"><strong>Sin búsquedas clave</strong>Crea una con «Nueva búsqueda» o desde la ficha de un cliente («Crear búsqueda clave con avisos»).</div>`}`;
  if(ed)previewBusqueda();contadores()};
document.addEventListener("click",async e=>{const t=e.target;
  if(t.closest("#xb-nueva")){X.bEdit="nueva";render();return}
  if(t.closest("#xb-cancelar")){X.bEdit=null;render();return}
  if(t.closest("#xb-guardar")){abrirGuardarBusqueda();return}
  if(t.closest("[data-xirbusq]")){S.tab="busquedas";document.querySelectorAll("#tabs [data-tab]").forEach(x=>x.setAttribute("aria-selected",x.dataset.tab==="busquedas"));render();scrollTo(0,0);return}
  if(t.closest("#xbf-cancelar")){if($("#xbdlg"))cerrarGuardarBusqueda();else{X.bEdit=null;render()}return}
  const ba=t.closest("[data-xbaplicar]");if(ba){const b=X.busquedas.get(ba.dataset.xbaplicar);if(!b||!b.filtros)return;
    Object.assign(S.f,JSON.parse(JSON.stringify(b.filtros)));S.fd=null;saveF();S.aucSel=null;S.tab="subastas";
    document.querySelectorAll("#tabs [data-tab]").forEach(x=>x.setAttribute("aria-selected",x.dataset.tab==="subastas"));S.limit=60;render();scrollTo(0,0);toast(`Filtros de «${b.nombre}» aplicados`);return}
  const bi=t.closest("[data-xbir]");if(bi){cerrarCliente();S.tab="busquedas";X.bAbiertas.add(bi.dataset.xbir);document.querySelectorAll("#tabs [data-tab]").forEach(x=>x.setAttribute("aria-selected",x.dataset.tab==="busquedas"));render();scrollTo(0,0);return}
  const ca=t.closest("[data-xcliabrir]");if(ca){e.preventDefault();abrirCliente(ca.dataset.xcliabrir);return}
  const be=t.closest("[data-xbeditar]");if(be){X.bEdit=be.dataset.xbeditar;render();scrollTo(0,0);return}
  const bt=t.closest("[data-xbtoggle]");if(bt){const id=bt.dataset.xbtoggle;X.bAbiertas.has(id)?X.bAbiertas.delete(id):X.bAbiertas.add(id);render();return}
  const bp=t.closest("[data-xbpausa]");if(bp){const b=X.busquedas.get(bp.dataset.xbpausa);if(!b)return;b.activa=b.activa===false;await guardar("busquedas/"+b.id,{activa:b.activa});render();return}
  const bv=t.closest("[data-xbvisto]");if(bv){const id=bv.dataset.xbvisto;const cs=[...X.coinc.values()].filter(c=>c.busqueda===id&&!c.visto);cs.forEach(c=>c.visto=true);render();
    for(const c of cs){try{await S.db.doc("coincidencias/"+c.id).update({visto:true})}catch(err){}}return}
  const bb=t.closest("[data-xbborrar]");if(bb){if(bb.dataset.ok!=="1"){bb.dataset.ok="1";bb.textContent="¿Seguro?";setTimeout(()=>{if(bb.isConnected){bb.dataset.ok="";bb.textContent="Borrar"}},3000);return}
    const id=bb.dataset.xbborrar;X.busquedas.delete(id);render();try{await S.db.doc("busquedas/"+id).delete();for(const c of [...X.coinc.values()].filter(c=>c.busqueda===id))await S.db.doc("coincidencias/"+c.id).delete().catch(()=>{})}catch(err){toast("No se ha podido borrar")}return}
  const bo=t.closest("[data-xbocultar]");if(bo){const[bid,lid]=bo.dataset.xbocultar.split("|");const b=X.busquedas.get(bid);if(!b)return;b.ocultos=[...new Set([...(b.ocultos||[]),lid])];render();await guardar("busquedas/"+bid,{ocultos:b.ocultos});
    const c=[...X.coinc.values()].find(c=>c.busqueda===bid&&c.lote===lid&&!c.visto);if(c){c.visto=true;S.db.doc("coincidencias/"+c.id).update({visto:true}).catch(()=>{})}return}
  const bpp=t.closest("[data-xbproponer]");if(bpp){const[bid,lid]=bpp.dataset.xbproponer.split("|");const b=X.busquedas.get(bid);if(b&&b.clienteId)await proponer(b.clienteId,lid);return}
});

/* ---------- publicar en la web con paso previo ----------
   La web pública lee la copia publicada del coche (l.web), no los datos que se están editando (supabase/09-publicar-web.sql).
   «Revisar y publicar» / «Revisar y actualizar» enseñan qué va a salir y avisan de lo que falta antes de confirmar. */
const CAMPOS_WEB=["marca","modelo","derivado","anio","km","combustible","cv","motor","cambio","tipo","plazas","color","equipamiento","etiquetaDGT","ubicacionVenta","precioVenta","textoVenta","fotosWeb","ofertaCampana","ofertaEtiqueta","ofertaHasta","ofertaPrecioNormal"];
/* Campañas de oferta (las mismas claves que publica/index.html, CAMPANAS; la vista coches_web_v2 las da en `oferta`).
   El «Precio de venta en la web» pasa a ser el precio de oferta y «Precio normal» sale tachado; con fecha de fin, la oferta se quita sola (supabase/11-ofertas.sql). */
const CAMPANAS=[["oferta-especial","Oferta especial"],["black-friday","Black Friday"],["cyber-monday","Cyber Monday"],["navidad","Oferta de Navidad"],["fin-de-ano","Oferta de Fin de Año"],["reyes","Oferta de Reyes"],["rebajas-invierno","Rebajas de invierno"],["semana-santa","Oferta de Semana Santa"],["rebajas-verano","Rebajas de verano"],["vuelta-vacaciones","Vuelta de vacaciones"],["oferta-flash","Oferta flash"],["liquidacion","Liquidación"],["otra","Otra (escribir el nombre)…"]];
const nombreOferta=o=>o&&o.ofertaCampana==="otra"?(String(o.ofertaEtiqueta||"").trim()||"Oferta especial"):((CAMPANAS.find(c=>c[0]===(o&&o.ofertaCampana))||[])[1]||"Oferta especial");
const fechaCorta=d=>{const x=new Date(String(d).slice(0,10)+"T12:00:00");return isNaN(x)?String(d):x.toLocaleDateString("es-ES",{day:"numeric",month:"long"})};
const fichaWeb=l=>{const o={};for(const k of CAMPOS_WEB){const v=k==="fotosWeb"?(l.fotosWeb||[]):l[k];if(v!=null&&v!==""&&!(k==="fotosWeb"&&!v.length))o[k]=v}return o};
// precioAnterior: al publicar una bajada de precio se guarda el precio que había en la web y sale tachado
function precioAnteriorNuevo(l,mostrar){const w=l.web||{},nuevo=l.precioVenta,viejo=w.precioVenta,ant=w.precioAnterior;
  if(!mostrar||nuevo==null)return null;
  if(viejo!=null&&nuevo<viejo)return Math.max(viejo,ant||0);
  if(ant!=null&&nuevo<ant)return ant;return null}
const copiaWeb=(l,mostrarRebaja=true)=>{const o={};for(const k of CAMPOS_WEB)o[k]=k==="fotosWeb"?[...(l.fotosWeb||[])]:(l[k]??null);
  o.precioAnterior=publicada(l)?precioAnteriorNuevo(l,mostrarRebaja):null;o.publicadoEn=ahora();o.publicadoPor=X.user||null;return o};
const publicada=l=>!!(l&&l.publico&&l.web&&typeof l.web==="object");
function cambiosWeb(l){if(!publicada(l))return[];const a=fichaWeb(l),b=fichaWeb(l.web),out=[];
  for(const k of CAMPOS_WEB){if(JSON.stringify(a[k]??null)===JSON.stringify(b[k]??null))continue;
    const n=k.startsWith("oferta")?"oferta":k==="precioVenta"?"precio":k==="textoVenta"?"texto de venta":k==="fotosWeb"?"fotos":k==="equipamiento"?"equipamiento":k==="ubicacionVenta"?"ubicación":"datos del coche";if(!out.includes(n))out.push(n)}return out}
window.cambiosWeb=cambiosWeb;window.publicadaWeb=publicada;
function revisionWeb(l,actualizar){const owned=isOwned(l),w=l.fotosWeb||[],mat=l.fotosWebMat||{};
  const avisos=[],ok=[];const t=titleOf(l);
  if(!l.marca||/^nuevo coche$/i.test(String(l.marca).trim())||!l.modelo)avisos.push("Revisa la marca y el modelo: ahora sale «"+(t||"sin nombre")+"».");else ok.push("Nombre: "+t);
  if(!owned&&cerrado(l))avisos.push("La subasta ya ha cerrado: no saldrá en la web hasta que el coche esté en stock.");
  if(owned){if(l.precioVenta==null)avisos.push("Sin precio de venta: saldrá «Consultar precio».");else ok.push("Precio: "+eur(l.precioVenta))}
  if(owned&&l.ofertaCampana){const nm=nombreOferta(l),pn=l.ofertaPrecioNormal,hoy=new Date().toLocaleDateString("sv-SE");
    if(l.precioVenta==null)avisos.push("La oferta necesita el precio de oferta (arriba, «Precio de oferta»).");
    else if(pn==null||!(pn>l.precioVenta))avisos.push("Oferta «"+nm+"»: pon un «Precio normal» mayor que el de oferta para que salga el precio tachado y lo que se ahorra.");
    else ok.push("Oferta «"+nm+"»: "+eur(pn)+" → "+eur(l.precioVenta)+" (ahorro "+eur(pn-l.precioVenta)+")"+(l.ofertaHasta?" · hasta el "+fechaCorta(l.ofertaHasta):" · sin fecha de fin"));
    if(l.ofertaCampana==="otra"&&!String(l.ofertaEtiqueta||"").trim())avisos.push("Escribe el nombre de la oferta: si no, sale como «Oferta especial».");
    if(l.ofertaHasta&&String(l.ofertaHasta).slice(0,10)<hoy)avisos.push("La fecha de fin ya ha pasado: la oferta no saldrá en la web.")}
  else if(owned&&actualizar&&(l.web||{}).ofertaCampana)avisos.push("Quitas la oferta «"+nombreOferta(l.web)+"»: el precio en la web pasa a ser "+(l.precioVenta!=null?eur(l.precioVenta):"«Consultar precio»")+". Si debe volver al precio normal, cámbialo antes.");
  if(!w.length)avisos.push("Sin fotos: saldrá «Fotos disponibles bajo petición».");else{ok.push(w.length+" foto"+(w.length>1?"s":""));
    const sinRev=w.filter(n=>mat[n]===false).length;if(sinRev)avisos.push(sinRev+" foto"+(sinRev>1?"s":"")+" con la matrícula sin tapar automáticamente: compruébala"+(sinRev>1?"s":"")+" antes.")}
  if(!String(l.textoVenta||"").trim())avisos.push("Sin texto de venta (es opcional).");else ok.push("Texto de venta");
  if(l.anio==null||l.km==null)avisos.push("Falta el año o los kilómetros.");
  if(owned){if(String(l.ubicacionVenta||"").trim())ok.push("Ubicación: "+l.ubicacionVenta);else avisos.push("Falta la ubicación del coche para la venta (sale debajo de cada coche y sirve de filtro).")}
  const camb=actualizar?cambiosWeb(l):[];const w0=l.web||{};
  const det=actualizar?camb.map(c=>c==="precio"?`precio (${w0.precioVenta!=null?eur(w0.precioVenta):"sin precio"} → ${l.precioVenta!=null?eur(l.precioVenta):"sin precio"})`:c==="fotos"?`fotos (${(w0.fotosWeb||[]).length} → ${w.length}${(w0.fotosWeb||[]).length===w.length?", cambia el orden o alguna foto":""})`:c):[];
  const f0=w[0];
  return`<div class="xrev" role="region" aria-label="Revisión antes de publicar"><b>${actualizar?"Revisa los cambios antes de actualizar la web":"Revisa cómo va a salir en la web"}</b>
    <div class="xrev-car">${f0?`<img src="${esc(/^https?:/.test(f0)?f0:FOTOS_WEB()+f0)}" alt="">`:`<div class="xrev-nof">Sin fotos</div>`}<div><div style="font-weight:700">${esc(t)}</div><div class="muted" style="font-size:12.5px">${[l.anio,l.km!=null?num(l.km)+" km":null,l.combustible,l.cv?l.cv+" CV":null].filter(Boolean).map(esc).join(" · ")}</div><div style="font-weight:700;margin-top:2px">${owned?(l.precioVenta!=null?eur(l.precioVenta):"Consultar precio"):"Por encargo"}</div></div></div>
    ${actualizar?`<div style="font-size:13px">Se va a cambiar en la web: <b>${esc(det.join(", ")||"nada")}</b>.</div>`:""}
    ${actualizar&&!(l.ofertaCampana&&l.ofertaPrecioNormal>l.precioVenta)&&precioAnteriorNuevo(l,true)!=null?`<label class="toggle"><input type="checkbox" id="xw-rebaja" checked><span>Mostrarlo como rebaja: <s>${eur(precioAnteriorNuevo(l,true))}</s> <b>${eur(l.precioVenta)}</b><br><span class="muted">El precio anterior sale tachado en la web.</span></span></label>`:""}
    ${l.estado==="vendido"?`<div style="font-size:13px">Está vendido: en la web sale con la etiqueta <b>VENDIDO</b> y sin precio.</div>`:""}
    ${ok.length?`<ul class="xrev-ok">${ok.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}
    ${avisos.length?`<ul class="xrev-av">${avisos.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}
    <div class="row"><button class="btn primary sm" id="xw-confirmar">${actualizar?"Actualizar en la web":"Publicar en la web"}</button><button class="btn sm" id="xw-cancelar">Cancelar</button></div></div>`}

/* ---------- collages para enviar al cliente (antes de pujar) ----------
   Junta las fotos de 4 en 4 en imágenes cuadradas (2×2) y añade una última en negro con los datos básicos del coche.
   Las imágenes se descargan o se comparten directamente (WhatsApp desde el móvil); no hace falta enviar ningún enlace.
   Las fotos de BCA se leen con la extensión de Huelsan; se generan en el navegador y no se guarda nada. */
const COL_N=1080;
const fotosParaCollage=l=>(l.fotoIds||[]).length?l.fotoIds.map(i=>"bca:"+i):(l.fotos||[]).map(i=>"int:"+i);
function collageHtml(l){const n=fotosParaCollage(l).length,c=X.collage&&X.collage.lote===l.id?X.collage:null;
  if(!n)return`<h3>Collages para enviar al cliente</h3><div class="muted" style="font-size:12.5px">Este coche no tiene fotos.</div>`;
  const nCol=Math.ceil(n/4);
  return`<h3>Collages para enviar al cliente</h3>
    <div class="muted" style="font-size:12.5px">${n} foto${n>1?"s":""} → ${nCol} collage${nCol>1?"s":""} de 4 fotos + 1 imagen final en negro con los datos del coche. Se descargan o se comparten directamente, sin enlaces.</div>
    <div class="row"><button class="btn primary sm" id="xc-hacer" ${X.colBusy?"disabled":""}>${X.colBusy?"Preparando…":c?"Volver a generar":"Crear collages"}</button>
      ${l.estado==="interesante"?`<a class="btn sm" href="facturacion/?reservaLote=${encodeURIComponent(l.id)}" style="text-decoration:none" title="Contrato de reserva con señal del 10 %">Contrato de reserva</a>`:""}
      <select id="xc-folleto-v" aria-label="Tipo de folleto" style="max-width:190px"><option value="con-peritaje-e-historial">Folleto: con peritaje e historial</option><option value="con-peritaje">Folleto: con peritaje</option><option value="sin-peritaje">Folleto: sin peritaje</option></select><a class="btn sm" id="xc-folleto" href="folletos-encargo/Folleto-por-encargo-con-peritaje-e-historial.pdf" target="_blank" rel="noopener" style="text-decoration:none">Folleto por encargo</a>
      ${c&&c.items.length?`<button class="btn sm" id="xc-zip">Descargar todo</button>${navigator.canShare&&c.items[0]&&navigator.canShare({files:[c.items[0].file]})?`<button class="btn sm" id="xc-compartir">Compartir…</button>`:""}`:""}</div>
    ${X.colMsg&&X.colMsg.lote===l.id?`<div class="note" role="status">${esc(X.colMsg.t)}</div>`:""}
    ${c?`<div class="xfotos">${c.items.map((it,i)=>`<a class="xfoto on" href="${esc(it.url)}" download="${esc(it.nombre)}" title="Descargar ${esc(it.nombre)}"><img src="${esc(it.url)}" alt="Collage ${i+1}"><span class="src">${it.final?"Datos":"Collage "+(i+1)}</span></a>`).join("")}</div>`:""}`}
function cubrir(x,bm,dx,dy,w,h){const k=Math.max(w/bm.width,h/bm.height),sw=w/k,sh=h/k;x.save();x.beginPath();x.rect(dx,dy,w,h);x.clip();x.drawImage(bm,(bm.width-sw)/2,(bm.height-sh)/2,sw,sh,dx,dy,w,h);x.restore()}
async function dibujarCollage(bms){const c=document.createElement("canvas");c.width=c.height=COL_N;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,COL_N,COL_N);x.imageSmoothingQuality="high";
  const g=6,N=COL_N,h=(N-g)/2;const celdas=bms.length===1?[[0,0,N,N]]:bms.length===2?[[0,0,N,h],[0,h+g,N,h]]:bms.length===3?[[0,0,N,h],[0,h+g,h,h],[h+g,h+g,h,h]]:[[0,0,h,h],[h+g,0,h,h],[0,h+g,h,h],[h+g,h+g,h,h]];
  bms.forEach((bm,i)=>cubrir(x,bm,...celdas[i]));
  return await new Promise(r=>c.toBlob(r,"image/jpeg",.9))}
function datosBasicos(l){const K=window.HUELSAN_CAT;let marca=l.marca||"",modelo=l.derivado||l.modelo||"";
  if(K){try{const m=K.marca(l.marca);if(m){marca=m;modelo=K.modelo(m,l.modelo)||l.modelo||""}}catch(e){}}
  else if(marca)marca=marca[0].toUpperCase()+marca.slice(1).toLowerCase();
  const comb=l.combustibleOrig||l.combustible||"",hib=/h[ií]brid|hybrid|phev|enchuf/i.test([comb,l.modelo,l.derivado].join(" "));
  const mot=[l.motor?String(l.motor).replace(".",",")+" l":null,l.cv?l.cv+" CV":null].filter(Boolean).join(" · ");
  const fm=l.fechaMatric?new Date(l.fechaMatric):null,mat=fm&&!isNaN(fm)?fm.toLocaleDateString("es-ES",{month:"long",year:"numeric"}):(l.anio?String(l.anio):"");
  const filas=[["Marca",marca],["Modelo",modelo],["Kilómetros",l.km!=null?num(l.km)+" km":""],["Motor y potencia",mot],["Color",l.color?String(l.color).replace(/metalizad[oa]/i,"").trim().toLowerCase().replace(/^./,m=>m.toUpperCase()):""],["Matriculación",mat],["Plazas",l.plazas||""],["Combustible",comb.replace(/^./,m=>m.toUpperCase())],["Híbrido",hib?"Sí"+(/enchuf|phev/i.test(comb+l.modelo)?" (enchufable)":""):""]].filter(f=>f[1]!==""&&f[1]!=null);
  const extra=[];if(l.duenos===1)extra.push("Único propietario");if(l.libro===true)extra.push("Libro de mantenimiento");
  return{titulo:[marca,modelo].filter(Boolean).join(" "),filas:filas.filter(f=>f[0]!=="Marca"&&f[0]!=="Modelo"),extra}}
async function dibujarDatos(l){const d=datosBasicos(l),N=COL_N,c=document.createElement("canvas");c.width=c.height=N;const x=c.getContext("2d");
  x.fillStyle="#000";x.fillRect(0,0,N,N);x.textBaseline="alphabetic";
  const oro="#B8976A",blanco="#F0EFED";
  x.fillStyle=oro;x.font="700 26px Syncopate, Arial, sans-serif";x.fillText("HUELSAN",70,92);x.fillStyle=blanco;x.font="500 20px Arial, sans-serif";x.fillText("AUTOMOCIÓN",70,120);
  x.fillStyle=oro;x.fillRect(70,150,N-140,3);
  // título ajustado al ancho
  let fs=64;const tt=d.titulo.toUpperCase();x.font=`700 ${fs}px Arial, sans-serif`;while(x.measureText(tt).width>N-140&&fs>30){fs-=2;x.font=`700 ${fs}px Arial, sans-serif`}
  x.fillStyle=blanco;x.fillText(tt,70,235);
  const filas=d.filas,hf=Math.min(84,Math.floor((N-330-(d.extra.length?150:60))/Math.max(filas.length,1)));let y=300;
  filas.forEach(([k,v])=>{x.fillStyle="#9A9A9A";x.font="400 24px Arial, sans-serif";x.fillText(k.toUpperCase(),70,y);
    x.fillStyle=blanco;x.font="600 34px Arial, sans-serif";let t=String(v);while(x.measureText(t).width>N-140-330&&t.length>3)t=t.slice(0,-2);if(t!==String(v))t=t.trim()+"…";x.fillText(t,70+330,y+2);
    x.fillStyle="#2A2A2A";x.fillRect(70,y+hf*0.38,N-140,1);y+=hf});
  let ex=Math.min(y+30,N-150);d.extra.forEach(t=>{x.fillStyle=oro;x.beginPath();x.arc(84,ex-9,9,0,7);x.fill();x.fillStyle=blanco;x.font="600 32px Arial, sans-serif";x.fillText(t,112,ex);ex+=52});
  return await new Promise(r=>c.toBlob(r,"image/jpeg",.92))}
async function crearCollages(l){
  if(X.colBusy)return;const claves=fotosParaCollage(l);if(!claves.length)return;X.colBusy=true;X.colMsg={lote:l.id,t:"Leyendo las fotos…"};renderDrawer();
  try{const bms=new Array(claves.length);let hechas=0,i0=0;
    const obrero=async()=>{while(i0<claves.length){const i=i0++;try{const b=await blobDe(l,claves[i]);bms[i]=await createImageBitmap(b)}catch(e){bms[i]=null}hechas++;
      if(hechas%4===0){X.colMsg={lote:l.id,t:`Leyendo las fotos… ${hechas} de ${claves.length}`};const m=$("#xcollage .note");m&&(m.textContent=X.colMsg.t)}}};
    await Promise.all([obrero(),obrero(),obrero(),obrero()]);
    const ok=bms.filter(Boolean),fallos=claves.length-ok.length;
    if(!ok.length)throw new Error(document.documentElement.dataset.huelsanExt?"BCA no ha dado ninguna foto (¿hay sesión iniciada en BCA en este navegador?).":"Para leer las fotos de BCA instala la extensión de Huelsan en este navegador (Chrome o Edge).");
    X.colMsg={lote:l.id,t:"Montando los collages…"};renderDrawer();
    const base=(titleOf(l)+(l.matricula?" "+l.matricula:"")).replace(/[^\wÁÉÍÓÚÜÑáéíóúüñ]+/g,"-").replace(/^-|-$/g,"")||"coche";
    const items=[];
    for(let i=0;i<ok.length;i+=4){const blob=await dibujarCollage(ok.slice(i,i+4)),n=items.length+1,nombre=`${base}-${String(n).padStart(2,"0")}.jpg`;
      items.push({blob,nombre,file:new File([blob],nombre,{type:"image/jpeg"}),url:URL.createObjectURL(blob)})}
    const bd=await dibujarDatos(l),nd=`${base}-${String(items.length+1).padStart(2,"0")}-datos.jpg`;items.push({blob:bd,nombre:nd,final:true,file:new File([bd],nd,{type:"image/jpeg"}),url:URL.createObjectURL(bd)});
    if(X.collage)X.collage.items.forEach(it=>URL.revokeObjectURL(it.url));
    X.collage={lote:l.id,items};X.colMsg={lote:l.id,t:`Listo: ${items.length-1} collage${items.length>2?"s":""} + imagen de datos.${fallos?` ${fallos} foto${fallos>1?"s":""} no se ha${fallos>1?"n":""} podido leer.`:""}`}}
  catch(err){X.colMsg={lote:l.id,t:"No se han podido crear: "+(err.message||err)}}
  finally{X.colBusy=false;renderDrawer()}}
document.addEventListener("change",e=>{if(e.target.id==="xc-folleto-v"){const a=document.getElementById("xc-folleto");a&&(a.href="folletos-encargo/Folleto-por-encargo-"+e.target.value+".pdf")}});
document.addEventListener("click",async e=>{const t=e.target;if(!t.closest("#xcollage"))return;const l=S.open&&S.lots.get(S.open);if(!l)return;
  if(t.closest("#xc-hacer")){e.stopPropagation();crearCollages(l);return}
  const c=X.collage&&X.collage.lote===l.id?X.collage:null;if(!c)return;
  if(t.closest("#xc-zip")){let Z=null;try{Z=await cargarJSZip()}catch(err){}if(!Z){c.items.forEach((it,i)=>setTimeout(()=>{const a=document.createElement("a");a.href=it.url;a.download=it.nombre;a.click()},i*400));return}
    const z=new Z();c.items.forEach(it=>z.file(it.nombre,it.blob));const b=await z.generateAsync({type:"blob"});const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=c.items[0].nombre.replace(/-01\.jpg$/,"")+"-collages.zip";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);return}
  if(t.closest("#xc-compartir")){try{await navigator.share({files:c.items.map(it=>it.file),title:titleOf(l)})}catch(err){if(err&&err.name!=="AbortError")toast("No se ha podido compartir: "+(err.message||err))}}
});

/* ---------- ficha del coche: panel «En la web», clientes y reseña ---------- */
const origDrawer=window.renderDrawer;
/* Al redibujar la ficha (cada vez que se guarda un campo) se mantiene la posición y el campo al que ibas:
   los paneles añadidos aquí van por encima de parte del contenido y, sin esto, la ficha saltaba hacia abajo y se perdía el cursor. */
const CAMPO="input:not([type=hidden]):not([type=file]),select,textarea";
function claveFoco(el){if(!el||!el.closest||!el.closest("#drawer"))return null;
  if(el.dataset&&el.dataset.e){const sec=el.closest("#xdatos")?"#xdatos ":el.closest("#xweb")?"#xweb ":"";return sec+`[data-e="${el.dataset.e}"]`}
  return el.id?"#"+el.id:null}
let focoPend=null;
// a qué campo vas: con Tab (siguiente/anterior campo de la ficha) o con un clic en otro campo
document.addEventListener("keydown",e=>{if(e.key!=="Tab")return;const t=e.target;if(!t.closest||!t.closest("#drawer")||!t.matches(CAMPO))return;
  const l=[...document.querySelectorAll("#drawer "+CAMPO)].filter(x=>!x.disabled&&x.offsetParent!==null&&claveFoco(x));const i=l.indexOf(t);
  const n=l[i+(e.shiftKey?-1:1)];focoPend=n?claveFoco(n):null},true);
document.addEventListener("pointerdown",e=>{const t=e.target.closest&&e.target.closest(CAMPO);focoPend=t&&t.closest("#drawer")?claveFoco(t):null},true);
document.addEventListener("focusin",e=>{if(e.target.closest&&e.target.closest("#drawer"))focoPend=claveFoco(e.target)});
window.renderDrawer=function(){const dr0=document.getElementById("drawer"),st=dr0?dr0.scrollTop:null;
  const ae=document.activeElement,mismo=ae&&ae.closest&&ae.closest("#drawer")&&ae.matches(CAMPO)?claveFoco(ae):null,
    sel=mismo&&typeof ae.selectionStart==="number"?[ae.selectionStart,ae.selectionEnd]:null;
  origDrawer.apply(this,arguments);try{ampliarFicha()}catch(e){console.error(e)}
  const dr=document.getElementById("drawer");if(!dr)return;
  if(st!=null&&dr0===dr)dr.scrollTop=st;
  const volver=()=>{const d=document.getElementById("drawer");if(!d)return;const a=document.activeElement;
    if(a&&a!==document.body&&d.contains(a)&&a.isConnected)return;   // el foco ya está bien
    const k=focoPend||mismo;const n=k&&d.querySelector(k);
    if(n){try{n.focus({preventScroll:true});if(k===mismo&&sel&&typeof n.setSelectionRange==="function"&&!["number","date"].includes(n.type))n.setSelectionRange(sel[0],sel[1])}catch(e){}}
    if(st!=null&&dr0===d)d.scrollTop=st};
  volver();setTimeout(volver,0)};
function fotosCandidatas(l){
  const web=l.fotosWeb||[],org=l.fotosWebOrigen||{},mat=l.fotosWebMat||{},mapa=l.fotosBcaMap||{};
  const usados=new Map(Object.entries(org).filter(([n])=>web.includes(n)).map(([n,k])=>[k,n]));
  const out=[];
  web.forEach((n,i)=>{const k=org[n];out.push({clave:k||"web:"+n,web:n,n:i+1,src:/^https?:/.test(n)?n:FOTOS_WEB()+n,origen:k?(k.startsWith("bca:")?"BCA":"Propia"):"Estudio",mat:mat[n]})});
  for(const id of l.fotos||[]){const k="int:"+id;if(usados.has(k))continue;if(mapa[id]&&usados.has("bca:"+mapa[id]))continue;out.push({clave:k,src:BLOB+id,origen:mapa[id]?"BCA (guardada)":"Propia"})}
  const ya=new Set([...Object.values(mapa)]);
  for(const id of l.fotoIds||[]){const k="bca:"+id;if(usados.has(k)||ya.has(id))continue;out.push({clave:k,src:BCA_IMG(id,320),origen:"BCA"})}
  return out}
function ampliarFicha(){
  const l=S.open&&S.lots.get(S.open),dr=$("#drawer");if(!l||!dr)return;
  const secs=[...dr.querySelectorAll(".dsec")],dec=secs.find(s=>{const h=s.querySelector("h3");return h&&h.textContent.trim()==="Decisión"});if(!dec)return;
  // se retira lo antiguo (interruptor de la web y línea de fotos) y se pone el panel nuevo justo debajo de «Decisión»
  const viejo=dec.querySelector("#d-publico");if(viejo)viejo.closest("label").remove();
  [...dec.querySelectorAll(".row")].forEach(r=>{if(/Fotos para la web/.test(r.textContent))r.remove()});
  const ds=demandsFor(l),propuestoA=[...S.demandas.values()].filter(d=>(d.propuestos||[]).some(p=>p.id===l.id));
  [...dec.children].forEach(c=>{if(/busca.{0,3}algo así/.test(c.textContent))c.remove()});
  const fotos=fotosCandidatas(l),nWeb=(l.fotosWeb||[]).length,owned=isOwned(l);
  const anun=l.anuncio&&l.anuncio.descripcion;
  const web=document.createElement("div");web.className="dsec";web.id="xweb";
  web.innerHTML=`<h3>En la web <a href="https://huelsanautomocion.com/#stock" target="_blank" rel="noopener" style="font-weight:400;font-size:12.5px;margin-left:6px">Ver la web ↗</a></h3>
    ${estadoWeb(l)}
    <div class="muted" style="font-size:12px">Lo que cambies aquí (precio, texto, fotos) no sale en la web hasta que pulses ${publicada(l)?"«Revisar y actualizar cambios»":"«Revisar y publicar»"}, abajo.</div>
    ${owned?`<div class="form"><label>${l.ofertaCampana?"Precio de oferta en la web (€)":"Precio de venta en la web (€)"}<input type="number" id="xw-precio" data-e="precioVenta" step="100" value="${esc(l.precioVenta??"")}" placeholder="Sin precio: «Consultar precio»"></label>
      <label>Oferta<select id="xw-oferta" data-e="ofertaCampana" data-kind="text"><option value="">Sin oferta</option>${CAMPANAS.map(([k,n])=>`<option value="${k}" ${l.ofertaCampana===k?"selected":""}>${esc(n)}</option>`).join("")}</select></label>
      ${l.ofertaCampana?`${l.ofertaCampana==="otra"?`<label class="wide">Nombre de la oferta<input data-e="ofertaEtiqueta" data-kind="text" maxlength="40" value="${esc(l.ofertaEtiqueta??"")}" placeholder="Ej.: Oferta de aniversario"></label>`:""}
      <label>Precio normal, sin oferta (€)<input type="number" data-e="ofertaPrecioNormal" step="100" value="${esc(l.ofertaPrecioNormal??"")}" placeholder="Sale tachado"></label>
      <label>Válida hasta (opcional)<input type="date" data-e="ofertaHasta" data-kind="text" value="${esc(String(l.ofertaHasta||"").slice(0,10))}"></label>
      <div class="muted wide" style="font-size:12px">En la web sale la etiqueta «${esc(nombreOferta(l))}», el precio normal tachado y lo que se ahorra. Con fecha de fin, la oferta se quita sola y el precio vuelve al normal; sin fecha, sigue hasta que la quites.</div>`:""}</div>`:""}
    <label style="display:grid;gap:4px;font-size:12px;font-weight:600;color:var(--muted)">Texto de venta <span style="font-weight:400">(sale en la ficha del coche, debajo de las fotos)</span>
      <textarea id="xw-texto" data-e="textoVenta" data-kind="text" rows="12" maxlength="2500" placeholder="Ej.: Único propietario, libro de revisiones al día y neumáticos nuevos. Garantía de 12 meses.">${esc(l.textoVenta??"")}</textarea></label>
    <div class="row">${anun?`<button class="btn sm" id="xw-anuncio">Usar el texto del anuncio</button>`:""}${S.sample?`<button class="btn sm" id="xw-ia" ${X.iaOcupada?"disabled":""}>${X.iaOcupada?"Redactando…":"Redactar con IA"}</button>`:""}</div>
    <div style="display:grid;gap:6px"><div class="row" style="justify-content:space-between"><b style="font-size:13px">Fotos en la web: ${nWeb||"ninguna"}</b><span class="muted" style="font-size:12px">Toca una foto para ponerla o quitarla · la nº 1 es la principal</span></div>
      ${fotos.length?`<div class="xfotos">${fotos.map(f=>`<button type="button" class="xfoto ${f.web?"on":""} ${X.fotoOcupada.has(l.id+"|"+f.clave)?"busy":""}" data-xfoto="${esc(f.clave)}" aria-pressed="${f.web?"true":"false"}" aria-label="${f.web?"Quitar de la web":"Poner en la web"} (${esc(f.origen)})"><img src="${esc(f.src)}" alt="" loading="lazy">${f.web?`<span class="n">${f.n}</span>`:""}<span class="ck">${f.web?"✓":""}</span>${f.web&&f.mat!=null?`<span class="mat ${f.mat?"ok":""}">${f.mat?"Matrícula tapada":"Revisa la matrícula"}</span>`:""}<span class="src">${esc(f.origen)}</span>${f.web&&f.n>1?`<span class="pri" data-xprincipal="${esc(f.web)}">Principal</span>`:""}</button>`).join("")}</div>`
        :`<div class="muted" style="font-size:12.5px">Este coche no tiene fotos. Súbelas con el botón de abajo.</div>`}
      ${X.fotoMsg?`<div class="note" role="status">${esc(X.fotoMsg)}</div>`:""}
      <div class="row"><label class="btn sm">Subir fotos<input type="file" id="xw-subir" accept="image/*" multiple hidden></label><a class="btn sm" href="folleto/?id=${encodeURIComponent(l.id)}" style="text-decoration:none">Retocar en el Estudio (matrícula, fondo, folleto)</a>${nWeb?`<button class="btn sm ghost" id="xw-quitartodas">Quitar todas</button>`:""}</div>
      <div class="muted" style="font-size:12px">Al poner una foto se intenta tapar la matrícula sola (placa europea con franja azul). Si sale «Revisa la matrícula», ábrela en el Estudio y tápala a mano.${(l.fotoIds||[]).length?" Las fotos de BCA necesitan la extensión de Huelsan instalada en este navegador.":""}</div></div>`;
  const bar=document.createElement("div");
  bar.innerHTML=X.revisar===l.id?revisionWeb(l,publicada(l)):`<div class="xpubbar">${publicada(l)?(cambiosWeb(l).length?`<button class="btn primary sm" id="xw-revisar">Revisar y actualizar cambios</button>`:`<span class="muted" style="font-size:12.5px">La web está al día.</span>`)+(l.web.precioAnterior!=null&&l.estado!=="vendido"?`<button class="btn sm" id="xw-sinrebaja" title="Deja de mostrar el precio anterior tachado">Quitar precio tachado (${eur(l.web.precioAnterior)})</button>`:"")+`<button class="btn sm ghost" id="xw-retirar">Retirar de la web</button>`:`<button class="btn primary sm" id="xw-revisar">Revisar y publicar</button>`}</div>`;
  web.appendChild(bar);
  dec.after(web);
  const pcal=panelCalendario(l);if(pcal)dec.after(pcal);
  const col=document.createElement("div");col.className="dsec";col.id="xcollage";col.innerHTML=collageHtml(l);web.before(col);
  // datos del coche: en los añadidos a mano sustituye a «Datos del vendedor» (vacío); en los nuestros de BCA va antes
  if(!l.subasta&&!l.url||isOwned(l)){const vend=secs.find(s=>{const h=s.querySelector("h3");return h&&h.textContent.trim()==="Datos del vendedor"});
    const dat=document.createElement("div");dat.className="dsec";dat.id="xdatos";dat.innerHTML=seccionDatos(l);
    if(vend){vend.before(dat);if(!l.subasta&&!l.url)vend.remove()}else web.after(dat)}
  // clientes
  const cl=document.createElement("div");cl.className="dsec";cl.id="xclientes";
  const activos=[...S.demandas.values()].filter(d=>d.estado!=="cerrada"&&!propuestoA.includes(d)).sort((a,b)=>String(a.nombre||"").localeCompare(String(b.nombre||""),"es"));
  cl.innerHTML=`<h3>Clientes</h3>
    ${propuestoA.length?`<div class="xlist">${propuestoA.map(d=>{const p=d.propuestos.find(x=>x.id===l.id);return`<div class="xitem"><span class="t" data-xcliabrir="${esc(d.id)}">${esc(d.nombre||"Cliente")}<small>Propuesto el ${esc(fdate(p.fecha))}</small></span><span class="tag ${p.estado==="interesa"?"good":p.estado==="no"?"":"acc"}">${esc((PROP.find(x=>x[0]===p.estado)||[,"Propuesto"])[1])}</span></div>`}).join("")}</div>`:""}
    ${ds.filter(d=>!propuestoA.includes(d)).length?`<div class="muted" style="font-size:12.5px">Encaja con lo que buscan:</div><div class="xlist">${ds.filter(d=>!propuestoA.includes(d)).map(d=>`<div class="xitem"><span class="t" data-xcliabrir="${esc(d.id)}">${esc(d.nombre||"Cliente")}<small>${esc([d.marca,d.modelo].filter(Boolean).join(" ")||"")}${d.presupuestoMax?" · hasta "+eur(d.presupuestoMax):""}</small></span><button class="btn sm primary" data-xproponera="${esc(d.id)}">Proponer</button></div>`).join("")}</div>`:""}
    ${activos.length?`<div class="row"><select id="xw-cli" style="flex:1 1 200px;min-width:0"><option value="">Proponer a otro cliente…</option>${activos.map(d=>`<option value="${esc(d.id)}">${esc(d.nombre||"Sin nombre")}</option>`).join("")}</select><button class="btn sm" id="xw-cli-ok">Proponer</button></div>`:`<span class="muted" style="font-size:12.5px">No hay clientes activos.</span>`}`;
  web.after(cl);
  // reseña (coches vendidos)
  if(l.estado==="vendido"){const inv=[...X.resenas.values()].filter(r=>r.loteId===l.id);
    const rs=document.createElement("div");rs.className="dsec";rs.id="xresena";
    rs.innerHTML=`<h3>Reseña del cliente</h3>
      ${inv.map(r=>`<div class="xitem"><span class="t">${esc(r.cliente||"Cliente")}<small>${r.estado==="invitada"?"Enlace creado el "+esc(fdate(r.creada))+", sin responder":r.estado==="recibida"?"Respondida: "+"★".repeat(+(r.respuesta&&r.respuesta.estrellas)||0)+" · pendiente de aprobar":r.estado==="publicada"?"Publicada en la web":"No publicada"}</small></span>${r.estado==="invitada"?`<button class="btn sm" data-xrcopiar="${esc(r.id)}">Copiar enlace</button>`:`<a class="btn sm" href="resenas/" style="text-decoration:none">Ver</a>`}</div>`).join("")}
      ${X.resLink&&X.resLink.lote===l.id?`<div class="xlink"><input readonly value="${esc(X.resLink.url)}" id="xr-url"><button class="btn sm primary" data-xrcopiar="${esc(X.resLink.id)}">Copiar enlace</button></div><div class="muted" style="font-size:12px">Envíaselo al cliente por WhatsApp o correo. Cuando responda, llega un aviso y la apruebas en Menú → Reseñas.</div>`:""}
      <div class="row"><input id="xr-nombre" placeholder="Nombre del cliente" value="${esc(l.facturaVenta&&l.facturaVenta.cliente||"")}" style="flex:1 1 180px;min-width:0"><button class="btn sm primary" id="xr-crear">Crear enlace de reseña</button></div>`;
    cl.after(rs)}
}
/* Datos del coche editables (coches añadidos a mano y coches nuestros): todo lo que sale en la web.
   Se guardan con el mecanismo de la app (data-e, marcados como corregidos a mano para que BCA no los pise). */
const ETIQ_DGT=["0","ECO","C","B","Sin etiqueta"];
/* Ubicaciones para la venta: lista compartida en ajustes «config/ubicaciones» ({lista:[…]}).
   Se elige en un desplegable; «＋ Añadir ubicación nueva…» la añade a la lista para todos. */
const UBIC_INICIALES=["Huelva","Murcia"];
X.ubics=UBIC_INICIALES.slice();X.ubicNueva=false;
const listaUbics=l=>{const cur=String(l&&l.ubicacionVenta||"").trim();const u=[...X.ubics];if(cur&&!u.includes(cur))u.push(cur);return u.sort((a,b)=>a.localeCompare(b,"es"))};
(async()=>{const db=window.claude?await window.claude.use("db").catch(()=>null):null;if(!db)return;
  let creada=false;
  db.doc("config/ubicaciones").onSnapshot(sn=>{const d=sn&&sn.exists&&sn.data&&sn.data();
    if(d&&Array.isArray(d.lista)){X.ubics=d.lista.filter(x=>typeof x==="string"&&x.trim());if(S.open&&!enfoque())renderDrawer()}
    else if(!creada&&sn&&!sn.exists){creada=true;db.doc("config/ubicaciones").set({lista:UBIC_INICIALES.slice()}).catch(()=>{})}},()=>{});
})();
async function guardarUbics(lista){X.ubics=[...new Set(lista.map(x=>x.trim()).filter(Boolean))];
  try{await guardar("config/ubicaciones",{lista:X.ubics},false)}catch(e){toast("No se ha podido guardar la lista: "+(e.message||e))}}
function seccionDatos(l){const v=k=>esc(l[k]??"");const sel=(k,ops,ph="—")=>`<select data-e="${k}" data-kind="text"><option value="">${ph}</option>${ops.map(o=>`<option ${l[k]===o?"selected":""}>${esc(o)}</option>`).join("")}</select>`;
  const manual=!l.subasta&&!l.url;
  return`<h3>${manual?"Datos del coche":"Datos del coche para la web"}</h3>
  <div class="muted" style="font-size:12px">${manual?"Rellena los datos del coche: son los que salen en la ficha de la web.":"Corrige aquí lo que salga mal en la web (lo que cambies queda marcado como corregido a mano y la recogida de BCA no lo pisa)."} Los cambios se ven en la web al publicar o actualizar.</div>
  <div class="form">
    <label>Marca<input data-e="marca" data-kind="text" value="${/^nuevo coche$/i.test(String(l.marca||"").trim())?"":v("marca")}" placeholder="SEAT"></label>
    <label>Modelo<input data-e="modelo" data-kind="text" value="${v("modelo")}" placeholder="Altea XL"></label>
    <label class="wide">Versión<input data-e="derivado" data-kind="text" value="${v("derivado")}" placeholder="2.0 TDI 140 CV DSG6 Style"></label>
    <label>Año<input type="number" data-e="anio" min="1950" max="2100" value="${v("anio")}"></label>
    <label>Kilómetros<input type="number" data-e="km" step="1000" value="${v("km")}"></label>
    <label>Combustible${sel("combustible",COMBUS)}</label>
    <label>Cambio${sel("cambio",["Manual","Automático"])}</label>
    <label>Potencia (CV)<input type="number" data-e="cv" value="${v("cv")}"></label>
    <label>Motor (litros)<input type="number" data-e="motor" step="0.1" value="${v("motor")}"></label>
    <label>Tipo de vehículo${sel("tipo",TIPOS)}</label>
    <label>Plazas<input type="number" data-e="plazas" min="1" max="9" value="${v("plazas")}"></label>
    <label>Color<input data-e="color" data-kind="text" value="${v("color")}"></label>
    <label>Etiqueta DGT${sel("etiquetaDGT",ETIQ_DGT,"Sin dato")}</label>
    ${isOwned(l)||manual?`<label class="wide">Ubicación para la venta <span class="muted" style="font-weight:400">(dónde se puede ver el coche; no es la de la subasta)</span>
      <select id="xd-ubic"><option value="">Sin ubicación</option>${listaUbics(l).map(u=>`<option ${l.ubicacionVenta===u?"selected":""}>${esc(u)}</option>`).join("")}<option value="__nueva">＋ Añadir ubicación nueva…</option></select></label>
      ${X.ubicNueva?`<div class="wide row" style="grid-column:1/-1"><input id="xd-ubic-txt" placeholder="Ej.: Sevilla" style="flex:1 1 200px;min-width:0" maxlength="60"><button type="button" class="btn sm primary" id="xd-ubic-add">Añadir y usar</button><button type="button" class="btn sm" id="xd-ubic-no">Cancelar</button></div>`:""}`:""}
    ${manual?`<label>Matrícula <span class="muted" style="font-weight:400">(no sale en la web)</span><input data-e="matricula" data-kind="text" value="${v("matricula")}"></label>
    <label>Fecha de matriculación<input type="date" data-e="fechaMatric" data-kind="text" value="${esc(String(l.fechaMatric||"").slice(0,10))}"></label>
    <label class="wide">Bastidor <span class="muted" style="font-weight:400">(no sale en la web)</span><input data-e="vin" data-kind="text" value="${v("vin")}"></label>`:""}
    <label class="wide">Equipamiento<textarea data-e="equipamiento" data-kind="text" rows="3" placeholder="Separado por comas: ABS, Bluetooth, Climatizador…">${v("equipamiento")}</textarea></label>
  </div>`}
function estadoWeb(l){const f=d=>d?new Date(d).toLocaleString("es-ES",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}):"";
  if(!publicada(l))return`<div class="xpub off"><span>●</span><span><b>No está en la web.</b> ${isOwned(l)?"Saldrá como «En stock».":"Saldrá como «Por encargo» hasta que cierre la subasta, sin ningún dato de la subasta."}</span></div>`;
  if(l.estado==="descartado")return`<div class="xpub off"><span>●</span><span><b>Descartado:</b> ya no sale en la web.</span></div>`;
  if(l.estado==="vendido")return`<div class="xpub ok"><span>●</span><span><b>Vendido:</b> sigue en la web con la etiqueta VENDIDO y sin precio. Si no quieres que salga, pulsa «Retirar de la web».</span></div>`;
  if(!isOwned(l)&&cerrado(l))return`<div class="xpub off"><span>●</span><span><b>Subasta cerrada:</b> ya no sale en la web.</span></div>`;
  const c=cambiosWeb(l);
  return c.length?`<div class="xpub warn"><span>●</span><span><b>Hay cambios sin publicar</b> (${esc(c.join(", "))}). La web sigue mostrando la versión del ${esc(f(l.web.publicadoEn))}.</span></div>`
    :`<div class="xpub ok"><span>●</span><span><b>Publicado en la web</b> · actualizado el ${esc(f(l.web.publicadoEn))}.</span></div>`}
async function codigoNuevo(){const a=new Uint8Array(12);crypto.getRandomValues(a);return[...a].map(b=>b.toString(36).padStart(2,"0")).join("").slice(0,20)}
const urlResena=c=>"https://huelsanautomocion.com/opinion/?c="+c;
async function copiar(txt){try{await navigator.clipboard.writeText(txt);toast("Enlace copiado")}catch(e){prompt("Copia el enlace",txt)}}
window.HUELSAN_RESENA_NUEVA=async(cliente,coche,loteId)=>{const c=await codigoNuevo();const r={id:c,cliente:cliente||"",coche:coche||"",loteId:loteId||null,creada:ahora(),estado:"invitada",avisado:true,creadaPor:X.user};
  await guardar("resenas/"+c,r,false);X.resenas.set(c,r);return{...r,url:urlResena(c)}};
document.addEventListener("click",async e=>{const t=e.target;if(!t.closest("#drawer"))return;
  const l=S.open&&S.lots.get(S.open);if(!l)return;
  const fx=t.closest("[data-xprincipal]");if(fx){e.stopPropagation();const n=fx.dataset.xprincipal;const w=(l.fotosWeb||[]).filter(x=>x!==n);await saveLot(l.id,{fotosWeb:[n,...w]});return}
  const fb=t.closest("[data-xfoto]");if(fb){await alternarFoto(l,fb.dataset.xfoto);return}
  if(t.closest("#xw-revisar")){X.revisar=l.id;renderDrawer();const r=$("#xweb .xrev");r&&r.scrollIntoView({block:"nearest",behavior:"smooth"});return}
  if(t.closest("#xw-cancelar")){X.revisar=null;renderDrawer();return}
  if(t.closest("#xw-confirmar")){const act=publicada(l);X.revisar=null;
    const reb=$("#xw-rebaja");
    try{await saveLot(l.id,{publico:true,web:copiaWeb(S.lots.get(l.id)||l,reb?reb.checked:true)});toast(act?"Cambios publicados en la web":"Coche publicado en la web")}catch(err){toast("No se ha podido publicar: "+(err.message||err))}
    renderDrawer();return}
  if(t.closest("#xw-sinrebaja")){if(!publicada(l))return;await saveLot(l.id,{web:{...l.web,precioAnterior:null}});toast("Ya no sale el precio tachado");renderDrawer();return}
  const rt=t.closest("#xw-retirar");if(rt){if(rt.dataset.ok!=="1"){rt.dataset.ok="1";rt.textContent="¿Seguro? Pulsa otra vez";setTimeout(()=>{if(rt.isConnected){rt.dataset.ok="";rt.textContent="Retirar de la web"}},3000);return}
    await saveLot(l.id,{publico:false});toast("Retirado de la web");renderDrawer();return}
  if(t.closest("#xw-quitartodas")){if(!confirm("¿Quitar todas las fotos de la web de este coche?"))return;await saveLot(l.id,{fotosWeb:[]});return}
  if(t.closest("#xw-anuncio")){await saveLot(l.id,{textoVenta:l.anuncio.descripcion});toast("Texto del anuncio copiado: revísalo");return}
  if(t.closest("#xw-ia")){await redactarIA(l);return}
  const pa=t.closest("[data-xproponera]");if(pa){await proponer(pa.dataset.xproponera,l.id);renderDrawer();return}
  if(t.closest("#xw-cli-ok")){const v=($("#xw-cli")||{}).value;if(!v){toast("Elige un cliente");return}await proponer(v,l.id);renderDrawer();return}
  const ca=t.closest("[data-xcliabrir]");if(ca){S.open=null;renderDrawer();abrirCliente(ca.dataset.xcliabrir);return}
  if(t.closest("#xr-crear")){const nom=($("#xr-nombre")||{}).value||"";try{const r=await window.HUELSAN_RESENA_NUEVA(nom.trim(),titleOf(l)+(l.anio?" "+l.anio:""),l.id);X.resLink={id:r.id,url:r.url,lote:l.id};renderDrawer();copiar(r.url)}catch(err){toast("No se ha podido crear: "+(err.message||err))}return}
  const rc=t.closest("[data-xrcopiar]");if(rc){copiar(urlResena(rc.dataset.xrcopiar));return}
});
document.addEventListener("change",async e=>{const t=e.target;if(t.id!=="xd-ubic"||!S.open)return;const l=S.lots.get(S.open);if(!l)return;
  if(t.value==="__nueva"){X.ubicNueva=true;renderDrawer();const i=$("#xd-ubic-txt");i&&i.focus({preventScroll:true});return}
  X.ubicNueva=false;await saveLot(l.id,{ubicacionVenta:t.value||null,manual:{...(l.manual||{}),ubicacionVenta:true}})});
async function anadirUbic(){const i=$("#xd-ubic-txt"),l=S.open&&S.lots.get(S.open);if(!i||!l)return;const v=i.value.trim().replace(/\s+/g," ");if(!v){i.focus();return}
  const ya=X.ubics.find(x=>x.toLowerCase()===v.toLowerCase());if(!ya)await guardarUbics([...X.ubics,v]);
  X.ubicNueva=false;await saveLot(l.id,{ubicacionVenta:ya||v,manual:{...(l.manual||{}),ubicacionVenta:true}});toast(ya?`«${ya}» ya estaba en la lista`:`Ubicación «${v}» añadida`)}
document.addEventListener("click",e=>{if(e.target.closest("#xd-ubic-add")){anadirUbic();return}if(e.target.closest("#xd-ubic-no")){X.ubicNueva=false;renderDrawer()}});
document.addEventListener("keydown",e=>{if(e.target.id==="xd-ubic-txt"){if(e.key==="Enter"){e.preventDefault();anadirUbic()}else if(e.key==="Escape"){e.stopPropagation();X.ubicNueva=false;renderDrawer()}}},true);
document.addEventListener("change",async e=>{const t=e.target;if(t.id!=="xw-subir"||!S.open)return;const l=S.lots.get(S.open);const fs=[...t.files];t.value="";if(!fs.length)return;
  X.fotoMsg=`Subiendo ${fs.length} foto${fs.length>1?"s":""}…`;renderDrawer();const ids=[];
  try{for(const f of fs){ids.push((await HUELSAN.subir("fotos",await reducir(f,3000))).id)}
    await saveLot(l.id,{fotos:[...(l.fotos||[]),...ids]});X.fotoMsg=`${ids.length} foto${ids.length>1?"s":""} subida${ids.length>1?"s":""}. Tócalas para ponerlas en la web.`}
  catch(err){X.fotoMsg="No se han podido subir: "+(err.message||err)}renderDrawer()});

/* fotos: poner / quitar con un toque */
function extPedir(tipo,extra){return new Promise((res,rej)=>{if(!document.documentElement.dataset.huelsanExt){rej(new Error("Para traer fotos de BCA instala la extensión de Huelsan en este navegador (Chrome o Edge)."));return}
  const id=Math.random().toString(36).slice(2);const fin=()=>{window.removeEventListener("message",h);clearTimeout(tm)};
  const h=e=>{if(e.source===window&&e.data&&e.data.respuesta&&e.data.id===id){fin();e.data.ok?res(e.data):rej(new Error(e.data.msg||"Error"))}};
  const tm=setTimeout(()=>{fin();rej(new Error("La extensión no responde"))},30000);
  window.addEventListener("message",h);window.postMessage({huelsanExt:tipo,id,...extra},location.origin)})}
function b64Blob(b64,tipo){const s=atob(b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new Blob([u],{type:tipo||"image/jpeg"})}
async function blobDe(l,clave){
  if(clave.startsWith("bca:")){const r=await extPedir("foto-bca",{docId:clave.slice(4),ancho:1920});return b64Blob(r.base64,r.tipo)}
  if(clave.startsWith("int:")){const id=clave.slice(4),bid=(l.fotosBcaMap||{})[id];
    if(bid&&document.documentElement.dataset.huelsanExt){try{const r=await extPedir("foto-bca",{docId:bid,ancho:1920});return b64Blob(r.base64,r.tipo)}catch(e){}}
    const r=await fetch(BLOB+id);if(!r.ok)throw new Error("No se pudo leer la foto");return await r.blob()}
  throw new Error("Foto desconocida")}
async function reducir(blob,max){const bm=await createImageBitmap(blob);const k=Math.min(1,max/Math.max(bm.width,bm.height));
  const c=document.createElement("canvas");c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);const x=c.getContext("2d");x.imageSmoothingQuality="high";x.drawImage(bm,0,0,c.width,c.height);
  return await new Promise(r=>c.toBlob(r,"image/jpeg",.92))}
async function alternarFoto(l,clave){
  const web=[...(l.fotosWeb||[])],org={...(l.fotosWebOrigen||{})};
  if(clave.startsWith("web:")){const n=clave.slice(4);await saveLot(l.id,{fotosWeb:web.filter(x=>x!==n)});return}
  const ya=web.find(n=>org[n]===clave);if(ya){await saveLot(l.id,{fotosWeb:web.filter(x=>x!==ya)});return}
  const key=l.id+"|"+clave;if(X.fotoOcupada.has(key))return;X.fotoOcupada.add(key);X.fotoMsg="";renderDrawer();
  try{const blob=await blobDe(l,clave);const{blob:out,tapada}=await taparMatricula(blob);
    const r=await HUELSAN.subir("fotos-web",out);const cur=S.lots.get(l.id)||l;const w=[...(cur.fotosWeb||[]),r.id];
    await saveLot(l.id,{fotosWeb:w,fotosWebOrigen:{...(cur.fotosWebOrigen||{}),[r.id]:clave},fotosWebMat:{...(cur.fotosWebMat||{}),[r.id]:tapada}});
    if(!tapada)X.fotoMsg="Foto añadida, pero no he encontrado la matrícula: comprueba que no se lee (si se lee, quítala y retócala en el Estudio).";
    if(publicada(cur))X.fotoMsg=(X.fotoMsg?X.fotoMsg+" ":"")+"Pulsa «Revisar y actualizar cambios» para que se vea en la web.";}
  catch(err){X.fotoMsg="No se ha podido añadir la foto: "+(err.message||err)}
  finally{X.fotoOcupada.delete(key);renderDrawer()}}
/* Tapado automático de matrícula: busca la franja azul de la placa europea y difumina la placa que va a su derecha.
   Es una ayuda: si no la encuentra, la foto se sube igual y se avisa para revisarla. */
async function taparMatricula(blob){
  const bm=await createImageBitmap(blob);const k=Math.min(1,2400/Math.max(bm.width,bm.height));
  const W=Math.round(bm.width*k),Hh=Math.round(bm.height*k);const c=document.createElement("canvas");c.width=W;c.height=Hh;const x=c.getContext("2d");x.imageSmoothingQuality="high";x.drawImage(bm,0,0,W,Hh);
  const caja=detectarPlaca(c);
  if(caja){const{x0,y0,w,h}=caja;const p=Math.round(h*.25);const rx=Math.max(0,x0-p),ry=Math.max(0,y0-p),rw=Math.min(W-rx,w+2*p),rh=Math.min(Hh-ry,h+2*p);
    // pixelado fuerte + desenfoque: ilegible y discreto
    const t=document.createElement("canvas");const n=Math.max(4,Math.round(rw/22));t.width=n;t.height=Math.max(2,Math.round(n*rh/rw));const tx=t.getContext("2d");tx.drawImage(c,rx,ry,rw,rh,0,0,t.width,t.height);
    x.save();x.imageSmoothingEnabled=true;x.filter="blur("+Math.max(4,Math.round(h/6))+"px)";x.drawImage(t,0,0,t.width,t.height,rx,ry,rw,rh);x.restore()}
  const out=await new Promise(r=>c.toBlob(r,"image/jpeg",.92));return{blob:out,tapada:!!caja}}
function detectarPlaca(c){
  const W0=c.width,H0=c.height,s=Math.min(1,720/W0),W=Math.round(W0*s),H=Math.round(H0*s);
  const t=document.createElement("canvas");t.width=W;t.height=H;const tx=t.getContext("2d",{willReadFrequently:true});tx.drawImage(c,0,0,W,H);
  const d=tx.getImageData(0,0,W,H).data;const azul=new Uint8Array(W*H);
  for(let i=0,p=0;i<d.length;i+=4,p++){const r=d[i],g=d[i+1],b=d[i+2];if(b>90&&b-r>55&&b-g>25&&r<110)azul[p]=1}
  const vis=new Uint8Array(W*H);let mejor=null;
  for(let p=0;p<W*H;p++){if(!azul[p]||vis[p])continue;
    let x0=1e9,x1=-1,y0=1e9,y1=-1,n=0;const pila=[p];vis[p]=1;
    while(pila.length){const q=pila.pop();const qx=q%W,qy=(q/W)|0;n++;if(qx<x0)x0=qx;if(qx>x1)x1=qx;if(qy<y0)y0=qy;if(qy>y1)y1=qy;
      for(const r of[q-1,q+1,q-W,q+W]){if(r<0||r>=W*H||vis[r]||!azul[r])continue;if((r===q-1||r===q+1)&&((r/W)|0)!==qy)continue;vis[r]=1;pila.push(r)}}
    const w=x1-x0+1,h=y1-y0+1;if(h<6||w<2||n<10)continue;const ratio=h/w;if(ratio<1.3||ratio>4.5)continue;if(n/(w*h)<.45)continue;
    // a la derecha debe haber una zona clara (la placa) de unas 4-5 alturas
    const pw=Math.round(h*4.4),px0=x1+1,px1=Math.min(W-1,x1+pw);if(px1-px0<h*2.5)continue;
    let claros=0,tot=0;for(let yy=y0+Math.round(h*.15);yy<=y1-Math.round(h*.15);yy+=1)for(let xx=px0;xx<=px1;xx+=2){const i=(yy*W+xx)*4;const r=d[i],g=d[i+1],b=d[i+2];const mx=Math.max(r,g,b),mn=Math.min(r,g,b);tot++;if(mx>150&&mx-mn<45)claros++}
    const frac=claros/tot;if(frac<.45)continue;
    const punt=frac*n;if(!mejor||punt>mejor.punt)mejor={punt,x0,y0,w:pw+w,h}}
  if(!mejor)return null;const k=1/s;return{x0:Math.round(mejor.x0*k),y0:Math.round(mejor.y0*k),w:Math.round(mejor.w*k),h:Math.round(mejor.h*k)}}
window.HUELSAN_DETECTAR_PLACA=detectarPlaca;

/* texto de venta con IA (misma función de estimaciones: Gemini en Supabase) */
async function redactarIA(l){if(!S.sample||X.iaOcupada)return;X.iaOcupada=true;renderDrawer();
  const datos={marca:l.marca,modelo:l.modelo,version:l.derivado,anio:l.anio,km:l.km,combustible:l.combustible,cv:l.cv,cambio:l.cambio||(esAuto(l)?"Automático":null),color:l.color,plazas:l.plazas,duenos:l.duenos,libroMantenimiento:l.libro,equipamiento:String(l.equipamiento||"").slice(0,800),notasInternas:String(l.notas||"").slice(0,400),garantia:"12 meses"};
  const prompt=`Eres el vendedor de Huelsan Automoción, compraventa de coches de ocasión. Escribe el ANUNCIO de este coche para nuestra web, en español de España, en el estilo de los anuncios de hoy: claro, escaneable, con emojis y frases muy cortas. Texto plano (sin asteriscos, sin markdown, sin #), con líneas en blanco entre bloques.

ESTRUCTURA (omite cualquier bloque para el que no haya datos; no rellenes con generalidades):
1) TÍTULO en mayúsculas, empieza con 🚘: MARCA MODELO VERSIÓN – AÑO – y 1-2 reclamos reales (p. ej. AUTOMÁTICO – TECHO SOLAR – ITV EN VIGOR – MANTENIMIENTO AL DÍA).
2) LÍNEA DE DATOS con barras, solo los datos que existan: 📍 270.000 km | ⛽ Diésel | ⚙️ Automático DSG6 | 🐎 140 CV | 🎨 Negro | 💺 5 plazas. Kilómetros con punto de millares.
3) UNA frase de presentación (máx. 25 palabras): para quién es el coche y su mejor virtud.
4) 🔧 MANTENIMIENTO (solo si las notas o datos mencionan trabajos, ITV, revisiones, neumáticos o batería): lista corta, una línea por elemento.
5) ✅ PUNTOS DESTACADOS o 🚘 EQUIPAMIENTO: lista de 5-8 elementos, cada uno de 2-6 palabras, empezando por ✅. Lo más útil primero (cambio, climatizador, navegador, sensores, ISOFIX, maletero, consumo…). Sin repetir lo ya dicho.
6) 📝 DETALLES (solo si las notas mencionan defectos o daños): dilos con honestidad y brevedad, es parte de nuestra transparencia.
7) 🛡️ Garantía de 12 meses incluida.
8) Cierre: 📩 Pide más información, fotos o una visita sin compromiso. · ¡Mejor verlo y probarlo!

REGLAS: máximo 1.400 caracteres en total. No inventes nada que no esté en los datos. No pongas precio, matrícula, bastidor, subastas, BCA, márgenes ni lo que costó comprarlo; ignora esos temas si aparecen en las notas. No uses teléfonos ni correos. Evita frases hechas vacías («coche único», «oportunidad», «sin duda»); mejor un dato concreto.

Ejemplo del estilo (otro coche; no copies sus datos):
🚘 SEAT ALTEA XL 2.0 TDI 140 CV DSG6 – 2007 – ITV HASTA 2027

📍 270.000 km | ⛽ Diésel | ⚙️ Automático DSG6 | 🐎 140 CV

Amplio, cómodo y práctico: ideal para familias y viajes largos.

🔧 MANTENIMIENTO RECIÉN HECHO
✅ Distribución y bomba de agua nuevas
✅ Aceite y filtros nuevos
✅ Mantenimiento de la caja DSG
✅ Revisión completa en mayo de 2026

✅ PUNTOS DESTACADOS
✅ ISOFIX en las dos plazas traseras
✅ Maletero muy amplio
✅ Consumo real 5,5-6,5 l/100 km

📝 DETALLES
Techo interior despegado (tapizarlo, unos 150 €).

🛡️ Garantía de 12 meses incluida.
📩 Pide más información, fotos o una visita sin compromiso. ¡Mejor verlo y probarlo!

Datos del coche: ${JSON.stringify(datos)}. Responde solo con JSON: {"texto":"..."} (los saltos de línea dentro del texto como \\n).`;
  try{const r=await S.sample.json(prompt,{modelTier:"default"});const tx=r&&(r.texto||r.text);if(!tx)throw new Error("Respuesta vacía");
    await saveLot(l.id,{textoVenta:String(tx).replace(/\*\*/g,"").replace(/\n{3,}/g,"\n\n").trim().slice(0,2500)});toast("Texto redactado: revísalo antes de publicarlo")}
  catch(err){toast("No se ha podido redactar: "+(err.message||err))}
  finally{X.iaOcupada=false;renderDrawer()}}

/* ---------- calendario de Google (17/11/2026) ----------
   Paso intermedio tras «★ Interesante»: solo los coches interesantes (o «Pujar») de una subasta abierta tienen el botón
   «📅 Calendario», en la lista y en la ficha. Crea un evento en el calendario de la cuenta de Huelsan con aviso 30 min antes
   (función de Supabase «calendario»; ver supabase/functions/calendario). Un coche = un evento: volver a pulsar lo actualiza.
   Se guarda en el lote: calendario {eventoId, enlace, inicio, creado, actualizado}. */
X.calOcupado=new Set();
// "enlace": abre Google Calendar con el evento ya rellenado y se pulsa «Guardar» (sin configurar nada).
// "api": crea el evento solo, con aviso a los 30 min, a través de la función «calendario» (necesita la cuenta de Google conectada en Supabase).
const CAL_MODO="enlace";
const calFechaGoogle=iso=>new Date(iso).toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"");
function calEnlace(ev){return"https://calendar.google.com/calendar/render?"+["action=TEMPLATE","text="+encodeURIComponent(ev.titulo),
  "dates="+calFechaGoogle(ev.inicio)+"/"+calFechaGoogle(ev.fin),"details="+encodeURIComponent(ev.descripcion.slice(0,1500)),
  ev.lugar?"location="+encodeURIComponent(ev.lugar):"","ctz=Europe%2FMadrid"].filter(Boolean).join("&")}
const calPuede=l=>!isOwned(l)&&["interesante","pujar"].includes(l.estado)&&!isPast(l);
// Cuándo hay que estar atento: en las presenciales, la hora de inicio; en las online, el cierre del lote (que es cuando se puja).
// Para avisar siempre al abrirse una online, cambiar «cierreOf(l)» por «s.inicio||cierreOf(l)».
function calFecha(l){const s=l.subasta||{};const iso=lotOnline(l)?cierreOf(l):(s.inicio||cierreOf(l));const d=iso?new Date(iso):null;return d&&!isNaN(d)?d:null}
function calEvento(l){
  const ini=calFecha(l);if(!ini)return{error:"Este lote no tiene fecha de subasta"};
  if(+ini<=Date.now())return{error:"La subasta ya ha empezado o terminado"};
  const s=l.subasta||{},on=lotOnline(l),url=l.url||urlPortal(l)||"";
  const coche=titleOf(l)+(l.anio?" "+l.anio:""),pm=typeof pujaMaxEst==="function"?pujaMaxEst(l):null;
  const cli=demandsFor(l).map(d=>d.nombre).filter(Boolean);
  const desc=[
    url?"Enlace a la subasta: "+url:"",
    "Subasta: "+(s.nombre||"—")+" ("+(on?"online, cierra el lote":"presencial")+(s.ubicacion?" · "+s.ubicacion:"")+")",
    l.lote?"Lote: "+l.lote:"",
    "Coche: "+coche,
    l.matricula?"Matrícula: "+l.matricula:"",
    l.pujaMax?"Puja máxima fijada: "+eur(l.pujaMax):(pm?"Puja máx. sugerida: "+eur(pm):""),
    cli.length?"Clientes que buscan algo así: "+cli.join(", "):"",
    "",
    "☐ Si se adjudica: proponérselo a algún cliente (ficha del coche → Proponer a clientes)."].filter((x,i,a)=>x!==""||(i>0&&a[i-1]!=="")).join("\n");
  return{titulo:"Subasta"+(l.lote?" · lote "+l.lote:"")+" · "+titleOf(l)+(l.matricula?" · "+l.matricula:""),
    descripcion:desc,lugar:on?"":(s.ubicacion||""),inicio:ini.toISOString(),fin:new Date(+ini+30*60000).toISOString()}}
const errCal=e=>({sin_credenciales:"Falta conectar la cuenta de Google en Supabase (secretos GOOGLE_*).",google_auth:"Google ha rechazado el acceso: hay que volver a autorizar la cuenta de calendario.",
  session_expired:"La sesión ha caducado. Vuelve a entrar.",network:"Sin conexión."}[e&&e.code]||("No se ha podido usar el calendario: "+((e&&e.message)||e)));
async function calEnviar(id,accion){
  const l=S.lots.get(id);if(!l||X.calOcupado.has(id))return;
  if(CAL_MODO==="enlace"){
    if(accion==="quitar"){saveLot(id,{calendario:null});toast("Olvidado. Si lo guardaste en Google Calendar, bórralo allí");return}
    const ev=calEvento(l);if(ev.error){toast(ev.error);return}
    window.open(calEnlace(ev),"_blank","noopener");   // antes de cualquier espera, para que el navegador no lo bloquee
    saveLot(id,{calendario:{modo:"enlace",inicio:ev.inicio,creado:(l.calendario&&l.calendario.creado)||ahora(),actualizado:ahora()}});
    toast("Se ha abierto Google Calendar: pulsa «Guardar» allí");return}
  if(!window.HUELSAN||!HUELSAN.funcion){toast("Esta versión de la app no puede usar el calendario");return}
  let cuerpo;
  if(accion==="quitar"){if(!l.calendario)return;cuerpo={accion:"quitar",eventoId:l.calendario.eventoId}}
  else{const ev=calEvento(l);if(ev.error){toast(ev.error);return}cuerpo={accion:"crear",loteId:l.id,...ev}}
  X.calOcupado.add(id);render();renderDrawer();
  try{const r=await HUELSAN.funcion("calendario",cuerpo);
    if(accion==="quitar"){await saveLot(id,{calendario:null});toast("Quitado del calendario")}
    else{const ya=!!l.calendario;await saveLot(id,{calendario:{eventoId:r.eventoId,enlace:r.enlace||"",inicio:cuerpo.inicio,creado:(l.calendario&&l.calendario.creado)||ahora(),actualizado:ahora()}});
      toast(ya?"Evento actualizado en el calendario":"Añadido al calendario con aviso 30 min antes")}}
  catch(err){toast(errCal(err))}
  finally{X.calOcupado.delete(id);render();renderDrawer()}}
// botón en cada fila de la lista (Subastas e Interesantes)
const origLotRow=window.lotRow;
window.lotRow=function(l){let h=origLotRow.apply(this,arguments);
  if(!calPuede(l))return h;
  const on=!!l.calendario,oc=X.calOcupado.has(l.id);
  const btn=`<span class="qk"><button type="button" class="qbtn ${on?"on":""}" data-xcal="${esc(l.id)}" ${oc?"disabled":""} title="${CAL_MODO==="enlace"?(on?"Ya abriste el evento en Google Calendar: pulsa para abrirlo otra vez":"Abrir Google Calendar con el evento ya rellenado"):(on?"Ya está en el calendario: pulsa para actualizar el evento":"Crear evento en el calendario de Google con aviso 30 min antes")}">${oc?"…":on?(CAL_MODO==="enlace"?"📅 Abierto ✓":"📅 En calendario ✓"):"📅 Calendario"}</button></span>`;
  return h.includes('<span class="price">')?h.replace('<span class="price">',btn+'<span class="price">'):h}
function panelCalendario(l){
  if(isOwned(l)||!["interesante","pujar"].includes(l.estado))return null;
  const d=document.createElement("div");d.className="dsec";d.id="xcal";const c=l.calendario,oc=X.calOcupado.has(l.id);
  d.innerHTML=`<h3>Calendario de Google</h3>`+(isPast(l)&&!c?`<div class="muted" style="font-size:12.5px">La subasta ya ha terminado.</div>`:
    c&&c.modo==="enlace"?`<div class="muted" style="font-size:12.5px">Abriste el evento en Google Calendar el <b>${esc(fechaHora(c.actualizado||c.creado))}</b> (subasta: ${esc(fechaHora(c.inicio))}). La app no sabe si pulsaste «Guardar».</div>
      <div class="row"><button class="btn sm" data-xcal="${esc(l.id)}">Abrir de nuevo</button><button class="btn sm ghost" data-xcal="${esc(l.id)}" data-xaccion="quitar">Olvidar</button></div>`
    :c?`<div class="muted" style="font-size:12.5px">En el calendario: <b>${esc(fechaHora(c.inicio))}</b>, con aviso 30 min antes.${c.enlace?` <a href="${esc(c.enlace)}" target="_blank" rel="noopener">Abrir el evento ↗</a>`:""}</div>
      <div class="row"><button class="btn sm" data-xcal="${esc(l.id)}" ${oc?"disabled":""}>${oc?"Un momento…":"Actualizar evento"}</button><button class="btn sm ghost" data-xcal="${esc(l.id)}" data-xaccion="quitar" ${oc?"disabled":""}>Quitar del calendario</button></div>`
    :`<div class="muted" style="font-size:12.5px">${CAL_MODO==="enlace"?"Abre Google Calendar con el evento ya preparado (enlace a la subasta, lote, modelo, matrícula y recordatorio de proponérselo a un cliente si se adjudica). Solo hay que pulsar «Guardar». El aviso es el que tenga el calendario elegido.":"Crea un evento con el enlace de la subasta, lote, modelo y matrícula, y aviso 30 min antes. La descripción recuerda proponérselo a un cliente si se adjudica."}</div>
      <div class="row"><button class="btn sm primary" data-xcal="${esc(l.id)}" ${oc?"disabled":""}>${oc?"Un momento…":CAL_MODO==="enlace"?"📅 Añadir a Google Calendar":"📅 Añadir al calendario"}</button></div>`);
  return d}
// en fase de captura para que el clic no abra además la ficha del coche
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-xcal]");if(!b)return;
  e.stopPropagation();e.preventDefault();calEnviar(b.dataset.xcal,b.dataset.xaccion||"crear")},true);
})();
