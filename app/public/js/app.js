/**
 * App — Router principal
 * Gestiona pantallas, navegación, idioma y modales.
 */
const App = (() => {

  const screens = {
    home:    { el: 'screen-home',    init: HomeScreen.init,    onEnter: null },
    create:  { el: 'screen-create',  init: CreateScreen.init,  onEnter: CreateScreen.onEnter },
    search:  { el: 'screen-search',  init: SearchScreen.init,  onEnter: SearchScreen.onEnter },
    ranking: { el: 'screen-ranking', init: RankingScreen.init, onEnter: RankingScreen.onEnter },
    world:   { el: 'screen-world',   init: WorldScreen.init,   onEnter: WorldScreen.onEnter },
    rules:   { el: 'screen-rules',   init: RulesScreen.init,   onEnter: RulesScreen.onEnter },
  };

  const initialized = new Set();
  let currentScreen = null;

  function navigate(screenName) {
    if (!screens[screenName]) return;

    // Hide all screens
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));

    // Show target screen
    document.getElementById(screens[screenName].el).classList.add('active');

    // Update nav highlight
    Components.setActiveNav(screenName);

    // Init only once per screen
    if (!initialized.has(screenName)) {
      screens[screenName].init();
      initialized.add(screenName);
    }

    // Always call onEnter to refresh data
    if (screens[screenName].onEnter) screens[screenName].onEnter();

    currentScreen = screenName;
    State.set({ screen: screenName });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function initNav() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => navigate(btn.dataset.screen));
    });
  }

  function initLangSwitcher() {
    document.querySelectorAll('.lang-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        I18n.setLang(btn.dataset.lang);
        // Re-render current screen with new language
        if (currentScreen) {
          initialized.delete(currentScreen);
          screens[currentScreen].init();
          initialized.add(currentScreen);
          if (screens[currentScreen].onEnter) screens[currentScreen].onEnter();
        }
      });
    });
  }

  function initModal() {
    const modal = document.getElementById('modal-success');

    document.getElementById('modal-view-bet').addEventListener('click', () => {
      modal.classList.add('hidden');
      navigate('search');
    });
    document.getElementById('modal-view-ranking').addEventListener('click', () => {
      modal.classList.add('hidden');
      navigate('ranking');
    });

    // Close on backdrop click
    modal.addEventListener('click', e => {
      if (e.target === modal) modal.classList.add('hidden');
    });

    // Close on Escape
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') modal.classList.add('hidden');
    });
  }

  function init() {
    I18n.applyAll();
    initNav();
    initLangSwitcher();
    initModal();
    navigate('home');
  }

  return { init, navigate };
})();

document.addEventListener('DOMContentLoaded', () => App.init());
