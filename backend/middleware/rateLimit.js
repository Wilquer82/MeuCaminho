const User = require('../models/User');

// Middleware: bloqueia lições extras para usuários FREE
const checkDailyLimit = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    if (user.isPremium()) {
      return next(); // PREMIUM: sem limites
    }

    // BETA TESTE: Sem limite de lições diárias, apenas contabilizar.
    req.incrementLesson = () => user.incrementDailyLessons();
    next();

  } catch (err) {
    res.status(500).json({ message: 'Erro no servidor' });
  }
};

const rateLimitMap = new Map();

// Limite estrito para login/cadastro: 10 tentativas por IP a cada 15 min.
// AUDITORIA 27 (item 10): o authRateLimiter genérico só protegia as rotas
// de conclusão/quiz — /login e /register aceitavam tentativas ilimitadas
// (força bruta). Em memória: vale para 1 instância (o Render free roda 1);
// com mais instâncias, migrar o contador para o Mongo/Redis.
const loginAttempts = new Map();

const loginRateLimiter = (req, res, next) => {
  const ip = req.ip || req.connection?.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000; // 15 minutos
  const maxAttempts = 10;

  const record = loginAttempts.get(ip);
  if (!record || now > record.resetTime) {
    loginAttempts.set(ip, { count: 1, resetTime: now + windowMs });
    return next();
  }

  record.count++;
  if (record.count > maxAttempts) {
    res.set('Retry-After', Math.ceil((record.resetTime - now) / 1000));
    return res.status(429).json({ message: 'Muitas tentativas de login. Tente novamente em alguns minutos.' });
  }

  next();
};

// Simple in-memory rate limiter for auth/quiz routes
const authRateLimiter = (req, res, next) => {
  const ip = req.ip || req.connection.remoteAddress;
  const now = Date.now();
  const windowMs = 60 * 1000; // 1 minute
  const maxRequests = 30;

  if (!rateLimitMap.has(ip)) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + windowMs });
    return next();
  }

  const record = rateLimitMap.get(ip);
  if (now > record.resetTime) {
    record.count = 1;
    record.resetTime = now + windowMs;
    return next();
  }

  record.count++;
  if (record.count > maxRequests) {
    return res.status(429).json({ message: 'Muitas requisições, tente novamente mais tarde.' });
  }

  next();
};

module.exports = {
  checkDailyLimit,
  authRateLimiter,
  loginRateLimiter,
  // Só para testes (limpa o contador entre cenários).
  __resetLoginAttempts: () => loginAttempts.clear()
};
