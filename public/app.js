const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const state = {
  lang: localStorage.getItem('hm-language') || 'fa',
  hotelId: location.pathname.match(/^\/h\/([a-z-]+)/)?.[1] || 'royal',
  mode: location.pathname.endsWith('/staff') ? 'staff' : 'guest',
  page: location.hash.slice(1) || 'home',
  hotel: null, hotels: [], products: [], guest: {}, orders: [], staff: null, team: [],
  modal: null, cart: {}, service: 'restaurant', orderFilter: 'all', serviceFilter: 'all', search: '', busy: false,
};
const tr = (fa, en) => state.lang === 'fa' ? fa : en;
const field = (object, name) => object?.[`${name}_${state.lang}`] || '';
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
const num = value => {
  const normalized = String(value).replace(/[۰-۹]/g, digit => '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)).replace(/[٠-٩]/g, digit => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit));
  return Number.isFinite(Number(normalized)) ? new Intl.NumberFormat(state.lang === 'fa' ? 'fa-IR' : 'en-US', {useGrouping:typeof value !== 'string'}).format(Number(normalized)) : escapeHTML(value);
};
const identifier = value => new Intl.NumberFormat(state.lang === 'fa' ? 'fa-IR' : 'en-US', {useGrouping:false}).format(value);
const money = value => value ? `${num(value)} <small>${tr('تومان', 'toman')}</small>` : `<span class="complimentary">${tr('رایگان', 'Complimentary')}</span>`;
const tokenKey = type => `hm-${type}-${state.hotelId}`;
const guestToken = () => localStorage.getItem(tokenKey('guest')) || '';
const staffToken = () => sessionStorage.getItem(tokenKey('staff')) || '';
const icons = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  receipt: '<path d="M6 3h12v19l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3"/>',
  bed: '<path d="M3 17h18M3 20v-9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9M5 9V5h14v4M7 9V7h4v2M13 9V7h4v2M3 14h18"/>',
  book: '<path d="M12 5c-3-2-7-2-10-1v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1zM12 5v15"/>',
  headset: '<path d="M4 14v-3a8 8 0 0 1 16 0v3M4 12H3v7h4v-7zM20 12h1v7h-4v-7zM20 19c0 3-4 3-7 3"/>',
  restaurant: '<path d="M5 3v7M8 3v7M2 3v7a3 3 0 0 0 6 0M5 13v8M18 3c-3 3-4 6-4 10h4M18 3v18"/>',
  cafe: '<path d="M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 9h2a3 3 0 0 1 0 6h-2M3 23h16M7 2v3M11 1v4M15 2v3"/>',
  spa: '<path d="M12 21C3 21 1 16 2 11c4 0 7 2 10 6 3-4 6-6 10-6 1 5-1 10-10 10zM12 17C7 12 8 6 12 2c4 4 5 10 0 15z"/>',
  housekeeping: '<path d="m14 3-4 9M7 11l9 4-4 7-10-4zM5 17l-1 2M9 17l-2 4M15 4l4 2"/>',
  reception: '<path d="M3 18h18M5 15a7 7 0 0 1 14 0M12 8V5M10 4h4M2 21h20"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  arrow: '<path d="M19 12H5m6-6-6 6 6 6"/>',
  bell: '<path d="M5 9a7 7 0 0 1 14 0c0 7 2 7 2 9H3c0-2 2-2 2-9M10 21h4"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 6h14M5 18h14"/>',
  qr: '<path d="M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h3v3h3v3h-6zM21 12v3M12 3v3M12 10v3H9M3 12h3M12 18v3M18 12h-3"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  star: '<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
  sparkles: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5zM21 2v4M19 4h4"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3"/>',
  users: '<path d="M16 21v-2a6 6 0 0 0-12 0v2M21 21v-2a5 5 0 0 0-4-5M16 3a4 4 0 0 1 0 8"/><circle cx="10" cy="7" r="4"/>',
  logout: '<path d="M9 3H4v18h5M9 12h12m-4-4 4 4-4 4"/>',
  settings: '<path d="M4 7h16M4 17h16"/><circle cx="8" cy="7" r="3"/><circle cx="16" cy="17" r="3"/>',
  search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
  edit: '<path d="m14 5 5 5M3 21l5-1L21 7l-5-5L3 15z"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4M12 14v3"/>',
  phone: '<path d="m7 3 3 5-3 3c1 3 3 5 6 6l3-3 5 3c0 4-2 5-5 4C8 19 5 16 3 8c-1-3 0-5 4-5z"/>',
  wifi: '<path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M8 16a6 6 0 0 1 8 0M12 20h.01"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6M17 2v6M3 11h18M7 15h3M14 15h3"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  shield: '<path d="m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6zM8 12l3 3 5-6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v2M12 21v2M1 12h2M21 12h2M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2"/>',
};
const icon = (name, className = '') => `<svg class="icon icon-${name} ${className}" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.grid}</svg>`;
const services = {
  restaurant: {fa:'رستوران', en:'Restaurant', sub_fa:'طعم‌های به‌یادماندنی', sub_en:'A taste to remember', time_fa:'۷:۰۰ تا ۲۳:۰۰', time_en:'7 AM – 11 PM', image:'dining', eta_fa:'۳۰–۴۵ دقیقه', eta_en:'30–45 min'},
  cafe: {fa:'کافه', en:'Café & lounge', sub_fa:'یک مکث دل‌چسب', sub_en:'Your perfect little pause', time_fa:'۷:۰۰ تا ۲۴:۰۰', time_en:'7 AM – midnight', image:'cafe', eta_fa:'۱۵–۲۰ دقیقه', eta_en:'15–20 min'},
  spa: {fa:'اسپا و تندرستی', en:'Spa & wellness', sub_fa:'آرامش برای تن و ذهن', sub_en:'A moment of serenity', time_fa:'۹:۰۰ تا ۲۱:۰۰', time_en:'9 AM – 9 PM', image:'spa', eta_fa:'با رزرو قبلی', eta_en:'By appointment'},
  housekeeping: {fa:'خانه‌داری', en:'Housekeeping', sub_fa:'آسایش در جزئیات', sub_en:'Comfort in every detail', time_fa:'شبانه‌روزی', time_en:'Around the clock', image:'lobby', eta_fa:'۱۵–۳۰ دقیقه', eta_en:'15–30 min', resident:true},
  reception: {fa:'پذیرش', en:'Reception', sub_fa:'همیشه در کنار شما', sub_en:'Always here for you', time_fa:'شبانه‌روزی', time_en:'Around the clock', image:'lobby', eta_fa:'کمتر از ۱۰ دقیقه', eta_en:'Under 10 min', resident:true},
};
const serviceName = service => services[service]?.[state.lang] || service;
const statuses = {
  pending: ['در انتظار تأیید', 'Awaiting confirmation'], accepted: ['تأیید شده', 'Confirmed'],
  in_progress: ['در حال انجام', 'In progress'], completed: ['انجام شده', 'Completed'], cancelled: ['لغو شده', 'Cancelled'],
};
const statusText = status => statuses[status]?.[state.lang === 'fa' ? 0 : 1] || status;
const statusBadge = status => `<span class="status status-${status}"><i></i>${statusText(status)}</span>`;
const activeOrders = () => state.orders.filter(order => !['completed','cancelled'].includes(order.status));
const errors = {
  invalid_credentials:['شناسه یا رمز عبور صحیح نیست.', 'The staff ID or password is incorrect.'],
  stay_not_found:['شماره اتاق یا کد رزرو صحیح نیست. لطفاً اطلاعات اقامت را بررسی کنید.', 'The room or booking code is incorrect. Please check your reservation.'],
  resident_required:['ابتدا اطلاعات اقامت خود را متصل کنید.', 'Please connect your stay first.'],
  invalid_schedule:['زمانی در آینده و در ساعت کاری اسپا انتخاب کنید.', 'Please choose a future appointment during spa hours.'],
  slot_unavailable:['این ساعت رزرو شده است. لطفاً ساعت دیگری انتخاب کنید.', 'This time is already reserved. Please choose another time.'],
  unavailable:['یکی از خدمات انتخاب‌شده در دسترس نیست. صفحه را تازه کنید.', 'An item is no longer available. Please refresh the page.'],
  invalid_transition:['وضعیت درخواست تغییر کرده است. دوباره بررسی کنید.', 'The request status has changed. Please refresh.'],
  cannot_cancel:['این درخواست در حال رسیدگی است و قابل لغو نیست.', 'This request is being processed and can no longer be cancelled.'],
  too_many_attempts:['تعداد تلاش‌ها زیاد است. ده دقیقه دیگر دوباره امتحان کنید.', 'Too many attempts. Please try again in ten minutes.'],
  username_exists:['این شناسه پرسنلی قبلاً ثبت شده است.', 'This staff ID is already in use.'],
  name_required:['لطفاً نام خود را وارد کنید.', 'Please enter your name.'],
  staff_required:['برای ادامه دوباره وارد پنل شوید.', 'Please sign in again to continue.'],
  forbidden:['شما به این بخش دسترسی ندارید.', 'You do not have access to this section.'],
  invalid_input:['لطفاً اطلاعات واردشده را بررسی کنید.', 'Please check the information you entered.'],
};

