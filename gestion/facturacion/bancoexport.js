/* Huelsan Automoción · Banco para la gestoría.
   A partir de los movimientos que se subieron en la pestaña «Banco» genera, para un periodo (año, trimestre o mes):
   · el listado conciliado (Excel y PDF): cada movimiento con la factura a la que está enlazado, su estado y el comentario para la gestoría;
   · el extracto en Norma 43 (AEB 43, .n43) y en PDF.
   Lo usa «Para la gestoría» (facturacion.js) y se puede probar sin pantalla con HuelsanBancoExport._t. */
(function(){
"use strict";
const MB=()=>window.HuelsanBanco||{};
const nz=s=>String(s??"");
const lat=s=>nz(s).replace(/[–—−]/g,"-").replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/…/g,"...").replace(/[^ -ÿ€]/g,"?");
const num2=n=>{if(n==null||n===""||isNaN(+n))return"";const v=Math.round(+n*100)/100,[e,d]=Math.abs(v).toFixed(2).split(".");return(v<0?"-":"")+e.replace(/\B(?=(\d{3})+(?!\d))/g,".")+","+d};
const fechaES=iso=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(nz(iso));return m?`${m[3]}/${m[2]}/${m[1]}`:nz(iso)};

/* ---------- movimientos del periodo ---------- */
function movimientosPeriodo(anio,tq,excluir){
  const ex=excluir||new Set();
  return(MB().movimientos?MB().movimientos():[]).filter(m=>enPeriodo(m.fecha,anio,tq)&&!ex.has(m.id))
    .sort((a,b)=>nz(a.cuenta).localeCompare(nz(b.cuenta))||nz(a.fecha).localeCompare(nz(b.fecha))||nz(a.importado).localeCompare(nz(b.importado))||nz(a.id).localeCompare(nz(b.id)));
}
const enlacesDe=m=>MB().enls?MB().enls(m):(m.enlaces||(m.enlace?[m.enlace]:[]));
function describir(e){
  if(e.tipo==="gasto"){const g=S.gastos.get(e.id);if(!g)return{txt:"Gasto borrado",num:""};
    return{txt:`${+g.total<0?"Abono recibido":"Factura recibida"} ${g.numFactura||"s/n"} · ${g.proveedor||"Proveedor"} · ${fechaES(g.fecha)} · ${nz(num2(g.total))} €`,num:g.numFactura||"s/n"}}
  if(e.tipo==="factura"){const f=S.facturas.get(e.id);if(!f)return{txt:"Factura borrada",num:""};
    return{txt:`Factura emitida ${f.codigo||""} · ${(f.cliente||{}).nombre||""} · ${fechaES(f.fechaExpedicion)} · ${nz(num2((f.totales||{}).total))} €`,num:f.codigo||""}}
  return{txt:`No necesita factura: ${e.motivo||""}`,num:""};
}
function estadoDe(m){const l=enlacesDe(m);if(!l.length)return"Pendiente de factura";return l.every(e=>e.tipo==="ignorar")?"Sin factura (justificado)":"Conciliado"}

/* ---------- listado conciliado (Excel y PDF) ---------- */
const COLS_LIST=["Fecha","Concepto","Cargo","Abono","Saldo","Cuenta","Estado","Factura enlazada","Nº factura","Comentario para la gestoría"];
function filasListado(movs){
  return movs.map(m=>{const l=enlacesDe(m).map(e=>describir(e));
    return[m.fecha,nz(m.concepto),m.importe<0?-m.importe:null,m.importe>0?m.importe:null,m.saldo==null?null:m.saldo,nz(m.cuenta),estadoDe(m),l.map(x=>x.txt).join("\n"),l.map(x=>x.num).filter(Boolean).join(", "),nz(m.comentario)]});
}
function hojaListado(movs,anio,tq,titulo){
  const emp=(S.emisor&&S.emisor.razonSocial)||"Huelsan SL";
  return{nombre:"Listado de banco",titulo:`${titulo||"Listado de movimientos del banco"} · ${nomPeriodo(anio,tq)}`,
    subtitulo:`${emp}${S.emisor&&S.emisor.nif?" · "+S.emisor.nif:""}  ·  ${movs.length} movimientos  ·  Generado el ${fechaES(hoyISO())}`,pie:`${emp} · Banco`,
    columnas:[{t:"Fecha",tipo:"fecha"},{t:"Concepto",tipo:"largo",ancho:44},{t:"Cargo",tipo:"dinero",total:1},{t:"Abono",tipo:"dinero",total:1},{t:"Saldo",tipo:"dinero"},{t:"Cuenta",ancho:26},{t:"Estado",ancho:22},{t:"Factura enlazada",tipo:"largo",ancho:52},{t:"Nº factura",ancho:16},{t:"Comentario para la gestoría",tipo:"largo",ancho:38}],
    filas:filasListado(movs)};
}

