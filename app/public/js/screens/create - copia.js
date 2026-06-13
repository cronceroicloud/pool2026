/**
 * Create Bet Screen
 * Handles team selection, real-time validation, and bet saving.
 */
const CreateScreen = (() => {
  let currentFilter = 'all';
  let teamsLoaded = false;

  function init() {
    // Filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.dataset.filter;
        renderTeams();
      });
    });

    // Team selection via event delegation
    document.getElementById('teams-grid').addEventListener('click', (e) => {
      const card = e.target.closest('.team-card');
      if (!card || card.classList.contains('disabled')) return;
      const teamId = card.dataset.teamId;
      State.toggleTeam(teamId);
      renderTeams();
      updatePointsTracker();
      updateSavePanel();
    });

    // Keyboard support for team cards
    document.getElementById('teams-grid').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const card = e.target.closest('.team-card');
        if (!card || card.classList.contains('disabled')) return;
        e.preventDefault();
        const teamId = card.dataset.teamId;
        State.toggleTeam(teamId);
        renderTeams();
        updatePointsTracker();
        updateSavePanel();
      }
    });

    // Alias input validation
    document.getElementById('input-alias').addEventListener('input', () => {
      Components.clearError('save-error');
      updateSavePanel();
    });

    document.getElementById('input-name').addEventListener('input', () => {
      Components.clearError('save-error');
      updateSavePanel();
    });

    // Save bet
    document.getElementById('btn-save-bet').addEventListener('click', saveBet);
  }

  async function loadTeams() {
    if (teamsLoaded && State.get().teams.length > 0) {
      renderTeams();
      return;
    }

    document.getElementById('teams-grid').innerHTML = `
      <div class="loading-state">
        <div class="loading-spinner"></div>
        <p>Loading teams...</p>
      </div>
    `;

    try {
      const res = await Api.getTeams();
      State.set({ teams: res.data });
      teamsLoaded = true;
      renderTeams();
    } catch (err) {
      document.getElementById('teams-grid').innerHTML = `
        <div class="loading-state">
          <p class="text-red">Failed to load teams. <button onclick="CreateScreen.reload()" class="btn-secondary" style="margin-top:8px">RETRY</button></p>
        </div>
      `;
    }
  }

  function reload() {
    teamsLoaded = false;
    loadTeams();
  }

  function renderTeams() {
    const { teams, selectedTeamIds } = State.get();
    const grid = document.getElementById('teams-grid');

    if (!teams.length) return;

    // ELIMINAR DUPLICADOS ANTES DE PINTAR (Defensive programming)
    const uniqueTeams = Array.from(new Set(teams.map(t => t.id)))
                             .map(id => teams.find(t => t.id === id));

    const filtered = filterTeams(uniqueTeams, currentFilter);

    // Limpieza absoluta antes de inyectar
    grid.innerHTML = ''; 
    
    grid.innerHTML = filtered.map(team => {
      const isSelected = selectedTeamIds.has(team.id);
      const isDisabled = !isSelected && State.isTeamDisabled(team);
      return Components.teamCard(team, isSelected, isDisabled);
    }).join('');
  }

  function filterTeams(teams, filter) {
    switch (filter) {
      case '22':  return teams.filter(t => t.value === 22);
      case 'high': return teams.filter(t => t.value >= 15);
      case 'mid':  return teams.filter(t => t.value >= 7 && t.value <= 14);
      case 'low':  return teams.filter(t => t.value <= 6);
      default:     return teams;
    }
  }

  function updatePointsTracker() {
    const { totalValue, remaining, isOver, isValid } = State.getSelectionSummary();
    const pct = Math.min((totalValue / State.MAX_POINTS) * 100, 100);

    const selEl = document.getElementById('points-selected');
    const remEl = document.getElementById('points-remaining');
    const barEl = document.getElementById('points-bar');

    if (selEl) selEl.textContent = totalValue;
    if (remEl) {
      remEl.textContent = isOver ? '-' + (totalValue - State.MAX_POINTS) : remaining;
      remEl.className = 'points-value';
      if (isOver) remEl.classList.add('over');
      else if (remaining <= 5 && remaining > 0) remEl.classList.add('warn');
      else if (isValid) remEl.classList.add('zero');
    }

    if (barEl) {
      barEl.style.width = pct + '%';
      barEl.className = 'points-bar';
      if (isOver) barEl.classList.add('over');
      else if (isValid) barEl.classList.add('exact');
      else if (pct > 80) barEl.classList.add('warn');
    }
  }

  function updateSavePanel() {
    const { isValid } = State.getSelectionSummary();
    const alias = document.getElementById('input-alias').value.trim();
    const name = document.getElementById('input-name').value.trim();

    const panel = document.getElementById('save-panel');
    const btn = document.getElementById('btn-save-bet');

    if (panel) panel.classList.toggle('locked', !isValid);

    const canSave = isValid && alias.length >= 3 && name.length >= 2;
    if (btn) btn.disabled = !canSave;
  }

  async function saveBet() {
    Components.clearError('save-error');

    const { selectedIds, isValid } = State.getSelectionSummary();
    if (!isValid) {
      Components.showError('save-error', 'Your selection must total exactly 70 points.');
      return;
    }

    const alias = document.getElementById('input-alias').value.trim();
    const displayName = document.getElementById('input-name').value.trim();

    if (alias.length < 3) {
      Components.showError('save-error', 'Alias must be at least 3 characters.');
      return;
    }
    if (displayName.length < 2) {
      Components.showError('save-error', 'Please enter your name.');
      return;
    }

    const btn = document.getElementById('btn-save-bet');
    btn.disabled = true;
    btn.textContent = 'SAVING...';

    try {
      const res = await Api.createBet({
        alias,
        display_name: displayName,
        team_ids: selectedIds
      });

      // Success
      State.set({ lastSavedAlias: res.data.alias });
      State.clearSelection();

      // Reset form
      document.getElementById('input-alias').value = '';
      document.getElementById('input-name').value = '';
      updatePointsTracker();
      updateSavePanel();
      renderTeams();

      // Show success modal
      document.getElementById('modal-alias-display').textContent = res.data.alias;
      document.getElementById('modal-success').classList.remove('hidden');

    } catch (err) {
      Components.showError('save-error', err.message);
    } finally {
      btn.textContent = 'SAVE BET';
      updateSavePanel();
    }
  }

  function onEnter() {
    updatePointsTracker();
    updateSavePanel();
    loadTeams();
  }

  return { init, onEnter, reload };
})();
