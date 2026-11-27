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

// %M sobre costo ya viene en puntos porcentuales (p. ej. 165.34 -> "165.34 %")
export const formatearPorcentaje = (valor) => {
  const n = aNumero(valor);
  return n === null ? '-' : `${formatoNumero.format(n)} %`;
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

// Totales de la fila final del reporte (sobre las filas que se muestran,
// es decir, ya filtradas, ordenadas y limitadas)
export const calcularTotales = (platillos) => {
  const sumar = (campo) => platillos.reduce((s, p) => s + (aNumero(p[campo]) ?? 0), 0);
  const redondear = (n) => Math.round(n * 100) / 100;
  return {
    cantidad: platillos.length,
    precio_venta: redondear(sumar('precio_venta')),
    costo: redondear(sumar('costo')),
    margen_bruto: redondear(sumar('margen_bruto'))
  };
};

export const COLUMNAS = [
  { clave: 'platillo', titulo: 'Platillo' },
  { clave: 'categoria', titulo: 'Categoría' },
  { clave: 'precio_venta', titulo: 'Precio venta' },
  { clave: 'costo', titulo: 'Costo Unit' },
  { clave: 'margen_bruto', titulo: 'M Bruto' },
  { clave: 'pct_margen_costo', titulo: '%M/costo' }
];