async function api(route = '', options = {}) {
  const headers = {'Content-Type':'application/json', 'X-Guest-Token':guestToken(), ...options.headers};
  if (state.mode === 'staff' && staffToken()) headers.Authorization = `Bearer ${staffToken()}`;
  const response = await fetch(`/api/hotels/${state.hotelId}${route}`, {...options, headers});
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(tr(...(errors[data.error] || ['ارتباط برقرار نشد. لطفاً دوباره تلاش کنید.', 'Unable to connect. Please try again.'])));
    error.code = data.error;
    throw error;
  }
  return data;
}

async function initialize() {
  try {
    const [hotels, config] = await Promise.all([fetch('/api/hotels').then(response => response.json()), api()]);
    state.hotels = hotels.hotels; state.hotel = config.hotel; state.products = config.products;
    const session = await api('/guest', {method:'POST'});
    localStorage.setItem(tokenKey('guest'), session.token); state.guest = session.guest;
    if (state.mode === 'staff' && staffToken()) {
      try { state.staff = (await api('/staff/me')).staff; }
      catch { sessionStorage.removeItem(tokenKey('staff')); }
    }
    if (state.mode === 'guest' || state.staff) await refreshOrders();
    if (state.mode === 'staff' && state.page === 'home') state.page = 'overview';
    render();
  } catch (error) {
    $('#app').innerHTML = `<div class="connection-error">${icon('globe')}<h2>${tr('امکان اتصال به هتل وجود ندارد', 'We couldn’t connect to the hotel')}</h2><p>${escapeHTML(error.message)}</p><button class="button primary" data-action="retry">${tr('تلاش دوباره', 'Try again')}</button><a href="/h/royal">${tr('بازگشت به هتل', 'Back to hotel')}</a></div>`;
  }
}

async function refreshOrders() {
  state.orders = (await api('/orders')).orders;
}

function logo() {
  return `<div class="brand" dir="ltr"><div class="brand-symbol"><span></span><b>M</b><i></i></div><div><strong>HOTEL MIND</strong><small>THE ART OF HOSPITALITY</small></div></div>`;
}

function navigationItem(page, glyph, title, count = 0) {
  return `<a class="nav-item ${state.page === page ? 'active' : ''}" href="#${page}" data-page="${page}" ${state.page === page ? 'aria-current="page"' : ''}>${icon(glyph)}<span>${title}</span>${count ? `<em>${num(count)}</em>` : ''}</a>`;
}

function sidebar() {
  const staffMode = state.mode === 'staff';
  return `<aside class="sidebar" id="sidebar">
    <a class="brand-link" href="/h/${state.hotelId}">${logo()}</a>
    <button class="hotel-selector" data-action="hotels"><span class="hotel-monogram">${icon('bed')}</span><span><b>${field(state.hotel,'name')}</b><small>${field(state.hotel,'city')}</small></span>${icon('down')}</button>
    <div class="nav-caption">${staffMode ? tr('فضای کارکنان', 'STAFF WORKSPACE') : tr('تجربه مهمان', 'YOUR EXPERIENCE')}</div>
    <nav aria-label="${tr('منوی اصلی', 'Main navigation')}">
      ${staffMode ? `${navigationItem('overview','grid',tr('نمای کلی','Overview'))}${navigationItem('requests','receipt',tr('درخواست‌ها','Requests'),state.orders.filter(order=>order.status==='pending').length)}${state.staff?.role==='manager' ? `${navigationItem('catalog','settings',tr('خدمات و قیمت‌ها','Services & pricing'))}${navigationItem('team','users',tr('کارکنان هتل','Hotel team'))}${navigationItem('access','qr',tr('لینک و QR هتل','Hotel link & QR'))}` : ''}` : `${navigationItem('home','home',tr('خانه','Home'))}${navigationItem('services','grid',tr('خدمات هتل','Hotel services'))}${navigationItem('orders','receipt',tr('درخواست‌های من','My requests'),activeOrders().length)}${navigationItem('stay','bed',tr('اقامت من','My stay'))}<div class="nav-divider"></div><div class="nav-caption">${tr('همراه شما', 'HERE FOR YOU')}</div>${navigationItem('guide','book',tr('راهنمای هتل','Hotel guide'))}<button class="nav-item" data-action="contact">${icon('headset')}<span>${tr('ارتباط با پذیرش','Contact reception')}</span><span class="online-dot"></span></button>`}
    </nav>
    <div class="sidebar-bottom">
      <div class="concierge-card"><span class="concierge-icon">${icon('sparkles')}</span><b>${tr('آسایش شما، اولویت ماست','Your comfort comes first')}</b><p>${tr('برای لحظه‌های زیبای اقامتتان، همیشه در کنارتان هستیم.','Here to make every moment of your stay feel special.')}</p><button data-action="contact">${tr('چطور می‌توانیم کمک کنیم؟','How can we help?')}${icon('arrow')}</button></div>
      <a class="staff-link" href="/h/${state.hotelId}${staffMode ? '' : '/staff'}">${icon(staffMode ? 'home' : 'users')}${staffMode ? tr('بازگشت به فضای مهمان','Guest experience') : tr('ورود کارکنان','Staff workspace')}${icon('chevron')}</a>
      <div class="sidebar-profile"><span class="avatar">${icon('user')}</span><span><b>${staffMode ? escapeHTML(state.staff?.name) : escapeHTML(state.guest.name || tr('مهمان گرامی','Dear guest'))}</b><small>${staffMode ? tr('کارکنان هتل','Hotel team') : state.guest.room ? `${tr('مهمان اتاق','Room')} ${num(state.guest.room)}` : tr('به خانهٔ دوم خود خوش آمدید','Welcome to your home away from home')}</small></span>${staffMode ? `<button class="icon-button" data-action="logout" aria-label="${tr('خروج','Sign out')}">${icon('logout')}</button>` : ''}</div>
    </div>
  </aside>`;
}

function pageTitle() {
  return ({home:tr('خانه','Home'),services:tr('خدمات هتل','Hotel services'),orders:tr('درخواست‌های من','My requests'),stay:tr('اقامت من','My stay'),guide:tr('راهنمای هتل','Hotel guide'),overview:tr('نمای کلی','Overview'),requests:tr('درخواست‌ها','Requests'),catalog:tr('خدمات و قیمت‌ها','Services & pricing'),team:tr('کارکنان هتل','Hotel team'),access:tr('لینک و QR هتل','Hotel link & QR')})[state.page] || tr('خانه','Home');
}

function render() {
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'fa' ? 'rtl' : 'ltr';
  document.title = `HOTEL MIND | ${field(state.hotel,'name')}`;
  if (state.mode === 'staff' && !state.staff) { renderLogin(); return; }
  const allowed = state.mode === 'staff' ? state.staff.role === 'manager' ? ['overview','requests','catalog','team','access'] : ['overview','requests'] : ['home','services','orders','stay','guide'];
  if (!allowed.includes(state.page)) state.page = allowed[0];
  $('#app').innerHTML = `${sidebar()}<div class="sidebar-shade" data-action="mobile-menu"></div><div class="workspace"><header class="topbar"><div class="breadcrumb"><button class="icon-button mobile-menu" data-action="mobile-menu" aria-label="${tr('باز کردن منو','Open menu')}">${icon('menu')}</button><span>${tr(state.mode==='staff'?'مدیریت هتل':'تجربه مهمان',state.mode==='staff'?'Hotel management':'Guest experience')}</span>${icon('chevron')}<b>${pageTitle()}</b></div><div class="topbar-actions"><button class="reception-online" data-action="contact"><i></i>${tr('پذیرش آنلاین','Concierge online')}</button><span class="topbar-divider"></span><button class="language-button" data-action="language" aria-label="${tr('Switch to English','تغییر زبان به فارسی')}">${icon('globe')}<span>${tr('EN','فا')}</span></button><button class="icon-button qr-top" data-action="qr" aria-label="${tr('کد QR هتل','Hotel QR code')}">${icon('qr')}</button><button class="icon-button notification-button" data-action="notifications" aria-label="${tr('درخواست‌ها و اعلان‌ها','Requests & notifications')}">${icon('bell')}${activeOrders().length ? '<i></i>' : ''}</button><span class="avatar top-avatar">${state.mode==='staff' ? icon('user') : tr('م','G')}</span></div></header>
    <main id="main-content" class="main-content ${state.mode==='staff'?'staff-main':''}">${pageContent()}</main>
    <footer class="footer"><span>${tr('مهمان‌نوازی، با توجه به تک‌تک جزئیات.','Hospitality, thoughtfully in every detail.')}</span><span dir="ltr">HOTEL MIND <i>© 2026</i></span></footer></div>
    <nav class="mobile-bottom-nav">${state.mode==='staff' ? `${navigationItem('overview','grid',tr('نمای کلی','Overview'))}${navigationItem('requests','receipt',tr('درخواست‌ها','Requests'))}` : `${navigationItem('home','home',tr('خانه','Home'))}${navigationItem('services','grid',tr('خدمات','Services'))}${navigationItem('orders','receipt',tr('درخواست‌ها','Requests'))}${navigationItem('stay','bed',tr('اقامت من','My stay'))}`}</nav>`;
  if (state.page === 'team') loadTeam();
  if (state.page === 'access') mountQR('hotel-qr');
}

function pageContent() {
  if (state.mode === 'staff') return staffContent();
  if (state.page === 'services') return servicesPage();
  if (state.page === 'orders') return ordersPage();
  if (state.page === 'stay') return stayPage();
  if (state.page === 'guide') return guidePage();
  return homePage();
}

