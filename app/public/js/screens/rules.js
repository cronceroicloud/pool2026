/**
 * Rules Screen
 * Renders the pool rules in the current language.
 */
const RulesScreen = (() => {

  const rulesContent = {
    es: [
      {
        icon: '🎯',
        title: 'EL OBJETIVO',
        text: 'Elige <strong>exactamente 7 selecciones</strong> con un valor máximo de <strong>70 puntos</strong> en total. Guarda tu apuesta con un alias único y sigue cómo avanzan tus equipos.'
      },
      {
        icon: '⭐',
        title: 'VALORES DE LOS EQUIPOS',
        text: 'Cada equipo tiene un valor de <strong>1 a 22 puntos</strong> basado en el <strong>ranking FIFA oficial de junio 2026</strong>. Argentina (nº1) vale 22 pts, España (nº2) vale 21 pts, y así sucesivamente.'
      },
      {
        icon: '🔖',
        title: 'TU ALIAS',
        text: 'Cuando guardes tu apuesta, elige un <strong>alias único</strong> (ej: "pelefan", "golazo99"). Con él podrás encontrar tu apuesta en cualquier momento. No necesitas cuenta ni contraseña.'
      },
      {
        icon: '📊',
        title: 'CÓMO SE CALCULAN LOS PUNTOS',
        text: 'Los puntos de tu porra se acumulan <strong>partido a partido</strong> según los resultados de tus 7 selecciones:<br/><br/>' +
              '<table class="rules-points-table">' +
              '<tr><th colspan="2" style="color:var(--gold);font-size:9px;padding-bottom:8px">RESULTADO DEL PARTIDO</th></tr>' +
              '<tr><td>⚽ Partido Ganado (PG)</td><td>+3 pts</td></tr>' +
              '<tr><td>🤝 Partido Empatado (PE)</td><td>+1 pt</td></tr>' +
              '<tr><td>❌ Partido Perdido (PP)</td><td>0 pts</td></tr>' +
              '<tr><td>🥅 Gol a Favor (GF)</td><td>+1 pt</td></tr>' +
              '<tr><td>😬 Gol en Contra (GC)</td><td>-1 pt</td></tr>' +
              '<tr><td>🟥 Expulsado (EXP)</td><td>-1 pt</td></tr>' +
              '<tr><th colspan="2" style="color:var(--gold);font-size:9px;padding:8px 0">PASE DE RONDA</th></tr>' +
              '<tr><td>Dieciseisavos (R32)</td><td>+1 pt</td></tr>' +
              '<tr><td>Octavos de Final (R16)</td><td>+2 pts</td></tr>' +
              '<tr><td>Cuartos de Final (QF)</td><td>+3 pts</td></tr>' +
              '<tr><td>Semifinales (SF)</td><td>+4 pts</td></tr>' +
              '<tr><th colspan="2" style="color:var(--gold);font-size:9px;padding:8px 0">BONUS FINAL</th></tr>' +
              '<tr><td>🥉 Tercer puesto</td><td>+1 pt</td></tr>' +
              '<tr><td>🥈 Subcampeón</td><td>+4 pts</td></tr>' +
              '<tr><td>🏆 Campeón del Mundial</td><td>+7 pts</td></tr>' +
              '</table>' +
              '<br/><small style="color:var(--text-muted)">✅ Se incluye prórroga. ❌ Los penaltis NO cuentan para goles.</small>'
      },
      {
        icon: '🏆',
        title: 'EL RANKING',
        text: 'La clasificación se actualiza <strong>automáticamente</strong> cada día con los resultados de Wikipedia. En caso de empate, gana quien realizó la apuesta antes.'
      },
      {
        icon: '💡',
        title: 'ESTRATEGIA',
        text: 'Elige equipos que ganen muchos partidos por goleada — acumularás puntos de PG + GF. Un equipo que llegue a semis y marque 10 goles vale mucho más que uno campeón sin goles. <strong>¡La estrategia es tuya!</strong>'
      },
      {
        icon: '⚠️',
        title: 'NORMAS TÉCNICAS',
        text: '• Exactamente <strong>7 equipos</strong>, máximo <strong>70 puntos</strong> de valor.<br/>• Solo se puede crear <strong>una apuesta por alias</strong>.<br/>• Una vez guardada, la apuesta <strong>no se puede modificar</strong>.<br/>• No hay registro ni contraseña — guarda bien tu alias.'
      }
    ],
    en: [
      {
        icon: '🎯',
        title: 'THE GOAL',
        text: 'Pick exactly <strong>7 national teams</strong> with a combined value of <strong>70 points maximum</strong>. Save your bet with a unique alias and track how your teams perform.'
      },
      {
        icon: '⭐',
        title: 'TEAM VALUES',
        text: 'Each team is worth <strong>1 to 22 points</strong> based on the <strong>official FIFA ranking of June 2026</strong>. Argentina (no.1) = 22 pts, Spain (no.2) = 21 pts, and so on.'
      },
      {
        icon: '🔖',
        title: 'YOUR ALIAS',
        text: 'When saving your bet, choose a <strong>unique alias</strong> (e.g. "pelefan", "golazo99"). You can use it to find your bet at any time. No account or password needed.'
      },
      {
        icon: '📊',
        title: 'HOW POINTS ARE CALCULATED',
        text: 'Your pool score accumulates <strong>match by match</strong> based on your 7 teams\' results:<br/><br/>' +
              '<table class="rules-points-table">' +
              '<tr><th colspan="2" style="color:var(--gold);font-size:9px;padding-bottom:8px">MATCH RESULT</th></tr>' +
              '<tr><td>⚽ Win (W)</td><td>+3 pts</td></tr>' +
              '<tr><td>🤝 Draw (D)</td><td>+1 pt</td></tr>' +
              '<tr><td>❌ Loss (L)</td><td>0 pts</td></tr>' +
              '<tr><td>🥅 Goal Scored (GF)</td><td>+1 pt</td></tr>' +
              '<tr><td>😬 Goal Conceded (GC)</td><td>-1 pt</td></tr>' +
              '<tr><td>🟥 Red Card (EXP)</td><td>-1 pt</td></tr>' +
              '<tr><th colspan="2" style="color:var(--gold);font-size:9px;padding:8px 0">ROUND ADVANCEMENT</th></tr>' +
              '<tr><td>Round of 32 (R32)</td><td>+1 pt</td></tr>' +
              '<tr><td>Round of 16 (R16)</td><td>+2 pts</td></tr>' +
              '<tr><td>Quarter-Finals (QF)</td><td>+3 pts</td></tr>' +
              '<tr><td>Semi-Finals (SF)</td><td>+4 pts</td></tr>' +
              '<tr><th colspan="2" style="color:var(--gold);font-size:9px;padding:8px 0">FINAL BONUS</th></tr>' +
              '<tr><td>🥉 Third Place</td><td>+1 pt</td></tr>' +
              '<tr><td>🥈 Runner-up</td><td>+4 pts</td></tr>' +
              '<tr><td>🏆 World Champion</td><td>+7 pts</td></tr>' +
              '</table>' +
              '<br/><small style="color:var(--text-muted)">✅ Extra time included. ❌ Penalty shootout goals do NOT count.</small>'
      },
      {
        icon: '🏆',
        title: 'THE RANKING',
        text: 'The leaderboard updates <strong>automatically</strong> every day with Wikipedia results. On tied points, the earliest bet wins.'
      },
      {
        icon: '💡',
        title: 'STRATEGY',
        text: 'Pick teams that win by big margins — you score for each win AND each goal. A team that reaches the semis and scores 10 goals is worth more than a champion who barely scores. <strong>The strategy is yours!</strong>'
      },
      {
        icon: '⚠️',
        title: 'TECHNICAL RULES',
        text: '• Exactly <strong>7 teams</strong>, maximum <strong>70 points</strong> of value.<br/>• Only <strong>one bet per alias</strong> allowed.<br/>• Once saved, a bet <strong>cannot be modified</strong>.<br/>• There is no login — keep your alias safe.'
      }
    ]
  };

  function init() {
    render();
  }

  function render() {
    const lang = I18n.getLang();
    const rules = rulesContent[lang] || rulesContent['es'];
    const container = document.getElementById('rules-content');

    container.innerHTML = `
      <div class="rules-list">
        ${rules.map(rule => `
          <div class="rules-item">
            <div class="rules-item-header">
              <span class="rules-icon">${rule.icon}</span>
              <h3 class="rules-item-title">${rule.title}</h3>
            </div>
            <div class="rules-item-body">${rule.text}</div>
          </div>
        `).join('')}
      </div>
      <div class="rules-cta">
        <button class="btn-primary btn-large" onclick="App.navigate('create')" data-i18n="btn_create">
          ${I18n.t('btn_create')}
        </button>
      </div>
    `;
  }

  function onEnter() {
    render(); // Re-render on language change
  }

  return { init, onEnter };
})();