/* ---------- facturas sin movimiento en el banco ---------- */
function rangoMovs(movs){const f=movs.map(m=>m.fecha).filter(Boolean).sort();return[f[0],f[f.length-1]]}
function sinMov(movs,anio,tq){
  if(!MB().sinMovimiento||!movs.length)return[];const[d,h]=rangoMovs(movs);const x=MB().sinMovimiento(d,h);const c=MB().comDe;
  const fil=[];
  x.gastos.filter(g=>enPeriodo(g.fecha,anio,tq)).forEach(g=>fil.push([g.fecha,"Recibida",`${g.proveedor||""}${g.numFactura?" · Fra. "+g.numFactura:""}`,+g.total||0,nz(g.formaPago),nz(c("gasto",g.id))]));
  x.facturas.filter(f=>enPeriodo(f.fechaExpedicion,anio,tq)).forEach(f=>fil.push([f.fechaExpedicion,"Emitida",`${f.codigo||""} · ${(f.cliente||{}).nombre||""}`,+(f.totales||{}).total||0,"",nz(c("factura",f.id))]));
  return fil.sort((a,b)=>nz(a[0]).localeCompare(nz(b[0])));
}
function hojaSinMov(filas,anio,tq){
  const emp=(S.emisor&&S.emisor.razonSocial)||"Huelsan SL";
  return{nombre:"Facturas sin movimiento",titulo:`Facturas sin movimiento en el banco · ${nomPeriodo(anio,tq)}`,subtitulo:`${emp}  ·  Facturas cuyo pago o cobro no aparece en los extractos subidos  ·  ${filas.length} facturas`,pie:`${emp} · Banco`,
    columnas:[{t:"Fecha",tipo:"fecha"},{t:"Tipo",ancho:12},{t:"Factura / proveedor o cliente",tipo:"largo",ancho:52},{t:"Importe",tipo:"dinero",total:1},{t:"Forma de pago",ancho:18},{t:"Comentario para la gestoría",tipo:"largo",ancho:44}],filas};
}
function pdfSinMov(filas,anio,tq){
  const emp=(S.emisor&&S.emisor.razonSocial)||"Huelsan SL";
  return pdfTabla({titulo:`Facturas sin movimiento en el banco · ${nomPeriodo(anio,tq)}`,subtitulo:`${emp}  ·  Facturas cuyo pago o cobro no aparece en los extractos subidos  ·  Generado el ${fechaES(hoyISO())}`,pie:`${emp} · Facturas sin movimiento`,
    cols:[{t:"Fecha",w:16},{t:"Tipo",w:16},{t:"Factura / proveedor o cliente",w:70,max:3},{t:"Importe (€)",w:22,a:"r"},{t:"Comentario para la gestoria",w:60,max:4}],
    filas:filas.map(f=>[fechaES(f[0]),f[1],f[2],num2(f[3]),f[5]]),totales:["TOTAL",`${filas.length}`,"",num2(filas.reduce((s,f)=>s+f[3],0)),""]});
}

