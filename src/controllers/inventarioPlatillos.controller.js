import {
  obtenerResumenCards,
  listarCategorias,
  listarPlatillos,
  obtenerDetallePlatillo,
  listarIngredientesDisponibles,
  listarUnidadesMedida,
  agregarIngredienteAPlatillo,
  quitarIngredienteDePlatillo,
  obtenerResumenEdicion,
  actualizarPlatillo,
  eliminarPlatillo,
  reactivarPlatillo
} from '../models/inventarioPlatillos.model.js';
// Reutiliza la consulta existente de /api/dishes/restaurants (módulo Crear platillo)
import { listarRestaurantes } from '../models/platillo.model.js';
import { generarExcelPlatillos } from '../utils/reportes/platillosExcel.js';
import { generarPdfPlatillos } from '../utils/reportes/platillosPdf.js';

// Orden opcional del reporte (se aplica en memoria, no cambia la consulta).
// Los valores nulos siempre van al final.
const aNum = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
const compararNumeros = (campo, direccion) => (a, b) => {
  const x = aNum(a[campo]);
  const y = aNum(b[campo]);
  if (x === null && y === null) return 0;
  if (x === null) return 1;
  if (y === null) return -1;
  return direccion === 'asc' ? x - y : y - x;
};

const ORDENES_REPORTE = {
  nombre: { etiqueta: 'Nombre A-Z', comparar: (a, b) => String(a.platillo).localeCompare(String(b.platillo), 'es') },
  margen_asc: { etiqueta: 'Menor %M/costo', comparar: compararNumeros('pct_margen_costo', 'asc') },
  margen_desc: { etiqueta: 'Mayor %M/costo', comparar: compararNumeros('pct_margen_costo', 'desc') },
  costo_desc: { etiqueta: 'Mayor costo', comparar: compararNumeros('costo', 'desc') },
  precio_desc: { etiqueta: 'Mayor precio de venta', comparar: compararNumeros('precio_venta', 'desc') }
};

const LIMITE_MAXIMO_REPORTE = 10000;

const FORMATOS_REPORTE = {
  pdf: {
    generar: generarPdfPlatillos,
    contentType: 'application/pdf',
    extension: 'pdf'
  },
  xlsx: {
    generar: generarExcelPlatillos,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    extension: 'xlsx'
  }
};

