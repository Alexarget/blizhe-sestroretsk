(() => {
  const counterId = 115227472;
  const storageKey = 'blizhe-analytics-consent';
  const disableKey = 'disableYaCounter' + counterId;
  const panel = document.getElementById('analytics-settings');
  const settingsLink = document.getElementById('analytics-settings-link');
  const status = document.getElementById('analytics-status');
  const acceptButton = document.getElementById('analytics-accept');
  const rejectButton = document.getElementById('analytics-reject');

  let choice;
  let tag;
  let tagLoaded = false;
  let counterStarted = false;
  let metrikaStub;
  let pendingGoals = [];

  function isAllowed() {
    return choice === 'accepted';
  }

  function readChoice() {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved === 'accepted' || saved === 'rejected') return saved;
    } catch {
      // Analytics stays off when settings cannot be read.
    }
    return null;
  }

  function reachGoal(goal, masterId) {
    if (!isAllowed()) return;
    const args = masterId ? [goal, { master_id: masterId }] : [goal];
    if (counterStarted) {
      window.ym(counterId, 'reachGoal', ...args);
    } else if (tag) {
      pendingGoals.push(args);
    }
  }

  function startCounter() {
    if (!isAllowed() || !tagLoaded || counterStarted || typeof window.ym !== 'function') return;

    window.ym(counterId, 'init', {
      ssr: true,
      clickmap: true,
      ecommerce: 'dataLayer',
      referrer: document.referrer ? new URL(document.referrer).origin : '',
      url: location.origin + location.pathname,
      accurateTrackBounce: true,
      trackLinks: true,
      webvisor: false
    });
    counterStarted = true;
    for (const args of pendingGoals) window.ym(counterId, 'reachGoal', ...args);
    pendingGoals = [];
  }

  function loadCounter() {
    if (tag) {
      startCounter();
      return;
    }

    if (typeof window.ym !== 'function') {
      metrikaStub = function () {
        (metrikaStub.a ||= []).push(arguments);
      };
      metrikaStub.l = Date.now();
      window.ym = metrikaStub;
    }

    tag = document.createElement('script');
    tag.async = true;
    tag.referrerPolicy = 'origin';
    tag.src = 'https://mc.yandex.ru/metrika/tag.js?id=' + counterId;
    tag.addEventListener('load', () => {
      tagLoaded = true;
      startCounter();
    }, { once: true });
    tag.addEventListener('error', () => {
      tag.remove();
      tag = null;
      pendingGoals = [];
    }, { once: true });
    document.head.append(tag);
  }

  function clearMetrikaStorage() {
    try {
      const names = document.cookie.split(';').map(cookie => cookie.trim().split('=')[0])
        .filter(name => /^_ym_[a-z0-9_]+$/i.test(name) || name === 'gdpr');
      const paths = new Set(['/']);
      let path = '';
      for (const part of location.pathname.split('/').filter(Boolean)) {
        path += '/' + part;
        paths.add(path);
        paths.add(path + '/');
      }

      const domains = [''];
      const hostParts = location.hostname.split('.');
      for (let i = 0; i < hostParts.length - 1; i++) {
        domains.push('; Domain=' + hostParts.slice(i).join('.'));
      }
      for (const name of names) {
        for (const path of paths) {
          for (const domain of domains) {
            document.cookie = name + '=; Max-Age=0; Path=' + path + domain;
          }
        }
      }
    } catch {
      // The browser may block access to cookies.
    }

    for (const storageName of ['localStorage', 'sessionStorage']) {
      try {
        const storage = window[storageName];
        for (const key of Object.keys(storage)) {
          if (key.startsWith('_ym_') || key.startsWith('_ym' + counterId + '_') ||
              key.startsWith('ytm_tf_' + counterId + '_') || key.startsWith('ytm_tag_' + counterId + '_') ||
              key === 'zz') {
            storage.removeItem(key);
          }
        }
      } catch {
        // The consent check does not depend on access to tracker storage.
      }
    }
  }

  function stopCounter() {
    pendingGoals = [];
    const wasStarted = counterStarted;
    counterStarted = false;
    let needsReload = false;
    try {
      if (window.ym && window.ym === metrikaStub) {
        metrikaStub.a = [];
      } else if (wasStarted && typeof window.ym === 'function') {
        window.ym(counterId, 'destruct');
      }
    } catch {
      needsReload = true;
    } finally {
      clearMetrikaStorage();
    }
    if (needsReload) location.reload();
  }

  function showSettings(visible) {
    panel.hidden = !visible;
    settingsLink.setAttribute('aria-expanded', String(visible));
  }

  function applyChoice(next) {
    const changed = choice !== next;
    choice = next;
    window[disableKey] = !isAllowed();
    status.textContent = isAllowed() ? 'Сейчас аналитика включена.'
      : choice === 'rejected' ? 'Сейчас аналитика отключена.'
      : '';
    showSettings(choice === null);

    if (isAllowed()) {
      loadCounter();
    } else {
      stopCounter();
    }
    if (changed) document.dispatchEvent(new Event('blizhe-analytics-change'));
  }

  function saveChoice(next) {
    try {
      window.localStorage.setItem(storageKey, next);
    } catch {
      // Keep the choice for the current page when browser storage is blocked.
    }
    applyChoice(next);
    settingsLink.focus({ preventScroll: true });
  }

  window.blizheAnalytics = { isAllowed, reachGoal };
  settingsLink.hidden = false;
  settingsLink.addEventListener('click', event => {
    event.preventDefault();
    showSettings(true);
    (isAllowed() ? rejectButton : acceptButton).focus();
  });
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape' && choice !== null) {
      showSettings(false);
      settingsLink.focus();
    }
  });
  acceptButton.addEventListener('click', () => saveChoice('accepted'));
  rejectButton.addEventListener('click', () => saveChoice('rejected'));
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) applyChoice(readChoice());
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) applyChoice(readChoice());
  });
  applyChoice(readChoice());
})();
