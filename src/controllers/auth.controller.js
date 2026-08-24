import bcrypt from 'bcrypt';
import crypto from 'crypto';
import {
  buscarUsuarioPorEmail,
  crearUsuario,
  guardarTokenReset,
  buscarUsuarioPorTokenReset,
  actualizarPasswordYLimpiarToken,
} from '../models/usuario.model.js';
import { generarToken } from '../utils/jwt.util.js';
import { enviarCorreoRecuperacion } from '../utils/mail.util.js';

const SALT_ROUNDS = 10;
const ROL_POR_DEFECTO = 'empleado';
const TOKEN_EXPIRA_MINUTOS = 30;

export const registrar = async (req, res, next) => {
  try {
    const { nombre, email } = req.body;
    const password = req.body.password || req.body.password_hash;

    if (!nombre || !email || !password) {
      return res.status(400).json({ status: 'error', message: 'Nombre, correo y contraseña son requeridos.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ status: 'error', message: 'La contraseña debe tener al menos 6 caracteres.' });
    }

    const existente = await buscarUsuarioPorEmail(email);
    if (existente) {
      return res.status(409).json({ status: 'error', message: 'Ya existe una cuenta registrada con este correo.' });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const nuevoUsuario = await crearUsuario({ nombre, email, passwordHash, rol: ROL_POR_DEFECTO });

    res.status(201).json({ status: 'ok', message: 'Cuenta creada exitosamente.', data: nuevoUsuario });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email } = req.body;
    const password = req.body.password || req.body.password_hash;

    if (!email || !password) {
      return res.status(400).json({ status: 'error', message: 'Correo y contraseña son requeridos.' });
    }

    const usuario = await buscarUsuarioPorEmail(email);
    if (!usuario) {
      return res.status(401).json({ status: 'error', message: 'Correo o contraseña incorrectos.' });
    }

    const passwordValido = await bcrypt.compare(password, usuario.password_hash);
    if (!passwordValido) {
      return res.status(401).json({ status: 'error', message: 'Correo o contraseña incorrectos.' });
    }

    const token = generarToken({ id: usuario.id, email: usuario.email, rol: usuario.rol });

    res.json({
      status: 'ok',
      data: {
        token,
        usuario: { id: usuario.id, nombre: usuario.nombre, email: usuario.email, rol: usuario.rol },
      },
    });
  } catch (error) {
    next(error);
  }
};

// ---- Nuevo: recuperar contraseña por correo ----

export const solicitarRecuperacion = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ status: 'error', message: 'El correo es requerido.' });
    }

    const usuario = await buscarUsuarioPorEmail(email);

    // Importante: responde "ok" exista o no el usuario, para no revelar
    // qué correos están registrados en el sistema (previene enumeración de usuarios).
    if (usuario) {
      const token = crypto.randomBytes(32).toString('hex');
      const expiraEn = new Date(Date.now() + TOKEN_EXPIRA_MINUTOS * 60 * 1000);
      await guardarTokenReset(email, token, expiraEn);

      const enlaceReset = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;
      await enviarCorreoRecuperacion(email, enlaceReset);
    }

    res.json({
      status: 'ok',
      message: 'Si el correo está registrado, recibirás un enlace de recuperación en unos minutos.',
    });
  } catch (error) {
    next(error);
  }
};

export const restablecerPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;

    if (!token || !password) {
      return res.status(400).json({ status: 'error', message: 'Token y nueva contraseña son requeridos.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ status: 'error', message: 'La contraseña debe tener al menos 6 caracteres.' });
    }

    const usuario = await buscarUsuarioPorTokenReset(token);
    if (!usuario) {
      return res.status(400).json({ status: 'error', message: 'El enlace es inválido o ya expiró. Solicita uno nuevo.' });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    await actualizarPasswordYLimpiarToken(usuario.id, passwordHash);

    res.json({ status: 'ok', message: 'Contraseña actualizada. Ya puedes iniciar sesión.' });
  } catch (error) {
    next(error);
  }
};