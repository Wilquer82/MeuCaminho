// Envio de e-mail best-effort (AUDITORIA 27 — itens 8 e 15).
// Reusa as credenciais SMTP já usadas pelo feedback (EMAIL_USER /
// EMAIL_PASSWORD). Se o SMTP não estiver configurado no ambiente, apenas
// registra o aviso e devolve false — nunca derruba a requisição.
const nodemailer = require('nodemailer');
require('dotenv').config();

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) return null;
  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD
    }
  });
  return transporter;
};

const sendMailSafe = async (options) => {
  const transport = getTransporter();
  if (!transport) {
    console.warn('⚠️ SMTP não configurado — e-mail não enviado para', options.to);
    return false;
  }
  try {
    await transport.sendMail({ from: process.env.EMAIL_USER, ...options });
    return true;
  } catch (err) {
    console.warn('⚠️ Falha ao enviar e-mail:', err.message);
    return false;
  }
};

module.exports = { sendMailSafe };
