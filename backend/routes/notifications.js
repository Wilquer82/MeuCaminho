const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/auth');
const { getErrorMessage } = require('../utils/http');
const User = require('../models/User');
const PushSubscription = require('../models/PushSubscription');
const { getVapidKeys, sendToUser } = require('../utils/push');
const { normalizeReminderTime } = require('../utils/reminders');

function prefsResponse(user, subscriptionCount) {
  const prefs = user.notificationPrefs || {};
  return {
    enabled: Boolean(prefs.enabled),
    hour: prefs.hour ?? 20,
    minute: prefs.minute ?? 0,
    subscriptionCount
  };
}

// Auditoria 21/12/2026: só provedores push conhecidos — endpoint
// arbitrário viraria POST do servidor para terceiros (SSRF/spam).
const PUSH_HOSTS = [
  'fcm.googleapis.com', 'updates.push.services.mozilla.com',
  'push.services.mozilla.com', 'web.push.apple.com',
  'notify.windows.com', 'wns2-am3p.notify.windows.com'
];
function isKnownPushHost(endpoint) {
  try {
    const { hostname, protocol } = new URL(endpoint);
    return protocol === 'https:' && PUSH_HOSTS.some(
      (h) => hostname === h || hostname.endsWith(`.${h}`)
    );
  } catch { return false; }
}

function validSubscription(body) {
  const endpoint = body?.endpoint;
  const p256dh = body?.keys?.p256dh;
  const authKey = body?.keys?.auth;
  if (typeof endpoint !== 'string' || endpoint.length > 2000 || !isKnownPushHost(endpoint)) return null;
  if (typeof p256dh !== 'string' || !p256dh || p256dh.length > 500) return null;
  if (typeof authKey !== 'string' || !authKey || authKey.length > 500) return null;
  return { endpoint, keys: { p256dh, auth: authKey } };
}

// GET /api/notifications/config — chave pública VAPID + estado real.
router.get('/config', auth, async (req, res) => {
  try {
    const { publicKey } = await getVapidKeys();
    const subscriptionCount = await PushSubscription.countDocuments({ user: req.user._id });
    res.json({ publicKey, ...prefsResponse(req.user, subscriptionCount) });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// POST /api/notifications/subscribe — salva a assinatura DESTE aparelho
// e liga o lembrete. Só o dono mexe nas próprias assinaturas.
router.post('/subscribe', auth, async (req, res) => {
  try {
    const subscription = validSubscription(req.body?.subscription);
    if (!subscription) {
      return res.status(400).json({ message: 'Assinatura de notificação inválida.' });
    }
    const time = req.body?.time ? normalizeReminderTime(req.body.time) : null;
    if (req.body?.time && !time) {
      return res.status(400).json({ message: 'Horário de lembrete inválido.' });
    }

    const existing = await PushSubscription.countDocuments({ user: req.user._id });
    const sameDevice = await PushSubscription.exists({ endpoint: subscription.endpoint, user: req.user._id });
    if (!sameDevice && existing >= 10) {
      return res.status(429).json({ message: 'Limite de aparelhos com lembrete atingido.' });
    }
    await PushSubscription.findOneAndUpdate(
      { endpoint: subscription.endpoint },
      {
        $set: {
          user: req.user._id,
          keys: subscription.keys,
          userAgent: String(req.headers['user-agent'] || '').slice(0, 300),
          updatedAt: new Date(),
          failureCount: 0
        },
        $setOnInsert: { createdAt: new Date() }
      },
      { upsert: true }
    );

    const update = { 'notificationPrefs.enabled': true };
    if (time) {
      update['notificationPrefs.hour'] = time.hour;
      update['notificationPrefs.minute'] = time.minute;
    }
    const user = await User.findByIdAndUpdate(req.user._id, { $set: update }, { new: true });
    const subscriptionCount = await PushSubscription.countDocuments({ user: req.user._id });
    res.json(prefsResponse(user, subscriptionCount));
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// DELETE /api/notifications/subscribe — remove a assinatura deste
// aparelho. Sem nenhum aparelho restante, o lembrete desliga de verdade.
router.delete('/subscribe', auth, async (req, res) => {
  try {
    const endpoint = req.body?.endpoint;
    if (typeof endpoint !== 'string' || !endpoint) {
      return res.status(400).json({ message: 'Informe o aparelho a remover.' });
    }
    await PushSubscription.deleteOne({ user: req.user._id, endpoint });
    const subscriptionCount = await PushSubscription.countDocuments({ user: req.user._id });
    let user = req.user;
    if (subscriptionCount === 0) {
      user = await User.findByIdAndUpdate(
        req.user._id,
        { $set: { 'notificationPrefs.enabled': false } },
        { new: true }
      );
    }
    res.json(prefsResponse(user, subscriptionCount));
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// PUT /api/notifications/prefs — trocar horário / desligar sem remover
// aparelho. Ligar sem assinatura é recusado: nada de estado falso.
router.put('/prefs', auth, async (req, res) => {
  try {
    const update = {};
    if (req.body?.time !== undefined) {
      const time = normalizeReminderTime(req.body.time);
      if (!time) return res.status(400).json({ message: 'Horário de lembrete inválido.' });
      update['notificationPrefs.hour'] = time.hour;
      update['notificationPrefs.minute'] = time.minute;
    }
    const subscriptionCount = await PushSubscription.countDocuments({ user: req.user._id });
    if (req.body?.enabled !== undefined) {
      if (req.body.enabled && subscriptionCount === 0) {
        return res.status(409).json({
          message: 'Ative as notificações neste aparelho antes de ligar o lembrete.'
        });
      }
      update['notificationPrefs.enabled'] = Boolean(req.body.enabled);
    }
    const user = await User.findByIdAndUpdate(req.user._id, { $set: update }, { new: true });
    res.json(prefsResponse(user, subscriptionCount));
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// POST /api/notifications/test — push de teste só para os aparelhos do
// próprio usuário, para ele confirmar que chegou.
router.post('/test', auth, async (req, res) => {
  try {
    const results = await sendToUser(req.user._id, {
      title: 'Meu Caminho de Luz',
      body: 'Lembrete ativado. Eu te aviso da lição do dia no horário escolhido.',
      url: '/',
      tag: 'lembrete-teste'
    });
    if (!results.length) {
      return res.status(409).json({ message: 'Nenhum aparelho com notificação ativa.' });
    }
    res.json({ sent: results.filter((r) => r.ok).length, devices: results.length });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

module.exports = router;
