const CATEGORIES = [
  { id: 'all', title: 'Все', icon: '✦' },
  { id: 'remont', title: 'Дом и ремонт', icon: '⌂' },
  {
    id: 'clothing',
    title: 'Одежда, обувь и аксессуары',
    icon: '✂',
    description: 'Мастера Сестрорецка по ремонту и уходу за одеждой, обувью и аксессуарами.'
  },
  { id: 'auto', title: 'Автоуслуги', icon: '↗' },
  { id: 'beauty', title: 'Красота и уход', icon: '✳' },
  { id: 'food', title: 'Еда и кондитерские', icon: '◒' },
  { id: 'photo', title: 'Фото и творчество', icon: '▣' },
  { id: 'fitness', title: 'Фитнес', icon: '⌁' }
];

const masters = Array.isArray(window.BLIZHE_MASTERS) ? window.BLIZHE_MASTERS : [];
const VK_HOSTS = ['vk.com', 'www.vk.com', 'm.vk.com', 'vk.ru', 'www.vk.ru', 'm.vk.ru', 'vk.me'];
const TELEGRAM_HOSTS = ['t.me'];
const INSTAGRAM_HOSTS = ['instagram.com', 'www.instagram.com'];
const LOCAL_IMAGE_PATH = /^images\/[\w-]+\.\w+$/;
const catById = Object.fromEntries(CATEGORIES.map(item => [item.id, item]));
const categoriesEl = document.getElementById('categories');
const masterListEl = document.getElementById('master-list');
const emptyEl = document.getElementById('empty-state');
const searchEl = document.getElementById('search-masters');
const clearSearchEl = document.getElementById('clear-search');
const profile = document.getElementById('master-profile');
const profileLayout = profile.querySelector('.profile-layout');
let searchGoalTimer;

function reachGoal(goal, masterId) {
  window.blizheAnalytics?.reachGoal(goal, masterId);
}

function openProfile(master) {
  if (profile.open) return;
  const scrollTop = window.scrollY;
  profile.addEventListener('close', () => {
    window.scrollTo({ top: scrollTop, behavior: 'instant' });
  }, { once: true });
  profile.dataset.masterId = master.id;
  profileLayout.replaceChildren();
  fillMasterDetails(profileLayout, master, true);
  profile.showModal();
  profile.querySelector('.profile-scroll').scrollTop = 0;
  reachGoal('view_master', master.id);
}

profile.querySelector('.profile-close').addEventListener('click', () => profile.close());
profile.addEventListener('click', event => {
  if (event.target === profile) profile.close();
});

function trackContactClick(event) {
  const link = event.target.closest?.('a[href]');
  if (!link) return;

  const { protocol, hostname } = link;
  let goal;
  if (protocol === 'tel:') goal = 'click_phone';
  if (VK_HOSTS.includes(hostname)) goal = 'click_vk';
  if (TELEGRAM_HOSTS.includes(hostname)) goal = 'click_telegram';
  if (INSTAGRAM_HOSTS.includes(hostname)) goal = 'click_instagram';
  if (goal) reachGoal(goal, link.closest('[data-master-id]')?.dataset.masterId);
}

function safeUrl(url) {
  if (!url || typeof url !== 'string') return null;
  try {
    const parsed = new URL(url);
    return ['https:', 'http:'].includes(parsed.protocol) ? parsed.href : null;
  } catch { return null; }
}
function safeSocialUrl(url, allowedHosts) {
  const href = safeUrl(url);
  if (!href) return null;

  const { protocol, hostname, port, username, password } = new URL(href);
  return protocol === 'https:' && allowedHosts.includes(hostname) && !port && !username && !password
    ? href
    : null;
}
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = String(text);
  return node;
}
function contactLink(url, label, openInNewTab) {
  const link = el('a', 'contact-button', label);
  link.href = url;
  if (openInNewTab) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  return link;
}
function currentCategory() {
  const id = new URLSearchParams(location.search).get('category') || 'all';
  return catById[id] ? id : 'all';
}
function changeCategory(id) {
  const url = new URL(location.href);
  if (id === 'all') url.searchParams.delete('category');
  else url.searchParams.set('category', id);
  history.pushState({ category: id }, '', url);
  render();
}
function renderCategories(active) {
  categoriesEl.replaceChildren();
  CATEGORIES.forEach(category => {
    const count = category.id === 'all' ? masters.length : masters.filter(m => m.category === category.id).length;
    const button = el('button', 'category' + (active === category.id ? ' active' : '') + (count === 0 ? ' category-empty' : ''));
    button.type = 'button';
    button.setAttribute('aria-pressed', String(active === category.id));
    button.append(el('span', 'category-icon', category.icon), el('span', 'category-name', category.title), el('span', 'category-count', count === 0 ? 'Скоро' : String(count)));
    button.addEventListener('click', () => changeCategory(category.id));
    categoriesEl.append(button);
  });
}
function renderMaster(master) {
  const card = el('article', 'master-card');
  card.dataset.masterId = master.id;
  fillMasterDetails(card, master, false);
  return card;
}

