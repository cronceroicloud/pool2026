/**
 * World Screen — Partidos | Grupos | Eliminatorias
 * Con sincronización automática y estado de última actualización.
 */
const WorldScreen = (() => {
  let loadedTabs  = new Set();
  let pollTimer   = null;
  const POLL_MS   = 5 * 60 * 1000; // refresca el frontend cada 5 min

  // ── Init ──────────────────────────────────────────────────────────────────
  function init() {
    document.querySelectorAll('.sub-tab').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.subtab));
    });

    document.getElementById('btn-sync-refresh').addEventListener('click', async () => {
      const btn = document.getElementById('btn-sync-refresh');
      btn.classList.add('spinning');
      btn.disabled = true;
      try {
        await Api.triggerSync();
        loadedTabs.clear();
        await switchTab(activeTab());
        await updateSyncStatus();
      } catch (e) {
        console.warn('Manual sync failed:', e.message);
      } finally {
        btn.classList.remove('spinning');
        btn.disabled = false;
      }
    });
  }

  function activeTab() {
    return document.querySelector('.sub-tab.active')?.dataset.subtab || 'matches';
  }

  // ── Sub-tab switch ────────────────────────────────────────────────────────
  async function switchTab(tabName) {
    document.querySelectorAll('.sub-tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.subtab-content').forEach(c => c.classList.remove('active'));

    const btn = document.querySelector(`.sub-tab[data-subtab="${tabName}"]`);
    if (btn) btn.classList.add('active');
    const content = document.getElementById(`subtab-${tabName}`);
    if (content) content.classList.add('active');

    if (!loadedTabs.has(tabName)) {
      loadedTabs.add(tabName);
      if (tabName === 'matches')  await loadMatches();
      if (tabName === 'groups')   await loadGroups();
      if (tabName === 'knockout') await loadKnockout();
    }
  }

  // ── Sync status bar ───────────────────────────────────────────────────────
  async function updateSyncStatus() {
    try {
      const res  = await Api.getSyncStatus();
      const data = res.data;
      const dot  = document.getElementById('sync-dot');
      const txt  = document.getElementById('sync-text');

      if (!dot || !txt) return;

      const lang = I18n.getLang();

      if (!data.lastSync) {
        // No key configured
        dot.className = 'sync-status-dot off';
        txt.textContent = lang === 'es'
          ? 'Sin API key — datos estáticos'
          : 'No API key — static data';
        return;
      }

      const lastSuccessDate = data.lastSuccess ? new Date(data.lastSuccess) : null;
      const minsAgo = lastSuccessDate
        ? Math.round((Date.now() - lastSuccessDate) / 60000)
        : null;

      if (data.syncing) {
        dot.className = 'sync-status-dot syncing';
        txt.textContent = lang === 'es' ? 'Sincronizando...' : 'Syncing...';
      } else if (data.lastError && !data.lastSuccess) {
        dot.className = 'sync-status-dot error';
        txt.textContent = lang === 'es'
          ? `Error: ${data.lastError}`
          : `Error: ${data.lastError}`;
      } else if (minsAgo !== null) {
        dot.className = 'sync-status-dot ok';
        txt.textContent = lang === 'es'
          ? `Actualizado hace ${minsAgo} min`
          : `Updated ${minsAgo} min ago`;
      }
    } catch (_) {
      // API not available — silent
    }
  }

  // ── PARTIDOS ──────────────────────────────────────────────────────────────
  async function loadMatches() {
    const container = document.getElementById('matches-container');
    setLoading(container);
    try {
      const res = await Api.getMatches();
      renderMatches(res.data, container);
    } catch (e) {
      setError(container, e.message);
    }
  }

  function renderMatches(matches, container) {
    if (!matches.length) {
      container.innerHTML = `<div class="loading-state"><p class="text-muted">No hay partidos cargados aún.</p></div>`;
      return;
    }

    // Group by stage
    const byStage = {};
    for (const m of matches) {
      const key = m.stage;
      if (!byStage[key]) byStage[key] = [];
      byStage[key].push(m);
    }

    // Sort stages: Group A…L first, then knockouts
    const sortedStages = Object.keys(byStage).sort((a, b) => {
      const aIsGroup = a.startsWith('Group');
      const bIsGroup = b.startsWith('Group');
      if (aIsGroup && bIsGroup) return a.localeCompare(b);
      if (aIsGroup) return -1;
      if (bIsGroup) return  1;
      const koOrder = { R32:1, R16:2, QF:3, SF:4, '3rd':5, Final:6 };
      return (koOrder[a] || 99) - (koOrder[b] || 99);
    });

    let html = '';
    for (const stage of sortedStages) {
      const stageMatches = byStage[stage];

      // Count live/finished for this group
      const liveCount     = stageMatches.filter(m => m.status === 'live').length;
      const finishedCount = stageMatches.filter(m => m.status === 'finished').length;
      const total         = stageMatches.length;

      let statusBadge = '';
      if (liveCount > 0) {
        statusBadge = `<span class="stage-badge live">EN VIVO ${liveCount}</span>`;
      } else if (finishedCount === total) {
        statusBadge = `<span class="stage-badge done">${finishedCount}/${total}</span>`;
      } else if (finishedCount > 0) {
        statusBadge = `<span class="stage-badge partial">${finishedCount}/${total}</span>`;
      }

      html += `<div class="match-group-header">${Components.escHtml(stageLabel(stage))} ${statusBadge}</div>`;
      html += `<div class="matches-list">`;
      for (const m of stageMatches) html += renderMatchCard(m);
      html += `</div>`;
    }
    container.innerHTML = html;
  }

  function stageLabel(stage) {
    const labels = {
      R32:   I18n.t('stage_R32'),
      R16:   I18n.t('stage_R16'),
      QF:    I18n.t('stage_QF'),
      SF:    I18n.t('stage_SF'),
      '3rd': I18n.t('stage_3rd'),
      Final: I18n.t('stage_Final'),
    };
    return labels[stage] || stage;
  }

  function renderMatchCard(m) {
    const isPlayed = m.status === 'finished';
    const isLive   = m.status === 'live';

    const homeScore = (isPlayed || isLive) && m.home_score !== null ? m.home_score : '—';
    const awayScore = (isPlayed || isLive) && m.away_score !== null ? m.away_score : '—';

    const dateObj = new Date(m.match_date);
    const locale  = I18n.getLang() === 'es' ? 'es-ES' : 'en-GB';
    const dateStr = dateObj.toLocaleDateString(locale, {
      weekday: 'short', day: '2-digit', month: 'short',
      hour: '2-digit', minute: '2-digit'
    });

    const statusLabel = isLive  ? I18n.t('wc_live')
                      : isPlayed ? I18n.t('wc_finished')
                      : I18n.t('wc_scheduled');

    const homeName = m.home_team_name || I18n.t('wc_tbd');
    const awayName = m.away_team_name || I18n.t('wc_tbd');
    const homeFlag = m.home_flag ? `<span class="fi fi-${m.home_flag.toLowerCase()}"></span>` : '';
    const awayFlag = m.away_flag ? `<span class="fi fi-${m.away_flag.toLowerCase()}"></span>` : '';

    let penStr = '';
    if (isPlayed && m.home_penalties !== null && m.away_penalties !== null) {
      penStr = `<div class="match-penalties">(${m.home_penalties}–${m.away_penalties} pen.)</div>`;
    }

    // Highlight winner
    const homeWin = isPlayed && (m.home_score > m.away_score || (m.home_penalties !== null && m.home_penalties > m.away_penalties));
    const awayWin = isPlayed && !homeWin && (m.away_score > m.home_score || (m.away_penalties !== null && m.away_penalties > m.home_penalties));

    return `
      <div class="match-card status-${m.status}">
        <div class="match-meta">
          <span class="match-date">${dateStr}</span>
          <span class="match-status ${m.status}">${statusLabel}</span>
          ${m.city ? `<span class="match-city">📍 ${Components.escHtml(m.city)}</span>` : ''}
        </div>
        <div class="match-teams">
          <div class="match-team home ${homeWin ? 'winner' : ''}">
            <div class="match-flag"><div class="flag-sm">${homeFlag}</div></div>
            <span class="match-team-name">${Components.escHtml(homeName)}</span>
          </div>
          <div class="match-score">
            <span class="score-num ${homeWin ? 'score-winner' : ''}">${homeScore}</span>
            <span class="score-sep">:</span>
            <span class="score-num ${awayWin ? 'score-winner' : ''}">${awayScore}</span>
            ${penStr}
          </div>
          <div class="match-team away ${awayWin ? 'winner' : ''}">
            <span class="match-team-name">${Components.escHtml(awayName)}</span>
            <div class="match-flag"><div class="flag-sm">${awayFlag}</div></div>
          </div>
        </div>
      </div>`;
  }

  // ── GRUPOS ────────────────────────────────────────────────────────────────
  async function loadGroups() {
    const container = document.getElementById('groups-container');
    setLoading(container);
    try {
      const res = await Api.getGroups();
      renderGroups(res.data, container);
    } catch (e) {
      setError(container, e.message);
    }
  }

  function renderGroups(groups, container) {
    if (!groups.length) {
      container.innerHTML = `<div class="loading-state"><p class="text-muted">No hay datos de grupos.</p></div>`;
      return;
    }

    const headers = I18n.t('group_header');
    let html = '<div class="groups-grid">';

    for (const group of groups) {
      html += `
        <div class="group-table-wrap">
          <div class="group-table-title">GRUPO ${Components.escHtml(group.name)}</div>
          <table class="group-table">
            <thead><tr>
              <th class="th-team">${headers[0]}</th>
              ${headers.slice(1).map(h => `<th>${h}</th>`).join('')}
            </tr></thead>
            <tbody>
              ${group.teams.map((t, i) => `
                <tr class="${i < 2 ? 'qualified' : ''}">
                  <td class="td-team">
                    <span class="fi fi-${(t.flag_code||'un').toLowerCase()} flag-xs"></span>
                    <span class="team-name-sm">${Components.escHtml(t.name)}</span>
                  </td>
                  <td>${t.played}</td>
                  <td>${t.won}</td>
                  <td>${t.drawn}</td>
                  <td>${t.lost}</td>
                  <td>${t.gf}</td>
                  <td>${t.ga}</td>
                  <td>${t.gd >= 0 ? '+' + t.gd : t.gd}</td>
                  <td class="pts-cell">${t.pts}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>`;
    }
    html += '</div>';
    container.innerHTML = html;
  }

  // ── ELIMINATORIAS ─────────────────────────────────────────────────────────
  async function loadKnockout() {
    const container = document.getElementById('knockout-container');
    setLoading(container);
    try {
      const res = await Api.getKnockout();
      renderKnockout(res.data, container);
    } catch (e) {
      setError(container, e.message);
    }
  }

  function renderKnockout(stages, container) {
    const stageOrder  = ['R32', 'R16', 'QF', 'SF', '3rd', 'Final'];
    const stageLabels = {
      R32:   I18n.t('stage_R32'),
      R16:   I18n.t('stage_R16'),
      QF:    I18n.t('stage_QF'),
      SF:    I18n.t('stage_SF'),
      '3rd': I18n.t('stage_3rd'),
      Final: I18n.t('stage_Final'),
    };
    const slotCounts = { R32: 16, R16: 8, QF: 4, SF: 2, '3rd': 1, Final: 1 };

    let html = '<div class="knockout-wrapper">';
    for (const stage of stageOrder) {
      const matches = stages[stage] || [];
      const label   = stageLabels[stage] || stage;
      const needed  = slotCounts[stage] || 0;

      // Count known (with teams) vs placeholder
      const known = matches.filter(m => m.home_team_name || m.away_team_name);

      html += `<div class="ko-stage">
        <div class="ko-stage-title">${label} <span class="ko-progress">${known.length}/${needed}</span></div>
        <div class="ko-matches">`;

      if (known.length === 0) {
        for (let i = 0; i < needed; i++) html += renderKoSlotEmpty();
      } else {
        for (const m of known) html += renderKoMatch(m);
        // Pad with empties if needed
        for (let i = known.length; i < needed; i++) html += renderKoSlotEmpty();
      }

      html += `</div></div>`;
    }
    html += '</div>';
    container.innerHTML = html;
  }

  function renderKoMatch(m) {
    const tbd      = I18n.t('ko_awaiting');
    const isPlayed = m.status === 'finished';
    const isLive   = m.status === 'live';

    const hs = isPlayed || isLive ? (m.home_score !== null ? m.home_score : '') : '';
    const as_ = isPlayed || isLive ? (m.away_score !== null ? m.away_score : '') : '';

    const homeName = m.home_team_name || tbd;
    const awayName = m.away_team_name || tbd;
    const homeFlag = m.home_flag ? `<span class="fi fi-${m.home_flag.toLowerCase()} flag-xs"></span>` : '';
    const awayFlag = m.away_flag ? `<span class="fi fi-${m.away_flag.toLowerCase()} flag-xs"></span>` : '';

    const homeWin = isPlayed && (
      m.home_score > m.away_score ||
      (m.home_penalties !== null && m.home_penalties > m.away_penalties)
    );
    const awayWin = isPlayed && !homeWin;

    const penNote = (isPlayed && m.home_penalties !== null)
      ? `<div class="ko-pen-note">pen. ${m.home_penalties}–${m.away_penalties}</div>`
      : '';

    return `
      <div class="ko-match status-${m.status}">
        <div class="ko-team ${homeWin ? 'winner' : ''}">
          ${homeFlag}
          <span>${Components.escHtml(homeName)}</span>
          ${hs !== '' ? `<span class="ko-score">${hs}</span>` : ''}
        </div>
        <div class="ko-team ${awayWin ? 'winner' : ''}">
          ${awayFlag}
          <span>${Components.escHtml(awayName)}</span>
          ${as_ !== '' ? `<span class="ko-score">${as_}</span>` : ''}
        </div>
        ${penNote}
      </div>`;
  }

  function renderKoSlotEmpty() {
    const tbd = I18n.t('ko_awaiting');
    return `
      <div class="ko-match ko-placeholder">
        <div class="ko-team"><span class="text-muted">${tbd}</span></div>
        <div class="ko-team"><span class="text-muted">${tbd}</span></div>
      </div>`;
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  function setLoading(container) {
    container.innerHTML = `<div class="loading-state"><div class="loading-spinner"></div></div>`;
  }

  function setError(container, msg) {
    container.innerHTML = `<div class="loading-state"><p class="text-red">${Components.escHtml(msg)}</p></div>`;
  }

  // ── Auto-poll ─────────────────────────────────────────────────────────────
  function startPolling() {
    stopPolling();
    pollTimer = setInterval(async () => {
      await updateSyncStatus();
      // Silently reload the active tab data
      const tab = activeTab();
      loadedTabs.delete(tab);
      if (tab === 'matches')  await loadMatches();
      if (tab === 'groups')   await loadGroups();
      if (tab === 'knockout') await loadKnockout();
    }, POLL_MS);
  }

  function stopPolling() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  function onEnter() {
    // Always refresh data on enter
    loadedTabs.clear();
    const tab = activeTab();
    switchTab(tab);
    updateSyncStatus();
    startPolling();
  }

  // Stop polling when user leaves this screen (handled via visibility)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopPolling();
  });

  return { init, onEnter };
})();
