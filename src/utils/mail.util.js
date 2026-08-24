import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
dotenv.config();

const transporter = nodemailer.createTransport({
  service: 'gmail', // o 'host'/'port' si usas otro proveedor (SendGrid, etc.)
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS, // App Password de Gmail, no la contraseña normal
  },
});

export const enviarCorreoRecuperacion = async (destinatario, enlaceReset) => {
  await transporter.sendMail({
    from: `"CDP - Sistema de Costeo" <${process.env.EMAIL_USER}>`,
    to: destinatario,
    subject: 'Recupera tu contraseña',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto;">
        <h2 style="color: #E05A30;">Recuperar contraseña</h2>
        <p>Recibimos una solicitud para restablecer tu contraseña. Haz clic en el siguiente botón para continuar:</p>
        <a href="${enlaceReset}"
           style="display:inline-block; background:#E05A30; color:#fff; padding:10px 20px; border-radius:8px; text-decoration:none; margin:16px 0;">
          Restablecer contraseña
        </a>
        <p style="color:#666; font-size:13px;">Este enlace expira en 30 minutos. Si no solicitaste este cambio, ignora este correo.</p>
      </div>
    `,
  });
};