function sectionHeading(title, subtitle, link = '') {
  return `<div class="section-heading"><div><h2>${title}</h2>${subtitle ? `<p>${subtitle}</p>` : ''}</div>${link}</div>`;
}

function homePage() {
  return `<div class="welcome-heading"><div><span class="eyebrow">${icon('sun')}${tr('آغاز یک تجربه دل‌نشین','MAKE YOURSELF AT HOME')}</span><h1>${tr('خوش آمدید،','Welcome,')} <span>${escapeHTML(state.guest.name ? state.guest.name.split(' ')[0] : tr('مهمان گرامی','dear guest'))}</span><span class="greeting-dot">.</span></h1><p>${tr('هر آنچه برای اقامتی آسوده و به‌یادماندنی نیاز دارید، همین‌جاست.','Everything you need for a comfortable, memorable stay. All right here.')}</p></div><div class="today-date">${icon('calendar')}<span>${new Intl.DateTimeFormat(state.lang==='fa'?'fa-IR':'en-US',{weekday:'long',day:'numeric',month:'long',timeZone:'Asia/Tehran'}).format(new Date())}</span></div></div>
  <section class="hero" aria-label="${tr('تجربه مهمان‌نوازی','The art of hospitality')}"><img src="/assets/lobby.png" alt="${tr('فضای گرم و مجلل لابی هتل','The warm, elegant hotel lounge')}" fetchpriority="high"><div class="hero-shade"></div><div class="hero-content"><span class="hero-overline"><i></i>${tr('هنرِ خوب اقامت کردن','THE ART OF STAYING WELL')}</span><h2>${tr('لحظه‌های شما،<br>به‌یادماندنی‌تر.','Your stay.<br>Made extraordinary.')}</h2><p>${tr('از اولین فنجان قهوه تا آرامش پایان روز،<br>ما به تمام جزئیات فکر کرده‌ایم.','From your first morning coffee to a quiet evening,<br>we’ve thought of every little detail.')}</p><button class="button hero-button" data-page="services">${tr('کشف خدمات هتل','Explore hotel services')}${icon('arrow')}</button></div><div class="hero-hotel"><span class="star-row">${icon('star').repeat(state.hotel.stars)}</span><b>${field(state.hotel,'name')}</b><span>${icon('pin')}${field(state.hotel,'city')}</span></div><div class="hero-index"><span>01</span><i></i><span>03</span></div></section>
  <section class="services-section">${sectionHeading(tr('چطور می‌توانیم همراهتان باشیم؟','How can we make your day?'),tr('خدماتی برای هر لحظه از اقامت شما','A little something for every moment of your stay'),`<a class="text-link" href="#services" data-page="services">${tr('همه خدمات','All services')}${icon('arrow')}</a>`)}<div class="service-shortcuts">${Object.entries(services).map(([id,service])=>`<button class="service-shortcut" data-service="${id}"><span class="shortcut-icon ${id}">${icon(id)}</span><b>${service[state.lang]}</b><small>${service[`sub_${state.lang}`]}</small>${service.resident ? `<span class="resident-indicator" title="${tr('ویژه مهمانان مقیم','For hotel residents')}">${icon('bed')}</span>` : ''}</button>`).join('')}</div></section>
  <section class="recommendations">${sectionHeading(tr('پیشنهادهایی برای حال خوب شما','Thoughtfully picked for you'),tr('تجربه‌های کوچک، خاطره‌های ماندگار','Small moments. Lasting memories.'),`<span class="curated-label">${icon('sparkles')}${tr('منتخب HOTEL MIND','THE HOTEL MIND EDIT')}</span>`)}<div class="experience-grid">${experienceCard('restaurant',tr('یک تجربه از جنس طعم','A taste of something special'),tr('ترکیبی از طعم‌های اصیل و هنر آشپزی','Seasonal ingredients. Remarkable flavours.'),tr('مشاهده منو','Explore the menu'),tr('پیشنهاد سرآشپز','CHEF’S SELECTION'))}${experienceCard('spa',tr('کمی آرامش، فقط برای شما','Your moment of serenity'),tr('فرصتی برای تجدید انرژی تن و ذهن','Make room for a little rest and renewal.'),tr('رزرو تجربه','Reserve your moment'),tr('آرامش و تندرستی','REST & RENEW'))}${experienceCard('cafe',tr('قرارِ یک فنجان قهوه','But first, a beautiful coffee'),tr('قهوه تازه، شیرینی روز و لحظه‌ای دل‌چسب','Fresh coffee, warm pastries, unhurried moments.'),tr('منوی کافه','Discover the café'),tr('یک مکث دل‌چسب','SLOW MOMENTS'))}</div></section>
  <section class="stay-strip"><span class="stay-strip-icon">${icon('bed')}</span><div><h3>${state.guest.room ? `${tr('اقامتی آسوده در اتاق','Make yourself at home in room')} ${num(state.guest.room)}` : tr('در هتل اقامت دارید؟','Staying with us?')}</h3><p>${state.guest.room ? tr('خانه‌داری، پذیرش و خدمات اتاق در یک اشاره در دسترس شماست.','Housekeeping, reception and room service are just a tap away.') : tr('اقامت خود را متصل کنید و خدمات اتاق را به‌سادگی دریافت کنید.','Connect your stay to enjoy housekeeping and room service.')}</p></div><button class="button outline" ${state.guest.room?'data-page="stay"':'data-action="stay"'}>${state.guest.room?tr('مشاهده اقامت','View my stay'):tr('اتصال اقامت','Connect my stay')}${icon('arrow')}</button></section>
  ${activeOrders().length ? `<section>${sectionHeading(tr('در حال رسیدگی به درخواست شما','We’re taking care of it'),'',`<button class="text-link" data-page="orders">${tr('مشاهده همه','View all')}${icon('arrow')}</button>`)}${orderCard(activeOrders()[0])}</section>`:''}`;
}

function experienceCard(serviceId,title,description,action,tag) {
  const service = services[serviceId];
  return `<article class="experience-card"><button class="experience-photo" data-service="${serviceId}" aria-label="${title}"><img src="/assets/${service.image}.png" alt="${title}" loading="lazy"><span class="photo-tag">${tag}</span><span class="photo-arrow">${icon('arrow')}</span></button><div class="experience-info"><span class="card-kicker">${icon(serviceId)}${field(state.hotel,serviceId)}</span><h3>${title}</h3><p>${description}</p><div class="experience-bottom"><button class="text-link" data-service="${serviceId}">${action}${icon('arrow')}</button><span>${icon('clock')}${service[`time_${state.lang}`]}</span></div></div></article>`;
}

function servicesPage() {
  return `<div class="page-heading"><span class="eyebrow">${tr('با سلیقه شما، برای آسایش شما','TAILORED TO YOUR STAY')}</span><h1>${tr('خدمات هتل','At your service')}</h1><p>${tr('یک انتخاب کوچک برای بهتر شدن روزتان.','A little choice to make your day a little better.')}</p></div><div class="services-full-grid">${Object.entries(services).map(([id,service])=>`<article class="service-full-card"><div class="service-full-photo"><img src="/assets/${service.image}.png" alt="${service[state.lang]}" loading="lazy"><span class="photo-tag">${service.resident?tr('ویژه مهمانان مقیم','FOR HOTEL RESIDENTS'):tr('خوش‌آمدید، با اقامت یا بدون اقامت','OPEN TO EVERYONE')}</span></div><div class="service-full-body"><span class="shortcut-icon ${id}">${icon(id)}</span><h2>${service[state.lang]}</h2><p>${service[`sub_${state.lang}`]}</p><div class="service-meta"><span>${icon('clock')}${service[`time_${state.lang}`]}</span><span>${service[`eta_${state.lang}`]}</span></div><button class="button ${service.resident?'outline':'primary'}" data-service="${id}">${id==='spa'?tr('مشاهده و رزرو','Explore & reserve'):id==='cafe'||id==='restaurant'?tr('مشاهده منو','Explore the menu'):tr('ثبت درخواست','Make a request')}${icon('arrow')}</button></div></article>`).join('')}</div>`;
}

function dateText(value, includeTime = false) {
  const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? `${value}+03:30` : value;
  return new Intl.DateTimeFormat(state.lang==='fa'?'fa-IR':'en-US',{month:'short',day:'numeric',timeZone:'Asia/Tehran',...(includeTime?{hour:'2-digit',minute:'2-digit'}:{})}).format(new Date(timestamp));
}

function ordersPage() {
  const filters = [['all',tr('همه درخواست‌ها','All requests')],['active',tr('در حال رسیدگی','In progress')],['completed',tr('انجام شده','Completed')],['cancelled',tr('لغو شده','Cancelled')]];
  const orders = state.orders.filter(order => state.orderFilter === 'all' || (state.orderFilter === 'active' ? !['completed','cancelled'].includes(order.status) : order.status === state.orderFilter));
  return `<div class="page-heading"><span class="eyebrow">${tr('در هر مرحله کنار شما هستیم','WITH YOU, EVERY STEP')}</span><h1>${tr('درخواست‌های من','Your requests')}</h1><p>${tr('وضعیت سفارش‌ها و درخواست‌های خود را همین‌جا دنبال کنید.','Follow your orders and requests from the moment you send them.')}</p></div><div class="filter-tabs">${filters.map(([id,label])=>`<button data-order-filter="${id}" class="${state.orderFilter===id?'selected':''}">${label}${id==='all'?`<span>${num(state.orders.length)}</span>`:''}</button>`).join('')}</div><div class="orders-list">${orders.length?orders.map(orderCard).join(''):emptyState('receipt',tr('هنوز درخواستی اینجا نیست','A little quiet here for now'),tr('هر چیزی که نیاز دارید، فقط چند لمس با شما فاصله دارد.','Whatever you need, a little comfort is only a few taps away.'),`<button class="button primary" data-page="services">${tr('کشف خدمات هتل','Explore hotel services')}${icon('arrow')}</button>`)}</div>`;
}