function fillMasterDetails(card, master, isProfile) {
  const imageBox = el('div', 'master-art');
  const cover = LOCAL_IMAGE_PATH.test(master.cover) ? master.cover : null;
  const image = cover || (LOCAL_IMAGE_PATH.test(master.image) ? master.image : safeUrl(master.image));
  if (cover && !isProfile) card.classList.add('master-card-with-cover');
  if (image) {
    const img = el('img');
    img.src = image;
    img.alt = cover ? master.service : 'Работа или фотография: ' + master.name;
    img.loading = isProfile ? 'eager' : 'lazy';
    imageBox.append(img);
  } else {
    imageBox.classList.add('master-art-placeholder');
    imageBox.append(el('span', 'art-symbol', catById[master.category]?.icon || '✦'));
    imageBox.append(el('span', 'art-word', 'БЛИЖЕ.'));
  }
  const content = el('div', 'master-content');
  content.append(el('span', 'master-tag', catById[master.category]?.title || 'Услуги'));
  const name = el(isProfile ? 'h2' : 'h3', '', master.name);
  if (isProfile) name.id = 'profile-name';
  content.append(name);
  content.append(el('div', 'master-service', master.service));
  content.append(el('p', 'master-description', master.description));
  const bottom = el('div', 'card-bottom');
  const area = el('div', 'area', '⌖  ' + (master.area || 'Сестрорецк'));
  const price = el('div', 'price', master.price || 'По договорённости');
  if (master.area || !isProfile) bottom.append(area);
  if (master.price || !isProfile) bottom.append(price);
  content.append(bottom);
  if (!isProfile) {
    const trigger = el('button', 'profile-trigger', 'Открыть профиль');
    trigger.type = 'button';
    trigger.setAttribute('aria-label', 'Открыть профиль — ' + master.name);
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', profile.id);
    trigger.addEventListener('click', () => openProfile(master));
    content.append(trigger);
  }
  const phone = /^tel:\+[1-9]\d{1,14}$/.test(master.contactUrl) ? master.contactUrl.slice(4) : '';
  const url = phone ? master.contactUrl : safeUrl(master.contactUrl);
  const socialLinks = [
    [safeSocialUrl(master.vkUrl, VK_HOSTS), 'Написать в VK ↗'],
    [safeSocialUrl(master.telegramUrl, TELEGRAM_HOSTS), 'Написать в Telegram ↗'],
    [safeSocialUrl(master.instagramUrl, INSTAGRAM_HOSTS), 'Instagram ↗']
  ].filter(([href]) => href);
  if (url && !socialLinks.some(([href]) => href === url)) {
    content.append(contactLink(url, phone ? 'Позвонить ' + phone : 'Связаться с мастером ↗', !phone));
  }
  for (const [href, label] of socialLinks) {
    content.append(contactLink(href, label, true));
  }
  if (!url && socialLinks.length === 0) {
    content.append(el('div', 'contact-placeholder', 'Контакт скоро появится'));
  }
  card.append(imageBox, content);
}
function render() {
  const active = currentCategory();
  renderCategories(active);
  const base = active === 'all' ? masters : masters.filter(master => master.category === active);
  const query = searchEl.value.trim().toLocaleLowerCase('ru');
  const filtered = !query ? base : base.filter(master =>
    [master.name, master.service, master.description, master.area, catById[master.category]?.title]
      .filter(Boolean).join(' ').toLocaleLowerCase('ru').includes(query)
  );
  clearSearchEl.hidden = !query;
  document.getElementById('results-title').textContent = active === 'all' ? 'Все специалисты' : catById[active].title;
  const categorySummary = active === 'all'
    ? 'Мастера и услуги рядом с вами.'
    : [catById[active].description, `Предложений в разделе: ${filtered.length}`].filter(Boolean).join(' ');
  document.getElementById('results-subtitle').textContent = query ? `По вашему запросу: ${filtered.length}` : categorySummary;
  document.getElementById('count-label').textContent = `${masters.length} предложения`;
  masterListEl.replaceChildren(...filtered.map(renderMaster));
  emptyEl.hidden = filtered.length > 0;
  document.getElementById('empty-title').textContent = query ? 'Ничего не нашлось' : 'Скоро здесь появятся мастера';
  document.getElementById('empty-message').textContent = query ? 'Попробуйте другое слово или сбросьте поиск.' : 'Мы пополняем каталог. Пока можно заглянуть в другие категории.';
}
window.addEventListener('popstate', render);
document.addEventListener('click', trackContactClick, { capture: true });
document.addEventListener('blizhe-analytics-change', () => {
  clearTimeout(searchGoalTimer);
});
searchEl.addEventListener('input', () => {
  render();
  clearTimeout(searchGoalTimer);
  if (window.blizheAnalytics?.isAllowed() && searchEl.value.trim()) {
    searchGoalTimer = setTimeout(() => reachGoal('search_service'), 500);
  }
});
clearSearchEl.addEventListener('click', () => {
  clearTimeout(searchGoalTimer);
  searchEl.value = '';
  render();
  searchEl.focus();
});
document.getElementById('year').textContent = new Date().getFullYear();
render();
