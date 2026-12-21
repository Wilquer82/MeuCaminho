const express = require('express');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const router = express.Router();

const { auth } = require('../middleware/auth');
const { loginRateLimiter } = require('../middleware/rateLimit');
const { sendMailSafe, isMailConfigured, verifyMail } = require('../utils/mailer');
const { getErrorMessage } = require('../utils/http');
const User = require('../models/User');
const Progress = require('../models/Progress');
const XpEvent = require('../models/XpEvent');
const VerseFavorite = require('../models/VerseFavorite');
const BibleHistory = require('../models/BibleHistory');
const VerseAnnotation = require('../models/VerseAnnotation');
const ReadingPreference = require('../models/ReadingPreference');
const BibleReading = require('../models/BibleReading');
const ReadingSession = require('../models/ReadingSession');
const ReviewCompletion = require('../models/ReviewCompletion');
const WordStudyCompletion = require('../models/WordStudyCompletion');
const VideoCompletion = require('../models/VideoCompletion');
const CuriosityCompletion = require('../models/CuriosityCompletion');
const Feedback = require('../models/Feedback');
const Subscription = require('../models/Subscription');
const Lesson = require('../models/Lesson');
const Devotional = require('../models/Devotional');
const Mission = require('../models/Mission');
const TheologyUnit = require('../models/TheologyUnit');
const CampaignInterest = require('../models/CampaignInterest');
const PlanActivation = require('../models/PlanActivation');
const PushSubscription = require('../models/PushSubscription');


const sanitizeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  plan: user.plan,
  founder: Boolean(user.founder),
  role: user.role || 'user',
  subscriptionId: user.subscriptionId,
  subscriptionExpires: user.subscriptionExpires,
  dailyLessonsCompleted: user.dailyLessonsCompleted,
  streakFreezes: user.streakFreezes,
  xp: user.xp,
  level: user.level,
  streak: user.streak,
  lastActive: user.lastActive,
  activeCategory: user.activeCategory,
  selectedMissionPlan: user.selectedMissionPlan,
  unlockedAchievements: user.unlockedAchievements || [],
  lessonsCompleted: user.lessonsCompleted || [],
  quizScore: user.quizScore || 0,
  quizAnswered: user.quizAnswered || 0,
  quizCorrect: user.quizCorrect || 0,
  bestStreak: user.bestStreak || 0,
  firstAccess: user.firstAccess,
  bookProgress: user.bookProgress || [],
  friends: user.friends || [],
  duoPartner: user.duoPartner || null,
  createdAt: user.createdAt
});


const createToken = (user) => {
  return jwt.sign(
    { _id: user._id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
};

// AUDITORIA 27 (item 9): o admin é o e-mail definido em ADMIN_EMAIL no
// ambiente. Sem ADMIN_EMAIL configurado, ninguém é admin e as rotas admin
// ficam fechadas (fail closed).
// Auditoria 21/12/2026: reconcilia o papel com ADMIN_EMAIL — promove só
// conta JÁ existente (login), nunca no cadastro público (quem se cadastra
// com o e-mail do admin não vira admin), e rebaixa quem não é mais o admin.
const promoteAdminIfConfigured = (user) => {
  const adminEmail = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (adminEmail && user.email === adminEmail) user.role = 'admin';
  else if (user.role === 'admin') user.role = 'user';
};

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);


// POST /api/auth/register - Registrar um novo usuário
router.post('/register', loginRateLimiter, async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    const normalizedName = String(name || '').trim();
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!normalizedName || !normalizedEmail || !String(password || '').trim()) {
      return res.status(400).json({ message: 'Nome, e-mail e senha são obrigatórios.' });
    }

    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({ message: 'Informe um e-mail válido.' });
    }

    if (String(password).length < 8) {
      return res.status(400).json({ message: 'A senha deve ter pelo menos 8 caracteres.' });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ message: 'Este e-mail já está cadastrado.' });
    }

    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      password: String(password)
    });

    await user.save();

    const token = createToken(user);
    res.status(201).json({
      token,
      user: sanitizeUser(user)
    });
  } catch (error) {
    res.status(500).json({ message: getErrorMessage(error, 'Erro ao cadastrar usuário.') });
  }
});