function orderCard(order) {
  return `<article class="order-card"><div class="order-card-top"><span class="order-service-icon">${icon(order.service)}</span><div><h3>${serviceName(order.service)}</h3><small>${tr('درخواست','Request')} #${identifier(order.number)} <i>·</i> ${dateText(order.created_at,true)}</small></div>${statusBadge(order.status)}</div><div class="order-items-summary">${order.items.map(item=>`${num(item.quantity)} × ${escapeHTML(field(item,'name'))}`).join('، ')}${order.scheduled?`<span class="appointment-date">${icon('calendar')}${dateText(order.scheduled,true)}</span>`:''}</div>${order.status!=='cancelled'?timeline(order.status):''}<div class="order-card-bottom"><span class="order-total">${money(order.total)}</span><div>${order.status==='pending'?`<button class="text-button muted" data-cancel="${order.id}">${tr('لغو درخواست','Cancel request')}</button>`:''}<button class="text-link" data-order="${order.id}">${tr('جزئیات درخواست','View details')}${icon('arrow')}</button></div></div></article>`;
}

function timeline(status) {
  const steps = ['pending','accepted','in_progress','completed'];
  const current = steps.indexOf(status);
  return `<div class="timeline">${steps.map((step,index)=>`<div class="timeline-step ${index<=current?'reached':''} ${index===current?'current':''}"><span>${index<current?icon('check'):index===current?'<i></i>':''}</span><small>${statusText(step)}</small></div>`).join('')}</div>`;
}

function emptyState(glyph,title,text,action='') {
  return `<div class="empty-state"><span class="empty-icon">${icon(glyph)}</span><h2>${title}</h2><p>${text}</p>${action}</div>`;
}

function stayPage() {
  if (!state.guest.room) return `<div class="page-heading"><span class="eyebrow">${tr('همه چیز برای یک اقامت آسوده','A STAY THAT FEELS LIKE HOME')}</span><h1>${tr('اقامت من','My stay')}</h1></div><section class="connect-stay-panel"><div class="connect-photo"><img src="/assets/lobby.png" alt="${tr('لابی هتل','Hotel lounge')}"><span>${logo()}</span></div><div class="connect-body"><span class="eyebrow">${icon('bed')}${tr('به خانه دوم خود خوش آمدید','YOUR HOME AWAY FROM HOME')}</span><h2>${tr('آسایش بیشتر،<br>با اتصال اقامت شما.','More comfort.<br>One connected stay.')}</h2><p>${tr('با شماره اتاق و کد رزرو، اقامت خود را متصل کنید. خدمات خانه‌داری و پذیرش به‌صورت مستقیم در دسترس شما قرار می‌گیرند.','Connect your room and booking code to unlock housekeeping, reception and thoughtful in-room services.')}</p>${stayForm()}</div></section>`;
  return `<div class="page-heading"><span class="eyebrow">${tr('خوشحالیم که مهمان ما هستید','WE’RE GLAD YOU’RE HERE')}</span><h1>${tr('اقامت من','Your stay')}</h1><p>${field(state.hotel,'name')} · ${field(state.hotel,'city')}</p></div><div class="stay-detail-card"><div class="stay-room"><span>${tr('اتاق شما','YOUR ROOM')}</span><strong>${num(state.guest.room)}</strong><span class="status status-completed"><i></i>${tr('اقامت فعال','Stay connected')}</span></div><div class="stay-details"><div><small>${tr('نام مهمان','Guest name')}</small><b>${escapeHTML(state.guest.name)}</b></div><div><small>${tr('تاریخ خروج','Check-out date')}</small><b>${dateText(state.guest.checkout)}</b></div><div><small>${tr('ساعت خروج','Check-out time')}</small><b>${state.hotel.checkout}</b></div><div><small>${tr('شبکه اینترنت','Wi-Fi network')}</small><b dir="ltr">${state.hotel.wifi}</b></div></div></div>${sectionHeading(tr('برای آسایش بیشتر شما','Little touches of comfort'),tr('از ما بخواهید، با خیال آسوده استراحت کنید.','Make a request. We’ll take care of the rest.'))}<div class="resident-actions">${['housekeeping','reception','restaurant'].map(id=>`<button data-service="${id}"><span class="shortcut-icon ${id}">${icon(id)}</span><h3>${serviceName(id)}</h3><p>${services[id][`sub_${state.lang}`]}</p>${icon('arrow')}</button>`).join('')}</div>`;
}

function stayForm() {
  return `<form data-form="stay"><label>${tr('شماره اتاق','Room number')}<input name="room" inputmode="numeric" autocomplete="off" placeholder="${tr('شماره اتاق خود را وارد کنید','Enter your room number')}" required maxlength="10"></label><label>${tr('کد رزرو','Booking code')}<input name="code" inputmode="numeric" autocomplete="off" placeholder="${tr('کد شش‌رقمی رزرو','Your 6-digit booking code')}" required minlength="6" maxlength="6"></label><p class="field-hint">${icon('lock')}${tr('کد رزرو روی تأییدیه اقامت شما درج شده است.','Find your booking code on your reservation confirmation.')}</p><div class="form-error" role="alert"></div><button class="button primary full-width" type="submit">${tr('اتصال اقامت من','Connect my stay')}${icon('arrow')}</button></form>`;
}

function guidePage() {
  return `<div class="page-heading"><span class="eyebrow">${tr('با خانه دوم خود آشنا شوید','GET TO KNOW YOUR HOME AWAY FROM HOME')}</span><h1>${tr('راهنمای هتل','A little local knowledge')}</h1><p>${tr('اطلاعاتی که اقامت شما را ساده‌تر می‌کند.','The useful little details that make your stay effortless.')}</p></div><div class="guide-grid"><section class="guide-hotel-card"><img src="/assets/lobby.png" alt="${field(state.hotel,'name')}"><div><span class="star-row">${icon('star').repeat(state.hotel.stars)}</span><h2>${field(state.hotel,'name')}</h2><p>${icon('pin')}${field(state.hotel,'address')}</p><a class="text-link" href="tel:${state.hotel.phone}">${icon('phone')}<span dir="ltr">${state.hotel.phone}</span></a></div></section><section class="info-panel"><h2>${tr('خوب است بدانید','Good to know')}</h2><div class="info-row">${icon('clock')}<span>${tr('ورود به هتل','Check-in')}</span><b>${state.hotel.checkin}</b></div><div class="info-row">${icon('clock')}<span>${tr('خروج از هتل','Check-out')}</span><b>${state.hotel.checkout}</b></div><div class="info-row">${icon('restaurant')}<span>${tr('صبحانه','Breakfast')}</span><b>${tr('۷:۰۰ تا ۱۰:۳۰','7 AM – 10:30 AM')}</b></div><div class="info-row">${icon('wifi')}<span>${tr('شبکه اینترنت','Wi-Fi network')}</span><b dir="ltr">${state.hotel.wifi}</b></div><div class="info-row">${icon('lock')}<span>${tr('رمز اینترنت','Wi-Fi password')}</span><b>${state.guest.room ? escapeHTML(state.hotel.wifi_password) : tr('از پذیرش دریافت کنید','Ask reception')}</b></div></section></div><section class="faq-section">${sectionHeading(tr('پرسش‌های متداول','A few helpful answers'),'')}<details><summary>${tr('بدون اقامت هم می‌توانم از خدمات هتل استفاده کنم؟','Can I enjoy hotel services without staying overnight?')}${icon('plus')}</summary><p>${tr('بله، کافه، رستوران و اسپا پذیرای همه مهمانان هستند. برای خانه‌داری و خدمات اتاق، اقامت خود را متصل کنید.','Absolutely. Our café, restaurant and spa welcome everyone. Connect your stay for housekeeping and in-room services.')}</p></details><details><summary>${tr('چطور وضعیت درخواست خود را ببینم؟','How can I follow my request?')}${icon('plus')}</summary><p>${tr('از بخش «درخواست‌های من» می‌توانید وضعیت هر درخواست را دنبال کنید. وضعیت با رسیدگی همکاران ما به‌روز می‌شود.','Open My requests to follow each request. Updates appear as our team takes care of it.')}</p></details><details><summary>${tr('آیا می‌توانم درخواست را لغو کنم؟','Can I cancel a request?')}${icon('plus')}</summary><p>${tr('تا زمانی که درخواست در انتظار تأیید است، گزینه لغو در بخش درخواست‌های من در دسترس است. برای مراحل بعدی با پذیرش تماس بگیرید.','You can cancel while your request is awaiting confirmation. Once confirmed, please contact reception for help.')}</p></details></section>`;
}

