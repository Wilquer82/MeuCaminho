const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const { getSaoPauloDateKey, getSaoPauloDayStart } = require('../utils/dateKey');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },

  // === MONETIZAÇÃO ===
  plan: {
    type: String,
    enum: ['free', 'premium', 'lifetime'],
    default: 'free'
  },
  // AUDITORIA 27 (item 9): papel para proteger rotas admin. Sem role, as
  // rotas "admin" (seed de conquistas, stats de feedback) aceitavam qualquer
  // usuário logado. O admin é definido por ADMIN_EMAIL (ver routes/auth.js).
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  subscriptionId: String,
  subscriptionExpires: Date,
  // Fundador (Ponto 5): ativação manual após Pix/Kiwify fora do app.
  // plan continua sendo a fonte de acesso (lifetime/premium); founder
  // marca quem entrou como apoiador inicial.
  founder: { type: Boolean, default: false },
  planSource: { type: String, enum: ['kiwify', 'pix', 'manual', 'stripe', 'other'] },
  planActivatedAt: Date,
  dailyLessonsCompleted: {
    count: { type: Number, default: 0 },
    date: { type: Date, default: Date.now }
  },

  // === LEMBRETE DIÁRIO (Web Push) ===
  // enabled só vira true com assinatura real salva (ver routes/notifications).
  // lastReminderDateKey garante um lembrete por dia civil (SP), mesmo se
  // o servidor reiniciar.
  notificationPrefs: {
    enabled: { type: Boolean, default: false },
    hour: { type: Number, default: 20, min: 0, max: 23 },
    minute: { type: Number, default: 0, min: 0, max: 59 },
    lastReminderDateKey: { type: String, default: null }
  },
  streakFreezes: { type: Number, default: 2 },

  // === PROGRESSO ===
  xp: { type: Number, default: 0 },
  level: { type: Number, default: 1 },
  streak: { type: Number, default: 0 },
  bestStreak: { type: Number, default: 0 },
  lastActive: Date,

  // === CATEGORIAS (como "idiomas") ===
  activeCategory: {
    type: String,
    default: 'poeticos',
    enum: ['pentateuco', 'juizes', 'poeticos', 'profetas',
           'evangelhos', 'cartas', 'apocalipse', 'teologia']
  },

  // === MISSÕES E DESAFIOS ===
  selectedMissionPlan: {
    type: String,
    enum: ['free', 'monthly', 'semiannual', 'annual'],
    default: 'free'
  },
  
  // === CONQUISTAS ===
  unlockedAchievements: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Achievement' }],
  
  // === RASTREAMENTO ===
  lessonsCompleted: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Lesson' }],
  quizScore: { type: Number, default: 0 },
  quizAnswered: { type: Number, default: 0 },
  quizCorrect: { type: Number, default: 0 },
  firstAccess: { type: Boolean, default: true },

  // AUDITORIA 27 (itens 8 e 15): alerta de login estranho e redefinição
  // de senha. O token de reset é guardado com hash SHA-256 (nunca em
  // texto claro) e expira em 30 minutos; uso único.
  resetPasswordToken: String,
  resetPasswordExpires: Date,
  lastLoginIp: String,
  lastLoginAt: Date,
  lastLoginUserAgent: String,
  
  // Track last read chapter for each book
  bookProgress: [{
    bookSlug: String,
    chapter: Number,
    lastRead: { type: Date, default: Date.now }
  }],

  // === SOCIAL ===
  friends: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  duoPartner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

  createdAt: { type: Date, default: Date.now }
});

// Limite diário: FREE = 3 lições/dia, PREMIUM = ilimitado
userSchema.methods.getDailyLimit = function() {
  return this.plan === 'free' ? 3 : Infinity;
};

userSchema.methods.canStartLesson = function() {
  const today = getSaoPauloDateKey();
  const lastDate = getSaoPauloDateKey(this.dailyLessonsCompleted.date);
  if (today !== lastDate) {
    this.dailyLessonsCompleted = { count: 0, date: new Date() };
    return true;
  }
  return this.dailyLessonsCompleted.count < this.getDailyLimit();
};

userSchema.methods.incrementDailyLessons = function() {
  const today = getSaoPauloDateKey();
  const lastDate = getSaoPauloDateKey(this.dailyLessonsCompleted.date);
  if (today !== lastDate) {
    this.dailyLessonsCompleted = { count: 1, date: new Date() };
  } else {
    this.dailyLessonsCompleted.count++;
  }
  return this.dailyLessonsCompleted;
};

userSchema.methods.isPremium = function() {
  if (this.plan === 'lifetime') return true;
  if (this.plan !== 'premium') return false;
  // Auditoria 21/12/2026: premium com expiração vencida não é premium.
  return !this.subscriptionExpires || this.subscriptionExpires > new Date();
};

userSchema.methods.applyDailyStreak = function() {
  const todayStart = getSaoPauloDayStart(new Date());
  const lastStart = this.lastActive ? getSaoPauloDayStart(this.lastActive) : null;

  if (!lastStart) {
    this.streak = 1;
  } else {
    const gapDays = Math.round((todayStart - lastStart) / 86400000);
    if (gapDays <= 0) {
      this.streak = this.streak || 1;
    } else if (gapDays === 1) {
      this.streak = (this.streak || 0) + 1;
    } else {
      // Dias perdidos: cada dia perdido custa 1 congelador. Se os
      // congeladores cobrem a falha, a ofensiva continua; senão, zera
      // (e os congeladores ficam guardados para a próxima).
      const missedDays = gapDays - 1;
      if ((this.streakFreezes || 0) >= missedDays) {
        this.streakFreezes -= missedDays;
        this.streak = (this.streak || 0) + 1;
      } else {
        this.streak = 1;
      }
    }
  }

  if ((this.streak || 0) > (this.bestStreak || 0)) {
    this.bestStreak = this.streak;
  }
  this.lastActive = new Date();
  return this.streak;
};

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.matchPassword = async function(entered) {
  return bcrypt.compare(entered, this.password);
};

module.exports = mongoose.model('User', userSchema);
