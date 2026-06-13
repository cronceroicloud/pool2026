/**
 * i18n — Internationalisation module
 * Supports: 'es' (Spanish, default) | 'en' (English)
 */
const I18n = (() => {
  const STORAGE_KEY = 'pool2026_lang';

  const translations = {
    es: {
      // Nav
      nav_home:    'INICIO',
      nav_bet:     'APUESTA',
      nav_mybet:   'MI APUESTA',
      nav_ranking: 'RANKING',
      nav_world:   'EL MUNDIAL',
      nav_rules:   'REGLAS',
      // Home
      home_badge:    'FIFA WORLD CUP 2026',
      home_title:    'PORRA\n2026',
      home_subtitle: 'Elige tus equipos. Supera a tus rivales. La gloria te espera.',
      home_start:    'CREAR APUESTA',
      home_how:      'CÓMO JUGAR',
      rule_1:        'Elige <span class="accent">7 selecciones</span> con un valor máximo de <span class="accent">70 puntos</span> en total',
      rule_2:        'Cada equipo vale entre <span class="accent">1 y 22 puntos</span> según el ranking FIFA real',
      rule_3:        'Acumulas puntos por <span class="accent">victorias, goles y pases de ronda</span> de tus equipos',
      rule_4:        'Guarda tu apuesta con un <span class="accent">alias</span> único — sin cuentas ni contraseñas',
      btn_create:    'CREAR APUESTA',
      btn_ranking:   'VER RANKING',
      // Create
      create_title:    'CREAR APUESTA',
      create_subtitle: 'Selecciona exactamente 7 equipos con un máximo de 70 puntos en total',
      label_selected:  'ELEGIDOS',
      label_target:    'OBJETIVO',
      label_remaining: 'RESTANTES',
      filter_all:      'TODOS',
      filter_low:      'BAJOS',
      save_title:      'GUARDAR APUESTA',
      label_alias:     'TU ALIAS',
      alias_hint:      'Solo letras, números, _ y - (mín. 3 caracteres)',
      label_name:      'TU NOMBRE',
      ph_alias:        'ej. pelefan',
      ph_name:         'ej. Pedro García',
      btn_save:        'GUARDAR',
      // Search
      search_title:    'ENCONTRAR APUESTA',
      search_subtitle: 'Introduce tu alias para ver tu selección',
      label_alias_s:   'TU ALIAS',
      btn_search:      'BUSCAR',
      label_rank:      'POSICIÓN',
      label_score:     'PUNTOS',
      label_teams:     'EQUIPOS',
      label_value:     'VALOR',
      // Ranking
      ranking_title:    'RANKING',
      ranking_subtitle: 'Clasificación en vivo — se actualiza con el torneo',
      // World
      world_title:      'EL MUNDIAL',
      world_matches:    'PARTIDOS',
      world_groups:     'GRUPOS',
      world_knockout:   'ELIMINATORIAS',
      wc_scheduled:     'Pendiente',
      wc_live:          'En vivo',
      wc_finished:      'Finalizado',
      wc_tbd:           'Por definir',
      group_header:     ['EQ', 'PJ', 'PG', 'PE', 'PP', 'GF', 'GC', 'DG', 'PTS'],
      stage_R32:        'RONDA DE 32',
      stage_R16:        'OCTAVOS DE FINAL',
      stage_QF:         'CUARTOS DE FINAL',
      stage_SF:         'SEMIFINALES',
      stage_3rd:        'TERCER PUESTO',
      stage_Final:      'FINAL',
      ko_awaiting:      'Por definir',
      // Rules
      rules_title:      'REGLAS DE LA PORRA',
      rules_subtitle:   'Todo lo que necesitas saber para jugar',
      // Modal
      modal_saved:   '¡APUESTA GUARDADA!',
      modal_text:    'Tu apuesta ha sido guardada con el alias',
      modal_hint:    'Usa este alias para encontrar tu apuesta más tarde.',
      modal_view:    'VER MI APUESTA',
      modal_rank:    'VER RANKING',
      // Misc
      loading:       'Cargando...',
      no_bets:       'Nadie ha apostado aún.\n¡Sé el primero!',
      pts:           'pts',
      pos:           'POS',
    },
    en: {
      nav_home:    'HOME',
      nav_bet:     'BET',
      nav_mybet:   'MY BET',
      nav_ranking: 'RANKING',
      nav_world:   'THE CUP',
      nav_rules:   'RULES',
      home_badge:    'FIFA WORLD CUP 2026',
      home_title:    'POOL\n2026',
      home_subtitle: 'Pick your teams. Beat your rivals. Glory awaits.',
      home_start:    'START YOUR BET',
      home_how:      'HOW TO PLAY',
      rule_1:        'Pick <span class="accent">7 teams</span> with a combined value of <span class="accent">70 points maximum</span>',
      rule_2:        'Each team is worth <span class="accent">1 to 22 points</span> based on real FIFA ranking',
      rule_3:        'Earn points for <span class="accent">wins, goals and round advancement</span> of your teams',
      rule_4:        'Save your bet with a unique <span class="accent">alias</span> — no account needed',
      btn_create:    'CREATE BET',
      btn_ranking:   'VIEW RANKING',
      create_subtitle: 'Select exactly 7 teams with a maximum of 70 points total',
      label_target:    'TARGET',
      label_remaining: 'REMAINING',
      filter_all:      'ALL',
      filter_low:      'LOW',
      save_title:      'SAVE YOUR BET',
      label_alias:     'YOUR ALIAS',
      alias_hint:      'Letters, numbers, _ and - only (min 3 chars)',
      label_name:      'YOUR NAME',
      ph_alias:        'e.g. pelefan',
      ph_name:         'e.g. Pedro Garcia',
      btn_save:        'SAVE BET',
      search_title:    'FIND YOUR BET',
      search_subtitle: 'Enter your alias to view your selection',
      label_alias_s:   'YOUR ALIAS',
      btn_search:      'SEARCH',
      label_rank:      'RANK',
      label_score:     'SCORE',
      label_teams:     'TEAMS',
      label_value:     'VALUE',
      ranking_title:    'RANKING',
      ranking_subtitle: 'Live standings — updated as teams advance',
      world_title:      'THE CUP',
      world_matches:    'MATCHES',
      world_groups:     'GROUPS',
      world_knockout:   'KNOCKOUT',
      wc_scheduled:     'Scheduled',
      wc_live:          'Live',
      wc_finished:      'Finished',
      wc_tbd:           'TBD',
      group_header:     ['TEAM', 'P', 'W', 'D', 'L', 'GF', 'GA', 'GD', 'PTS'],
      stage_R32:        'ROUND OF 32',
      stage_R16:        'ROUND OF 16',
      stage_QF:         'QUARTER-FINALS',
      stage_SF:         'SEMI-FINALS',
      stage_3rd:        '3RD PLACE',
      stage_Final:      'FINAL',
      ko_awaiting:      'TBD',
      rules_title:      'POOL RULES',
      rules_subtitle:   'Everything you need to know to play',
      modal_saved:   'BET SAVED!',
      modal_text:    'Your bet has been saved under',
      modal_hint:    'Use this alias to find your bet later.',
      modal_view:    'VIEW MY BET',
      modal_rank:    'SEE RANKING',
      loading:       'Loading...',
      no_bets:       'No bets yet.\nBe the first!',
      pts:           'pts',
      pos:           'POS',
    }
  };

  let currentLang = localStorage.getItem(STORAGE_KEY) || 'es';

  function t(key) {
    return translations[currentLang][key] ?? translations['en'][key] ?? key;
  }

  function setLang(lang) {
    if (!translations[lang]) return;
    currentLang = lang;
    localStorage.setItem(STORAGE_KEY, lang);
    applyAll();
  }

  function getLang() { return currentLang; }

  /**
   * Apply all translations to DOM elements with data-i18n attribute.
   * Also updates placeholder, aria-label via data-i18n-placeholder, data-i18n-aria.
   */
  function applyAll() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      const val = t(key);
      if (val !== undefined) el.innerHTML = val;
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      el.placeholder = t(el.dataset.i18nPlaceholder);
    });
    // Update html lang attribute
    document.documentElement.lang = currentLang;
    // Update lang toggle buttons
    document.querySelectorAll('.lang-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.lang === currentLang);
    });
  }

  return { t, setLang, getLang, applyAll };
})();
