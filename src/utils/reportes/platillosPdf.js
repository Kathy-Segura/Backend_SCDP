import PDFDocument from 'pdfkit';
import {
  formatearMoneda,
  formatearPorcentaje,
  calcularTotales,
  fechaGeneracion,
  describirFiltros,
  COLUMNAS
} from './platillosReporte.util.js';

const MARGEN = 40;
const ALTO_FILA = 20;
const RELLENO = 5;
// Proporción del ancho útil para cada columna (suma 1)
const PROPORCIONES = [0.28, 0.17, 0.14, 0.14, 0.14, 0.13];
const ALINEACIONES = ['left', 'left', 'right', 'right', 'right', 'right'];

// Genera el PDF en memoria y devuelve un Buffer
export const generarPdfPlatillos = (platillos, filtros) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'LETTER', margin: MARGEN, bufferPages: true });
    const partes = [];
    doc.on('data', (c) => partes.push(c));
    doc.on('end', () => resolve(Buffer.concat(partes)));
    doc.on('error', reject);

    const anchoUtil = doc.page.width - MARGEN * 2;
    const anchos = PROPORCIONES.map((p) => p * anchoUtil);
    const limiteInferior = () => doc.page.height - MARGEN - 20;

    // Recorta el texto con "..." para que quepa en una sola línea de la celda
    const ajustarTexto = (texto, ancho) => {
      if (doc.widthOfString(texto) <= ancho) return texto;
      let recortado = texto;
      while (recortado.length > 0 && doc.widthOfString(`${recortado}...`) > ancho) {
        recortado = recortado.slice(0, -1);
      }
      return `${recortado.trimEnd()}...`;
    };

    const dibujarFila = (valores, y, { encabezado = false, sombreada = false, total = false } = {}) => {
      if (encabezado) {
        doc.rect(MARGEN, y, anchoUtil, ALTO_FILA).fill('#1F2937');
      } else if (total) {
        doc.rect(MARGEN, y, anchoUtil, ALTO_FILA).fill('#E5E7EB');
        doc.moveTo(MARGEN, y).lineTo(MARGEN + anchoUtil, y).lineWidth(1).strokeColor('#1F2937').stroke();
      } else if (sombreada) {
        doc.rect(MARGEN, y, anchoUtil, ALTO_FILA).fill('#F3F4F6');
      }
      doc
        .fillColor(encabezado ? '#FFFFFF' : '#111827')
        .font(encabezado || total ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(9);

      let x = MARGEN;
      valores.forEach((texto, i) => {
        const ancho = anchos[i] - RELLENO * 2;
        doc.text(ajustarTexto(String(texto ?? ''), ancho), x + RELLENO, y + 6, {
          width: ancho,
          align: encabezado ? 'center' : ALINEACIONES[i],
          lineBreak: false
        });
        x += anchos[i];
      });
    };

    // Encabezado del reporte (solo en la primera página)
    doc.fillColor('#111827').font('Helvetica-Bold').fontSize(16)
      .text('Reporte de Inventario de Platillos', MARGEN, MARGEN);
    doc.font('Helvetica').fontSize(9).fillColor('#4B5563')
      .text(`Generado: ${fechaGeneracion()}`)
      .text(describirFiltros(filtros))
      .text(`Total de platillos: ${platillos.length}`);

    const titulos = COLUMNAS.map((c) => c.titulo);
    let y = doc.y + 12;
    dibujarFila(titulos, y, { encabezado: true });
    y += ALTO_FILA;

    if (platillos.length === 0) {
      doc.fillColor('#111827').font('Helvetica').fontSize(10)
        .text('No hay platillos que coincidan con los filtros.', MARGEN, y + 8);
    }

    platillos.forEach((p, indice) => {
      if (y + ALTO_FILA > limiteInferior()) {
        doc.addPage();
        y = MARGEN;
        dibujarFila(titulos, y, { encabezado: true });
        y += ALTO_FILA;
      }
      dibujarFila(
        [
          p.platillo,
          p.categoria,
          formatearMoneda(p.precio_venta),
          formatearMoneda(p.costo),
          formatearMoneda(p.margen_bruto),
          formatearPorcentaje(p.pct_margen_costo)
        ],
        y,
        { sombreada: indice % 2 === 1 }
      );
      y += ALTO_FILA;
    });

    // Fila de totales al final del reporte
    if (platillos.length > 0) {
      if (y + ALTO_FILA > limiteInferior()) {
        doc.addPage();
        y = MARGEN;
        dibujarFila(titulos, y, { encabezado: true });
        y += ALTO_FILA;
      }
      const totales = calcularTotales(platillos);
      dibujarFila(
        [
          `TOTAL (${totales.cantidad} platillos)`,
          '',
          formatearMoneda(totales.precio_venta),
          formatearMoneda(totales.costo),
          formatearMoneda(totales.margen_bruto),
          ''
        ],
        y,
        { total: true }
      );
      y += ALTO_FILA;
    }

    // Numeración de páginas
    const { start, count } = doc.bufferedPageRange();
    for (let i = start; i < start + count; i++) {
      doc.switchToPage(i);
      // Sin margen inferior para que el pie no provoque una página extra
      doc.page.margins.bottom = 0;
      doc.font('Helvetica').fontSize(8).fillColor('#6B7280')
        .text(`Página ${i + 1} de ${count}`, MARGEN, doc.page.height - MARGEN - 10, {
          width: anchoUtil,
          align: 'right',
          lineBreak: false
        });
    }

    doc.end();
  });
