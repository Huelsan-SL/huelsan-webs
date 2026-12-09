/* Huelsan Automoción · Generador de hojas de Excel (.xlsx) con formato de tabla.
   Sin dependencias salvo JSZip (ya se carga bajo demanda en Facturación) para empaquetar. Cada hoja lleva título, periodo,
   cabecera de color, filas alternas, bordes, importes con formato de dinero, fechas dd/mm/aaaa, fila de totales con
   fórmulas (y su valor ya calculado, para que se vean también en visores que no recalculan), filtros, cabecera fija
   y orientación horizontal ajustada al ancho al imprimir.
   Uso: HuelsanXLSX.blob([{nombre,titulo,subtitulo,columnas:[{t,tipo,ancho,total}],filas:[[...]]}]) → Promise<Blob>.
   tipo: "texto" (por defecto), "dinero", "fecha" (cadena AAAA-MM-DD), "entero", "pct", "largo" (texto que ajusta línea). */
(function(){
"use strict";
const COL=n=>{let s="";n++;while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s};
const ESC=s=>String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const serial=iso=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso||""));if(!m)return null;return Math.round((Date.UTC(+m[1],+m[2]-1,+m[3])-Date.UTC(1899,11,30))/864e5)};
const r2=n=>Math.round((+n||0)*100+Number.EPSILON*Math.sign(+n||0))/100;

/* ---------- estilos ---------- */
const TIPOS=["texto","dinero","fecha","entero","pct","largo"];
const FMT={dinero:164,fecha:165,entero:166,pct:167}; // formatos numéricos propios
function estilos(){
  const fuentes=['<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>',
    '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>',
    '<font><b/><sz val="15"/><color rgb="FF1F3A5F"/><name val="Calibri"/><family val="2"/></font>',
    '<font><i/><sz val="10"/><color rgb="FF5B6470"/><name val="Calibri"/><family val="2"/></font>',
    '<font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>'];
  const rellenos=['<fill><patternFill patternType="none"/></fill>','<fill><patternFill patternType="gray125"/></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FF1F3A5F"/><bgColor indexed="64"/></patternFill></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FFF1F5FA"/><bgColor indexed="64"/></patternFill></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FFDCE6F2"/><bgColor indexed="64"/></patternFill></fill>'];
  const lado=(n,c)=>`<${n} style="thin"><color rgb="${c}"/></${n}>`;
  const bordes=['<border><left/><right/><top/><bottom/><diagonal/></border>',
    `<border>${lado("left","FFD0D7E2")}${lado("right","FFD0D7E2")}${lado("top","FFD0D7E2")}${lado("bottom","FFD0D7E2")}<diagonal/></border>`,
    `<border>${lado("left","FFD0D7E2")}${lado("right","FFD0D7E2")}<top style="medium"><color rgb="FF1F3A5F"/></top>${lado("bottom","FFD0D7E2")}<diagonal/></border>`];
  const xfs=[],idx={};
  const add=(clave,xf)=>{idx[clave]=xfs.length;xfs.push(xf)};
  add("base",'<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>');
  add("titulo",'<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"><alignment vertical="center"/></xf>');
  add("sub",'<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>');
  add("cab",'<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>');
  for(const t of TIPOS)for(const z of[0,1]){
    const fmt=FMT[t]||0,al=t==="dinero"||t==="entero"||t==="pct"?'horizontal="right" vertical="top"':t==="fecha"?'horizontal="center" vertical="top"':`vertical="top"${t==="largo"?' wrapText="1"':""}`;
    add(t+z,`<xf numFmtId="${fmt}" fontId="0" fillId="${z?3:0}" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ${al}/></xf>`)}
  add("totE",'<xf numFmtId="0" fontId="4" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>');
  add("totD",`<xf numFmtId="${FMT.dinero}" fontId="4" fillId="4" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>`);
  add("totN",`<xf numFmtId="${FMT.entero}" fontId="4" fillId="4" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>`);
  const xml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="4"><numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;;[Red]\\-#,##0.00\\ &quot;€&quot;"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/><numFmt numFmtId="166" formatCode="#,##0"/><numFmt numFmtId="167" formatCode="0.##&quot;%&quot;"/></numFmts>
<fonts count="${fuentes.length}">${fuentes.join("")}</fonts><fills count="${rellenos.length}">${rellenos.join("")}</fills><borders count="${bordes.length}">${bordes.join("")}</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return{xml,idx};
}

