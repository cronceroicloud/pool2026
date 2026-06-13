/**
 * Home Screen
 */
const HomeScreen = (() => {
  function init() {
    document.getElementById('btn-start').addEventListener('click', () => App.navigate('create'));
    document.getElementById('btn-home-create').addEventListener('click', () => App.navigate('create'));
    document.getElementById('btn-home-ranking').addEventListener('click', () => App.navigate('ranking'));
  }

  return { init };
})();
