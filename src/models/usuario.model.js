import { pool } from '../config/db.js';

export const buscarUsuarioPorEmail = async (email) => {
  const result = await pool.query(
    'SELECT * FROM costeo_bc.usuarios WHERE email = $1 AND activo = true',
    [email]
  );
  return result.rows[0] || null;
};

export const crearUsuario = async ({ nombre, email, passwordHash, rol }) => {
  const result = await pool.query(
    `INSERT INTO costeo_bc.usuarios (nombre, email, password_hash, rol)
     VALUES ($1, $2, $3, $4)
     RETURNING id, nombre, email, rol, creado_en`,
    [nombre, email, passwordHash, rol]
  );
  return result.rows[0];
};

// ---- Nuevo: recuperación de contraseña ----

export const guardarTokenReset = async (email, token, expiraEn) => {
  await pool.query(
    `UPDATE costeo_bc.usuarios
     SET reset_token = $1, reset_token_expira = $2
     WHERE email = $3`,
    [token, expiraEn, email]
  );
};

export const buscarUsuarioPorTokenReset = async (token) => {
  const result = await pool.query(
    `SELECT * FROM costeo_bc.usuarios
     WHERE reset_token = $1 AND reset_token_expira > NOW() AND activo = true`,
    [token]
  );
  return result.rows[0] || null;
};

export const actualizarPasswordYLimpiarToken = async (id, nuevoPasswordHash) => {
  await pool.query(
    `UPDATE costeo_bc.usuarios
     SET password_hash = $1, reset_token = NULL, reset_token_expira = NULL
     WHERE id = $2`,
    [nuevoPasswordHash, id]
  );
};

