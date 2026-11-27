import ExcelJS from 'exceljs';
import {
  aNumero,
  calcularTotales,
  fechaGeneracion,
  describirFiltros,
  COLUMNAS
} from './platillosReporte.util.js';

const COLOR_ENCABEZADO = 'FF1F2937';
const COLOR_TOTAL = 'FFE5E7EB';
// Las celdas siguen siendo numéricas (se pueden sumar); solo se muestra "C$"
const FORMATO_MONTO = '"C$" #,##0.00';
const FORMATO_PORCENTAJE = '0.00 %';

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
    { key: 'margen_bruto', width: 15 },
    { key: 'pct_margen_costo', width: 13 }
  ];

  // Encabezado del reporte
  hoja.mergeCells('A1:F1');
  hoja.getCell('A1').value = 'Reporte de Inventario de Platillos';
  hoja.getCell('A1').font = { bold: true, size: 14 };

  hoja.mergeCells('A2:F2');
  hoja.getCell('A2').value = `Generado: ${fechaGeneracion()}`;

  hoja.mergeCells('A3:F3');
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
      margen_bruto: aNumero(p.margen_bruto),
      // Excel guarda el % como fracción: 165.34 % -> 1.6534 (sigue siendo numérico)
      pct_margen_costo: aNumero(p.pct_margen_costo) === null ? null : aNumero(p.pct_margen_costo) / 100
    });
    fila.getCell('precio_venta').numFmt = FORMATO_MONTO;
    fila.getCell('costo').numFmt = FORMATO_MONTO;
    fila.getCell('margen_bruto').numFmt = FORMATO_MONTO;
    fila.getCell('pct_margen_costo').numFmt = FORMATO_PORCENTAJE;
  });

  if (platillos.length === 0) {
    hoja.addRow({ platillo: 'No hay platillos que coincidan con los filtros' });
  } else {
    // Fila de totales: fórmulas SUM (se recalculan si editan el archivo) con
    // el resultado ya calculado para que se vea aunque Excel no recalcule.
    const totales = calcularTotales(platillos);
    const primera = 6;
    const ultima = 5 + platillos.length;
    const suma = (col, resultado) => ({ formula: `SUM(${col}${primera}:${col}${ultima})`, result: resultado });
    const filaTotal = hoja.addRow({
      platillo: `TOTAL (${totales.cantidad} platillos)`,
      precio_venta: suma('C', totales.precio_venta),
      costo: suma('D', totales.costo),
      margen_bruto: suma('E', totales.margen_bruto)
    });
    filaTotal.font = { bold: true };
    ['precio_venta', 'costo', 'margen_bruto'].forEach((k) => { filaTotal.getCell(k).numFmt = FORMATO_MONTO; });
    for (let c = 1; c <= COLUMNAS.length; c++) {
      const celda = filaTotal.getCell(c);
      celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR_TOTAL } };
      celda.border = { top: { style: 'thin', color: { argb: COLOR_ENCABEZADO } } };
    }
  }

  hoja.autoFilter = { from: 'A5', to: 'F5' };

  return workbook.xlsx.writeBuffer();
};
