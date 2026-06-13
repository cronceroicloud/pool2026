/**
 * Search / My Bet Screen
 * Allows users to search for a saved bet by alias.
 */
const SearchScreen = (() => {

  function init() {
    document.getElementById('btn-search').addEventListener('click', searchBet);
    document.getElementById('search-alias').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') searchBet();
    });
    document.getElementById('search-alias').addEventListener('input', () => {
      Components.clearError('search-error');
    });
  }

  async function searchBet() {
    const alias = document.getElementById('search-alias').value.trim();
    if (!alias) {
      Components.showError('search-error', 'Please enter an alias.');
      return;
    }

    Components.clearError('search-error');
    document.getElementById('bet-result').classList.add('hidden');

    const btn = document.getElementById('btn-search');
    btn.disabled = true;
    btn.textContent = '...';

    try {
      const res = await Api.getBetByAlias(alias);
      renderBetResult(res.data);
      document.getElementById('bet-result').classList.remove('hidden');
    } catch (err) {
      Components.showError('search-error', err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'SEARCH';
    }
  }

  function renderBetResult(bet) {
    document.getElementById('result-alias').textContent = bet.alias;
    document.getElementById('result-name').textContent = bet.display_name;
    document.getElementById('result-rank').textContent = '#' + bet.position;
    document.getElementById('result-score').textContent = bet.total_score;
    document.getElementById('result-team-count').textContent = bet.teams.length;

    const created = new Date(bet.created_at);
    document.getElementById('result-meta').textContent =
      `Bet created on ${created.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} · ${bet.total_participants} participants total`;

    document.getElementById('result-teams').innerHTML =
      bet.teams.map(t => Components.betTeamRow(t)).join('');

    // Color rank badge based on position
    const badge = document.getElementById('result-rank-badge');
    badge.className = 'bet-rank-badge';
    if (bet.position === 1) badge.style.borderColor = '#F5C542';
    else if (bet.position === 2) badge.style.borderColor = '#C0C0C0';
    else if (bet.position === 3) badge.style.borderColor = '#CD7F32';
    else badge.style.borderColor = '';
  }

  function preloadAlias(alias) {
    if (alias) {
      document.getElementById('search-alias').value = alias;
      searchBet();
    }
  }

  function onEnter() {
    // If we just saved a bet, pre-fill and search
    const { lastSavedAlias } = State.get();
    if (lastSavedAlias) {
      preloadAlias(lastSavedAlias);
      State.set({ lastSavedAlias: null });
    }
  }

  return { init, onEnter, preloadAlias };
})();
