const jwt = require('jsonwebtoken');
const User = require('../models/User');
require('dotenv').config();

const auth = async (req, res, next) => {
  let token;
  if (req.headers.authorization?.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }
  if (!token) return res.status(401).json({ message: 'Não autorizado — sem token' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Check if user still exists in DB
    const currentUser = await User.findById(decoded._id);
    if (!currentUser) {
      return res.status(401).json({ message: 'O usuário a quem este token pertence não existe mais.' });
    }

    req.user = currentUser;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Token inválido ou expirado' });
  }
};

const requireAdmin = (req, res, next) => {
  // AUDITORIA 27 (item 9): sem role admin, as rotas "admin" aceitavam
  // qualquer usuário logado. O admin é definido por ADMIN_EMAIL.
  const adminEmail = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const isAdmin = adminEmail
    ? req.user?.email === adminEmail
    : req.user?.role === 'admin';
  if (!isAdmin) {
    return res.status(403).json({ message: 'Acesso restrito a administradores.' });
  }
  next();
};

module.exports = { auth, requireAdmin };
