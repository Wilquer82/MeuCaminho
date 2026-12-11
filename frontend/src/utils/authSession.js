// Chaves de sessão que o logout precisa apagar em TODOS os storages.
// Sem isso, "Não pedir login neste dispositivo" (localStorage) ressuscita
// a sessão no próximo carregamento mesmo depois de sair.
export const AUTH_SESSION_KEYS = [
  'token',
  'user',
  'authSession',
  'session',
  'rememberDevice',
  'offlineMode',
  'lastSync'
];

export function clearAuthStorage(storages = []) {
  for (const storage of storages) {
    if (!storage) continue;
    for (const key of AUTH_SESSION_KEYS) {
      try {
        storage.removeItem(key);
      } catch {
        // Storage indisponível: segue para o próximo.
      }
    }
  }
}

// Uma sincronização iniciada antes do logout não pode regravar a sessão
// quando a resposta da API chegar depois. A época muda a cada logout/login.
export function isSessionEpochCurrent(epochAtStart, currentEpoch) {
  return epochAtStart === currentEpoch;
}