// POST /api/auth/login - Fazer login
router.post('/login', loginRateLimiter, async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!normalizedEmail || !String(password || '').trim()) {
      return res.status(400).json({ message: 'Informe e-mail e senha para continuar.' });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(401).json({ message: 'E-mail ou senha inválidos.' });
    }

    const isMatch = await user.matchPassword(String(password));
    if (!isMatch) {
      return res.status(401).json({ message: 'E-mail ou senha inválidos.' });
    }

    // AUDITORIA 27 (item 8): alerta de login estranho. Se o IP mudou desde
    // o último login, registra o aviso e tenta avisar por e-mail (best-effort,
    // nunca bloqueia o login se o SMTP estiver fora).
    const currentIp = req.ip || req.connection?.remoteAddress || 'unknown';
    const currentUa = req.headers['user-agent'] || '';
    const strangeLogin = Boolean(user.lastLoginIp) && user.lastLoginIp !== currentIp;

    user.lastLoginIp = currentIp;
    user.lastLoginAt = new Date();
    user.lastLoginUserAgent = currentUa;
    promoteAdminIfConfigured(user);
    await user.save();

    if (strangeLogin) {
      console.warn(`⚠️ Login de IP diferente para ${user.email}: IP atual ${currentIp} (anterior ${user.lastLoginIp})`);
      sendMailSafe({
        to: user.email,
        subject: 'Novo login no Meu Caminho de Luz',
        text: `Olá, ${user.name}.\n\nDetectamos um login na sua conta a partir de um IP diferente do habitual (${currentIp}).\n\nSe foi você, pode ignorar este e-mail. Se não foi, redefina sua senha o quanto antes.\n\nEquipe Meu Caminho de Luz`
      });
    }

    const token = createToken(user);
    res.json({
      token,
      user: sanitizeUser(user)
    });
  } catch (error) {
    res.status(500).json({ message: getErrorMessage(error, 'Erro ao entrar.') });
  }
});


// POST /api/auth/forgot-password - Solicitar redefinição de senha
// AUDITORIA 27 (item 15): não existia fluxo de "esqueci a senha". O token
// é aleatório, guardado com hash SHA-256, expira em 30 minutos e é de uso
// único. A resposta é sempre a mesma, exista a conta ou não (não vazar
// se o e-mail está cadastrado). Sem SMTP configurado, 503 (mesmo padrão
// do Stripe neste projeto) — e o 503 vem antes da busca do usuário, para
// não revelar se o e-mail existe quando o envio está fora.
router.post('/forgot-password', loginRateLimiter, async (req, res) => {
  try {
    if (!isMailConfigured() || !(await verifyMail())) {
      return res.status(503).json({ message: 'Redefinição por e-mail não configurada neste ambiente.' });
    }

    const { email } = req.body || {};
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail) {
      return res.status(400).json({ message: 'Informe o e-mail.' });
    }

    const genericMessage = 'Se existir uma conta com esse e-mail, enviamos o link de redefinição.';
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) return res.json({ message: genericMessage });

    const token = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(token).digest('hex');
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    const baseUrl = (process.env.FRONTEND_URL || 'https://meucaminho.onrender.com').replace(/\/$/, '');
    const resetUrl = `${baseUrl}/reset-password?token=${token}`;
    await sendMailSafe({
      to: user.email,
      subject: 'Redefinir senha — Meu Caminho de Luz',
      text: `Olá, ${user.name}.\n\nVocê pediu para redefinir a senha da sua conta no Meu Caminho de Luz.\n\nUse este link (válido por 30 minutos, uso único):\n${resetUrl}\n\nSe não foi você, pode ignorar este e-mail.\n\nEquipe Meu Caminho de Luz`
    });

    return res.json({ message: genericMessage });
  } catch (error) {
    res.status(500).json({ message: getErrorMessage(error, 'Erro ao solicitar redefinição.') });
  }
});


// POST /api/auth/reset-password - Redefinir a senha com o token
router.post('/reset-password', loginRateLimiter, async (req, res) => {
  try {
    const { token, password } = req.body || {};
    if (!token || !password || String(password).length < 8) {
      return res.status(400).json({ message: 'Token e senha (mínimo 8 caracteres) são obrigatórios.' });
    }

    const hashedToken = crypto.createHash('sha256').update(String(token)).digest('hex');
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() }
    });
    if (!user) {
      return res.status(400).json({ message: 'Link inválido ou expirado.' });
    }

    user.password = String(password); // o hook pre('save') gera o hash
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.json({ message: 'Senha redefinida com sucesso.' });
  } catch (error) {
    res.status(500).json({ message: getErrorMessage(error, 'Erro ao redefinir a senha.') });
  }
});


// POST /api/auth/refresh - Renovar o token (silentRefresh do frontend)
router.post('/refresh', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'Usuário não encontrado.' });
    }
    const token = createToken(user);
    res.json({ token, user: sanitizeUser(user) });
  } catch (error) {
    res.status(500).json({ message: getErrorMessage(error, 'Erro ao renovar token.') });
  }
});