function renderLogin() {
  $('#app').innerHTML = `<div class="login-page"><div class="login-visual"><img src="/assets/lobby.png" alt="${tr('لابی هتل','Hotel lobby')}"><div class="login-visual-shade"></div><div class="login-visual-content">${logo()}<h1>${tr('پشت هر اقامت خوب،<br>یک تیم خوب است.','Behind every great stay,<br>is a thoughtful team.')}</h1><p>${tr('با هم، تجربه‌ای به‌یادماندنی برای مهمان‌ها می‌سازیم.','Together, we turn little moments into lasting memories.')}</p></div><span class="login-photo-caption">${field(state.hotel,'name')} · ${field(state.hotel,'city')}</span></div><main class="login-content"><div class="login-top"><a class="text-link" href="/h/${state.hotelId}">${icon('arrow')}${tr('فضای مهمان','Guest experience')}</a><button class="language-button" data-action="language">${icon('globe')}${tr('EN','فا')}</button></div><div class="login-form-wrap"><span class="login-icon">${icon('shield')}</span><span class="eyebrow">HOTEL MIND WORKSPACE</span><h2>${tr('خوش آمدید، همکار گرامی','Welcome to your workspace')}</h2><p>${tr('برای مدیریت خدمات و درخواست‌های مهمانان وارد شوید.','Sign in to take care of your guests and their requests.')}</p><button class="hotel-selector" data-action="hotels"><span class="hotel-monogram">${icon('bed')}</span><span><b>${field(state.hotel,'name')}</b><small>${field(state.hotel,'city')}</small></span>${icon('down')}</button><form data-form="login"><label>${tr('شناسه پرسنلی','Staff ID')}<input name="username" autocomplete="username" placeholder="${tr('شناسه خود را وارد کنید','Enter your staff ID')}" required dir="ltr"></label><label>${tr('رمز عبور','Password')}<input name="password" type="password" autocomplete="current-password" placeholder="${tr('رمز عبور خود را وارد کنید','Enter your password')}" required dir="ltr"></label><div class="form-error" role="alert"></div><button type="submit" class="button primary full-width">${tr('ورود به پنل کارکنان','Sign in to workspace')}${icon('arrow')}</button></form><p class="login-security">${icon('lock')}${tr('دسترسی اختصاصی کارکنان این هتل','A private workspace for this hotel’s team')}</p></div><div class="login-footer" dir="ltr">HOTEL MIND <span>© 2026</span></div></main></div>`;
}

function staffContent() {
  if (state.page === 'catalog') return catalogPage();
  if (state.page === 'team') return `<div class="page-heading heading-with-action"><div><span class="eyebrow">${tr('یک تیم، یک تجربه به‌یادماندنی','ONE TEAM. EXCEPTIONAL HOSPITALITY.')}</span><h1>${tr('کارکنان هتل','Your hotel team')}</h1><p>${tr('اعضای تیم و دسترسی هر بخش را مدیریت کنید.','Manage your team and their departmental access.')}</p></div><button class="button primary" data-action="add-staff">${icon('plus')}${tr('افزودن همکار','Add team member')}</button></div><div id="team-list"><div class="loading-line"></div></div>`;
  if (state.page === 'access') return `<div class="page-heading"><span class="eyebrow">${tr('درِ ورودی تجربه مهمان','THE START OF A GREAT GUEST EXPERIENCE')}</span><h1>${tr('لینک و QR اختصاصی هتل','Your hotel. One simple link.')}</h1><p>${tr('این کد را در لابی و اتاق‌ها قرار دهید تا مهمان‌ها به خدمات همین هتل دسترسی پیدا کنند.','Place this code in your lobby and rooms to welcome guests to your hotel services.')}</p></div>${accessContent('hotel-qr')}`;
  if (state.page === 'requests') return `<div class="page-heading"><span class="eyebrow">${tr('هر درخواست، فرصتی برای مهمان‌نوازی','EVERY REQUEST IS A CHANCE TO CARE')}</span><h1>${tr('درخواست‌های مهمانان','Guest requests')}</h1><p>${tr('درخواست‌های بخش خود را دریافت و مرحله‌به‌مرحله مدیریت کنید.','Receive, coordinate and follow every request for your department.')}</p></div>${staffFilters()}<div id="staff-orders">${staffOrdersTable()}</div>`;
  const pending = state.orders.filter(order=>order.status==='pending').length;
  const working = state.orders.filter(order=>['accepted','in_progress'].includes(order.status)).length;
  const completed = state.orders.filter(order=>order.status==='completed').length;
  return `<div class="page-heading heading-with-action"><div><span class="eyebrow">${tr('همه چیز برای یک روز منظم','A LITTLE CLARITY FOR YOUR DAY')}</span><h1>${tr('روز بخیر،','Good day,')} ${escapeHTML(state.staff.name.split(' ')[0])}<span class="greeting-dot">.</span></h1><p>${tr('امروز هم تجربه‌ای بهتر برای مهمانان می‌سازیم.','Here’s to another day of thoughtful hospitality.')}</p></div><span class="live-indicator"><i></i>${tr('به‌روزرسانی زنده','Live updates')}</span></div><div class="stats-grid">${[[tr('همه درخواست‌ها','Total requests'),state.orders.length,'receipt','neutral'],[tr('در انتظار تأیید','Awaiting confirmation'),pending,'clock','amber'],[tr('در حال رسیدگی','In progress'),working,'reception','burgundy'],[tr('انجام شده','Completed'),completed,'check','green']].map(([title,value,glyph,color])=>`<div class="stat-card"><span class="stat-icon ${color}">${icon(glyph)}</span><span>${title}</span><strong>${num(value)}</strong><small>${tr('در این هتل','At this hotel')}</small></div>`).join('')}</div><div class="dashboard-bottom"><section class="dashboard-requests">${sectionHeading(tr('درخواست‌های اخیر','Recent requests'),tr('توجه به جزئیات از همین‌جا شروع می‌شود.','A little attention makes all the difference.'),`<button class="text-link" data-page="requests">${tr('مشاهده همه','View all')}${icon('arrow')}</button>`)}<div id="staff-orders">${staffOrdersTable(true)}</div></section><section class="department-panel"><h2>${tr('درخواست‌ها به تفکیک خدمات','Requests by service')}</h2><p>${tr('نمایی از فعالیت بخش‌های هتل','A view across your hotel')}</p>${Object.keys(services).filter(id=>state.staff.department==='all'||state.staff.department===id).map(id=>{const count=state.orders.filter(order=>order.service===id&&order.status!=='cancelled').length;return `<div class="department-row"><div>${icon(id)}<span>${serviceName(id)}</span><b>${num(count)}</b></div><span class="department-track"><i style="width:${count?Math.max(12,count/Math.max(state.orders.length,1)*100):0}%"></i></span></div>`;}).join('')}<div class="department-note">${icon('sparkles')}<p>${tr('مهمان‌نوازی خوب، از هماهنگی خوب شروع می‌شود.','Good hospitality starts with a well-connected team.')}</p></div></section></div>`;
}

function staffFilters() {
  return `<div class="staff-filters"><label class="search-input">${icon('search')}<input id="request-search" placeholder="${tr('جستجوی نام، اتاق یا شماره درخواست...','Search name, room or request number…')}" value="${escapeHTML(state.search)}"></label><select id="service-filter" aria-label="${tr('فیلتر بخش','Filter by department')}"><option value="all">${tr('همه بخش‌ها','All departments')}</option>${Object.keys(services).filter(id=>state.staff.department==='all'||state.staff.department===id).map(id=>`<option value="${id}" ${state.serviceFilter===id?'selected':''}>${serviceName(id)}</option>`).join('')}</select><select id="status-filter" aria-label="${tr('فیلتر وضعیت','Filter by status')}"><option value="all">${tr('همه وضعیت‌ها','All statuses')}</option>${Object.keys(statuses).map(status=>`<option value="${status}" ${state.orderFilter===status?'selected':''}>${statusText(status)}</option>`).join('')}</select><button class="icon-button refresh-button" data-action="refresh" aria-label="${tr('تازه‌سازی','Refresh')}">${icon('clock')}</button></div>`;
}

function staffOrdersTable(compact = false) {
  const search = state.search.trim().toLowerCase().replace(/[۰-۹]/g,digit=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(digit));
  const filtered = compact ? state.orders.slice(0,5) : state.orders.filter(order=>(state.serviceFilter==='all'||order.service===state.serviceFilter)&&(state.orderFilter==='all'||order.status===state.orderFilter)&&`${order.name} ${order.room||''} ${order.number}`.toLowerCase().includes(search));
  if (!filtered.length) return emptyState('receipt',tr('درخواستی پیدا نشد','No requests found'),tr('درخواست‌های جدید به‌صورت خودکار اینجا نمایش داده می‌شوند.','New requests will appear here automatically.'));
  return `<div class="table-scroll"><table class="data-table request-table"><thead><tr><th>${tr('درخواست','Request')}</th><th>${tr('مهمان','Guest')}</th>${compact?'':`<th>${tr('جزئیات','Details')}</th>`}<th>${tr('وضعیت','Status')}</th><th>${tr('عملیات','Action')}</th></tr></thead><tbody>${filtered.map(order=>`<tr><td><span class="table-request"><span class="table-service-icon">${icon(order.service)}</span><span><b>${serviceName(order.service)}</b><small>#${num(order.number)} · ${dateText(order.created_at,true)}</small></span></span></td><td><b class="guest-name">${escapeHTML(order.name)}</b><small>${order.room?`${tr('اتاق','Room')} ${num(order.room)}`:tr('مهمان غیرمقیم','Visiting guest')}</small></td>${compact?'':`<td class="table-items">${order.items.map(item=>`${num(item.quantity)} × ${escapeHTML(field(item,'name'))}`).join('<br>')}</td>`}<td>${statusBadge(order.status)}</td><td><button class="table-action" data-order="${order.id}">${tr('رسیدگی','Manage')}${icon('chevron')}</button></td></tr>`).join('')}</tbody></table></div>`;
}

