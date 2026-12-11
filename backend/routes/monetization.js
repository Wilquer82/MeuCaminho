const express = require('express');
const jwt = require('jsonwebtoken');
const router = express.Router();

const { auth } = require('../middleware/auth');
const { authRateLimiter } = require('../middleware/rateLimit');
const { getErrorMessage } = require('../utils/http');
const User = require('../models/User');
const CampaignInterest = require('../models/CampaignInterest');
const PlanActivation = require('../models/PlanActivation');

// Ponto 5 — monetização sem checkout dentro do app (por enquanto):
// desafio gratuito de 7 dias -> lista Fundador -> ativação manual após
// Pix/Kiwify fora do app. Nenhuma rota aqui cobra ninguém; o link de
// checkout só aparece se Wilquer configurar FOUNDER_CHECKOUT_URL.

const LISTS = ['challenge7', 'founder'];
const SOURCES = ['kiwify', 'pix', 'manual', 'other'];
const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

// Admin = e-mail de ADMIN_EMAIL (fail closed se não configurado, salvo
// role admin já promovida por esse mesmo e-mail no login/cadastro).
const requireAdminEmail = (req, res, next) => {
  const adminEmail = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const isAdmin = adminEmail
    ? req.user?.email === adminEmail
    : req.user?.role === 'admin';
  if (!isAdmin) {
    return res.status(403).json({ message: 'Acesso restrito a administradores.' });
  }
  return next();
};

// Auth opcional no registro de interesse: logado vincula a conta;
// deslogado captura só nome/e-mail com consentimento.
const optionalUser = async (req) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  try {
    const decoded = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET);
    return await User.findById(decoded._id);
  } catch {
    return null;
  }
};

// GET /api/monetization/config — estado público das vendas.
// Sem FOUNDER_CHECKOUT_URL, vendas fechadas e nenhum link é exposto.
router.get('/config', (req, res) => {
  const checkoutUrl = String(process.env.FOUNDER_CHECKOUT_URL || '').trim();
  res.json({
    challengeOpen: true,
    founderSalesOpen: Boolean(checkoutUrl),
    checkoutUrl: checkoutUrl || null
  });
});

// POST /api/monetization/interest — entrar na lista do desafio/Fundador.
// Idempotente por lista+e-mail; exige consentimento explícito (LGPD).
router.post('/interest', authRateLimiter, async (req, res) => {
  try {
    const { list, email, name, source, consent } = req.body || {};
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!LISTS.includes(list)) {
      return res.status(400).json({ message: 'Lista inválida.' });
    }
    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({ message: 'Informe um e-mail válido.' });
    }
    if (consent !== true) {
      return res.status(400).json({
        message: 'Para entrar na lista, autorize o uso do seu e-mail para avisos do desafio/Fundador.'
      });
    }

    const user = await optionalUser(req);
    const now = new Date();
    const existing = await CampaignInterest.findOne({ list, email: normalizedEmail });
    if (existing) {
      if (user && !existing.user) existing.user = user._id;
      if (name && !existing.name) existing.name = String(name).trim().slice(0, 120);
      existing.updatedAt = now;
      await existing.save();
      return res.json({ ok: true, alreadyRegistered: true, list });
    }

    await CampaignInterest.create({
      list,
      email: normalizedEmail,
      name: name ? String(name).trim().slice(0, 120) : undefined,
      user: user?._id,
      source: source ? String(source).trim().slice(0, 60) : 'app',
      consentAt: now,
      createdAt: now,
      updatedAt: now
    });
    return res.status(201).json({ ok: true, alreadyRegistered: false, list });
  } catch (err) {
    if (err?.code === 11000) {
      return res.json({ ok: true, alreadyRegistered: true, list: req.body?.list });
    }
    return res.status(500).json({ message: getErrorMessage(err) });
  }
});

// GET /api/monetization/me/interests — listas em que estou (logado).
router.get('/me/interests', auth, async (req, res) => {
  try {
    const interests = await CampaignInterest.find({ email: req.user.email })
      .select('list createdAt')
      .lean();
    res.json({ lists: interests.map((i) => i.list) });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// POST /api/monetization/admin/activate — ativação manual por e-mail.
// body: { email, plan: 'premium'|'lifetime'|'free', founder?, source?, note? }
// plan 'free' desativa. Premium ganha 30 dias se não vier expiresAt.
router.post('/admin/activate', auth, requireAdminEmail, async (req, res) => {
  try {
    const { email, plan, founder, source, note, expiresAt } = req.body || {};
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({ message: 'Informe um e-mail válido.' });
    }
    if (!['free', 'premium', 'lifetime'].includes(plan)) {
      return res.status(400).json({ message: 'Plano inválido.' });
    }
    const normalizedSource = SOURCES.includes(source) ? source : 'manual';

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({
        message: 'Nenhuma conta com esse e-mail. Peça para a pessoa criar a conta no app primeiro.'
      });
    }

    const activating = plan !== 'free';
    user.plan = plan;
    user.founder = activating ? Boolean(founder) : false;
    user.planSource = activating ? normalizedSource : undefined;
    user.planActivatedAt = activating ? new Date() : undefined;
    if (plan === 'lifetime') {
      user.subscriptionExpires = undefined;
    } else if (plan === 'premium') {
      const parsed = expiresAt ? new Date(expiresAt) : null;
      user.subscriptionExpires = parsed && !Number.isNaN(parsed.getTime())
        ? parsed
        : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    } else {
      user.subscriptionExpires = undefined;
    }
    await user.save();

    await PlanActivation.create({
      user: user._id,
      email: user.email,
      action: activating ? 'activate' : 'deactivate',
      plan,
      founder: user.founder,
      source: normalizedSource,
      activatedBy: req.user.email,
      note: note ? String(note).trim().slice(0, 280) : undefined
    });

    return res.json({
      ok: true,
      user: {
        email: user.email,
        plan: user.plan,
        founder: user.founder,
        subscriptionExpires: user.subscriptionExpires || null
      }
    });
  } catch (err) {
    return res.status(500).json({ message: getErrorMessage(err) });
  }
});

// GET /api/monetization/admin/funnel — funil mínimo, só admin.
// Contagens + últimas ativações; nenhum dado pessoal fora daqui.
router.get('/admin/funnel', auth, requireAdminEmail, async (req, res) => {
  try {
    const [challengeInterests, founderInterests, founders, premiumUsers, lifetimeUsers, recentActivations] =
      await Promise.all([
        CampaignInterest.countDocuments({ list: 'challenge7' }),
        CampaignInterest.countDocuments({ list: 'founder' }),
        User.countDocuments({ founder: true }),
        User.countDocuments({ plan: 'premium' }),
        User.countDocuments({ plan: 'lifetime' }),
        PlanActivation.find()
          .sort({ createdAt: -1 })
          .limit(10)
          .select('email action plan founder source activatedBy createdAt')
          .lean()
      ]);
    res.json({
      challengeInterests,
      founderInterests,
      foundersActivated: founders,
      premiumUsers,
      lifetimeUsers,
      recentActivations
    });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

module.exports = router;
