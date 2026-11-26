import ExcelJS from 'exceljs';
import {
  aNumero,
  formatearMargen,
  fechaGeneracion,
  describirFiltros,
  COLUMNAS
} from './platillosReporte.util.js';

const COLOR_ENCABEZADO = 'FF1F2937';
// Las celdas siguen siendo numéricas (se pueden sumar); solo se muestra "C$"
const FORMATO_MONTO = '"C$" #,##0.00';

// Genera el .xlsx en memoria y devuelve un Buffer
export const generarExcelPlatillos = async (platillos, filtros) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Sistema CDP';
  workbook.created = new Date();

  const hoja = workbook.addWorksheet('Platillos', {
    views: [{ state: 'frozen', ySplit: 5 }]
  });

  hoja.columns = [
    { key: 'platillo', width: 40 },
    { key: 'categoria', width: 26 },
    { key: 'precio_venta', width: 15 },
    { key: 'costo', width: 15 },
    { key: 'margen', width: 28 }
  ];

  // Encabezado del reporte
  hoja.mergeCells('A1:E1');
  hoja.getCell('A1').value = 'Reporte de Inventario de Platillos';
  hoja.getCell('A1').font = { bold: true, size: 14 };

  hoja.mergeCells('A2:E2');
  hoja.getCell('A2').value = `Generado: ${fechaGeneracion()}`;

  hoja.mergeCells('A3:E3');
  hoja.getCell('A3').value = describirFiltros(filtros);

  // Fila 5: títulos de columna
  const filaTitulos = hoja.getRow(5);
  filaTitulos.values = COLUMNAS.map((c) => c.titulo);
  filaTitulos.eachCell((celda) => {
    celda.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR_ENCABEZADO } };
    celda.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  platillos.forEach((p) => {
    const fila = hoja.addRow({
      platillo: p.platillo,
      categoria: p.categoria,
      precio_venta: aNumero(p.precio_venta),
      costo: aNumero(p.costo),
      margen: formatearMargen(p.margen_bruto, p.pct_margen_costo)
    });
    fila.getCell('precio_venta').numFmt = FORMATO_MONTO;
    fila.getCell('costo').numFmt = FORMATO_MONTO;
    fila.getCell('margen').alignment = { horizontal: 'right' };
  });

  if (platillos.length === 0) {
    hoja.addRow({ platillo: 'No hay platillos que coincidan con los filtros' });
  }

  hoja.autoFilter = { from: 'A5', to: 'E5' };

  return workbook.xlsx.writeBuffer();
};