function catalogPage() {
  const products = state.products.filter(product=>state.serviceFilter==='all'||product.service===state.serviceFilter);
  return `<div class="page-heading"><span class="eyebrow">${tr('خدماتی هماهنگ با هتل شما','CURATED FOR YOUR HOTEL')}</span><h1>${tr('خدمات و قیمت‌ها','Services & pricing')}</h1><p>${tr('قیمت و دسترس‌پذیری خدمات این هتل را به‌روز نگه دارید.','Keep this hotel’s prices and service availability up to date.')}</p></div><div class="filter-tabs catalog-tabs"><button data-catalog-filter="all" class="${state.serviceFilter==='all'?'selected':''}">${tr('همه خدمات','All services')}</button>${Object.keys(services).map(id=>`<button data-catalog-filter="${id}" class="${state.serviceFilter===id?'selected':''}">${serviceName(id)}</button>`).join('')}</div><div class="table-scroll panel"><table class="data-table"><thead><tr><th>${tr('عنوان خدمت','Service item')}</th><th>${tr('بخش','Department')}</th><th>${tr('قیمت','Price')}</th><th>${tr('دسترس‌پذیری','Availability')}</th><th></th></tr></thead><tbody>${products.map(product=>`<tr><td><b>${escapeHTML(field(product,'name'))}</b><small>${escapeHTML(field(product,'description'))}</small></td><td>${serviceName(product.service)}</td><td class="price-cell">${money(product.price)}</td><td><span class="status ${product.available?'status-completed':'status-cancelled'}"><i></i>${product.available?tr('در دسترس','Available'):tr('غیرفعال','Unavailable')}</span></td><td><button class="icon-button" data-edit-product="${product.id}" aria-label="${tr('ویرایش','Edit')} ${field(product,'name')}">${icon('edit')}</button></td></tr>`).join('')}</tbody></table></div>`;
}

async function loadTeam() {
  try {
    state.team = (await api('/staff')).staff;
    if (!$('#team-list')) return;
    $('#team-list').innerHTML = `<div class="table-scroll panel"><table class="data-table"><thead><tr><th>${tr('همکار','Team member')}</th><th>${tr('شناسه پرسنلی','Staff ID')}</th><th>${tr('بخش','Department')}</th><th>${tr('دسترسی','Access')}</th></tr></thead><tbody>${state.team.map(member=>`<tr><td><span class="team-name"><span class="avatar">${icon('user')}</span><b>${escapeHTML(member.name)}</b></span></td><td dir="ltr">${escapeHTML(member.username)}</td><td>${member.department==='all'?tr('همه بخش‌ها','All departments'):serviceName(member.department)}</td><td><span class="role-badge">${member.role==='manager'?tr('مدیر هتل','Hotel manager'):tr('کارشناس بخش','Department staff')}</span></td></tr>`).join('')}</tbody></table></div>`;
  } catch (error) { toast(error.message,'error'); }
}

function accessContent(id) {
  const url = `${location.origin}/h/${state.hotelId}`;
  return `<div class="access-card"><div class="qr-card"><span class="eyebrow">${field(state.hotel,'name')}</span><div id="${id}" class="qr-code"></div><b>SCAN. EXPLORE. ENJOY.</b><span>HOTEL MIND</span></div><div class="access-info"><span class="shortcut-icon">${icon('qr')}</span><h2>${tr('اسکن کنید، آسوده اقامت کنید.','Scan your way to a better stay.')}</h2><p>${tr('مهمان‌ها با این پیوند یا اسکن QR، مستقیماً وارد فضای اختصاصی هتل شما می‌شوند.','Guests can scan the QR code or follow this link to access your hotel’s own services.')}</p><label>${tr('پیوند اختصاصی هتل','Your hotel link')}<div class="copy-field"><input value="${url}" readonly dir="ltr" aria-label="${tr('پیوند هتل','Hotel link')}"><button class="icon-button" data-action="copy-link" aria-label="${tr('کپی پیوند','Copy link')}">${icon('copy')}</button></div></label><button class="button primary" data-action="download-qr">${icon('download')}${tr('دریافت کد QR','Download QR code')}</button></div></div>`;
}

function mountQR(id) {
  const target = document.getElementById(id);
  if (!target || typeof qrcode === 'undefined') return;
  const code = qrcode(0,'M'); code.addData(`${location.origin}/h/${state.hotelId}`); code.make();
  target.innerHTML = code.createSvgTag({cellSize:5,margin:12,scalable:true});
  target.querySelector('svg').setAttribute('aria-label',tr('کد QR اختصاصی هتل','Your hotel QR code'));
}

let previousFocus = null;
function openModal(modal) {
  previousFocus = document.activeElement;
  state.modal = modal;
  renderModal();
  document.body.classList.add('modal-open');
  requestAnimationFrame(()=>$('#modal-root input:not([readonly]), #modal-root button')?.focus());
}

function closeModal() {
  state.modal = null; $('#modal-root').innerHTML = ''; document.body.classList.remove('modal-open');
  previousFocus?.isConnected && previousFocus.focus();
}

function openService(service) {
  if (services[service].resident && !state.guest.room) { openModal({type:'stay',nextService:service}); return; }
  state.service = service; state.cart = {}; openModal({type:'service'});
}

function modalShell(title,body,className='') {
  return `<div class="modal-backdrop" data-action="close-modal"><section class="modal ${className}" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header class="modal-header"><div><span class="eyebrow">${field(state.hotel,'name')}</span><h2 id="modal-title">${title}</h2></div><button class="icon-button" data-action="close-modal" aria-label="${tr('بستن','Close')}">${icon('close')}</button></header>${body}</section></div>`;
}

function renderModal() {
  const modal = state.modal; if (!modal) return;
  let content = '';
  if (modal.type === 'hotels') content = modalShell(tr('هتل خود را انتخاب کنید','Choose your hotel'),`<p class="modal-intro">${tr('میزبان تجربه بعدی شما کدام هتل است؟','Where will your next experience begin?')}</p><div class="hotel-options">${state.hotels.map(hotel=>`<a class="hotel-option ${hotel.id===state.hotelId?'selected':''}" href="/h/${hotel.id}${state.mode==='staff'?'/staff':''}"><span class="hotel-option-photo"><img src="/assets/lobby.png" alt=""></span><span><b>${field(hotel,'name')}</b><small>${field(hotel,'city')}</small><span class="star-row">${icon('star').repeat(hotel.stars)}</span></span>${hotel.id===state.hotelId?icon('check'):icon('chevron')}</a>`).join('')}</div>`);
  if (modal.type === 'stay') content = modalShell(tr('اقامت خود را متصل کنید','Connect your stay'),`<div class="modal-body"><div class="modal-icon">${icon('bed')}</div><p class="modal-intro">${tr('با شماره اتاق و کد رزرو، خدمات ویژه اقامت را در دسترس داشته باشید.','Use your room number and booking code to enjoy services tailored to your stay.')}</p>${stayForm()}</div>`,'narrow-modal');
  if (modal.type === 'contact') content = modalShell(tr('همیشه در کنار شما','Always here for you'),`<div class="modal-body contact-modal"><span class="contact-illustration">${icon('headset')}</span><h3>${tr('چطور می‌توانیم کمک کنیم؟','How can we help?')}</h3><p>${tr('تیم پذیرش برای همراهی شما در تمام ساعات شبانه‌روز آماده است.','Our reception team is here to help, around the clock.')}</p><a class="button primary full-width" href="tel:${state.hotel.phone}">${icon('phone')}<span dir="ltr">${state.hotel.phone}</span></a>${state.guest.room?`<button class="button outline full-width" data-service="reception">${tr('ارسال درخواست به پذیرش','Send a request to reception')}${icon('arrow')}</button>`:''}<small>${field(state.hotel,'name')}</small></div>`,'narrow-modal');
  if (modal.type === 'qr') content = modalShell(tr('با یک اسکن، نزدیک‌تر به آسایش','A little comfort. One scan away.'),accessContent('modal-qr'),'qr-modal');
  if (modal.type === 'service') content = serviceModal();
  if (modal.type === 'success') content = modalShell(tr('با خیال آسوده، به ما بسپارید','Consider it taken care of'),`<div class="modal-body success-modal"><div class="success-check">${icon('check')}</div><h3>${tr('درخواست شما ثبت شد','Your request is with us')}</h3><p>${tr('همکاران ما به‌زودی درخواست شما را بررسی می‌کنند.','Our team will review your request shortly.')}</p><span class="success-number">${tr('شماره درخواست','Request number')} <b>#${num(modal.order.number)}</b></span><button class="button primary full-width" data-action="track-order">${tr('پیگیری درخواست','Follow my request')}${icon('arrow')}</button></div>`,'narrow-modal');
  if (modal.type === 'order') content = orderModal(modal.order);
  if (modal.type === 'cancel') content = modalShell(tr('لغو درخواست','Cancel request'),`<div class="modal-body"><p>${tr('با لغو این درخواست، همکاران ما رسیدگی به آن را متوقف می‌کنند.','Cancelling this request will let our team know it is no longer needed.')}</p><div class="form-error" role="alert"></div><div class="modal-actions"><button class="button outline" data-action="close-modal">${tr('بازگشت','Keep request')}</button><button class="button primary" data-confirm-cancel="${modal.orderId}">${tr('تأیید لغو درخواست','Confirm cancellation')}</button></div></div>`,'narrow-modal');
  if (modal.type === 'product') {
    const product = state.products.find(item=>item.id===modal.productId);
    content = modalShell(tr('ویرایش خدمت','Edit service item'),`<form class="modal-body" data-form="product"><h3>${escapeHTML(field(product,'name'))}</h3><p class="modal-intro">${serviceName(product.service)}</p><label>${tr('قیمت به تومان','Price in toman')}<input name="price" type="number" min="0" max="100000000" step="1000" value="${product.price}" required></label><label class="checkbox-label"><input name="available" type="checkbox" ${product.available?'checked':''}>${tr('این خدمت در دسترس مهمانان باشد','Make this item available to guests')}</label><div class="form-error" role="alert"></div><button type="submit" class="button primary full-width">${tr('ذخیره تغییرات','Save changes')}${icon('check')}</button></form>`,'narrow-modal');
  }
  if (modal.type === 'add-staff') content = modalShell(tr('افزودن همکار','Add a team member'),`<form class="modal-body" data-form="staff"><label>${tr('نام و نام خانوادگی','Full name')}<input name="name" required maxlength="100"></label><label>${tr('شناسه پرسنلی','Staff ID')}<input name="username" dir="ltr" required pattern="[a-zA-Z0-9_.-]{3,40}" minlength="3" maxlength="40" autocomplete="off"></label><label>${tr('رمز عبور (حداقل ۸ نویسه)','Password (at least 8 characters)')}<input name="password" type="password" minlength="8" required autocomplete="new-password" dir="ltr"></label><label>${tr('بخش هتل','Hotel department')}<select name="department">${Object.keys(services).map(id=>`<option value="${id}">${serviceName(id)}</option>`).join('')}</select></label><p class="field-hint">${icon('shield')}${tr('این همکار فقط به درخواست‌های بخش خود در همین هتل دسترسی خواهد داشت.','This team member will only see requests for their department in this hotel.')}</p><div class="form-error" role="alert"></div><button class="button primary full-width" type="submit">${tr('افزودن به تیم','Add to team')}${icon('plus')}</button></form>`,'narrow-modal');
  $('#modal-root').innerHTML = content;
  if (modal.type==='qr') mountQR('modal-qr');
}