// Botón "Exportar" (PDF / Excel). Solo lectura: reutiliza la misma consulta
// de la tabla principal (fn_filtrar_platillos) con los mismos filtros.
export const getReportePlatillos = async (req, res, next) => {
  try {
    const formato = String(req.query.formato || '').toLowerCase();
    const config = FORMATOS_REPORTE[formato];

    if (!config) {
      return res.status(400).json({
        status: 'error',
        message: 'El parámetro formato debe ser "pdf" o "xlsx"'
      });
    }

    const search = req.query.search?.trim() || null;
    const categoriaId = req.query.categoria_id ? Number(req.query.categoria_id) : null;
    const restauranteId = req.query.restaurante_id ? Number(req.query.restaurante_id) : null;
    const margenMax = req.query.margen_max !== undefined && req.query.margen_max !== ''
      ? Number(req.query.margen_max)
      : null;

    if (categoriaId !== null && !Number.isInteger(categoriaId)) {
      return res.status(400).json({ status: 'error', message: 'categoria_id debe ser un número entero' });
    }
    if (restauranteId !== null && !Number.isInteger(restauranteId)) {
      return res.status(400).json({ status: 'error', message: 'restaurante_id debe ser un número entero' });
    }
    if (margenMax !== null && !Number.isFinite(margenMax)) {
      return res.status(400).json({ status: 'error', message: 'margen_max debe ser un número (porcentaje sobre costo)' });
    }

    const ordenClave = req.query.orden ? String(req.query.orden) : null;
    const orden = ordenClave ? ORDENES_REPORTE[ordenClave] : null;
    if (ordenClave && !orden) {
      return res.status(400).json({
        status: 'error',
        message: `orden debe ser uno de: ${Object.keys(ORDENES_REPORTE).join(', ')}`
      });
    }

    const limite = req.query.limite ? Number(req.query.limite) : null;
    if (limite !== null && (!Number.isInteger(limite) || limite < 1 || limite > LIMITE_MAXIMO_REPORTE)) {
      return res.status(400).json({
        status: 'error',
        message: `limite debe ser un número entero entre 1 y ${LIMITE_MAXIMO_REPORTE}`
      });
    }

    // fn_filtrar_platillos también devuelve inactivos; el reporte solo lleva activos.
    // margen_max: solo platillos cuyo %M sobre costo sea menor o igual al valor indicado.
    let platillos = (await listarPlatillos({ search, categoriaId, restauranteId }))
      .filter((p) => p.activo)
      .filter((p) => margenMax === null
        || (p.pct_margen_costo !== null && Number(p.pct_margen_costo) <= margenMax));

    // orden y limite se aplican después de filtrar (p. ej. "los 10 con menor %M/costo")
    if (orden) platillos = [...platillos].sort(orden.comparar);
    if (limite !== null) platillos = platillos.slice(0, limite);

    let restauranteNombre = null;
    if (restauranteId) {
      const restaurantes = await listarRestaurantes();
      restauranteNombre = restaurantes.find((r) => r.id === restauranteId)?.nombre_restaurante
        || `#${restauranteId}`;
    }

    const filtros = {
      search,
      categoriaNombre: categoriaId ? platillos[0]?.categoria || `#${categoriaId}` : null,
      restauranteNombre,
      margenMax,
      ordenEtiqueta: orden?.etiqueta ?? null,
      limite
    };

    const archivo = await config.generar(platillos, filtros);
    const fecha = new Date().toISOString().slice(0, 10);

    res.setHeader('Content-Type', config.contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="reporte-platillos-${fecha}.${config.extension}"`
    );
    res.setHeader('Cache-Control', 'no-store');
    res.send(Buffer.from(archivo));
  } catch (error) {
    next(error);
  }
};

// Cards del encabezado (total de platillos, total de categorías de platillo)
export const getResumen = async (req, res, next) => {
  try {
    const data = await obtenerResumenCards();
    res.json({ status: 'ok', data });
  } catch (error) {
    next(error);
  }
};

// Combo de categorías (filtro de la tabla)
export const getCategorias = async (req, res, next) => {
  try {
    const data = await listarCategorias();
    res.json({ status: 'ok', data });
  } catch (error) {
    next(error);
  }
};

// Tabla principal (soporta ?search= y ?categoria_id=)
export const getPlatillos = async (req, res, next) => {
  try {
    const { search, categoria_id, restaurante_id } = req.query;

    // restaurante_id es opcional; sin él la tabla se comporta igual que antes
    const restauranteId = restaurante_id ? Number(restaurante_id) : null;
    if (restauranteId !== null && !Number.isInteger(restauranteId)) {
      return res.status(400).json({ status: 'error', message: 'restaurante_id debe ser un número entero' });
    }

    const data = await listarPlatillos({
      search: search?.trim() || null,
      categoriaId: categoria_id ? Number(categoria_id) : null,
      restauranteId
    });
    res.json({ status: 'ok', data });
  } catch (error) {
    next(error);
  }
};

// Botón "Ver": encabezado del modal + tabla de ingredientes
export const getDetalle = async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = await obtenerDetallePlatillo(id);

    if (!data.encabezado) {
      return res.status(404).json({ status: 'error', message: 'El platillo no existe' });
    }

    res.json({ status: 'ok', data });
  } catch (error) {
    next(error);
  }
};

// Combo "agregar ingrediente" del modal Editar (solo ingredientes activos)
export const getIngredientesDisponibles = async (req, res, next) => {
  try {
    const data = await listarIngredientesDisponibles();
    res.json({ status: 'ok', data });
  } catch (error) {
    next(error);
  }
};

// Combo "unidad de medida" del modal Editar
export const getUnidadesMedida = async (req, res, next) => {
  try {
    const data = await listarUnidadesMedida();
    res.json({ status: 'ok', data });
  } catch (error) {
    next(error);
  }
};

// Botón "Agregar ingrediente": se guarda de inmediato
export const postAgregarIngrediente = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { ingrediente_id, cantidad, unidad_id } = req.body;

    if (!ingrediente_id || cantidad === undefined || cantidad <= 0) {
      return res.status(400).json({
        status: 'error',
        message: 'ingrediente_id y cantidad (mayor a 0) son requeridos'
      });
    }

    await agregarIngredienteAPlatillo({
      platilloId: id,
      ingredienteId: ingrediente_id,
      cantidad,
      unidadId: unidad_id
    });

    const data = await obtenerResumenEdicion(id);
    res.json({ status: 'ok', message: 'Ingrediente agregado a la receta', data });
  } catch (error) {
    if (error.message?.includes('descontinuado') || error.message?.includes('no existe')) {
      return res.status(422).json({ status: 'error', message: error.message });
    }
    next(error);
  }
};

// Quitar una línea de la receta
export const deleteIngredienteDePlatillo = async (req, res, next) => {
  try {
    const { id, ingredienteId } = req.params;
    await quitarIngredienteDePlatillo({ platilloId: id, ingredienteId });

    const data = await obtenerResumenEdicion(id);
    res.json({ status: 'ok', message: 'Ingrediente quitado de la receta', data });
  } catch (error) {
    if (error.message?.includes('no está en la receta')) {
      return res.status(422).json({ status: 'error', message: error.message });
    }
    next(error);
  }
};

// Botón "Guardar cambios" (nombre / categoría / precio de venta)
export const putActualizarPlatillo = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { nombre_platillo, categoria_id, precio_venta } = req.body;

    await actualizarPlatillo({
      id,
      nombre: nombre_platillo,
      categoriaId: categoria_id,
      precioVenta: precio_venta
    });

    res.json({ status: 'ok', message: 'Platillo actualizado' });
  } catch (error) {
    if (error.message?.includes('Ya existe un platillo') || error.message?.includes('no existe')) {
      return res.status(422).json({ status: 'error', message: error.message });
    }
    next(error);
  }
};

// Botón "Eliminar" (baja lógica, siempre activo=false)
export const deletePlatillo = async (req, res, next) => {
  try {
    const { id } = req.params;
    await eliminarPlatillo(id);
    res.json({ status: 'ok', message: 'Platillo desactivado correctamente' });
  } catch (error) {
    next(error);
  }
};

// NUEVO: Botón "Activar" (reactiva un platillo dado de baja)
export const putReactivarPlatillo = async (req, res, next) => {
  try {
    const { id } = req.params;
    await reactivarPlatillo(id);
    res.json({ status: 'ok', message: 'Platillo reactivado correctamente' });
  } catch (error) {
    if (error.message?.includes('no existe')) {
      return res.status(422).json({ status: 'error', message: error.message });
    }
    next(error);
  }
};
