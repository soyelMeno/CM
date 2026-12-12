/* Paginador de cotización 810x1440pt — extraído de la referencia */
(function () {
  "use strict";

  const PAGE_LIMIT_FIRST = 1210; // Límite vertical en pt antes del bloque de notas (1252.4pt)
  const PAGE_LIMIT_CONT = 1210;
  const TABLE_TOP_FIRST = 451.67;
  const TABLE_TOP_CONT = 235;
  const ROW_TOTAL_HEIGHT = 36;

  let currentData = null;

  /**
   * Formatea un número con el estilo monetario exacto del documento original:
   * "$24.500,00" (símbolo $, punto para miles, coma para decimales, 2 decimales).
   */
  function formatCurrency(value) {
    const num = Number(value) || 0;
    const fixed = num.toFixed(2);
    const parts = fixed.split(".");
    const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    const decPart = parts[1];
    return "$" + intPart + "," + decPart;
  }

  /**
   * Calcula el importe de cada partida y el total general.
   */
  function computeTotals(data) {
    const partidas = Array.isArray(data.partidas) ? data.partidas : [];
    let total = 0;

    const computedItems = partidas.map(function (item) {
      const cantidad = Number(item.cantidad) || 0;
      const precioUnitario = Number(item.precioUnitario) || 0;
      const importe = cantidad * precioUnitario;
      total += importe;

      return {
        cantidad: cantidad,
        descripcion: item.descripcion != null ? String(item.descripcion) : "",
        precioUnitario: precioUnitario,
        importe: importe
      };
    });

    return {
      items: computedItems,
      total: total
    };
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function createSheetShell(data, isFirstPage) {
    const sheet = document.createElement("section");
    sheet.className = "sheet";

    const bg = document.createElement("div");
    bg.className = "sheet-bg-template";
    bg.setAttribute("aria-hidden", "true");

    const content = document.createElement("div");
    content.className = "sheet-content";

    const empresaNombre = (data.empresa && data.empresa.nombre) || "MC Auto Sound Design";
    const docInfo = data.documento || {};

    let headerHtml =
      '<header class="doc-header">' +
      '  <div class="header-frame-guide" aria-hidden="true"></div>' +
      '  <div class="brand-name">' + escapeHtml(empresaNombre) + "</div>" +
      "</header>";

    if (isFirstPage) {
      headerHtml +=
        '<section class="meta-section" aria-label="Datos de la cotización">' +
        '  <div class="meta-row meta-row--fecha"><span class="meta-label">Fecha:</span></div>' +
        '  <div class="meta-row meta-row--cliente"><span class="meta-label">Cliente:</span></div>' +
        '  <div class="meta-row meta-row--vehiculo"><span class="meta-label">Vehículo:</span></div>' +
        '  <div class="meta-value meta-value--fecha">' + escapeHtml(docInfo.fecha || "") + "</div>" +
        '  <div class="meta-value meta-value--cliente">' + escapeHtml(docInfo.cliente || "") + "</div>" +
        '  <div class="meta-value meta-value--vehiculo">' + escapeHtml(docInfo.vehiculo || "") + "</div>" +
        '  <h1 class="doc-title">' + escapeHtml(docInfo.titulo || "PRESUPUESTO") + "</h1>" +
        "</section>" +
        '<section class="intro-box">' +
        "  <p>" + escapeHtml(data.introduccion || "") + "</p>" +
        "</section>";
    }

    content.innerHTML = headerHtml;
    sheet.appendChild(bg);
    sheet.appendChild(content);

    return { sheet: sheet, content: content };
  }

  function createTableElement(isFirstPage) {
    const container = document.createElement("div");
    container.className = isFirstPage
      ? "items-container"
      : "items-container items-container--continuation";

    const table = document.createElement("table");
    table.className = "quote-table";
    table.innerHTML =
      "<colgroup>" +
      '  <col class="col-cant">' +
      '  <col class="col-desc">' +
      '  <col class="col-precio">' +
      '  <col class="col-importe">' +
      "</colgroup>" +
      "<thead>" +
      "  <tr>" +
      "    <th>CANT.</th>" +
      "    <th>DESCRIPCION</th>" +
      "    <th>PRECIO U.</th>" +
      "    <th>IMPORTE</th>" +
      "  </tr>" +
      "</thead>" +
      "<tbody></tbody>";

    container.appendChild(table);
    return {
      container: container,
      table: table,
      tbody: table.querySelector("tbody")
    };
  }

  function createItemRow(item) {
    const tr = document.createElement("tr");
    tr.innerHTML =
      '<td class="cell-cant">' + escapeHtml(item.cantidad) + "</td>" +
      '<td class="cell-desc">' + escapeHtml(item.descripcion) + "</td>" +
      '<td class="cell-precio">' + escapeHtml(formatCurrency(item.precioUnitario)) + "</td>" +
      '<td class="cell-importe">' + escapeHtml(formatCurrency(item.importe)) + "</td>";
    return tr;
  }

  function createTotalRow(total) {
    const tr = document.createElement("tr");
    tr.className = "row-total";
    tr.innerHTML =
      '<td class="total-empty-cant"></td>' +
      '<td class="total-empty-desc"></td>' +
      '<td class="total-empty-precio"></td>' +
      '<td class="total-amount">' + escapeHtml(formatCurrency(total)) + "</td>";
    return tr;
  }

  function createFooterNotes(notas) {
    const footer = document.createElement("footer");
    footer.className = "footer-notes";
    const list = document.createElement("ul");
    list.className = "notes-list";

    (notas || []).forEach(function (note) {
      const li = document.createElement("li");
      li.textContent = note;
      list.appendChild(li);
    });

    footer.appendChild(list);
    return footer;
  }

  /**
   * Renderiza el documento completo con paginación automática basada en la altura real
   * medida en el DOM para evitar cortes de filas o colisión con el pie de página.
   */
  function render(data) {
    currentData = JSON.parse(JSON.stringify(data));
    const root = document.getElementById("document-root");
    if (!root) return;

    root.innerHTML = "";

    const computed = computeTotals(currentData);
    const items = computed.items;
    const total = computed.total;

    let pageIndex = 0;
    let itemIndex = 0;

    while (itemIndex < items.length || pageIndex === 0) {
      const isFirst = pageIndex === 0;
      const shell = createSheetShell(currentData, isFirst);
      const tbl = createTableElement(isFirst);

      shell.content.appendChild(tbl.container);
      root.appendChild(shell.sheet);

      const tableTop = isFirst ? TABLE_TOP_FIRST : TABLE_TOP_CONT;
      const maxBottom = isFirst ? PAGE_LIMIT_FIRST : PAGE_LIMIT_CONT;
      const sheetRect = shell.sheet.getBoundingClientRect();
      const pxPerPt = sheetRect.width / 810;
      const maxTableHeightPx = (maxBottom - tableTop) * pxPerPt;

      // Insertar partidas mientras quepan en la hoja actual
      let placedOnThisPage = 0;
      while (itemIndex < items.length) {
        const row = createItemRow(items[itemIndex]);
        tbl.tbody.appendChild(row);

        const currentHeightPx = tbl.table.getBoundingClientRect().height;
        const isLastItem = itemIndex === items.length - 1;
        const reserveForTotalPx = isLastItem ? ROW_TOTAL_HEIGHT * pxPerPt : 0;

        if (currentHeightPx + reserveForTotalPx > maxTableHeightPx && placedOnThisPage > 0) {
          tbl.tbody.removeChild(row);
          break;
        }

        itemIndex++;
        placedOnThisPage++;
      }

      // Si ya se colocaron todas las partidas, agregar la fila de total y las notas al final
      if (itemIndex >= items.length) {
        tbl.tbody.appendChild(createTotalRow(total));
        shell.content.appendChild(createFooterNotes(currentData.notas));
        break;
      }

      pageIndex++;
    }
  }

  function getData() {
    return currentData ? JSON.parse(JSON.stringify(currentData)) : null;
  }

  function setData(newData) {
    render(newData);
  }

  function addItem(item) {
    if (!currentData) return;
    currentData.partidas.push({
      cantidad: Number(item.cantidad) || 1,
      descripcion: item.descripcion || "",
      precioUnitario: Number(item.precioUnitario) || 0
    });
    render(currentData);
  }

  function removeItem(index) {
    if (!currentData || index < 0 || index >= currentData.partidas.length) return;
    currentData.partidas.splice(index, 1);
    render(currentData);
  }

  function updateItem(index, patch) {
    if (!currentData || index < 0 || index >= currentData.partidas.length) return;
    currentData.partidas[index] = Object.assign({}, currentData.partidas[index], patch);
    render(currentData);
  }

  window.CotizacionCM = {
    render: render,
    getData: getData,
    setData: setData,
    addItem: addItem,
    removeItem: removeItem,
    updateItem: updateItem,
    formatCurrency: formatCurrency
  };

  function esperarFuentes() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var cargas = [
      '400 16px "Poppins"', '700 16px "Poppins"', 'italic 700 16px "Poppins"',
      '400 16px "Open Sans"', '700 16px "Open Sans"', '400 16px "EyesomeScript"'
    ].map(function (f) { return document.fonts.load(f, "Aáé$1").catch(function () {}); });
    var limite = new Promise(function (r) { setTimeout(r, 5000); });
    return Promise.race([Promise.all(cargas), limite]).then(function () { return document.fonts.ready; });
  }

  function bootstrap() {
    if (!window.COTIZACION_DATA) return;
    esperarFuentes().then(function () {
      render(window.COTIZACION_DATA);
      document.documentElement.setAttribute("data-listo", "1");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})();