/* ---------- PDF con tabla ---------- */
function pdfTabla(o){
  if(!window.jspdf)throw new Error("No se ha podido cargar el generador de PDF");
  const doc=new window.jspdf.jsPDF({unit:"mm",format:"a4",orientation:o.vertical?"portrait":"landscape"});
  const W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),M=10,AZ=[31,58,95],GR=[91,100,112];
  const tw=o.cols.reduce((s,c)=>s+c.w,0),cw=o.cols.map(c=>c.w*(W-2*M)/tw);
  const LH=3.7;let y=M,primera=true;
  const cabecera=()=>{
    if(primera){doc.setFont("helvetica","bold");doc.setFontSize(14);doc.setTextColor(...AZ);doc.text(lat(o.titulo),M,y+5);y+=8.5;
      doc.setFont("helvetica","normal");doc.setFontSize(8.5);doc.setTextColor(...GR);doc.splitTextToSize(lat(o.subtitulo||""),W-2*M).slice(0,2).forEach(l=>{doc.text(l,M,y+3);y+=4});y+=2;primera=false}
    doc.setFillColor(...AZ);doc.rect(M,y,W-2*M,7,"F");doc.setFont("helvetica","bold");doc.setFontSize(8);doc.setTextColor(255,255,255);
    let x=M;o.cols.forEach((c,i)=>{c.a==="r"?doc.text(lat(c.t),x+cw[i]-1.5,y+4.7,{align:"right"}):doc.text(lat(c.t),x+1.5,y+4.7);x+=cw[i]});y+=7};
  const pie=()=>{const n=doc.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);doc.setFont("helvetica","normal");doc.setFontSize(7.5);doc.setTextColor(...GR);doc.text(lat(o.pie||"Huelsan Automocion"),M,H-6);doc.text(`Pagina ${i} de ${n}`,W-M,H-6,{align:"right"})}};
  cabecera();doc.setFontSize(7.8);
  o.filas.forEach((f,k)=>{
    doc.setFont("helvetica","normal");doc.setFontSize(7.8);
    const celdas=o.cols.map((c,i)=>c.a==="r"?[lat(f[i])]:doc.splitTextToSize(lat(f[i]),cw[i]-3).slice(0,c.max||4));
    const h=Math.max(...celdas.map(c=>c.length))*LH+2.4;
    if(y+h>H-13){doc.addPage();y=M;cabecera();doc.setFontSize(7.8)}
    if(k%2){doc.setFillColor(241,245,250);doc.rect(M,y,W-2*M,h,"F")}
    doc.setDrawColor(222,227,235);doc.setLineWidth(0.15);doc.line(M,y+h,W-M,y+h);
    doc.setTextColor(27,29,32);let x=M;
    celdas.forEach((ls,i)=>{const c=o.cols[i];ls.forEach((l,j)=>{c.a==="r"?doc.text(l,x+cw[i]-1.5,y+3.4+j*LH,{align:"right"}):doc.text(l,x+1.5,y+3.4+j*LH)});x+=cw[i]});
    y+=h});
  if(o.totales){const h=7;if(y+h>H-13){doc.addPage();y=M;cabecera()}
    doc.setFillColor(220,230,242);doc.rect(M,y,W-2*M,h,"F");doc.setFont("helvetica","bold");doc.setFontSize(8);doc.setTextColor(...AZ);let x=M;
    o.cols.forEach((c,i)=>{const t=o.totales[i];if(t!=null&&t!=="")c.a==="r"?doc.text(lat(t),x+cw[i]-1.5,y+4.7,{align:"right"}):doc.text(lat(t),x+1.5,y+4.7);x+=cw[i]});y+=h}
  if(o.nota){y+=4;doc.setFont("helvetica","normal");doc.setFontSize(8);doc.setTextColor(...GR);doc.splitTextToSize(lat(o.nota),W-2*M).forEach(l=>{if(y>H-13){doc.addPage();y=M}doc.text(l,M,y);y+=3.8})}
  pie();return doc.output("blob");
}
function pdfListado(movs,anio,tq){
  const emp=(S.emisor&&S.emisor.razonSocial)||"Huelsan SL";
  const sum=(k)=>movs.reduce((s,m)=>s+(k==="c"?(m.importe<0?-m.importe:0):(m.importe>0?m.importe:0)),0);
  const filas=movs.map(m=>{const l=enlacesDe(m).map(describir);return[fechaES(m.fecha),nz(m.concepto),m.importe<0?num2(-m.importe):"",m.importe>0?num2(m.importe):"",estadoDe(m),l.map(x=>x.txt).join("\n")+(nz(m.comentario)?"\nComentario: "+m.comentario:"")]});
  return pdfTabla({titulo:`Listado de movimientos del banco · ${nomPeriodo(anio,tq)}`,subtitulo:`${emp}${S.emisor&&S.emisor.nif?" · "+S.emisor.nif:""}  ·  ${movs.length} movimientos  ·  Cada movimiento con su factura enlazada y los comentarios para la gestoria  ·  Generado el ${fechaES(hoyISO())}`,pie:`${emp} · Listado de banco`,
    cols:[{t:"Fecha",w:15},{t:"Concepto",w:62,max:3},{t:"Cargo (€)",w:19,a:"r"},{t:"Abono (€)",w:19,a:"r"},{t:"Estado",w:26},{t:"Factura enlazada / comentario",w:90,max:5}],filas,
    totales:["TOTAL",`${movs.length} mov.`,num2(sum("c")),num2(sum("a")),"",""]});
}
function pdfExtracto(movs,anio,tq){
  const emp=(S.emisor&&S.emisor.razonSocial)||"Huelsan SL";
  const ctas=agrupar(movs);const filas=[],nota=[];let tc=0,ta=0;
  for(const c of ctas){
    filas.push([`Cuenta ${c.cuenta||"(sin indicar)"}`,"","","",""]);
    filas.push(["","Saldo inicial","","",c.sinSaldo?"n/d":num2(c.inicial)]);
    for(const m of c.movs){filas.push([fechaES(m.fecha),nz(m.concepto),m.importe<0?num2(-m.importe):"",m.importe>0?num2(m.importe):"",m.saldo==null?"":num2(m.saldo)]);
      if(m.importe<0)tc-=m.importe;else ta+=m.importe}
    filas.push(["","Saldo final","","",c.sinSaldo?"n/d":num2(c.final)]);
    if(c.sinSaldo)nota.push(`Cuenta ${c.cuenta||"(sin indicar)"}: el extracto original no traia el saldo, asi que no se muestra saldo inicial ni final (en el fichero N43 figuran calculados desde 0 con la suma de los movimientos).`)}
  return pdfTabla({titulo:`Extracto bancario · ${nomPeriodo(anio,tq)}`,subtitulo:`${emp}${S.emisor&&S.emisor.nif?" · "+S.emisor.nif:""}  ·  Generado por la aplicacion a partir de los extractos subidos  ·  ${fechaES(hoyISO())}`,pie:`${emp} · Extracto bancario`,vertical:true,
    cols:[{t:"Fecha",w:17},{t:"Concepto",w:90,max:3},{t:"Cargo (€)",w:25,a:"r"},{t:"Abono (€)",w:25,a:"r"},{t:"Saldo (€)",w:25,a:"r"}],filas,
    totales:["TOTAL","",num2(tc),num2(ta),""],nota:nota.join(" ")});
}

