export function cloudError(error) {
  const code = typeof error?.code === 'string' && /^[A-Z0-9_]{2,40}$/i.test(error.code) ? error.code : '';
  const status = Number(error?.status ?? error?.statusCode);
  if (status === 429 || /RATE_LIMIT|TOO_MANY/i.test(code)) return 'Troppe richieste: attendi qualche minuto.';
  if (error instanceof TypeError || /failed to fetch|networkerror|load failed|network request/i.test(String(error?.message ?? ''))) return 'Connessione al servizio Neon non riuscita. Riprova in un browser normale e aggiornato.';
  if (status === 401 || code === 'AUTH_REQUIRED') return 'Sessione non disponibile. Accedi nuovamente.';
  if (status === 403) return 'Accesso al servizio non consentito (403).';
  return [Number.isInteger(status)&&status>=400&&status<=599 ? String(status) : '', code].filter(Boolean).join(' · ') || 'Errore del servizio.';
}
export function hasAuthenticatedSession(data) {
  return Boolean(data?.user?.id && typeof data?.session?.token === 'string' && data.session.token.split('.').length === 3);
}
export function preferredWorkspace(workspaces, stored) {
  return workspaces.find(w => w.id === stored)?.id ?? workspaces.find(w => w.name !== 'La mia ricerca')?.id ?? workspaces[0]?.id ?? '';
}
export async function fetchExistingWorkspaces(client) {
  const result = await client.from('workspaces').select('id,name,owner_id,created_at').order('created_at');
  if (result.error) throw result.error;
  if (!Array.isArray(result.data)) throw new Error('Workspace list unavailable');
  return result.data;
}
