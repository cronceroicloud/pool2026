// World Cup 2026 — 48 equipos con grupos reales del sorteo
// Valores basados en Ranking FIFA junio 2026 (escala 1-22)
// Grupos reales confirmados por Wikipedia / sorteo oficial

const TEAMS = [
  // ══ GRUPO A ══
  { id: 'mex', name: 'Mexico', group_name: 'A', value: 13, flag_code: 'mx', confederation: 'CONCACAF' },
  { id: 'rsa', name: 'South Africa', group_name: 'A', value: 3, flag_code: 'za', confederation: 'CAF' },
  { id: 'kor', name: 'South Korea', group_name: 'A', value: 7, flag_code: 'kr', confederation: 'AFC' },
  { id: 'cze', name: 'Czechia', group_name: 'A', value: 5, flag_code: 'cz', confederation: 'UEFA' },

  // ══ GRUPO B ══
  { id: 'can', name: 'Canada', group_name: 'B', value: 4, flag_code: 'ca', confederation: 'CONCACAF' },
  { id: 'sui', name: 'Switzerland', group_name: 'B', value: 10, flag_code: 'ch', confederation: 'UEFA' },
  { id: 'qat', name: 'Qatar', group_name: 'B', value: 4, flag_code: 'qa', confederation: 'AFC' },
  { id: 'bih', name: 'Bosnia and Herzegovina', group_name: 'B', value: 3, flag_code: 'ba', confederation: 'UEFA' },

  // ══ GRUPO C ══
  { id: 'bra', name: 'Brazil', group_name: 'C', value: 17, flag_code: 'br', confederation: 'CONMEBOL' },
  { id: 'mar', name: 'Morocco', group_name: 'C', value: 16, flag_code: 'ma', confederation: 'CAF' },
  { id: 'hai', name: 'Haiti', group_name: 'C', value: 3, flag_code: 'ht', confederation: 'CONCACAF' },
  { id: 'sco', name: 'Scotland', group_name: 'C', value: 5, flag_code: 'gb-sct', confederation: 'UEFA' },

  // ══ GRUPO D ══
  { id: 'usa', name: 'USA', group_name: 'D', value: 14, flag_code: 'us', confederation: 'CONCACAF' },
  { id: 'par', name: 'Paraguay', group_name: 'D', value: 3, flag_code: 'py', confederation: 'CONMEBOL' },
  { id: 'aus', name: 'Australia', group_name: 'D', value: 6, flag_code: 'au', confederation: 'AFC' },
  { id: 'tur', name: 'Türkiye', group_name: 'D', value: 6, flag_code: 'tr', confederation: 'UEFA' },

  // ══ GRUPO E ══
  { id: 'ger', name: 'Germany', group_name: 'E', value: 18, flag_code: 'de', confederation: 'UEFA' },
  { id: 'cuw', name: 'Curaçao', group_name: 'E', value: 6, flag_code: 'cw', confederation: 'CONCACAF' },
  { id: 'civ', name: 'Côte d\'Ivoire', group_name: 'E', value: 4, flag_code: 'ci', confederation: 'CAF' },
  { id: 'ecu', name: 'Ecuador', group_name: 'E', value: 7, flag_code: 'ec', confederation: 'CONMEBOL' },

  // ══ GRUPO F ══
  { id: 'ned', name: 'Netherlands', group_name: 'F', value: 18, flag_code: 'nl', confederation: 'UEFA' },
  { id: 'jpn', name: 'Japan', group_name: 'F', value: 12, flag_code: 'jp', confederation: 'AFC' },
  { id: 'swe', name: 'Sweden', group_name: 'F', value: 7, flag_code: 'se', confederation: 'UEFA' },
  { id: 'tun', name: 'Tunisia', group_name: 'F', value: 5, flag_code: 'tn', confederation: 'CAF' },

  // ══ GRUPO G ══
  { id: 'bel', name: 'Belgium', group_name: 'G', value: 15, flag_code: 'be', confederation: 'UEFA' },
  { id: 'egy', name: 'Egypt', group_name: 'G', value: 4, flag_code: 'eg', confederation: 'CAF' },
  { id: 'irn', name: 'Iran', group_name: 'G', value: 8, flag_code: 'ir', confederation: 'AFC' },
  { id: 'nzl', name: 'New Zealand', group_name: 'G', value: 2, flag_code: 'nz', confederation: 'OFC' },

  // ══ GRUPO H ══
  { id: 'esp', name: 'Spain', group_name: 'H', value: 21, flag_code: 'es', confederation: 'UEFA' },
  { id: 'uru', name: 'Uruguay', group_name: 'H', value: 9, flag_code: 'uy', confederation: 'CONMEBOL' },
  { id: 'ksa', name: 'Saudi Arabia', group_name: 'H', value: 3, flag_code: 'sa', confederation: 'AFC' },
  { id: 'cpv', name: 'Cape Verde', group_name: 'H', value: 2, flag_code: 'cv', confederation: 'CAF' },

  // ══ GRUPO I ══
  { id: 'fra', name: 'France', group_name: 'I', value: 20, flag_code: 'fr', confederation: 'UEFA' },
  { id: 'sen', name: 'Senegal', group_name: 'I', value: 11, flag_code: 'sn', confederation: 'CAF' },
  { id: 'nor', name: 'Norway', group_name: 'I', value: 5, flag_code: 'no', confederation: 'UEFA' },
  { id: 'irq', name: 'Iraq', group_name: 'I', value: 3, flag_code: 'iq', confederation: 'AFC' },

  // ══ GRUPO J ══
  { id: 'arg', name: 'Argentina', group_name: 'J', value: 22, flag_code: 'ar', confederation: 'CONMEBOL' },
  { id: 'alg', name: 'Algeria', group_name: 'J', value: 4, flag_code: 'dz', confederation: 'CAF' },
  { id: 'aut', name: 'Austria', group_name: 'J', value: 6, flag_code: 'at', confederation: 'UEFA' },
  { id: 'jor', name: 'Jordan', group_name: 'J', value: 2, flag_code: 'jo', confederation: 'AFC' },

  // ══ GRUPO K ══
  { id: 'por', name: 'Portugal', group_name: 'K', value: 19, flag_code: 'pt', confederation: 'UEFA' },
  { id: 'col', name: 'Colombia', group_name: 'K', value: 13, flag_code: 'co', confederation: 'CONMEBOL' },
  { id: 'uzb', name: 'Uzbekistan', group_name: 'K', value: 3, flag_code: 'uz', confederation: 'AFC' },
  { id: 'jam', name: 'Jamaica', group_name: 'K', value: 3, flag_code: 'jm', confederation: 'CONCACAF' },

  // ══ GRUPO L ══
  { id: 'eng', name: 'England', group_name: 'L', value: 20, flag_code: 'gb-eng', confederation: 'UEFA' },
  { id: 'cro', name: 'Croatia', group_name: 'L', value: 11, flag_code: 'hr', confederation: 'UEFA' },
  { id: 'gha', name: 'Ghana', group_name: 'L', value: 6, flag_code: 'gh', confederation: 'CAF' },
  { id: 'pan', name: 'Panama', group_name: 'L', value: 3, flag_code: 'pa', confederation: 'CONCACAF' }
];


// Eliminar duplicado (jpn2 es placeholder — se actualiza con sync de Wikipedia)
const TEAMS_FINAL = TEAMS.filter(t => t.id !== 'jpn2');

module.exports = { TEAMS: TEAMS_FINAL };
