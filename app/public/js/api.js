/**
 * API Client — all backend calls in one place.
 * Ready for future AWS Lambda / CloudFront deployment.
 */
const Api = (() => {
  const BASE = '/api';

  async function request(method, path, body = null) {
    const opts = { method, headers: { 'Content-Type': 'application/json' } };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(`${BASE}${path}`, opts);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Something went wrong');
    return data;
  }

  return {
    // Teams
    getTeams: ()     => request('GET', '/teams'),
    getTeam:  (id)   => request('GET', `/teams/${id}`),

    // Bets
    getBetByAlias: (alias)   => request('GET', `/bets/${encodeURIComponent(alias)}`),
    getRanking:    ()         => request('GET', '/bets/ranking'),
    createBet:     (payload)  => request('POST', '/bets', payload),

    // World Cup
    getMatches:  () => request('GET', '/world/matches'),
    getGroups:   () => request('GET', '/world/groups'),
    getKnockout: () => request('GET', '/world/knockout'),
    getSyncStatus: () => request('GET', '/world/sync-status'),
    triggerSync:   () => request('POST', '/world/sync'),

    // Health
    health: () => request('GET', '/health'),
  };
})();
