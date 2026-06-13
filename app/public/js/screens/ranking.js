/**
 * Ranking Screen
 * Displays all bets ordered by score with podium styling for top 3.
 */
const RankingScreen = (() => {

  function init() {
    // Ranking rows are clickable — navigate to search screen with that alias
    document.getElementById('ranking-container').addEventListener('click', (e) => {
      const row = e.target.closest('.ranking-row');
      if (!row) return;
      const alias = row.dataset.alias;
      if (alias) {
        App.navigate('search');
        SearchScreen.preloadAlias(alias);
      }
    });

    document.getElementById('ranking-container').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const row = e.target.closest('.ranking-row');
        if (!row) return;
        e.preventDefault();
        const alias = row.dataset.alias;
        if (alias) {
          App.navigate('search');
          SearchScreen.preloadAlias(alias);
        }
      }
    });
  }

  async function loadRanking() {
    const container = document.getElementById('ranking-container');
    container.innerHTML = `
      <div class="loading-state">
        <div class="loading-spinner"></div>
        <p>Loading ranking...</p>
      </div>
    `;

    try {
      const res = await Api.getRanking();
      renderRanking(res.data);
    } catch (err) {
      container.innerHTML = `
        <div class="loading-state">
          <p class="text-red">Failed to load ranking. Please try again.</p>
        </div>
      `;
    }
  }

  function renderRanking(bets) {
    const container = document.getElementById('ranking-container');

    if (!bets || bets.length === 0) {
      container.innerHTML = `
        <div class="empty-ranking">
          <span class="empty-icon">🏟️</span>
          <p>No bets yet.<br/>Be the first to create one!</p>
        </div>
      `;
      return;
    }

    const top3 = bets.slice(0, 3);
    const rest = bets.slice(3);

    let html = '';

    // Podium for top 3
    if (top3.length >= 1) {
      html += '<div class="podium-row">';
      const posClasses = ['pos-1', 'pos-2', 'pos-3'];
      top3.forEach((bet, i) => {
        html += Components.podiumCard(bet, i + 1, posClasses[i]);
      });
      html += '</div>';
    }

    // Rest of the ranking as table rows
    if (rest.length > 0) {
      html += '<div class="ranking-table">';
      rest.forEach(bet => {
        html += Components.rankingRow(bet);
      });
      html += '</div>';
    }

    container.innerHTML = html;
  }

  function onEnter() {
    loadRanking();
  }

  return { init, onEnter };
})();
