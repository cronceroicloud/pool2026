/**
 * Application State Manager
 * Central state for the SPA — supports Home, CreatingBet, ViewingBet, Ranking
 */

const State = (() => {
  const MAX_POINTS = 70;

  let _state = {
    screen: 'home',          // 'home' | 'create' | 'search' | 'ranking'
    teams: [],               // All available teams from API
    selectedTeamIds: new Set(), // Teams selected in current bet creation
    currentBet: null,        // The loaded bet (alias search result)
    ranking: [],             // Ranking data
    lastSavedAlias: null,    // Alias of the most recently saved bet
    isLoading: false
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

  // --- Team selection helpers ---
  function toggleTeam(teamId) {
    const selected = new Set(_state.selectedTeamIds);
    if (selected.has(teamId)) {
      selected.delete(teamId);
    } else {
      selected.add(teamId);
    }
    set({ selectedTeamIds: selected });
    emit('selectionChanged', getSelectionSummary());
  }

  function clearSelection() {
    set({ selectedTeamIds: new Set() });
    emit('selectionChanged', getSelectionSummary());
  }

  function getSelectionSummary() {
    const selected = [..._state.selectedTeamIds];
    const teams = _state.teams.filter(t => selected.includes(t.id));
    const totalValue = teams.reduce((sum, t) => sum + t.value, 0);
    const remaining = MAX_POINTS - totalValue;
    return {
      selectedIds: selected,
      teams,
      totalValue,
      remaining,
      isValid: totalValue === MAX_POINTS,
      isOver: totalValue > MAX_POINTS
    };
  }

  function isTeamDisabled(team) {
    if (_state.selectedTeamIds.has(team.id)) return false; // selected is never disabled
    const { remaining } = getSelectionSummary();
    return team.value > remaining;
  }

  return {
    on,
    emit,
    get,
    set,
    toggleTeam,
    clearSelection,
    getSelectionSummary,
    isTeamDisabled,
    MAX_POINTS
  };
})();
