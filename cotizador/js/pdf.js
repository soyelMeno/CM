/* =============================================
   MC Auto Sound Design — Cotizador
   js/pdf.js  v10  (formato 810x1440pt, paginación automática)
   Mantiene generarPDF(state) y cargarFondo().
   ============================================= */

const _cache = {};

async function _fetchText(url) {
  if (_cache[url]) return _cache[url];
  const res = await fetch(url);
  _cache[url] = await res.text();
  return _cache[url];
}

async function _fetchDataURL(url, mime) {
  if (_cache[url]) return _cache[url];
  try {
    const res  = await fetch(url);
    const blob = await res.blob();
    _cache[url] = await new Promise((resolve) => {
      const r = new FileReader();
      r.onloadend = () => resolve(r.result);
      r.readAsDataURL(mime ? new Blob([blob], { type: mime }) : blob);
    });
  } catch (e) { _cache[url] = ''; }
  return _cache[url];
}

function cargarFondo() { return _fetchDataURL('./assets/bg.png'); }

const _MESES = ['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'];

function _fechaDoc(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y) return '';
  return `${String(d).padStart(2, '0')} - ${_MESES[m - 1]} - ${String(y).slice(-2)}`;
}

function _construirDatos(state) {
  const c = state.cliente || {};
  const s = state.settings || {};
  const partidas = [];
  ['venta', 'mdo'].forEach(cat => {
    Object.entries(state.selected || {}).forEach(([id, e]) => {
      const item = (state.catalog[cat] || []).find(i => i.id === id);
      if (!item) return;
      partidas.push({
        cantidad: e.qty,
        descripcion: item.desc || item.name,
        precioUnitario: e.price
      });
    });
  });
  const dias = c.dias || '?';
  return {
    documento: {
      numero: state.folio,
      titulo: 'PRESUPUESTO',
      fecha: _fechaDoc(c.fecha),
      cliente: (c.nombre || '').toUpperCase(),
      vehiculo: (c.vehiculo || '').toUpperCase()
    },
    empresa: { nombre: s.taller?.nombre || 'MC Auto Sound Design' },
    introduccion: 'Este documento detalla la cotización de los productos y servicios recomendados para el vehículo, basados en nuestra conversación y en sus necesidades específicas. Ofreciendo una solución personalizada de acuerdo a la calidad seleccionada.',
    partidas,
    notas: [
      s.cotizacion?.nota_footer || 'Esta cotización es válida por 30 días. Precios sujetos a cambios sin previo aviso.',
      `El proceso de instalación y ajuste del sistema de audio tomará aproximadamente ${dias} días, dependiendo de la complejidad del proyecto y los requerimientos específicos del vehículo. Asegurándonos que cada detalle esté correctamente logrado para ofrecerte la mejor experiencia de sonido.`
    ]
  };
}

async function generarPDF(state) {
  const [css, renderJs, fuente, fondo] = await Promise.all([
    _fetchText('./css/cotizacion.css'),
    _fetchText('./js/cotizacion-render.js'),
    _fetchDataURL('./assets/fonts/EyesomeScript.ttf', 'font/ttf'),
    cargarFondo()
  ]);

  const datos = _construirDatos(state);
  const json  = JSON.stringify(datos).replace(/</g, '\\u003c');
  const cssFinal = css.replace('/*__FONTFACE__*/',
    `@font-face{font-family:"EyesomeScript";src:url("${fuente}") format("truetype");font-weight:400;font-style:normal;}`);
  const titulo = `${datos.documento.numero} - ${datos.documento.cliente}`
    .replace(/[<>&"]/g, '');

  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;700&family=Poppins:ital,wght@0,400;0,700;1,700&display=swap">
<style>:root{--bg-img:url("${fondo}");}
${cssFinal}</style></head>
<body><main id="document-root" class="document-root"></main>
<script>window.COTIZACION_DATA=${json};<\/script>
<script>${renderJs.replace(/<\/script/gi, '<\\/script')}<\/script>
</body></html>`;

  const blob = new Blob([html], { type: 'text/html' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url;
  a.download = `${state.folio}_-_${(state.cliente?.nombre || 'presupuesto').replace(/\s+/g, '_')}.html`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