function serviceModal() {
  const service = services[state.service];
  const products = state.products.filter(product=>product.service===state.service);
  const total = products.reduce((sum,product)=>sum+product.price*(state.cart[product.id]||0),0);
  const quantity = Object.values(state.cart).reduce((sum,value)=>sum+value,0);
  const title = field(state.hotel,state.service) || service[state.lang];
  const tomorrow = new Date(Date.now()+86400000).toLocaleDateString('en-CA',{timeZone:'Asia/Tehran'});
  const maxDate = new Date(Date.now()+30*86400000).toLocaleDateString('en-CA',{timeZone:'Asia/Tehran'});
  return modalShell(title,`<div class="service-modal-banner"><img src="/assets/${service.image}.png" alt="${title}"><div><span>${icon('clock')}${service[`time_${state.lang}`]}</span><b>${service[`sub_${state.lang}`]}</b></div></div><div class="service-modal-layout"><div class="menu-list"><div class="menu-list-heading"><h3>${state.service==='spa'?tr('تجربه خود را انتخاب کنید','Choose your experience'):['restaurant','cafe'].includes(state.service)?tr('با سلیقه شما','Made to your taste'):tr('چه چیزی نیاز دارید؟','What can we do for you?')}</h3><span>${num(products.length)} ${tr('انتخاب','choices')}</span></div>${products.map(product=>`<article class="menu-item ${!product.available?'unavailable':''}"><span class="menu-item-icon">${icon(state.service)}</span><div class="menu-item-main"><h4>${escapeHTML(field(product,'name'))}</h4><p>${escapeHTML(field(product,'description'))}</p><span class="menu-price">${money(product.price)}${product.duration?`<small class="duration">${icon('clock')}${num(product.duration)} ${tr('دقیقه','min')}</small>`:''}</span></div>${!product.available?`<span class="unavailable-label">${tr('ناموجود','Unavailable')}</span>`:state.cart[product.id]?`<div class="quantity-control"><button data-quantity="${product.id}" data-delta="1" aria-label="${tr('افزایش','Add')} ${field(product,'name')}" ${state.cart[product.id]>=10?'disabled':''}>${icon('plus')}</button><b>${num(state.cart[product.id])}</b><button data-quantity="${product.id}" data-delta="-1" aria-label="${tr('کاهش','Remove')} ${field(product,'name')}">${icon('minus')}</button></div>`:`<button class="add-item" data-quantity="${product.id}" data-delta="1" aria-label="${tr('افزودن','Add')} ${field(product,'name')}">${icon('plus')}</button>`}</article>`).join('')}</div><form class="checkout-form" data-form="order"><h3>${tr('جزئیات درخواست','A few little details')}</h3><label>${tr('نام شما','Your name')}<input name="name" value="${escapeHTML(state.guest.name)}" required maxlength="100" placeholder="${tr('نام و نام خانوادگی','Your full name')}"></label><label>${tr('شماره تماس','Phone number')} <small>(${tr('اختیاری','optional')})</small><input name="phone" type="tel" dir="ltr" value="${escapeHTML(state.guest.phone||'')}" maxlength="30" placeholder="09xxxxxxxxx"></label>${state.service==='spa'?`<div class="form-row"><label>${tr('تاریخ','Date')}<input type="date" name="date" min="${new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Tehran'})}" max="${maxDate}" value="${tomorrow}" required></label><label>${tr('ساعت','Time')}<select name="time" required>${Array.from({length:12},(_,index)=>index+9).map(hour=>`<option value="${String(hour).padStart(2,'0')}:00">${String(hour).padStart(2,'0')}:00</option>`).join('')}</select></label></div>`:`<label>${tr('محل دریافت خدمت','Service location')}<select name="delivery">${!service.resident?`<option value="venue">${tr('مراجعه حضوری','At the venue')}</option>`:''}${state.guest.room?`<option value="room" ${service.resident?'selected':''}>${tr('اتاق','Room')} ${num(state.guest.room)}</option>`:''}</select></label>`}<label>${tr('توضیحات','A note for our team')} <small>(${tr('اختیاری','optional')})</small><textarea name="note" rows="2" maxlength="1000" placeholder="${tr('اگر نکته‌ای هست، با ما در میان بگذارید...','Anything you’d like us to know…')}"></textarea></label><div class="checkout-summary"><span>${tr('مجموع','Total')} <small>(${num(quantity)} ${tr('مورد','items')})</small></span><strong>${money(total)}</strong></div><div class="form-error" role="alert"></div><button class="button primary full-width" type="submit" ${!quantity?'disabled':''}>${state.service==='spa'?tr('ثبت رزرو','Reserve my experience'):tr('ثبت درخواست','Send my request')}${icon('arrow')}</button><p class="checkout-note">${icon('shield')}${tr('پرداخت در هتل، پس از تأیید درخواست','Payment at the hotel after confirmation')}</p></form></div>`,'service-modal');
}

function orderModal(order) {
  const staff = state.mode === 'staff';
  const nextStatus = {pending:'accepted',accepted:'in_progress',in_progress:'completed'}[order.status];
  const nextLabels = {accepted:tr('تأیید درخواست','Confirm request'),in_progress:tr('شروع رسیدگی','Start processing'),completed:tr('تکمیل درخواست','Complete request')};
  return modalShell(`${tr('درخواست','Request')} #${num(order.number)}`,`<div class="modal-body order-detail"><div class="order-detail-heading"><span class="order-service-icon">${icon(order.service)}</span><h3>${serviceName(order.service)}</h3>${statusBadge(order.status)}</div>${staff?`<div class="order-guest-details"><span>${icon('user')}${escapeHTML(order.name)}</span><span>${icon('bed')}${order.room?`${tr('اتاق','Room')} ${num(order.room)}`:tr('مهمان غیرمقیم','Visiting guest')}</span>${order.phone?`<a href="tel:${escapeHTML(order.phone)}">${icon('phone')}<span dir="ltr">${escapeHTML(order.phone)}</span></a>`:''}</div>`:''}<div class="order-line-items">${order.items.map(item=>`<div><span>${num(item.quantity)} × ${escapeHTML(field(item,'name'))}</span><b>${money(item.quantity*item.price)}</b></div>`).join('')}</div><div class="order-detail-total"><span>${tr('مجموع','Total')}</span><strong>${money(order.total)}</strong></div><div class="order-extra-info"><span>${icon('clock')}${dateText(order.created_at,true)}</span><span>${icon('pin')}${order.delivery==='room'?`${tr('تحویل در اتاق','Deliver to room')} ${num(order.room)}`:tr('مراجعه حضوری','At the venue')}</span>${order.scheduled?`<span>${icon('calendar')}${dateText(order.scheduled,true)}</span>`:''}</div>${order.note?`<div class="order-note"><b>${tr('یادداشت مهمان','Guest note')}</b><p>${escapeHTML(order.note)}</p></div>`:''}${order.status!=='cancelled'?timeline(order.status):''}<div class="form-error" role="alert"></div>${staff?`<div class="modal-actions">${['pending','accepted'].includes(order.status)?`<button class="button outline" data-update-order="${order.id}" data-status="cancelled">${tr('لغو درخواست','Cancel request')}</button>`:''}${nextStatus?`<button class="button primary" data-update-order="${order.id}" data-status="${nextStatus}">${nextLabels[nextStatus]}${icon('check')}</button>`:''}</div>`:order.status==='pending'?`<button class="button outline full-width" data-cancel="${order.id}">${tr('لغو درخواست','Cancel request')}</button>`:''}</div>`,'order-modal');
}

