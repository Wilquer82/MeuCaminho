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

const isMailConfigured = () => Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASSWORD);

// Verifica se o Gmail aceita as credenciais, com cache curto. Usado pelo
// forgot-password ANTES de buscar o usuário: se o e-mail estiver quebrado
// (senha de app errada/revogada), a rota devolve 503 em vez de prometer um
// link que nunca chega — sem revelar se a conta existe.
let verifyCache = { at: 0, ok: false };
const verifyMail = async () => {
  const transport = getTransporter();
  if (!transport) return false;
  const ttl = verifyCache.ok ? 10 * 60 * 1000 : 60 * 1000;
  if (Date.now() - verifyCache.at < ttl) return verifyCache.ok;
  try {
    await transport.verify();
    verifyCache = { at: Date.now(), ok: true };
  } catch (err) {
    console.warn('⚠️ Verificação de e-mail falhou:', err.message);
    verifyCache = { at: Date.now(), ok: false };
  }
  return verifyCache.ok;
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

module.exports = { sendMailSafe, isMailConfigured, verifyMail };
