/**
 * Application State Manager
 * Reglas de apuesta: exactamente 7 equipos y exactamente 70 puntos.
 */
const State = (() => {
  const MAX_POINTS = 70;
  const MAX_TEAMS  = 7;

  let _state = {
    screen:          'home',
    teams:           [],
    selectedTeamIds: new Set(),
    currentBet:      null,
    ranking:         [],
    lastSavedAlias:  null,
    isLoading:       false,
  };

  const _listeners = {};

  function on(event, fn) {
    if (!_listeners[event]) _listeners[event] = [];
    _listeners[event].push(fn);
  }

  function emit(event, data) {
    (_listeners[event] || []).forEach(fn => fn(data));
  }

  function get() {
    return { ..._state };
  }

  function set(partial) {
    _state = { ..._state, ...partial };
    emit('change', _state);
  }

  // ── Team selection ────────────────────────────────────────────────────────

  function toggleTeam(teamId) {
    const selected = new Set(_state.selectedTeamIds);
    if (selected.has(teamId)) {
      selected.delete(teamId);
    } else {
      // Only add if within limits
      const currentValue = _getSelectedValue(selected);
      const team = _state.teams.find(t => t.id === teamId);
      if (!team) return;
      if (selected.size >= MAX_TEAMS) return;          // already 7
      if (currentValue + team.value > MAX_POINTS) return; // would exceed 70
      selected.add(teamId);
    }
    set({ selectedTeamIds: selected });
    emit('selectionChanged', getSelectionSummary());
  }

  function clearSelection() {
    set({ selectedTeamIds: new Set() });
    emit('selectionChanged', getSelectionSummary());
  }

  // ── Selection summary ─────────────────────────────────────────────────────

  function getSelectionSummary() {
    const selectedIds = [..._state.selectedTeamIds];
    const teams = _state.teams.filter(t => selectedIds.includes(t.id));
    const totalValue = teams.reduce((sum, t) => sum + t.value, 0);
    const remaining  = MAX_POINTS - totalValue;
    const isValid    = selectedIds.length === MAX_TEAMS && totalValue <= MAX_POINTS;
    const isOver     = selectedIds.length > MAX_TEAMS || totalValue > MAX_POINTS;

    return { selectedIds, teams, totalValue, remaining, isValid, isOver };
  }

  // ── Disabled check for a team card ───────────────────────────────────────

  function isTeamDisabled(team) {
    // Already selected → always enabled (to allow deselection)
    if (_state.selectedTeamIds.has(team.id)) return false;

    const { selectedIds, totalValue } = getSelectionSummary();

    // Already have 7 teams
    if (selectedIds.length >= MAX_TEAMS) return true;

    // Adding this team would exceed 70 pts
    if (totalValue + team.value > MAX_POINTS) return true;

    return false;
  }

  // ── Internal helpers ──────────────────────────────────────────────────────

  function _getSelectedValue(selectedSet) {
    return _state.teams
      .filter(t => selectedSet.has(t.id))
      .reduce((sum, t) => sum + t.value, 0);
  }

  return {
    on, emit, get, set,
    toggleTeam, clearSelection,
    getSelectionSummary, isTeamDisabled,
    MAX_POINTS, MAX_TEAMS,
  };
})();
