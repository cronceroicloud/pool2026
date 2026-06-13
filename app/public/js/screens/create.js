/**
 * Create Bet Screen
 * Reglas: exactamente 7 equipos, exactamente 70 puntos.
 */
const CreateScreen = (() => {
  let currentFilter = 'all';
  let teamsLoaded = false;
  let isInitialized = false;

  function init() {
    if (isInitialized) return;
    isInitialized = true;

    // Filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.dataset.filter;
        renderTeams();
      });
    });

    // Team selection — single delegated listener
    document.getElementById('teams-grid').addEventListener('click', (e) => {
      const card = e.target.closest('.team-card');
      if (!card || card.classList.contains('disabled')) return;
      const teamId = card.dataset.teamId;
      State.toggleTeam(teamId);
      renderTeams();
      updatePointsTracker();
      updateSavePanel();
    });

    // Alias / Name inputs
    document.getElementById('input-alias').addEventListener('input', () => {
      Components.clearError('save-error');
      updateSavePanel();
    });
    document.getElementById('input-name').addEventListener('input', () => {
      Components.clearError('save-error');
      updateSavePanel();
    });

    // Save button
    document.getElementById('btn-save-bet').addEventListener('click', saveBet);
  }

  // ── Load teams from API ───────────────────────────────────────────────────
  async function loadTeams() {
    if (teamsLoaded && State.get().teams.length > 0) {
      renderTeams();
      return;
    }

    document.getElementById('teams-grid').innerHTML = `
      <div class="loading-state"><div class="loading-spinner"></div><p data-i18n="loading">Cargando...</p></div>`;

    try {
      const res = await Api.getTeams();
      // Deduplicate by id on the client side too
      const unique = Array.from(new Map(res.data.map(t => [t.id, t])).values());
      State.set({ teams: unique });
      teamsLoaded = true;
      renderTeams();
      updatePointsTracker();
    } catch (err) {
      document.getElementById('teams-grid').innerHTML =
        `<div class="loading-state"><p class="text-red">Error cargando equipos. <button onclick="CreateScreen.reload()" class="btn-secondary" style="margin-top:8px">REINTENTAR</button></p></div>`;
    }
  }

  // ── Render team grid ──────────────────────────────────────────────────────
  function renderTeams() {
    const { teams, selectedTeamIds } = State.get();
    const grid = document.getElementById('teams-grid');
    if (!teams.length) return;

    const filtered = filterTeams(teams, currentFilter);
    if (!filtered.length) {
      grid.innerHTML = `<div class="loading-state"><p class="text-muted">Sin equipos en este filtro.</p></div>`;
      return;
    }

    grid.innerHTML = filtered.map(team => {
      const isSelected = selectedTeamIds.has(team.id);
      const isDisabled = !isSelected && State.isTeamDisabled(team);
      return Components.teamCard(team, isSelected, isDisabled);
    }).join('');
  }

  function filterTeams(teams, filter) {
    switch (filter) {
      case '22':   return teams.filter(t => t.value === 22);
      case 'high': return teams.filter(t => t.value >= 15);
      case 'mid':  return teams.filter(t => t.value >= 7 && t.value <= 14);
      case 'low':  return teams.filter(t => t.value <= 6);
      default:     return teams;
    }
  }

  // ── Points tracker ────────────────────────────────────────────────────────
  function updatePointsTracker() {
    const { totalValue, remaining, isOver, isValid, selectedIds } = State.getSelectionSummary();
    const teamCount = selectedIds.length;
    const pct = Math.min((totalValue / State.MAX_POINTS) * 100, 100);

    const selEl = document.getElementById('points-selected');
    const remEl = document.getElementById('points-remaining');
    const barEl = document.getElementById('points-bar');

    if (selEl) selEl.textContent = totalValue;

    if (remEl) {
      if (isOver) {
        remEl.textContent = '-' + (totalValue - State.MAX_POINTS);
        remEl.className = 'points-value over';
      } else if (isValid) {
        remEl.textContent = '0';
        remEl.className = 'points-value zero';
      } else {
        remEl.textContent = remaining;
        remEl.className = 'points-value' + (remaining <= 5 ? ' warn' : '');
      }
    }

    if (barEl) {
      barEl.style.width = pct + '%';
      barEl.className = 'points-bar' + (isOver ? ' over' : isValid ? ' exact' : pct > 80 ? ' warn' : '');
    }

    // Show team count badge
    const teamCountEl = document.getElementById('team-count-badge');
    if (teamCountEl) {
      teamCountEl.textContent = `${teamCount}/7`;
      teamCountEl.className = 'team-count-badge' + (teamCount === 7 ? ' full' : '');
    }
  }

  // ── Save panel enable/disable ─────────────────────────────────────────────
  function updateSavePanel() {
    const { isValid } = State.getSelectionSummary();
    const alias = document.getElementById('input-alias')?.value.trim() || '';
    const name  = document.getElementById('input-name')?.value.trim() || '';

    const panel = document.getElementById('save-panel');
    const btn   = document.getElementById('btn-save-bet');

    if (panel) panel.classList.toggle('locked', !isValid);
    if (btn)   btn.disabled = !(isValid && alias.length >= 3 && name.length >= 2);
  }

  // ── Save bet to server ────────────────────────────────────────────────────
  async function saveBet() {
    Components.clearError('save-error');

    const summary = State.getSelectionSummary();

    if (!summary.isValid) {
      Components.showError('save-error',
        summary.selectedIds.length !== 7
          ? `Debes seleccionar exactamente 7 equipos (tienes ${summary.selectedIds.length}).`
          : `La selección debe sumar exactamente 70 puntos (tienes ${summary.totalValue}).`
      );
      return;
    }

    const alias       = document.getElementById('input-alias').value.trim();
    const displayName = document.getElementById('input-name').value.trim();

    if (alias.length < 3) {
      Components.showError('save-error', 'El alias debe tener al menos 3 caracteres.');
      return;
    }
    if (displayName.length < 2) {
      Components.showError('save-error', 'Introduce tu nombre.');
      return;
    }

    const btn = document.getElementById('btn-save-bet');
    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'GUARDANDO...';

    try {
      const res = await Api.createBet({
        alias,
        display_name: displayName,
        team_ids: summary.selectedIds
      });

      // Success: clear form and state
      State.set({ lastSavedAlias: res.data.alias });
      State.clearSelection();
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
      btn.textContent = origText;
      updateSavePanel();
    }
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  function onEnter() {
    loadTeams();
    updatePointsTracker();
    updateSavePanel();
  }

  function reload() {
    teamsLoaded = false;
    loadTeams();
  }

  return { init, onEnter, reload };
})();
