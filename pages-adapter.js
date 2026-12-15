(() => {
  const originalFetch = window.fetch.bind(window);
  const clone = value => JSON.parse(JSON.stringify(value));
  const storageKey = hotelId => `hm-pages-hotel-v1-${hotelId}`;
  const serviceIds = ['restaurant', 'cafe', 'spa', 'housekeeping', 'reception'];
  const timestamp = () => new Date().toISOString();
  const identifier = () => crypto.randomUUID().replaceAll('-', '');
  const normalizeDigits = value => String(value).replace(/[۰-۹]/g, digit => '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)).replace(/[٠-٩]/g, digit => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit));
  class ApiError extends Error {
    constructor(status, code) { super(code); this.status = status; this.code = code; }
  }
  const reject = (status, code) => { throw new ApiError(status, code); };
  const publicGuest = guest => ({name:guest.name || '', phone:guest.phone || '', room:guest.room || null, checkout:guest.checkout || null});
  const publicStaff = staff => Object.fromEntries(Object.entries(staff).filter(([key]) => key !== 'password'));
  const publicOrder = order => Object.fromEntries(Object.entries(order).filter(([key]) => key !== 'guest_token'));

  function readHotel(hotelId) {
    const initial = HOTEL_PAGES_SEED.hotels[hotelId];
    if (!initial) reject(404, 'hotel_not_found');
    const saved = localStorage.getItem(storageKey(hotelId));
    if (saved) {
      try { const parsed = JSON.parse(saved); if (parsed.version === 1) return parsed; } catch {}
    }
    const hotel = clone(initial);
    const offset = Date.now() - Date.parse(HOTEL_PAGES_SEED.created_at);
    for (const order of hotel.orders) {
      order.created_at = new Date(Date.parse(order.created_at) + offset).toISOString();
      order.updated_at = order.created_at;
    }
    hotel.version = 1;
    hotel.sessions = [];
    localStorage.setItem(storageKey(hotelId), JSON.stringify(hotel));
    return hotel;
  }

  async function passwordHash(password, salt) {
    const encoder = new TextEncoder();
    const actualSalt = salt || Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
    const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
    const derived = await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', salt:encoder.encode(actualSalt), iterations:120000}, material, 256);
    return `${actualSalt}$${Array.from(new Uint8Array(derived), byte => byte.toString(16).padStart(2, '0')).join('')}`;
  }

  async function dispatch(hotel, route, method, headers, payload) {
    const guestToken = headers.get('X-Guest-Token') || '';
    const authorization = headers.get('Authorization') || '';
    const sessionToken = authorization.replace(/^Bearer /, '');
    const session = hotel.sessions.find(entry => entry.token === sessionToken && Date.parse(entry.expires) > Date.now());
    const currentStaff = session ? hotel.staff.find(entry => entry.id === session.staff_id) : null;
    const getGuest = () => {
      const guest = hotel.guests.find(entry => entry.token === guestToken);
      if (!guest) reject(401, 'guest_required');
      if (guest.checkout && guest.checkout < timestamp().slice(0, 10)) { guest.room = null; guest.checkout = null; }
      return guest;
    };
    const requireStaff = () => { if (!currentStaff) reject(401, 'staff_required'); return currentStaff; };
    const requireManager = () => { if (requireStaff().role !== 'manager') reject(403, 'forbidden'); };
    if (method === 'GET' && route.length === 0) {
      const config = clone(hotel.config);
      const guest = hotel.guests.find(entry => entry.token === guestToken);
      if (!guest?.room || guest.checkout < timestamp().slice(0, 10)) delete config.wifi_password;
      return [{hotel:config, products:hotel.products}, 200];
    }
    if (method === 'POST' && route.join('/') === 'guest') {
      let guest = hotel.guests.find(entry => entry.token === guestToken);
      if (!guest) {
        guest = {token:identifier(), name:'', phone:'', room:null, checkout:null, created_at:timestamp()};
        hotel.guests.push(guest);
      }
      return [{token:guest.token, guest:publicGuest(guest)}, 201];
    }
    if (method === 'POST' && route.join('/') === 'stay') {
      const guest = getGuest();
      const stay = hotel.stays.find(entry => entry.room === normalizeDigits(payload.room).trim() && entry.code === normalizeDigits(payload.code).trim());
      if (!stay) reject(400, 'stay_not_found');
      Object.assign(guest, {name:stay.name, room:stay.room, checkout:new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)});
      return [{guest:publicGuest(guest)}, 200];
    }
    if (route[0] === 'orders' && route.length === 1 && method === 'GET') {
      let orders;
      if (authorization) {
        const staff = requireStaff();
        orders = hotel.orders.filter(order => staff.department === 'all' || staff.department === order.service);
      } else {
        const guest = getGuest();
        orders = hotel.orders.filter(order => order.guest_token === guest.token);
      }
      return [{orders:orders.slice().sort((first, second) => second.created_at.localeCompare(first.created_at)).map(publicOrder)}, 200];
    }
    if (route[0] === 'orders' && route.length === 1 && method === 'POST') {
      const guest = getGuest();
      if (!serviceIds.includes(payload.service)) reject(400, 'invalid_input');
      if (['reception', 'housekeeping'].includes(payload.service) && !guest.room) reject(403, 'resident_required');
      const name = String(payload.name || '').trim().slice(0, 100);
      if (!name) reject(400, 'name_required');
      if (!Array.isArray(payload.items) || !payload.items.length || payload.items.length > 20) reject(400, 'invalid_input');
      const seen = new Set();
      const items = payload.items.map(item => {
        if (!item || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10 || seen.has(item.id)) reject(400, 'invalid_input');
        seen.add(item.id);
        const product = hotel.products.find(entry => entry.id === item.id && entry.service === payload.service && entry.available);
        if (!product) reject(400, 'unavailable');
        return {id:product.id, name_fa:product.name_fa, name_en:product.name_en, quantity:item.quantity, price:product.price, duration:product.duration};
      });
      let scheduled = null;
      if (payload.service === 'spa') {
        if (items.length !== 1 || items[0].quantity !== 1) reject(400, 'invalid_input');
        const schedule = String(payload.scheduled || '');
        const parts = /^(\d{4}-\d{2}-\d{2})T(\d{2}):00$/.exec(schedule);
        const appointment = Date.parse(`${schedule}+03:30`);
        if (!parts || !Number.isFinite(appointment) || appointment <= Date.now() || appointment > Date.now() + 30 * 86400000 || Number(parts[2]) < 9 || Number(parts[2]) * 60 + items[0].duration > 21 * 60) reject(400, 'invalid_schedule');
        const appointmentEnd = appointment + items[0].duration * 60000;
        const overlap = hotel.orders.some(order => {
          if (order.service !== 'spa' || !order.scheduled || ['completed', 'cancelled'].includes(order.status)) return false;
          const start = Date.parse(`${order.scheduled}+03:30`);
          return appointment < start + (order.items[0].duration || 60) * 60000 && start < appointmentEnd;
        });
        if (overlap) reject(409, 'slot_unavailable');
        scheduled = schedule;
      }
      const delivery = payload.delivery || 'venue';
      if (!['room', 'venue'].includes(delivery)) reject(400, 'invalid_input');
      if (delivery === 'room' && !guest.room) reject(403, 'resident_required');
      const created = timestamp();
      const order = {id:identifier(), hotel_id:hotel.config.id, guest_token:guest.token, number:String(Math.max(1040, ...hotel.orders.map(entry => Number(entry.number))) + 1), service:payload.service, items, total:items.reduce((total, item) => total + item.quantity * item.price, 0), name, phone:String(payload.phone || '').slice(0, 30), room:guest.room || null, delivery, note:String(payload.note || '').slice(0, 1000), scheduled, status:'pending', created_at:created, updated_at:created};
      hotel.orders.push(order);
      Object.assign(guest, {name:order.name, phone:order.phone});
      return [{order:publicOrder(order)}, 201];
    }
    if (route[0] === 'orders' && route.length === 2 && method === 'PATCH') {
      const order = hotel.orders.find(entry => entry.id === route[1]);
      if (!order) reject(404, 'not_found');
      if (authorization) {
        const staff = requireStaff();
        if (staff.department !== 'all' && staff.department !== order.service) reject(403, 'forbidden');
        const transitions = {pending:['accepted', 'cancelled'], accepted:['in_progress', 'cancelled'], in_progress:['completed']};
        if (!transitions[order.status]?.includes(payload.status)) reject(409, 'invalid_transition');
      } else {
        if (order.guest_token !== getGuest().token) reject(404, 'not_found');
        if (payload.status !== 'cancelled' || order.status !== 'pending') reject(409, 'cannot_cancel');
      }
      Object.assign(order, {status:payload.status, updated_at:timestamp()});
      return [{order:publicOrder(order)}, 200];
    }
    if (method === 'POST' && route.join('/') === 'staff/login') {
      const staff = hotel.staff.find(entry => entry.username === String(payload.username || '').trim());
      if (!staff || await passwordHash(String(payload.password || ''), staff.password.split('$')[0]) !== staff.password) reject(401, 'invalid_credentials');
      const token = identifier();
      hotel.sessions = hotel.sessions.filter(entry => Date.parse(entry.expires) > Date.now());
      hotel.sessions.push({token, staff_id:staff.id, expires:new Date(Date.now() + 12 * 3600000).toISOString()});
      return [{token, staff:publicStaff(staff)}, 200];
    }
    if (method === 'GET' && route.join('/') === 'staff/me') return [{staff:publicStaff(requireStaff())}, 200];
    if (method === 'POST' && route.join('/') === 'staff/logout') {
      requireStaff();
      hotel.sessions = hotel.sessions.filter(entry => entry.token !== sessionToken);
      return [{ok:true}, 200];
    }
    if (route.join('/') === 'staff') {
      requireManager();
      if (method === 'GET') return [{staff:hotel.staff.map(publicStaff)}, 200];
      if (method === 'POST') {
        const username = String(payload.username || '').trim();
        const name = String(payload.name || '').trim();
        const password = String(payload.password || '');
        if (!/^[a-zA-Z0-9_.-]{3,40}$/.test(username) || !name || password.length < 8 || !serviceIds.includes(payload.department)) reject(400, 'invalid_input');
        if (hotel.staff.some(staff => staff.username === username)) reject(409, 'username_exists');
        hotel.staff.push({id:identifier(), hotel_id:hotel.config.id, username, name:name.slice(0, 100), department:payload.department, role:'staff', password:await passwordHash(password)});
        return [{ok:true}, 201];
      }
    }
    if (route[0] === 'products' && route.length === 2 && method === 'PATCH') {
      requireManager();
      if (!Number.isInteger(payload.price) || payload.price < 0 || payload.price > 100000000 || typeof payload.available !== 'boolean') reject(400, 'invalid_input');
      const product = hotel.products.find(entry => entry.id === route[1]);
      if (!product) reject(404, 'not_found');
      Object.assign(product, {price:payload.price, available:Number(payload.available)});
      return [{ok:true}, 200];
    }
    reject(404, 'not_found');
  }

  window.fetch = async (input, options = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/hotels')) return originalFetch(input, options);
    try {
      const method = (options.method || 'GET').toUpperCase();
      const segments = url.pathname.split('/').filter(Boolean);
      if (segments.length === 2 && method === 'GET') {
        const hotels = Object.keys(HOTEL_PAGES_SEED.hotels).map(hotelId => {
          const config = clone(readHotel(hotelId).config);
          delete config.wifi_password;
          return config;
        });
        return Response.json({hotels});
      }
      const hotelId = segments[2];
      const run = async () => {
        const hotel = readHotel(hotelId);
        const [body, status] = await dispatch(hotel, segments.slice(3), method, new Headers(options.headers), options.body ? JSON.parse(options.body) : {});
        localStorage.setItem(storageKey(hotelId), JSON.stringify(hotel));
        return Response.json(body, {status});
      };
      return navigator.locks ? await navigator.locks.request(`hotel-mind-pages-${hotelId}`, run) : await run();
    } catch (error) {
      return Response.json({error:error instanceof ApiError ? error.code : 'server_error'}, {status:error instanceof ApiError ? error.status : 500});
    }
  };
})();