function navigate(page) {
  state.page = page; state.search=''; state.orderFilter='all'; state.serviceFilter='all';
  location.hash = page;
  render(); document.body.classList.remove('menu-open'); window.scrollTo({top:0,behavior:'smooth'});
}

function toast(message,type='success') {
  const element = document.createElement('div'); element.className=`toast toast-${type}`;
  element.innerHTML=`${icon(type==='error'?'close':'check')}<span>${escapeHTML(message)}</span>`;
  $('#toast-root').append(element); setTimeout(()=>element.remove(),4500);
}

async function updateOrder(id,status,button) {
  if (state.busy) return;
  state.busy = true; button.disabled = true;
  try {
    const result = await api(`/orders/${id}`,{method:'PATCH',body:JSON.stringify({status})});
    await refreshOrders(); render();
    if (state.modal?.type==='order') { state.modal.order=result.order; renderModal(); }
    else closeModal();
    toast(tr('وضعیت درخواست به‌روز شد.','Request updated.'));
  } catch(error) { showFormError(error.message); button.disabled=false; }
  finally { state.busy=false; }
}

function showFormError(message,form) {
  const target = form?.querySelector('.form-error') || $('#modal-root .form-error');
  if (target) target.textContent=message; else toast(message,'error');
}

document.addEventListener('click',async event=>{
  const target = event.target.closest('button,a,[data-action]'); if (!target) return;
  if (target.disabled) return;
  if (target.dataset.page) { event.preventDefault(); navigate(target.dataset.page); return; }
  if (target.dataset.service) { event.preventDefault(); openService(target.dataset.service); return; }
  if (target.dataset.quantity) {
    const form = $('#modal-root form');
    const values = form ? Object.fromEntries(new FormData(form)) : {};
    const id = target.dataset.quantity; const next=(state.cart[id]||0)+Number(target.dataset.delta);
    if (state.service==='spa'&&next>0) state.cart={};
    if (next>0) state.cart[id]=Math.min(next,state.service==='spa'?1:10); else delete state.cart[id];
    renderModal();
    for (const [name,value] of Object.entries(values)) { const input=$(`#modal-root [name="${name}"]`); if(input) input.value=value; }
    return;
  }
  if (target.dataset.order) { const order=state.orders.find(item=>item.id===target.dataset.order); if(order)openModal({type:'order',order}); return; }
  if (target.dataset.cancel) {openModal({type:'cancel',orderId:target.dataset.cancel});return;}
  if (target.dataset.confirmCancel) {await updateOrder(target.dataset.confirmCancel,'cancelled',target);return;}
  if (target.dataset.updateOrder) {await updateOrder(target.dataset.updateOrder,target.dataset.status,target);return;}
  if (target.dataset.orderFilter) {state.orderFilter=target.dataset.orderFilter;render();return;}
  if (target.dataset.catalogFilter) {state.serviceFilter=target.dataset.catalogFilter;render();return;}
  if (target.dataset.editProduct) {openModal({type:'product',productId:target.dataset.editProduct});return;}
  const action=target.dataset.action;
  if (action==='close-modal') {if(event.target===target||target.tagName==='BUTTON')closeModal();return;}
  if (action==='hotels') openModal({type:'hotels'});
  if (action==='stay') openModal({type:'stay'});
  if (action==='contact') openModal({type:'contact'});
  if (action==='qr') openModal({type:'qr'});
  if (action==='language') {state.lang=state.lang==='fa'?'en':'fa';localStorage.setItem('hm-language',state.lang);render();if(state.modal)renderModal();}
  if (action==='notifications') navigate(state.mode==='staff'?'requests':'orders');
  if (action==='mobile-menu') document.body.classList.toggle('menu-open');
  if (action==='track-order') {closeModal();navigate('orders');}
  if (action==='add-staff') openModal({type:'add-staff'});
  if (action==='retry') location.reload();
  if (action==='logout') {try{await api('/staff/logout',{method:'POST'});}catch{}sessionStorage.removeItem(tokenKey('staff'));state.staff=null;render();}
  if (action==='refresh') {try{await refreshOrders();render();toast(tr('درخواست‌ها به‌روز شدند.','Requests refreshed.'));}catch(error){toast(error.message,'error');}}
  if (action==='copy-link') {
    try {await navigator.clipboard.writeText(`${location.origin}/h/${state.hotelId}`);toast(tr('پیوند هتل کپی شد.','Hotel link copied.'));}
    catch {const input=$('.copy-field input');input?.select();toast(tr('پیوند را با Ctrl+C کپی کنید.','Press Ctrl+C to copy the selected link.'));}
  }
  if (action==='download-qr') {
    const svg=$('.qr-code svg'); if(!svg)return;
    const blob=new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'});
    const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=`HOTEL-MIND-${state.hotelId}.svg`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
});

document.addEventListener('submit',async event=>{
  const form=event.target.closest('[data-form]');if(!form)return;event.preventDefault();if(state.busy)return;
  const values=Object.fromEntries(new FormData(form));const kind=form.dataset.form;
  const button=$('button[type="submit"]',form);const label=button.innerHTML;
  state.busy=true;button.disabled=true;button.innerHTML=`<span class="button-spinner"></span>${tr('یک لحظه لطفاً…','One moment…')}`;
  $('.form-error',form).textContent='';
  try {
    if (kind==='stay') {
      const result=await api('/stay',{method:'POST',body:JSON.stringify(values)});state.guest=result.guest;state.hotel=(await api()).hotel;
      const nextService=state.modal?.nextService;closeModal();render();toast(tr('اقامت شما با موفقیت متصل شد.','Your stay is now connected.'));if(nextService)openService(nextService);
    }
    if (kind==='login') {
      const result=await api('/staff/login',{method:'POST',body:JSON.stringify(values)});
      sessionStorage.setItem(tokenKey('staff'),result.token);state.staff=result.staff;state.page='overview';await refreshOrders();render();
    }
    if (kind==='order') {
      const items=Object.entries(state.cart).filter(([,quantity])=>quantity>0).map(([id,quantity])=>({id,quantity}));
      const payload={...values,service:state.service,items,scheduled:values.date?`${values.date}T${values.time}`:null};
      const result=await api('/orders',{method:'POST',body:JSON.stringify(payload)});
      state.guest.name=values.name;state.guest.phone=values.phone;await refreshOrders();render();openModal({type:'success',order:result.order});
    }
    if (kind==='product') {
      await api(`/products/${state.modal.productId}`,{method:'PATCH',body:JSON.stringify({price:Number(values.price),available:values.available==='on'})});
      state.products=(await api()).products;closeModal();render();toast(tr('خدمت به‌روز شد.','Service updated.'));
    }
    if (kind==='staff') {
      await api('/staff',{method:'POST',body:JSON.stringify(values)});closeModal();await loadTeam();toast(tr('همکار جدید به تیم اضافه شد.','Your new team member has been added.'));
    }
  } catch(error) {showFormError(error.message,form);}
  finally {state.busy=false;if(button.isConnected){button.disabled=false;button.innerHTML=label;}}
});

document.addEventListener('input',event=>{
  if(event.target.id==='request-search') {state.search=event.target.value;$('#staff-orders').innerHTML=staffOrdersTable();}
});
document.addEventListener('change',event=>{
  if(event.target.id==='service-filter')state.serviceFilter=event.target.value;
  if(event.target.id==='status-filter')state.orderFilter=event.target.value;
  if(['service-filter','status-filter'].includes(event.target.id))$('#staff-orders').innerHTML=staffOrdersTable();
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'){closeModal();document.body.classList.remove('menu-open');}
  if(event.key==='Tab'&&state.modal){
    const elements=$$('#modal-root button:not([disabled]),#modal-root input,#modal-root select,#modal-root textarea,#modal-root a[href]').filter(element=>element.offsetParent!==null);
    const first=elements[0],last=elements.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  }
});
window.addEventListener('hashchange',()=>{const page=location.hash.slice(1);if(page&&page!==state.page){state.page=page;state.orderFilter='all';state.serviceFilter='all';render();}});
window.addEventListener('storage',event=>{if(event.key===tokenKey('guest'))initialize();});
setInterval(async()=>{
  if(document.hidden||state.busy||!state.hotel||state.mode==='staff'&&!state.staff)return;
  try{
    const before=JSON.stringify(state.orders);await refreshOrders();
    if(before!==JSON.stringify(state.orders)){
      const formActive=document.activeElement?.matches('input,select,textarea');
      if(!formActive)render();
      if(state.modal?.type==='order'){state.modal.order=state.orders.find(order=>order.id===state.modal.order.id)||state.modal.order;renderModal();}
    }
  }catch{}
},8000);
initialize();