/* ---------- Norma 43 (AEB 43) ---------- */
function agrupar(movs){
  const m=new Map();for(const x of movs){const k=nz(x.cuenta);if(!m.has(k))m.set(k,[]);m.get(k).push(x)}
  return[...m.entries()].map(([cuenta,ms])=>{
    const r=v=>Math.round(v*100)/100,suma=r(ms.reduce((s,x)=>s+x.importe,0));
    const con=ms[0].saldo!=null&&!isNaN(+ms[0].saldo),inicial=con?r(ms[0].saldo-ms[0].importe):0;
    return{cuenta,movs:ms,inicial,final:r(inicial+suma),sinSaldo:!con}});
}
function partesCuenta(c){
  const s=nz(c).replace(/[\s-]/g,"").toUpperCase();let ent="0000",ofi="0000",cta="0000000000";
  if(/^ES\d{22}$/.test(s)){ent=s.slice(4,8);ofi=s.slice(8,12);cta=s.slice(14,24)}
  else if(/^\d{18}$/.test(s)){ent=s.slice(0,4);ofi=s.slice(4,8);cta=s.slice(8,18)}
  else if(/^\d{20}$/.test(s)){ent=s.slice(0,4);ofi=s.slice(4,8);cta=s.slice(10,20)}
  return{ent,ofi,cta};
}
const asc=s=>nz(s).normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^ -~]/g,"?").toUpperCase();
const cam=(s,n)=>asc(s).slice(0,n).padEnd(n," ");
const imp14=v=>String(Math.round(Math.abs(v)*100)).padStart(14,"0").slice(-14);
const aammdd=iso=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(nz(iso));return m?m[1].slice(2)+m[2]+m[3]:"000000"};
function n43(movs,nombre){
  const out=[];const ctas=agrupar(movs);
  for(const c of ctas){
    const{ent,ofi,cta}=partesCuenta(c.cuenta),fi=c.movs[0].fecha,ff=c.movs[c.movs.length-1].fecha;
    out.push("11"+ent+ofi+cta+aammdd(fi)+aammdd(ff)+(c.inicial<0?"1":"2")+imp14(c.inicial)+"978"+"3"+cam(nombre||"HUELSAN SL",26)+"   ");
    let nd=0,td=0,nh=0,th=0;
    for(const m of c.movs){const d=m.importe<0;if(d){nd++;td+=-m.importe}else{nh++;th+=m.importe}
      out.push("22"+"    "+ofi+aammdd(m.fecha)+aammdd(m.fecha)+"12"+"000"+(d?"1":"2")+imp14(m.importe)+"0000000000"+"000000000000"+"                ");
      const txt=asc(m.concepto).replace(/\s+/g," ").trim();
      for(let i=0;i<5&&txt.length>i*76;i++)out.push("23"+String(i+1).padStart(2,"0")+txt.slice(i*76,i*76+38).padEnd(38," ")+txt.slice(i*76+38,i*76+76).padEnd(38," "))}
    out.push("33"+ent+ofi+cta+String(nd).padStart(5,"0")+imp14(td)+String(nh).padStart(5,"0")+imp14(th)+(c.final<0?"1":"2")+imp14(c.final)+"978"+"    ");
  }
  out.push("88"+"9".repeat(18)+String(out.length+1).padStart(6,"0")+" ".repeat(54));
  return out.map(l=>l.padEnd(80," ").slice(0,80)).join("\r\n")+"\r\n";
}

