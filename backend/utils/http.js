// AUDITORIA 27 (item 19): em produção, o corpo do erro 500 nunca devolve
// detalhes internos (Mongoose, Stripe, stack). Em dev/teste, mantém a
// mensagem original para depurar.
const getErrorMessage = (err, fallback = 'Erro interno do servidor') => {
  if (process.env.NODE_ENV === 'production') return fallback;
  return err?.message || fallback;
};

module.exports = { getErrorMessage };
