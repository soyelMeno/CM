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

  const nombreArchivo = _nombreArchivo(state);
  await _htmlAPdf(html, nombreArchivo, fuente);
}

function _nombreArchivo(state) {
  const cliente = (state.cliente?.nombre || '').trim().replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ');
  return cliente ? `${state.folio} - ${cliente}.pdf` : `${state.folio}.pdf`;
}

const _CDN_H2C   = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
const _CDN_JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';

function _cargarScript(src, listo) {
  if (listo()) return Promise.resolve();
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = res;
    s.onerror = () => rej(new Error('No se pudo cargar ' + src));
    document.head.appendChild(s);
  });
}

const _GFONTS = 'https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;700&family=Poppins:ital,wght@0,400;0,700;1,700&display=swap';

// html2canvas dibuja con las fuentes de ESTA página, así que hay que cargarlas aquí también
async function _fuentesPagina(fuenteDataURL) {
  if (!document.getElementById('gf-cotizacion')) {
    const l = document.createElement('link');
    l.id = 'gf-cotizacion'; l.rel = 'stylesheet'; l.href = _GFONTS;
    document.head.appendChild(l);
  }
  try {
    if (fuenteDataURL && ![...document.fonts].some(f => f.family.replace(/"/g, '') === 'EyesomeScript')) {
      const f = new FontFace('EyesomeScript', `url(${fuenteDataURL})`);
      await f.load();
      document.fonts.add(f);
    }
  } catch (e) { console.warn('Fuente Eyesome no cargó', e); }
  const cargas = ['400 16px "Poppins"', '700 16px "Poppins"', 'italic 700 16px "Poppins"',
                  '400 16px "Open Sans"', '700 16px "Open Sans"', '400 16px "EyesomeScript"']
    .map(f => document.fonts.load(f, 'Aáé$1').catch(() => {}));
  await Promise.race([Promise.all(cargas), new Promise(r => setTimeout(r, 6000))]);
}

async function _htmlAPdf(html, nombreArchivo, fuente) {
  await _cargarScript(_CDN_H2C,   () => window.html2canvas);
  await _cargarScript(_CDN_JSPDF, () => window.jspdf);
  await _fuentesPagina(fuente);

  // Renderiza el documento en un iframe oculto de 1080px (= 810pt)
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;left:-12000px;top:0;width:1080px;height:1920px;border:0;';
  iframe.srcdoc = html;
  document.body.appendChild(iframe);

  try {
    await new Promise((res, rej) => {
      iframe.onload = res;
      setTimeout(() => rej(new Error('Tiempo agotado al preparar el documento')), 20000);
    });
    const doc = iframe.contentDocument;;
    for (let i = 0; i < 200 && !doc.documentElement.hasAttribute('data-listo'); i++) {
      await new Promise(r => setTimeout(r, 100));
    }
    const hojas = doc.querySelectorAll('.sheet');
    if (!hojas.length) throw new Error('No se generaron hojas');

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'pt', format: [810, 1440], orientation: 'portrait', compress: true });

    for (let i = 0; i < hojas.length; i++) {
      const canvas = await window.html2canvas(hojas[i], {
        scale: 2, backgroundColor: '#000000', useCORS: true, logging: false,
        width: 1080, height: 1920, windowWidth: 1080, windowHeight: 1920
      });
      if (i > 0) pdf.addPage([810, 1440], 'portrait');
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 810, 1440, undefined, 'FAST');
      canvas.width = canvas.height = 0;            // libera memoria en iOS
    }

    const blob = pdf.output('blob');
    const url  = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = nombreArchivo;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } finally {
    iframe.remove();
  }
}
