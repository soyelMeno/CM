/* =============================================
   MC Auto Sound Design — Cotizador
   js/parser.js  v1
   Convierte texto pegado en datos de cotización.
   Formato:
     Línea 1: cliente
     Línea 2: vehículo
     Líneas con "-" : concepto + precio al final
   ============================================= */

const _MDO_RE = /^(instalaci[oó]n|intalaci[oó]n|instalac|ajuste|configuraci[oó]n|calibraci[oó]n|programaci[oó]n|afinaci[oó]n|revisi[oó]n|reparaci[oó]n|mano de obra|cableado|desmontaje|montaje|aislamiento|acondicionamiento)/i;
const _BULLET_RE = /^\s*[-–—•*·]\s*/;

function _norm(s) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
}

function _parsePrecio(str) {
  // "5,600" "5600" "$1,600.50" "1.600" (punto de miles) "1600,50"
  let s = str.replace(/[$\s]/g, '');
  if (/,\d{2}$/.test(s) && !/\.\d{2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/\.\d{3}(?!\d)/.test(s) && !/,/.test(s) && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  else s = s.replace(/,/g, '');
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}

function _limpiarNombre(t) {
  t = t.trim().replace(/[\s.,;:]+$/, '');
  t = t.replace(/^intalaci/i, 'Instalaci');         // typo frecuente
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function parsearTextoCotizacion(texto, opts = {}) {
  const lineas = String(texto || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const out = { cliente: '', vehiculo: '', items: [], avisos: [] };

  const encabezado = [];
  const conceptos  = [];
  lineas.forEach(l => {
    if (opts.soloConceptos || _BULLET_RE.test(l) || (encabezado.length >= 2)) conceptos.push(l);
    else encabezado.push(l);
  });

  out.cliente  = (encabezado[0] || '').replace(/^cliente\s*:\s*/i, '');
  out.vehiculo = (encabezado[1] || '').replace(/^veh[ií]culo\s*:\s*/i, '');
  if (!opts.soloConceptos && !out.cliente)  out.avisos.push('Falta el nombre del cliente (línea 1).');
  if (!opts.soloConceptos && !out.vehiculo) out.avisos.push('Falta el vehículo (línea 2).');

  conceptos.forEach(raw => {
    let l = raw.replace(_BULLET_RE, '');
    let precio = null;
    const m = l.match(/^(.*?)[\s:=]*\$?\s*([\d][\d.,]*)\s*(?:mxn|pesos)?\s*$/i);
    if (m && (/\$/.test(l) || /\s\d[\d.,]*\s*$/.test(l))) {
      precio = _parsePrecio(m[2]);
      if (precio !== null) l = m[1];
    }
    let qty = 1;
    const q = l.match(/^(\d+)\s*[x×]\s+(.*)$/i);
    if (q) { qty = parseInt(q[1], 10); l = q[2]; }

    const nombre = _limpiarNombre(l);
    if (!nombre) return;
    if (precio === null) out.avisos.push(`Sin precio: "${nombre}" (se puso $0).`);
    out.items.push({
      desc: nombre,
      qty,
      price: precio ?? 0,
      cat: _MDO_RE.test(nombre) ? 'mdo' : 'venta'
    });
  });

  if (!out.items.length) out.avisos.push('No encontré conceptos (líneas que empiecen con "-").');
  return out;
}
