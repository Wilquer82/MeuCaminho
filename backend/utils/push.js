// Web Push (VAPID) sem serviço pago e sem segredo no repositório.
//
// Ordem das chaves:
// 1. Variáveis de ambiente VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY, se Wilquer
//    definir no Render (caminho preferido para produção séria).
// 2. Par gerado no primeiro boot e guardado só no banco (AppConfig),
//    porque o Render grátis não tem shell para gerar chave na mão.
// A privada nunca é retornada por API nem escrita em log.
const webPush = require('web-push');
const AppConfig = require('../models/AppConfig');
const PushSubscription = require('../models/PushSubscription');

let cachedKeys = null;
let configuredFor = null;

async function getVapidKeys() {
  if (cachedKeys) return cachedKeys;

  const envPublic = process.env.VAPID_PUBLIC_KEY;
  const envPrivate = process.env.VAPID_PRIVATE_KEY;
  if (envPublic && envPrivate) {
    cachedKeys = { publicKey: envPublic, privateKey: envPrivate, source: 'env' };
    return cachedKeys;
  }

  const existing = await AppConfig.findOne({ key: 'vapid' }).lean();
  if (existing?.value?.publicKey && existing?.value?.privateKey) {
    cachedKeys = { ...existing.value, source: 'db' };
    return cachedKeys;
  }

  // $setOnInsert: se dois boots gerarem ao mesmo tempo, só um par vence
  // e o outro relê o vencedor — trocar a chave invalidaria assinaturas.
  const generated = webPush.generateVAPIDKeys();
  const doc = await AppConfig.findOneAndUpdate(
    { key: 'vapid' },
    {
      $setOnInsert: {
        key: 'vapid',
        value: { publicKey: generated.publicKey, privateKey: generated.privateKey }
      }
    },
    { upsert: true, new: true }
  ).lean();
  cachedKeys = { ...doc.value, source: 'db' };
  return cachedKeys;
}

async function ensureVapidConfigured() {
  const keys = await getVapidKeys();
  if (configuredFor !== keys.publicKey) {
    const subject = process.env.VAPID_SUBJECT || 'mailto:fox.tail.cons@gmail.com';
    webPush.setVapidDetails(subject, keys.publicKey, keys.privateKey);
    configuredFor = keys.publicKey;
  }
  return keys;
}

function isDeadSubscriptionError(err) {
  return err && (err.statusCode === 404 || err.statusCode === 410);
}

// Envia para uma assinatura. Assinatura morta (404/410: aparelho
// desinstalou/revogou) é removida do banco na hora.
async function sendToSubscription(subscription, payload, sender = webPush.sendNotification) {
  await ensureVapidConfigured();
  const target = {
    endpoint: subscription.endpoint,
    keys: { p256dh: subscription.keys.p256dh, auth: subscription.keys.auth }
  };
  try {
    await sender(target, JSON.stringify(payload), { TTL: 60 * 60 * 6 });
    await PushSubscription.updateOne(
      { _id: subscription._id },
      { $set: { lastSuccessAt: new Date(), failureCount: 0 } }
    );
    return { ok: true };
  } catch (err) {
    if (isDeadSubscriptionError(err)) {
      await PushSubscription.deleteOne({ _id: subscription._id });
      return { ok: false, dead: true };
    }
    await PushSubscription.updateOne(
      { _id: subscription._id },
      { $inc: { failureCount: 1 } }
    );
    return { ok: false, dead: false, statusCode: err?.statusCode };
  }
}

async function sendToUser(userId, payload, sender) {
  const subscriptions = await PushSubscription.find({ user: userId }).lean();
  const results = [];
  for (const subscription of subscriptions) {
    results.push(await sendToSubscription(subscription, payload, sender));
  }
  return results;
}

module.exports = {
  getVapidKeys,
  ensureVapidConfigured,
  isDeadSubscriptionError,
  sendToSubscription,
  sendToUser,
  // Só para teste: limpa o cache de chaves entre cenários.
  _resetCacheForTests() {
    cachedKeys = null;
    configuredFor = null;
  }
};