/* ---------- paquete para el ZIP de la gestoría ---------- */
async function paquete(anio,tq,excluir){
  const movs=movimientosPeriodo(anio,tq,excluir);
  if(!movs.length)return{movs,archivos:[],pendientesDeFactura:0};
  const suf=sufijo(anio,tq),emp=(S.emisor&&S.emisor.razonSocial)||"HUELSAN SL";
  const arch=[];
  const sm=sinMov(movs,anio,tq);
  arch.push({ruta:`Listado conciliado ${suf}.xlsx`,datos:await HuelsanXLSX.blob([hojaListado(movs,anio,tq),...(sm.length?[hojaSinMov(sm,anio,tq)]:[])])});
  arch.push({ruta:`Listado conciliado ${suf}.pdf`,datos:pdfListado(movs,anio,tq)});
  if(sm.length)arch.push({ruta:`Facturas sin movimiento ${suf}.pdf`,datos:pdfSinMov(sm,anio,tq)});
  arch.push({ruta:`Extracto ${suf}.n43`,datos:new Blob([n43(movs,emp)],{type:"text/plain;charset=us-ascii"})});
  arch.push({ruta:`Extracto ${suf}.pdf`,datos:pdfExtracto(movs,anio,tq)});
  return{movs,archivos:arch,pendientesDeFactura:movs.filter(m=>!enlacesDe(m).length).length,conComentario:movs.filter(m=>nz(m.comentario).trim()).length,sinMovimiento:sm.length};
}
window.HuelsanBancoExport={movimientosPeriodo,paquete,n43,hojaListado,pdfListado,pdfExtracto,_t:{agrupar,partesCuenta,asc,filasListado}};
})();
