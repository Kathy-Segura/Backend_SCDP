// Utilidades compartidas por los reportes de platillos (Excel y PDF).
// Solo transforman datos ya leídos de fn_filtrar_platillos; no consultan la BD.

const ZONA_HORARIA = 'America/Managua';

const formatoNumero = new Intl.NumberFormat('es-NI', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

// pg devuelve NUMERIC como string: se convierte a número (o null si viene vacío)
export const aNumero = (valor) => {
  if (valor === null || valor === undefined || valor === '') return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
};

export const formatearNumero = (valor) => {
  const n = aNumero(valor);
  return n === null ? '-' : formatoNumero.format(n);
};

// Montos en córdobas, igual que la tabla del front (cs() en utils.ts): "C$ 266.00"
export const MONEDA = 'C$';

export const formatearMoneda = (valor) => {
  const n = aNumero(valor);
  return n === null ? '-' : `${MONEDA} ${formatoNumero.format(n)}`;
};

// Columna combinada "M Bruto / %M costo", p. ej. "C$ 219.91 / 477.08 %"
export const formatearMargen = (margenBruto, pctMargenCosto) => {
  const pct = aNumero(pctMargenCosto);
  const pctTexto = pct === null ? '-' : `${formatoNumero.format(pct)} %`;
  return `${formatearMoneda(margenBruto)} / ${pctTexto}`;
};

export const fechaGeneracion = () =>
  new Intl.DateTimeFormat('es-NI', {
    timeZone: ZONA_HORARIA,
    dateStyle: 'short',
    timeStyle: 'short'
  }).format(new Date());

// Texto con los filtros aplicados, para el encabezado del reporte
export const describirFiltros = ({ search, categoriaNombre, restauranteNombre, margenMax, ordenEtiqueta, limite }) => {
  const partes = [];
  if (restauranteNombre) partes.push(`Restaurante: ${restauranteNombre}`);
  if (categoriaNombre) partes.push(`Categoría: ${categoriaNombre}`);
  if (margenMax !== null && margenMax !== undefined) {
    partes.push(`%M costo hasta ${formatoNumero.format(margenMax)} %`);
  }
  if (search) partes.push(`Búsqueda: "${search}"`);
  if (ordenEtiqueta) partes.push(`Orden: ${ordenEtiqueta}`);
  if (limite) partes.push(`Primeros ${limite}`);
  return partes.length ? partes.join('   |   ') : 'Sin filtros (todos los platillos activos)';
};

export const COLUMNAS = [
  { clave: 'platillo', titulo: 'Platillo' },
  { clave: 'categoria', titulo: 'Categoría' },
  { clave: 'precio_venta', titulo: 'Precio venta' },
  { clave: 'costo', titulo: 'Costo Unit' },
  { clave: 'margen', titulo: 'M Bruto / %M costo' }
];
