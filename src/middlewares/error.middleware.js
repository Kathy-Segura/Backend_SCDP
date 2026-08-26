// middlewares/errorHandler.js
export const errorHandler = (error, req, res, next) => {
  if (error.code === '23505') {
    const mensajesPorConstraint = {
      uk_ingredientes_nombre_unidad: 'Ya existe un ingrediente con ese nombre y esa unidad de medida',
      // agregar otros constraints únicos del proyecto
      // uk_platillos_nombre: 'Ya existe un platillo con ese nombre',
    };

    return res.status(409).json({
      status: 'error',
      message: mensajesPorConstraint[error.constraint] || 'El registro ya existe (valor duplicado)'
    });
  }

  console.error(error);
  res.status(500).json({
    status: 'error',
    message: 'Ocurrió un error inesperado'
  });
};

/*export const errorHandler = (err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    status: 'error',
    message: err.message || 'Error interno del servidor'
  });
};*/