/* ---------- hoja ---------- */
function anchoAuto(col,filas,i,total){
  if(col.ancho)return col.ancho;
  const tipo=col.tipo||"texto";let m=Math.min(String(col.t||"").length*0.9+2,28);
  for(const f of filas){const v=f[i];if(v==null||v==="")continue;
    const l=tipo==="dinero"?String(r2(v).toFixed(2)).length+5:tipo==="fecha"?10:String(v).length;m=Math.max(m,Math.min(l+2,tipo==="largo"?60:46))}
  if(total&&tipo==="dinero")m=Math.max(m,14);
  return Math.max(8,Math.round(m));
}
function xmlHoja(h,E){
  const cols=h.columnas,n=cols.length,filas=h.filas||[],tot=h.totales!==false&&cols.some(c=>c.total);
  const I=E.idx,celdaTexto=(r,c,s,txt)=>`<c r="${COL(c)}${r}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${ESC(txt)}</t></is></c>`;
  const celdaNum=(r,c,s,v)=>`<c r="${COL(c)}${r}" s="${s}"><v>${v}</v></c>`;
  const vacia=(r,c,s)=>`<c r="${COL(c)}${r}" s="${s}"/>`;
  let r=1;const out=[];
  out.push(`<row r="${r}" ht="26" customHeight="1">${celdaTexto(r,0,I.titulo,h.titulo||h.nombre||"")}</row>`);r++;
  out.push(`<row r="${r}">${celdaTexto(r,0,I.sub,h.subtitulo||"")}</row>`);r++;
  out.push(`<row r="${r}"/>`);r++;
  const filaCab=r;
  out.push(`<row r="${r}" ht="32" customHeight="1">${cols.map((c,i)=>celdaTexto(r,i,I.cab,c.t)).join("")}</row>`);r++;
  const primera=r;
  filas.forEach((f,k)=>{const z=k%2;const cs=cols.map((c,i)=>{const t=c.tipo||"texto",s=I[t+z],v=f[i];
      if(v==null||v==="")return vacia(r,i,s);
      if(t==="fecha"){const sv=serial(v);return sv==null?celdaTexto(r,i,I["texto"+z],v):celdaNum(r,i,s,sv)}
      if(t==="dinero"||t==="entero"||t==="pct"){const x=+v;return isNaN(x)?celdaTexto(r,i,I["texto"+z],v):celdaNum(r,i,s,t==="dinero"?r2(x):x)}
      return celdaTexto(r,i,s,v)}).join("");
    out.push(`<row r="${r}">${cs}</row>`);r++});
  const ultima=r-1;let filaTot=null;
  if(tot){filaTot=r;let primeraTotal=true;
    const cs=cols.map((c,i)=>{
      if(c.total){const suma=r2(filas.reduce((s,f)=>s+(+f[i]||0),0)),L=COL(i),est=c.tipo==="entero"?I.totN:I.totD;
        return`<c r="${L}${r}" s="${est}"><f>SUBTOTAL(109,${L}${primera}:${L}${Math.max(ultima,primera)})</f><v>${c.tipo==="entero"?suma:suma}</v></c>`}
      if(primeraTotal){primeraTotal=false;return celdaTexto(r,i,I.totE,"TOTAL"+(h.etiquetaTotal?" "+h.etiquetaTotal:""))}
      return vacia(r,i,I.totE)}).join("");
    out.push(`<row r="${r}" ht="20" customHeight="1">${cs}</row>`);r++}
  const colsXml=`<cols>${cols.map((c,i)=>`<col min="${i+1}" max="${i+1}" width="${anchoAuto(c,filas,i,tot)}" customWidth="1"/>`).join("")}</cols>`;
  const ref=`A1:${COL(n-1)}${Math.max(r-1,filaCab)}`;
  const auto=filas.length?`<autoFilter ref="A${filaCab}:${COL(n-1)}${ultima}"/>`:"";
  return`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><tabColor rgb="FF1F3A5F"/><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="${ref}"/>
<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${filaCab}" topLeftCell="A${primera}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${primera}" sqref="A${primera}"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>${colsXml}<sheetData>${out.join("")}</sheetData>${auto}
<mergeCells count="2"><mergeCell ref="A1:${COL(Math.max(n-1,1))}1"/><mergeCell ref="A2:${COL(Math.max(n-1,1))}2"/></mergeCells>
<pageMargins left="0.4" right="0.4" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
<headerFooter><oddFooter>&amp;L${ESC(h.pie||"Huelsan Automoción")}&amp;RPágina &amp;P de &amp;N</oddFooter></headerFooter></worksheet>`;
}
const nombreHoja=(s,usados)=>{let b=String(s||"Hoja").replace(/[\\\/\?\*\[\]:]/g," ").trim().slice(0,28)||"Hoja",n=b,k=2;while(usados.has(n.toLowerCase()))n=b.slice(0,26)+" "+k++;usados.add(n.toLowerCase());return n};

/* Devuelve {ruta: contenido} (útil también para pruebas) */
function partes(hojas){
  const E=estilos(),usados=new Set(),nombres=hojas.map(h=>nombreHoja(h.nombre,usados));
  const p={};
  p["[Content_Types].xml"]=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`;
  p["_rels/.rels"]=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const cab=h=>h.columnas?1:0;
  p["xl/workbook.xml"]=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"/></bookViews><sheets>${nombres.map((n,i)=>`<sheet name="${ESC(n)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join("")}</sheets><definedNames>${nombres.map((n,i)=>`<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${ESC(n)}'!$4:$4</definedName>`).join("")}</definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`;
  p["xl/_rels/workbook.xml.rels"]=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join("")}<Relationship Id="rId${hojas.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
  p["xl/styles.xml"]=E.xml;
  hojas.forEach((h,i)=>{p[`xl/worksheets/sheet${i+1}.xml`]=xmlHoja(h,E)});
  return p;
}
async function blob(hojas){
  if(typeof JSZip==="undefined")throw new Error("No se ha podido cargar el compresor");
  const z=new JSZip(),p=partes(hojas);for(const k of Object.keys(p))z.file(k,p[k]);
  return z.generateAsync({type:"blob",mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",compression:"DEFLATE"});
}
const api={partes,blob,serial};
if(typeof window!=="undefined")window.HuelsanXLSX=api;if(typeof module!=="undefined")module.exports=api;
})();