// GET /api/auth/me - Obter dados do usuário logado
router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'Usuário não encontrado.' });
    }

    res.json({
      user: sanitizeUser(user)
    });
  } catch (error) {
    res.status(500).json({ message: getErrorMessage(error, 'Erro ao carregar usuário.') });
  }
});


// PATCH /api/auth/me - Atualizar dados do usuário
router.patch('/me', auth, async (req, res) => {
  try {
    // SEGURANÇA (sprint 1): só campos seguros. plan, xp, level, streak,
    // streakFreezes, subscriptionExpires e quizScore NUNCA vêm do cliente —
    // plano só muda via webhook do Stripe e XP só via rotas de conclusão.
    const allowedUpdates = [
      'name',
      'activeCategory',
      'selectedMissionPlan',
      'firstAccess'
    ];

    const updates = {};
    Object.keys(req.body || {}).forEach((key) => {
      if (allowedUpdates.includes(key)) {
        updates[key] = req.body[key];
      }
    });

    if (updates.name !== undefined) {
      updates.name = String(updates.name).trim().slice(0, 80);
      if (!updates.name) return res.status(400).json({ message: 'O nome não pode ficar vazio.' });
    }
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'Nenhum campo válido para atualizar.' });
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
    if (!user) {
      return res.status(404).json({ message: 'Usuário não encontrado.' });
    }

    res.json({
      user: sanitizeUser(user),
      message: 'Dados do usuário atualizados.'
    });
  } catch (error) {
    res.status(500).json({ message: getErrorMessage(error, 'Erro ao atualizar usuário.') });
  }
});


// DELETE /api/auth/me - Excluir a própria conta e os dados associados
// LGPD (direito de eliminação): exige a senha atual e a confirmação
// textual "EXCLUIR" no corpo, para um clique acidental ou um token
// vazado sozinho não apagarem a conta. Apaga os registros do usuário
// e remove o id dele das listas compartilhadas (lições/devocionais/
// missões concluídas, amigos), sem tocar nos dados de outras pessoas.
router.delete('/me', auth, async (req, res) => {
  try {
    const { password, confirmText } = req.body || {};
    if (confirmText !== 'EXCLUIR' || !String(password || '')) {
      return res.status(400).json({
        message: 'Para excluir a conta, informe sua senha e digite EXCLUIR para confirmar.'
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'Usuário não encontrado.' });
    }

    const isMatch = await user.matchPassword(String(password));
    if (!isMatch) {
      return res.status(401).json({ message: 'Senha incorreta. A conta não foi excluída.' });
    }

    const userId = user._id;
    await Promise.all([
      Progress.deleteMany({ user: userId }),
      XpEvent.deleteMany({ user: userId }),
      VerseFavorite.deleteMany({ user: userId }),
      BibleHistory.deleteMany({ user: userId }),
      VerseAnnotation.deleteMany({ user: userId }),
      ReadingPreference.deleteMany({ user: userId }),
      BibleReading.deleteMany({ user: userId }),
      ReadingSession.deleteMany({ user: userId }),
      ReviewCompletion.deleteMany({ user: userId }),
      WordStudyCompletion.deleteMany({ user: userId }),
      VideoCompletion.deleteMany({ user: userId }),
      CuriosityCompletion.deleteMany({ user: userId }),
      Feedback.deleteMany({ user: userId }),
      Subscription.deleteMany({ user: userId }),
      CampaignInterest.deleteMany({ $or: [{ user: userId }, { email: user.email }] }),
      PlanActivation.deleteMany({ $or: [{ user: userId }, { email: user.email }] }),
      PlanActivation.updateMany({ activatedBy: user.email }, { $set: { activatedBy: 'conta-excluida' } }),
      PushSubscription.deleteMany({ user: userId }),
      Lesson.updateMany({ completedBy: userId }, { $pull: { completedBy: userId } }),
      Devotional.updateMany({ completedBy: userId }, { $pull: { completedBy: userId } }),
      TheologyUnit.updateMany({ completedBy: userId }, { $pull: { completedBy: userId } }),
      Mission.updateMany(
        { 'completedBy.user': userId },
        { $pull: { completedBy: { user: userId } } }
      ),
      User.updateMany({ friends: userId }, { $pull: { friends: userId } }),
      User.updateMany({ duoPartner: userId }, { $unset: { duoPartner: '' } })
    ]);

    await User.findByIdAndDelete(userId);

    res.json({ message: 'Conta e dados associados excluídos.' });
  } catch (error) {
    res.status(500).json({ message: getErrorMessage(error, 'Erro ao excluir a conta.') });
  }
});


module.exports = router;
