const express = require('express');
const { getErrorMessage } = require('../utils/http');
const router = express.Router();
const nodemailer = require('nodemailer');
require('dotenv').config();
const { auth, requireAdmin } = require('../middleware/auth');
const Feedback = require('../models/Feedback');
const User = require('../models/User');

// Configurar transporte de email (Gmail SMTP)
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD
  }
});

const escapeHtml = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

// 1. Enviar feedback / pesquisa de satisfação
router.post('/', auth, async (req, res) => {
  try {
    const { rating, category, message, featureRequest } = req.body;
    const user = await User.findById(req.user._id);

    // Salvar no banco
    const feedback = await Feedback.create({
      user: req.user._id,
      rating,
      category,
      message,
      featureRequest
    });

    // Enviar email para o desenvolvedor
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: process.env.DEV_EMAIL,
      replyTo: user.email,
      subject: `📊 Feedback Meu Caminho de Luz - ${escapeHtml(category)} - Nota: ${rating}/5`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
          <h2 style="color: #297a2e;">Novo Feedback Recebido!</h2>
          <p><strong>Usuário:</strong> ${escapeHtml(user.name)} (${escapeHtml(user.email)})</p>
          <p><strong>Nota:</strong> ${'⭐'.repeat(rating)}${'☆'.repeat(5 - rating)} (${rating}/5)</p>
          <p><strong>Categoria:</strong> ${escapeHtml(category)}</p>
          <hr/>
          <h3>Mensagem:</h3>
          <p style="background: #f8fafb; padding: 15px; border-radius: 8px;">
            ${escapeHtml(message || '(sem mensagem)')}
          </p>
          ${featureRequest ? `
            <h3>Sugestão de funcionalidade:</h3>
            <p style="background: #fff8e1; padding: 15px; border-radius: 8px;">
              ${escapeHtml(featureRequest)}
            </p>
          ` : ''}
          <hr/>
          <p style="color: #64748b; font-size: 12px;">
            Enviado em: ${new Date().toLocaleString('pt-BR')}
          </p>
        </div>
      `
    };

    // Auditoria 21/12/2026: e-mail é best-effort; feedback salvo = sucesso.
    await transporter.sendMail(mailOptions).catch(() => {});

    // Email de confirmação para o usuário
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: user.email,
      subject: 'Obrigado pelo seu feedback! 🙏',
      html: `
        <div style="font-family: Arial, sans-serif; padding: 30px; text-align: center;">
          <h2 style="color: #297a2e;">Obrigado, ${escapeHtml(user.name.split(' ')[0])}!</h2>
          <p>Seu feedback foi recebido e é muito importante para nós.</p>
          <p>Lemos cada mensagem pessoalmente.</p>
          <p style="margin-top: 30px; color: #64748b; font-size: 12px;">
            Equipe Meu Caminho de Luz
          </p>
        </div>
      `
    }).catch(() => {});

    res.json({
      success: true,
      message: 'Feedback enviado com sucesso!',
      feedbackId: feedback._id
    });

  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// 2. Obter estatísticas de feedback (admin)
// AUDITORIA 27 (item 9): antes, qualquer usuário logado podia ler.
router.get('/stats', auth, requireAdmin, async (req, res) => {
  try {
    const stats = await Feedback.aggregate([
      { $group: { _id: '$rating', count: { $sum: 1 } } }
    ]);
    res.json(stats);
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

module.exports = router;
