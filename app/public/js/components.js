/**
 * Shared UI Components
 * Reusable rendering functions used across screens.
 */

const Components = (() => {

  /**
   * Render a flag element using flag-icons CSS library
   * @param {string} flagCode - ISO alpha-2 code (e.g. 'br', 'es')
   * @param {string} wrapClass - wrapper div class
   * @returns {string} HTML string
   */
  function flag(flagCode, wrapClass = 'team-flag') {
    // Handle special cases
    const code = (flagCode || 'un').toLowerCase();
    return `<div class="${wrapClass}"><span class="fi fi-${code}"></span></div>`;
  }

  /**
   * Render a team card for the bet creation grid
   */
  function teamCard(team, isSelected, isDisabled) {
    const classes = [
      'team-card',
      isSelected ? 'selected' : '',
      isDisabled ? 'disabled' : ''
    ].filter(Boolean).join(' ');

    return `
      <div class="${classes}" data-team-id="${team.id}" role="button" tabindex="0"
           aria-label="${team.name}, value ${team.value} points${isSelected ? ', selected' : ''}">
        ${flag(team.flag_code, 'team-flag')}
        <span class="team-name">${escHtml(team.name)}</span>
        <span class="team-value-badge">${team.value} pts</span>
      </div>
    `;
  }

  /**
   * Render a team row inside a bet result card
   */
  function betTeamRow(team) {
    return `
      <div class="bet-team-row">
        ${flag(team.flag_code, 'bet-team-flag')}
        <span class="bet-team-name">${escHtml(team.name)}</span>
        <span class="bet-team-value">${team.value} pts</span>
        <span class="bet-team-score">${team.result_points > 0 ? '+' + team.result_points : '—'}</span>
      </div>
    `;
  }

  /**
   * Render the podium (top 3 ranking cards)
   */
  function podiumCard(bet, medal, posClass) {
    const medals = { 1: '🥇', 2: '🥈', 3: '🥉' };
    return `
      <div class="podium-card ${posClass}">
        <div class="podium-medal">${medals[bet.position] || bet.position}</div>
        <div class="podium-pos">#${bet.position}</div>
        <div class="podium-alias">${escHtml(bet.alias)}</div>
        <div class="podium-name">${escHtml(bet.display_name)}</div>
        <div class="podium-score">${bet.total_score} <span>pts</span></div>
        <div class="rank-teams-flags">
          ${bet.teams.slice(0, 6).map(t => `
            <div class="rank-flag-sm"><span class="fi fi-${(t.flag_code||'un').toLowerCase()}"></span></div>
          `).join('')}
        </div>
      </div>
    `;
  }

  /**
   * Render a ranking table row
   */
  function rankingRow(bet) {
    return `
      <div class="ranking-row ${bet.position <= 10 ? 'top-10' : ''}" 
           data-alias="${escHtml(bet.alias)}" role="button" tabindex="0">
        <div class="rank-pos">${bet.position}</div>
        <div class="rank-info">
          <div class="rank-alias">${escHtml(bet.alias)}</div>
          <div class="rank-display-name">${escHtml(bet.display_name)}</div>
          <div class="rank-teams-flags">
            ${bet.teams.slice(0, 8).map(t => `
              <div class="rank-flag-sm"><span class="fi fi-${(t.flag_code||'un').toLowerCase()}"></span></div>
            `).join('')}
          </div>
        </div>
        <div class="rank-score">${bet.total_score}</div>
      </div>
    `;
  }

  /**
   * Show/hide the nav active state
   */
  function setActiveNav(screenName) {
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.screen === screenName);
    });
  }

  /**
   * Simple HTML escape
   */
  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Show inline error message
   */
  function showError(elementId, message) {
    const el = document.getElementById(elementId);
    if (el) {
      el.textContent = message;
      el.classList.remove('hidden');
    }
  }

  /**
   * Clear inline error message
   */
  function clearError(elementId) {
    const el = document.getElementById(elementId);
    if (el) {
      el.textContent = '';
      el.classList.add('hidden');
    }
  }

  return {
    flag,
    teamCard,
    betTeamRow,
    podiumCard,
    rankingRow,
    setActiveNav,
    showError,
    clearError,
    escHtml
  };
})();
