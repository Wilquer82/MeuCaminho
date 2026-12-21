const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const http = require('http');
const https = require('https');
const path = require('path');
require('dotenv').config();
const conectarDB = require('./config/db');
const { syncLessonsOnStartup } = require('./utils/lessonsSync');

const app = express();
// Auditoria 21/12/2026: atrás do proxy do Render, sem trust proxy o
// req.ip é o do proxy e o rate limit de login vira balde global.
app.set('trust proxy', 1);

// AUDITORIA 27 (item 20): travar na largada se faltar segredo obrigatório,
// em vez de falhar só no primeiro login (JWT) ou na conexão (MONGO).
const requiredEnv = ['MONGO_URI', 'JWT_SECRET'];
const missingEnv = requiredEnv.filter((key) => !process.env[key]);
if (missingEnv.length > 0) {
  console.error(`❌ Variáveis de ambiente obrigatórias ausentes: ${missingEnv.join(', ')}`);
  process.exit(1);
}
if (String(process.env.JWT_SECRET).length < 32) {
  console.warn('⚠️ JWT_SECRET com menos de 32 caracteres — use um segredo longo e aleatório.');
}

// AUDITORIA 27 (item 12): cabeçalhos de segurança. Não havia helmet nem
// nenhum header (HSTS, nosniff, frameguard). CORP/COEP ficam desligados:
// o front carrega imagens e fontes de origens externas e não precisa deles.
// A CSP cobre as origens que o front usa (Google Fonts, Midvash, bible-api).
// Atenção: estes headers valem para as respostas da API e para o front
// quando servido por este backend; o front no Render estático
// (meucaminho.onrender.com) precisa dos mesmos headers no deploy dele.
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'https://meucaminhoback.onrender.com', 'https://api.midvash.com', 'https://bible-api.com', 'https://www.biblegateway.com'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"],
      frameSrc: ['https://www.youtube-nocookie.com', 'https://www.youtube.com']
    }
  },
  crossOriginResourcePolicy: false,
  crossOriginEmbedderPolicy: false
}));

function keepRenderAwake() {
  const rawBaseUrl = process.env.RENDER_EXTERNAL_URL || process.env.RENDER_URL;
  if (!rawBaseUrl || /localhost|127\.0\.0\.1|0\.0\.0\.0/.test(rawBaseUrl)) {
    return;
  }

  const normalizedBaseUrl = rawBaseUrl.replace(/\/$/, '');
  const healthUrl = normalizedBaseUrl.includes('/api')
    ? `${normalizedBaseUrl.replace(/\/api$/, '')}/health`
    : `${normalizedBaseUrl}/health`;

  const target = new URL(healthUrl);
  const client = target.protocol === 'https:' ? https : http;

  const ping = () => {
    const request = client.get(target, (res) => {
      res.resume();
      if (res.statusCode >= 200 && res.statusCode < 400) {
        console.log(`✅ Keepalive Render: ${res.statusCode} ${target.href}`);
      } else {
        console.warn(`⚠️ Keepalive Render respondeu ${res.statusCode} em ${target.href}`);
      }
    });

    request.on('error', (error) => {
      console.warn(`⚠️ Keepalive Render falhou: ${error.message}`);
    });
  };

  ping();
  setInterval(ping, 14 * 60 * 1000);
}

// CORS restrito (sprint 1): antes era app.use(cors()) totalmente aberto.
// Em produção, só o FRONTEND_URL. Em dev, libera localhost (5173/4173).
// O front de produção (meucaminho.onrender.com) vai listado aqui também:
// sem ele, o navegador bloqueia o login (o front chama a API cross-origin
// desde o hotfix cfb63c73) e a tela mostra "Backend indisponível".
const allowedOrigins = [
  process.env.FRONTEND_URL,
  process.env.RENDER_EXTERNAL_URL,
  process.env.RENDER_URL,
  'https://meucaminho.onrender.com',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:4173'
].filter(Boolean);
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true); // chamadas sem Origin (curl, app)
    if (process.env.NODE_ENV !== 'production') return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origem não permitida pelo CORS'));
  }
}));

// Servir arquivos estáticos do frontend (produção)
const frontendDistPath = path.join(__dirname, '../frontend/dist');
app.use(express.static(frontendDistPath));

// Rota do webhook Stripe PRECISA vir antes do express.json()
app.use('/api/subscription/webhook', express.raw({ type: 'application/json' }), require('./routes/subscription'));

// Parser JSON para as outras rotas
app.use(express.json());

// Rotas da API
app.use('/api/auth', require('./routes/auth'));
app.use('/api/lessons', require('./routes/lessons'));
app.use('/api/plans', require('./routes/plans'));
app.use('/api/progress', require('./routes/progress'));
app.use('/api/devotional', require('./routes/devotional'));
app.use('/api/curiosities', require('./routes/curiosities'));
app.use('/api/missions', require('./routes/missions'));
app.use('/api/achievements', require('./routes/achievements'));
app.use('/api/quiz', require('./routes/quiz'));
app.use('/api/review', require('./routes/review'));
app.use('/api/word-studies', require('./routes/wordStudies'));
app.use('/api/videos', require('./routes/videos'));
app.use('/api/theology', require('./routes/theology'));
app.use('/api/community', require('./routes/community'));
app.use('/api/feedback', require('./routes/feedback'));
app.use('/api/bible', require('./routes/bible'));
app.use('/api/monetization', require('./routes/monetization'));
app.use('/api/notifications', require('./routes/notifications'));

// Health check barato, sem tocar no banco: é o alvo do keep-alive
// externo (UptimeRobot a cada 5 min) que mantém o Render grátis acordado
// para o lembrete diário sair no horário. Não adicionar consulta aqui.
app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), timestamp: new Date().toISOString() });
});

// SPA fallback: servir index.html para rotas do frontend e evitar 404 em refresh
app.get(/^\/(?!api).*/, (req, res) => {
  const indexPath = path.join(frontendDistPath, 'index.html');
  res.sendFile(indexPath, (err) => {
    if (err) {
      res.status(500).json({
        error: 'Não foi possível carregar o app',
        message: 'Frontend não encontrado. Certifique-se de executar: npm run build --prefix frontend'
      });
    }
  });
});

// Erros do CORS (origem não permitida) viram 403 JSON em vez do 500 HTML
// padrão do Express (AUDITORIA 27, item 11 — detalhe).
app.use((err, req, res, next) => {
  if (err && /Origem não permitida pelo CORS/.test(err.message || '')) {
    return res.status(403).json({ message: 'Origem não permitida.' });
  }
  return next(err);
});

const PORT = process.env.PORT || 3000;

async function startServer() {
  await conectarDB();
  // Catálogo de lições sincronizado na inicialização (upsert idempotente,
  // preserva completedBy/progresso): produção no Render grátis não tem
  // shell para rodar o script manual. Falha aqui não derruba o servidor;
  // desligar com LESSONS_AUTO_UPSERT=false.
  await syncLessonsOnStartup();
  // Lembrete diário por Web Push (um por dia, silêncio se já concluiu).
  require('./utils/reminderScheduler').startReminderScheduler();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 API Meu Caminho de Luz rodando na porta ${PORT}`);
    console.log(`📊 Health check: /health`);
    keepRenderAwake();
  });
}

startServer();
