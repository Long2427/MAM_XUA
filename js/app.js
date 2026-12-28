(function () {
  const IS_PREVIEW = !!window.MX_PREVIEW;
  const CONFIG = window.CONFIG;
  const DISHES = window.DISHES;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const memoryStorage = {};
  const storage = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        if (raw != null) return JSON.parse(raw);
      } catch (err) {
        // Fallback to in-memory storage when localStorage is unavailable
      }
      return key in memoryStorage ? memoryStorage[key] : fallback;
    },
    set(key, value) {
      memoryStorage[key] = value;
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (err) {
        // Ignore storage quota or sandbox errors
      }
    },
  };

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  const escapeHtml = (str) =>
    String(str).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[ch]));

  const formatMoney = (amount) => amount.toLocaleString('vi-VN') + 'đ';

  const getImageSrc = (file) =>
    (window.MX_IMG && window.MX_IMG[file]) || 'assets/images/dishes/' + file;

  const getDish = (id) => DISHES.find((item) => item.id === id);

  const getUser = () => storage.get('mx_user', null);

  const generateCode = (prefix) =>
    prefix + Math.random().toString(36).slice(2, 7).toUpperCase();

  const toIsoDate = (date) =>
    new Date(date.getTime() - date.getTimezoneOffset() * 6e4)
      .toISOString()
      .slice(0, 10);

  const formatDate = (isoDate) => isoDate.split('-').reverse().join('/');

  const isValidPhone = (phone) =>
    /^(0|\+84)\d{8,10}$/.test(phone.replace(/[\s.-]/g, ''));

  const normalizeText = (text) =>
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .toLowerCase();

  let toastTimer;
  function showToast(message) {
    const toastEl = $('#toast');
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  function go(url) {
    if (!IS_PREVIEW) {
      location.href = url;
      return;
    }
    const match = url.match(/^([a-z]+)\.html(?:\?id=(.+))?$/);
    if (!match) {
      location.href = url;
      return;
    }
    location.hash = match[2] ? `${match[1]}/${match[2]}` : match[1];
  }

  function requireAuth(nextUrl) {
    if (getUser()) return true;
    storage.set('mx_next', nextUrl);
    showToast('Vui lòng đăng nhập để tiếp tục');
    setTimeout(() => go('login.html'), 900);
    return false;
  }

  /* ------------------------------------------------------------------------
     Cart & Shared Layout
     ------------------------------------------------------------------------ */
  const getCart = () => storage.get('mx_cart', {});

  function updateCartBadge(animate = false) {
    const count = Object.values(getCart()).reduce((sum, qty) => sum + qty, 0);
    const badgeEl = $('#cnt');
    if (!badgeEl) return;
    badgeEl.textContent = count;
    if (animate) {
      badgeEl.classList.remove('bump');
      void badgeEl.offsetWidth;
      badgeEl.classList.add('bump');
    }
  }

  function addToCart(id, delta = 1) {
    const item = getDish(id);
    if (!item) return;

    const current = getCart();
    current[id] = Math.max(0, (current[id] || 0) + delta);
    if (!current[id]) delete current[id];

    storage.set('mx_cart', current);
    updateCartBadge(true);

    if (delta > 0) {
      showToast(`Đã thêm “${item.name}” vào giỏ`);
    }
    if ($('#cartBox')) {
      PAGES.order(true);
    }
  }

  function renderLogoMark(gradId) {
    return `
      <svg class="logo-mark" viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="${gradId}" x1="12" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#f3df9e"/>
            <stop offset="55%" stop-color="#e2c67e"/>
            <stop offset="100%" stop-color="#b08835"/>
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r="30" fill="#0b1627" stroke="url(#${gradId})" stroke-width="2.4"/>
        <circle cx="32" cy="32" r="25.5" stroke="#e2c67e" stroke-opacity="0.38" stroke-width="1"/>
        <path d="M29 22.5 C27.4 19.5, 30.8 17.2, 29 14" stroke="url(#${gradId})" stroke-width="1.9" stroke-linecap="round"/>
        <path d="M36 21.2 C34.4 18.2, 37.8 15.9, 36 12.8" stroke="url(#${gradId})" stroke-width="1.9" stroke-linecap="round"/>
        <line x1="19.5" y1="29" x2="45.5" y2="23.5" stroke="url(#${gradId})" stroke-width="2.1" stroke-linecap="round"/>
        <line x1="19.5" y1="32" x2="45.5" y2="28.8" stroke="url(#${gradId})" stroke-width="2.1" stroke-linecap="round"/>
        <path d="M18 35 H46 C45.4 43.4, 39.4 47.4, 32 47.4 C24.6 47.4, 18.6 43.4, 18 35 Z" fill="url(#${gradId})"/>
        <path d="M20.8 37.6 Q32 40.2 43.2 37.6" stroke="#0b1627" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M26.5 47.4 H37.5 L36.1 51 H27.9 Z" fill="url(#${gradId})"/>
      </svg>
    `;
  }

  function renderChrome(page) {
    const currentUser = getUser();
    const navItems = [
      ['index', 'Trang chủ'],
      ['menu', 'Thực đơn'],
      ['reservation', 'Đặt bàn'],
      ['order', 'Đặt món'],
      ['story', 'Câu chuyện'],
      ['contact', 'Liên hệ'],
    ];

    const navHtml = navItems
      .map(
        ([slug, label]) =>
          `<a href="${slug}.html" class="nav-link ${slug === page ? 'on' : ''}">${label}</a>`
      )
      .join('');

    const accountHtml = currentUser
      ? `<a class="btn sm" href="account.html">${escapeHtml(currentUser.name.split(' ').pop())}</a>`
      : '<a class="btn sm" href="login.html">Đăng nhập</a>';

    $('#hdr').innerHTML = `
      <header class="top">
        <a class="logo" href="index.html" aria-label="Mâm Xưa - Trang chủ">
          ${renderLogoMark('mxGoldHdr')}
          <span class="logo-text">
            <strong>Mâm Xưa</strong>
            <small>Bếp Việt truyền thống</small>
          </span>
        </a>
        <input type="checkbox" id="navToggle" class="nav-toggle">
        <label class="burger" for="navToggle" aria-label="Mở menu">☰</label>
        <nav id="nav" class="nav">${navHtml}</nav>
        <div class="acts">
          <a class="cart" href="order.html">Giỏ<b id="cnt">0</b></a>
          ${accountHtml}
        </div>
      </header>
    `;

    $('#ftr').innerHTML = `
      <footer>
        <div class="wrap ftr-grid">
          <div>
            <div class="ftr-brand">
              ${renderLogoMark('mxGoldFtr')}
              <div>
                <h3>Mâm Xưa</h3>
                <small>Bếp Việt truyền thống</small>
              </div>
            </div>
            <p>Ẩm thực Việt nấu theo lối cũ, giữ trọn hương vị truyền thống tại bàn và giao tận nhà.</p>
          </div>
          <div>
            <h3>Giờ mở cửa &amp; Liên hệ</h3>
            <p>
              ${escapeHtml(CONFIG.open)}<br>
              Hotline: <a href="tel:${escapeHtml(CONFIG.tel)}" style="display:inline">${escapeHtml(CONFIG.phone)}</a>
            </p>
          </div>
          <div>
            <h3>Khám phá</h3>
            <a href="menu.html">Thực đơn</a>
            <a href="reservation.html">Đặt bàn</a>
            <a href="order.html">Đặt món online</a>
            <a href="account.html">Đơn của tôi</a>
          </div>
        </div>
        <div class="wrap ftr-bottom">
          <span>© 2026 Mâm Xưa — Bếp Việt truyền thống</span>
          <span>Phục vụ tại bàn &amp; giao hàng trong ngày</span>
        </div>
      </footer>
    `;

    updateCartBadge();
  }

  function renderDishCard(item) {
    return `
      <article class="card">
        <a class="ph" href="dish.html?id=${item.id}">
          <img loading="lazy" src="${getImageSrc(item.f)}" alt="${escapeHtml(item.name)}">
          <span class="tag">${escapeHtml(item.cat)}</span>
        </a>
        <div class="cb">
          <div class="card-meta">
            <span class="rate">★ ${item.rating} <small>(${item.n})</small></span>
          </div>
          <h3><a href="dish.html?id=${item.id}">${escapeHtml(item.name)}</a></h3>
          <p>${escapeHtml(item.short)}</p>
          <div class="card-foot">
            <span class="card-price">${formatMoney(item.price)}</span>
            <div class="card-acts">
              <a class="card-link" href="dish.html?id=${item.id}">Chi tiết</a>
              <button class="btn sm" data-add="${item.id}">+ Đặt món</button>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  /* ------------------------------------------------------------------------
     Animations & Scroll Reveal
     ------------------------------------------------------------------------ */
  function staggerCards(container) {
    if (!container) return;
    $$('.card', container).forEach((cardEl, index) => {
      cardEl.style.setProperty('--d', `${Math.min(index, 8) * 55}ms`);
    });
  }

  function initScrollReveals() {
    const targets = $$(
      '.sh, .tri-card, .split > *, .panel, .sum, .item'
    );
    if (!targets.length) return;

    targets.forEach((el, index) => {
      el.classList.add('reveal');
      el.style.setProperty('--d', `${(index % 4) * 70}ms`);
    });

    if (!('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('in'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.1 }
    );

    targets.forEach((el) => observer.observe(el));
  }

  function initHeroCarousel() {
    if (window._mxHeroTimer) {
      clearInterval(window._mxHeroTimer);
      window._mxHeroTimer = null;
    }

    const mam = $('.mam');
    const imgs = mam ? $$('img', mam) : [];
    if (imgs.length !== 3) return;

    const slots = ['m1', 'm2', 'm3'];
    let order = [0, 1, 2];
    let paused = false;

    const capEl = $('#mamCap');
    const capName = capEl ? $('.mam-cap-name', capEl) : null;
    const capPrice = capEl ? $('.mam-cap-price', capEl) : null;

    const applyOrder = () => {
      slots.forEach((cls, slotIndex) => {
        const imgEl = imgs[order[slotIndex]];
        imgEl.classList.remove('m1', 'm2', 'm3');
        imgEl.classList.add(cls);
      });

      const activeImg = imgs[order[0]];
      if (capEl && capName && capPrice && activeImg) {
        const nextName = activeImg.alt || '';
        const nextPrice = activeImg.dataset.price || '';
        if (capName.textContent !== nextName) {
          capEl.classList.add('updating');
          setTimeout(() => {
            capName.textContent = nextName;
            capPrice.textContent = nextPrice;
            capEl.classList.remove('updating');
          }, 160);
        }
      }
    };

    const rotateNext = () => {
      if (paused || document.hidden) return;
      order = [order[1], order[2], order[0]];
      applyOrder();
    };

    const startTimer = () => {
      clearInterval(window._mxHeroTimer);
      if (
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        return;
      }
      window._mxHeroTimer = setInterval(rotateNext, 3400);
    };

    if (mam.dataset.carouselBound) {
      mam._mxStartTimer?.();
      return;
    }

    mam.dataset.carouselBound = '1';
    mam._mxStartTimer = startTimer;
    mam.addEventListener('mouseenter', () => {
      paused = true;
    });
    mam.addEventListener('mouseleave', () => {
      paused = false;
    });
    imgs.forEach((imgEl, imgIndex) => {
      imgEl.addEventListener('click', () => {
        if (order[0] === imgIndex) return;
        const rest = order.filter((idx) => idx !== imgIndex);
        order = [imgIndex, ...rest];
        applyOrder();
        startTimer();
      });
    });

    applyOrder();
    startTimer();
  }

  /* ------------------------------------------------------------------------
     Page Controllers
     ------------------------------------------------------------------------ */
  const PAGES = {};

  PAGES.index = () => {
    const featured = [...DISHES]
      .sort((a, b) => b.rating - a.rating || b.n - a.n)
      .slice(0, 6);
    const container = $('#featured');
    container.innerHTML = featured.map(renderDishCard).join('');
    staggerCards(container);
    initHeroCarousel();
  };

  PAGES.menu = () => {
    const state = (PAGES._m = PAGES._m || {
      q: '',
      cat: 'Tất cả',
      price: 'all',
      sort: 'def',
    });
    const categories = ['Tất cả', 'Khai vị', 'Món chính', 'Tráng miệng', 'Đồ uống'];

    const matchesPriceRange = (price) => {
      if (state.price === 'lo') return price < 100000;
      if (state.price === 'mid') return price >= 100000 && price <= 200000;
      if (state.price === 'hi') return price > 200000;
      return true;
    };

    const draw = () => {
      $('#chips').innerHTML = categories
        .map(
          (cat) =>
            `<button class="chip ${state.cat === cat ? 'on' : ''}" data-cat="${cat}">${cat}</button>`
        )
        .join('');

      const query = normalizeText(state.q.trim());
      const filtered = DISHES.filter((item) => {
        const matchCat = state.cat === 'Tất cả' || item.cat === state.cat;
        const matchQuery = !query || normalizeText(item.name).includes(query);
        return matchCat && matchQuery && matchesPriceRange(item.price);
      });

      if (state.sort === 'asc') filtered.sort((a, b) => a.price - b.price);
      if (state.sort === 'desc') filtered.sort((a, b) => b.price - a.price);

      $('#count').textContent = `${filtered.length} món`;
      const gridEl = $('#grid');
      gridEl.innerHTML = filtered.length
        ? filtered.map(renderDishCard).join('')
        : `
          <div class="empty" style="grid-column:1/-1">
            <h3>Không tìm thấy món phù hợp</h3>
            <p>Thử đổi từ khóa hoặc bỏ bớt bộ lọc.</p>
            <button class="btn" data-reset>Xóa bộ lọc</button>
          </div>
        `;
      staggerCards(gridEl);
    };

    PAGES._draw = draw;
    $('#q').value = state.q;
    $('#price').value = state.price;
    $('#sort').value = state.sort;

    $('#q').oninput = (e) => {
      state.q = e.target.value;
      draw();
    };
    $('#price').onchange = (e) => {
      state.price = e.target.value;
      draw();
    };
    $('#sort').onchange = (e) => {
      state.sort = e.target.value;
      draw();
    };
    $('#chips').onclick = (e) => {
      const chip = e.target.closest('[data-cat]');
      if (chip) {
        state.cat = chip.dataset.cat;
        draw();
      }
    };
    $('#grid').onclick = (e) => {
      if (!e.target.closest('[data-reset]')) return;
      Object.assign(state, { q: '', cat: 'Tất cả', price: 'all', sort: 'def' });
      $('#q').value = '';
      $('#price').value = 'all';
      $('#sort').value = 'def';
      draw();
    };

    draw();
  };

  const getReviews = (id) => storage.get('mx_rev_' + id, []);

  PAGES.dish = () => {
    const id = IS_PREVIEW
      ? location.hash.split('/')[1] || ''
      : new URLSearchParams(location.search).get('id');
    const item = getDish(id);
    const box = $('#detail');

    if (!item) {
      box.innerHTML = `
        <div class="empty">
          <h2>Không tìm thấy món ăn</h2>
          <a class="btn" href="menu.html">Quay lại thực đơn</a>
        </div>
      `;
      return;
    }

    document.title = `${item.name} | Mâm Xưa`;

    const draw = () => {
      const reviews = getReviews(item.id);
      const totalVotes = item.n + reviews.length;
      const totalScore =
        item.rating * item.n + reviews.reduce((sum, rev) => sum + rev.s, 0);
      const avgRating = (totalScore / totalVotes).toFixed(1);

      const reviewsHtml = reviews.length
        ? reviews
            .map(
              (rev) => `
              <div class="item">
                <div>
                  <b>${escapeHtml(rev.n)}</b>
                  <span class="rate">${'★'.repeat(rev.s)}${'☆'.repeat(5 - rev.s)}</span>
                  <p style="margin:4px 0 0">${escapeHtml(rev.t)}</p>
                </div>
                <small>${escapeHtml(rev.d)}</small>
              </div>
            `
            )
            .join('')
        : '<p class="empty">Chưa có nhận xét nào. Hãy là người đầu tiên chia sẻ cảm nhận.</p>';

      const relatedHtml =
        DISHES.filter((other) => other.cat === item.cat && other.id !== item.id)
          .slice(0, 4)
          .map(renderDishCard)
          .join('') || '<p>Xem thêm tại <a href="menu.html">thực đơn</a>.</p>';

      box.innerHTML = `
        <div class="det">
          <img src="${getImageSrc(item.f)}" alt="${escapeHtml(item.name)}">
          <div>
            <span class="st">${escapeHtml(item.cat)}</span>
            <h1 style="margin-top:12px">${escapeHtml(item.name)}</h1>
            <p class="rate">★ ${avgRating} · ${totalVotes} đánh giá</p>
            <div class="price">${formatMoney(item.price)}</div>
            <p>${escapeHtml(item.short)}</p>
            <h3>Thành phần</h3>
            <ul class="ing-list">
              ${item.ing.map((ing) => `<li>${escapeHtml(ing)}</li>`).join('')}
            </ul>
            <h3>Hương vị</h3>
            <p>${escapeHtml(item.flavor)}.</p>
            <div class="cta" style="align-items:center">
              <span class="qty">
                <button data-dq="-1" aria-label="Giảm">−</button>
                <span id="dq">1</span>
                <button data-dq="1" aria-label="Tăng">+</button>
              </span>
              <button class="btn" data-addq="${item.id}">Thêm vào giỏ</button>
              <a class="btn ghost" href="reservation.html">Đặt bàn thưởng thức</a>
            </div>
          </div>
        </div>

        <div class="lay" style="margin-top:48px">
          <div>
            <h2>Đánh giá của khách</h2>
            ${reviewsHtml}
          </div>
          <form class="panel fld" id="revForm">
            <h3>Viết đánh giá</h3>
            <label for="rs">Số sao</label>
            <select id="rs">
              <option>5</option>
              <option>4</option>
              <option>3</option>
              <option>2</option>
              <option>1</option>
            </select>
            <label for="rt" style="margin-top:10px">Nhận xét</label>
            <textarea id="rt" rows="3" required></textarea>
            <button class="btn" style="margin-top:12px">Gửi đánh giá</button>
          </form>
        </div>

        <h2 style="margin-top:48px">Món cùng loại</h2>
        <div class="grid">${relatedHtml}</div>
      `;

      $('#revForm').onsubmit = (e) => {
        e.preventDefault();
        const text = $('#rt').value.trim();
        if (text.length < 5) {
          return showToast('Nhận xét cần ít nhất 5 ký tự');
        }
        const currentUser = getUser();
        const nextReviews = [
          {
            n: currentUser ? currentUser.name : 'Khách',
            s: +$('#rs').value,
            t: text,
            d: formatDate(toIsoDate(new Date())),
          },
          ...getReviews(item.id),
        ];
        storage.set('mx_rev_' + item.id, nextReviews);
        showToast('Cảm ơn bạn đã đánh giá');
        draw();
      };
      staggerCards($('.grid', box));
    };

    draw();
  };

  PAGES.reservation = () => {
    const form = $('#resvForm');
    const currentUser = getUser();
    const today = toIsoDate(new Date());

    form.date.min = today;
    if (!form.date.value) form.date.value = today;

    if (currentUser) {
      if (!form.name.value) form.name.value = currentUser.name;
      if (!form.phone.value) form.phone.value = currentUser.phone || '';
    }

    const renderTimeSlots = () => {
      const now = new Date();
      const prevTime = form.time.value;
      const isToday = form.date.value === today;
      const currentMinutes = now.getHours() * 60 + now.getMinutes();

      let optionsHtml = '';
      for (let mins = 10 * 60; mins <= 21 * 60; mins += 30) {
        const hh = String((mins / 60) | 0).padStart(2, '0');
        const mm = String(mins % 60).padStart(2, '0');
        const timeStr = `${hh}:${mm}`;
        const disabled = isToday && mins <= currentMinutes ? 'disabled' : '';
        optionsHtml += `<option value="${timeStr}" ${disabled}>${timeStr}</option>`;
      }

      form.time.innerHTML = optionsHtml;
      const prevOpt = prevTime ? form.time.querySelector(`[value="${prevTime}"]`) : null;
      if (prevOpt && !prevOpt.disabled) {
        form.time.value = prevTime;
      } else {
        form.time.value =
          [...form.time.options].find((opt) => !opt.disabled)?.value || '';
      }
    };

    const renderSummary = () => {
      const isVip = form.area.value === 'Phòng VIP';
      $('#resvSum').innerHTML = `
        <h3>Tóm tắt</h3>
        <div class="row"><span>Ngày</span><span>${form.date.value ? formatDate(form.date.value) : '—'}</span></div>
        <div class="row"><span>Giờ</span><span>${form.time.value || '—'}</span></div>
        <div class="row"><span>Số khách</span><span>${form.guests.value}</span></div>
        <div class="row"><span>Khu vực</span><span>${escapeHtml(form.area.value)}</span></div>
        <div class="row"><span>Đặt cọc</span><span>${isVip ? formatMoney(500000) : 'Không cần'}</span></div>
        <p style="font-size:.85rem;margin:10px 0 0">
          ${
            isVip
              ? 'Phòng VIP nhận từ 6 khách, cần cọc 500.000đ (trừ vào hóa đơn).'
              : 'Bàn được giữ trong 15 phút sau giờ hẹn.'
          }
        </p>
      `;
    };

    renderTimeSlots();
    renderSummary();

    form.date.onchange = () => {
      renderTimeSlots();
      renderSummary();
    };
    form.oninput = renderSummary;
    form.onchange = renderSummary;

    form.onsubmit = (e) => {
      e.preventDefault();
      if (form.name.value.trim().length < 2) {
        return showToast('Vui lòng nhập họ tên');
      }
      if (!isValidPhone(form.phone.value)) {
        return showToast('Số điện thoại chưa hợp lệ');
      }
      if (!form.time.value) {
        return showToast('Ngày này đã hết giờ nhận bàn, hãy chọn ngày khác');
      }
      if (form.area.value === 'Phòng VIP' && +form.guests.value < 6) {
        return showToast('Phòng VIP nhận từ 6 khách');
      }
      if (!requireAuth('reservation.html')) return;

      const reservation = {
        code: generateCode('BT'),
        owner: getUser().email,
        name: form.name.value.trim(),
        phone: form.phone.value.trim(),
        date: form.date.value,
        time: form.time.value,
        guests: +form.guests.value,
        area: form.area.value,
        note: form.note.value.trim(),
        status: 'Đã xác nhận',
        created: Date.now(),
      };

      storage.set('mx_resv', [reservation, ...storage.get('mx_resv', [])]);

      $('#resvOut').innerHTML = `
        <div class="ok">
          <h3>Đặt bàn thành công</h3>
          <p>
            Mã đặt bàn <b>${reservation.code}</b>: ${reservation.guests} khách, ${reservation.time} ngày ${formatDate(reservation.date)}, khu vực ${escapeHtml(reservation.area)}.<br>
            Nhà hàng sẽ gọi xác nhận qua số ${escapeHtml(reservation.phone)}.
          </p>
          <a class="btn" href="account.html">Xem lịch đặt của tôi</a>
        </div>
      `;
      $('#resvOut').scrollIntoView({ behavior: 'smooth', block: 'center' });
      form.note.value = '';
    };
  };

  PAGES.order = (cartOnly) => {
    const currentCart = getCart();
    const dishIds = Object.keys(currentCart).filter(getDish);

    if (!cartOnly) {
      const groups = ['Khai vị', 'Món chính', 'Tráng miệng', 'Đồ uống'];
      $('#picker').innerHTML = groups
        .map((cat) => {
          const itemsHtml = DISHES.filter((item) => item.cat === cat)
            .map(
              (item) => `
              <div class="pick">
                <img src="${getImageSrc(item.f)}" alt="${escapeHtml(item.name)}">
                <div>
                  <b>${escapeHtml(item.name)}</b>
                  <small>${formatMoney(item.price)}</small>
                </div>
                <button class="btn sm" data-add="${item.id}">Thêm</button>
              </div>
            `
            )
            .join('');
          return `<h3 style="margin-top:20px">${cat}</h3>${itemsHtml}`;
        })
        .join('');
    }

    const subtotal = dishIds.reduce(
      (sum, id) => sum + getDish(id).price * currentCart[id],
      0
    );
    const shipFee = !subtotal || subtotal >= CONFIG.freeShip ? 0 : CONFIG.ship;

    $('#cartBox').innerHTML = dishIds.length
      ? dishIds
          .map(
            (id) => `
            <div class="row">
              <span>${escapeHtml(getDish(id).name)}</span>
              <span class="qty">
                <button data-q="${id}|-1" aria-label="Giảm">−</button>
                <span>${currentCart[id]}</span>
                <button data-q="${id}|1" aria-label="Tăng">+</button>
              </span>
              <span>${formatMoney(getDish(id).price * currentCart[id])}</span>
            </div>
          `
          )
          .join('') +
        `
          <div class="row"><span>Tạm tính</span><span>${formatMoney(subtotal)}</span></div>
          <div class="row"><span>Phí giao</span><span>${shipFee ? formatMoney(shipFee) : 'Miễn phí'}</span></div>
          <div class="row">
            <b style="color:var(--gold2)">Tổng cộng</b>
            <b style="color:var(--gold2)">${formatMoney(subtotal + shipFee)}</b>
          </div>
          <p style="font-size:.85rem">Miễn phí giao hàng cho đơn từ ${formatMoney(CONFIG.freeShip)}.</p>
        `
      : '<p>Giỏ hàng đang trống. Chọn món ở danh sách bên trái.</p>';

    const form = $('#orderForm');
    const currentUser = getUser();
    if (currentUser && !form.name.value) {
      form.name.value = currentUser.name;
      form.phone.value = currentUser.phone || '';
    }

    form.onsubmit = (e) => {
      e.preventDefault();
      if (!dishIds.length) return showToast('Giỏ hàng đang trống');
      if (form.name.value.trim().length < 2) return showToast('Vui lòng nhập họ tên');
      if (!isValidPhone(form.phone.value)) return showToast('Số điện thoại chưa hợp lệ');
      if (form.address.value.trim().length < 8) {
        return showToast('Vui lòng nhập địa chỉ giao hàng đầy đủ');
      }
      if (!requireAuth('order.html')) return;

      const order = {
        code: generateCode('DH'),
        owner: getUser().email,
        name: form.name.value.trim(),
        phone: form.phone.value.trim(),
        address: form.address.value.trim(),
        note: form.note.value.trim(),
        pay: form.pay.value,
        items: dishIds.map((id) => ({
          id,
          name: getDish(id).name,
          q: currentCart[id],
          p: getDish(id).price,
        })),
        total: subtotal + shipFee,
        status: 'Đang chuẩn bị',
        created: Date.now(),
      };

      storage.set('mx_orders', [order, ...storage.get('mx_orders', [])]);
      storage.set('mx_cart', {});
      updateCartBadge();
      PAGES.order(true);

      $('#orderOut').innerHTML = `
        <div class="ok">
          <h3>Đã gửi đơn hàng</h3>
          <p>
            Mã đơn <b>${order.code}</b>, tổng ${formatMoney(order.total)}.
            Nhà hàng sẽ gọi xác nhận trong ít phút.
          </p>
          <a class="btn" href="account.html">Theo dõi đơn hàng</a>
        </div>
      `;
      $('#orderOut').scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
  };

  PAGES.contact = () => {
    const form = $('#evForm');
    form.date.min = toIsoDate(new Date());

    $('#addr').textContent = CONFIG.addr;
    $('#hrs').textContent = CONFIG.open;
    $('#tel').textContent = CONFIG.phone;
    $('#tel').href = 'tel:' + CONFIG.tel;

    form.onsubmit = (e) => {
      e.preventDefault();
      if (form.name.value.trim().length < 2) {
        return showToast('Vui lòng nhập họ tên');
      }
      if (!isValidPhone(form.phone.value)) {
        return showToast('Số điện thoại chưa hợp lệ');
      }

      const inquiry = {
        code: generateCode('TV'),
        name: form.name.value.trim(),
        phone: form.phone.value.trim(),
        type: form.type.value,
        guests: +form.guests.value,
        date: form.date.value,
        msg: form.msg.value.trim(),
        created: Date.now(),
      };

      storage.set('mx_events', [inquiry, ...storage.get('mx_events', [])]);
      form.reset();
      showToast('Đã gửi yêu cầu tư vấn. Nhà hàng sẽ liên hệ lại trong ngày.');
    };
  };

  PAGES.login = () => {
    $('#loginForm').onsubmit = (e) => {
      e.preventDefault();
      const form = e.target;
      const email = form.email.value.trim().toLowerCase();
      const matched = storage
        .get('mx_users', [])
        .find((acc) => acc.email === email && acc.pass === form.pass.value);

      if (!matched) {
        return showToast('Email hoặc mật khẩu chưa đúng');
      }

      storage.set('mx_user', {
        name: matched.name,
        email: matched.email,
        phone: matched.phone,
      });
      showToast('Đăng nhập thành công');

      const nextUrl = storage.get('mx_next', 'account.html');
      storage.set('mx_next', '');
      setTimeout(() => go(nextUrl || 'account.html'), 600);
    };
  };

  PAGES.register = () => {
    $('#regForm').onsubmit = (e) => {
      e.preventDefault();
      const form = e.target;
      const email = form.email.value.trim().toLowerCase();
      const users = storage.get('mx_users', []);

      if (form.name.value.trim().length < 2) {
        return showToast('Vui lòng nhập họ tên');
      }
      if (!/^\S+@\S+\.\S+$/.test(email)) {
        return showToast('Email chưa hợp lệ');
      }
      if (!isValidPhone(form.phone.value)) {
        return showToast('Số điện thoại chưa hợp lệ');
      }
      if (form.pass.value.length < 6) {
        return showToast('Mật khẩu cần ít nhất 6 ký tự');
      }
      if (form.pass.value !== form.pass2.value) {
        return showToast('Mật khẩu nhập lại chưa khớp');
      }
      if (users.some((acc) => acc.email === email)) {
        return showToast('Email này đã có tài khoản, hãy đăng nhập');
      }

      const newUser = {
        name: form.name.value.trim(),
        email,
        phone: form.phone.value.trim(),
        pass: form.pass.value,
      };
      storage.set('mx_users', [...users, newUser]);
      storage.set('mx_user', {
        name: newUser.name,
        email: newUser.email,
        phone: newUser.phone,
      });
      showToast('Tạo tài khoản thành công');

      const nextUrl = storage.get('mx_next', 'account.html');
      storage.set('mx_next', '');
      setTimeout(() => go(nextUrl || 'account.html'), 600);
    };
  };

  PAGES.account = () => {
    const currentUser = getUser();
    const container = $('#acct');

    if (!currentUser) {
      container.innerHTML = `
        <div class="empty">
          <h2>Bạn chưa đăng nhập</h2>
          <a class="btn" href="login.html">Đăng nhập</a>
        </div>
      `;
      return;
    }

    const activeTab = (PAGES._t = PAGES._t || 'r');
    const reservations = storage
      .get('mx_resv', [])
      .filter((r) => r.owner === currentUser.email);
    const orders = storage
      .get('mx_orders', [])
      .filter((o) => o.owner === currentUser.email);

    const statusBadge = (status) =>
      `<span class="st ${status === 'Đã hủy' ? 'x' : ''}">${escapeHtml(status)}</span>`;

    const reservationsHtml = reservations.length
      ? reservations
          .map(
            (resv) => `
            <div class="item">
              <div>
                <b>${resv.code}</b> ${statusBadge(resv.status)}
                <p style="margin:4px 0 0">
                  ${resv.guests} khách · ${resv.time} ngày ${formatDate(resv.date)} · ${escapeHtml(resv.area)}
                  ${resv.note ? '<br>Ghi chú: ' + escapeHtml(resv.note) : ''}
                </p>
              </div>
              ${
                resv.status !== 'Đã hủy'
                  ? `<button class="btn danger sm" data-cancel="r|${resv.code}">Hủy đặt bàn</button>`
                  : ''
              }
            </div>
          `
          )
          .join('')
      : `
        <div class="empty">
          <p>Bạn chưa có lịch đặt bàn nào.</p>
          <a class="btn" href="reservation.html">Đặt bàn</a>
        </div>
      `;

    const ordersHtml = orders.length
      ? orders
          .map(
            (ord) => `
            <div class="item">
              <div>
                <b>${ord.code}</b> ${statusBadge(ord.status)}
                <p style="margin:4px 0 0">
                  ${ord.items.map((i) => `${i.q}× ${escapeHtml(i.name)}`).join(', ')}<br>
                  Giao tới: ${escapeHtml(ord.address)} · ${escapeHtml(ord.pay)}<br>
                  <b>${formatMoney(ord.total)}</b>
                </p>
              </div>
              ${
                ord.status !== 'Đã hủy'
                  ? `<button class="btn danger sm" data-cancel="o|${ord.code}">Hủy đơn</button>`
                  : ''
              }
            </div>
          `
          )
          .join('')
      : `
        <div class="empty">
          <p>Bạn chưa có đơn đặt món nào.</p>
          <a class="btn" href="order.html">Đặt món</a>
        </div>
      `;

    container.innerHTML = `
      <div class="row" style="margin-bottom:20px;flex-wrap:wrap">
        <div>
          <h2 style="margin:0">Xin chào, ${escapeHtml(currentUser.name)}</h2>
          <small>${escapeHtml(currentUser.email)}</small>
        </div>
        <button class="btn ghost" data-logout>Đăng xuất</button>
      </div>
      <div class="tabs">
        <button class="chip ${activeTab === 'r' ? 'on' : ''}" data-tab="r">
          Lịch đặt bàn (${reservations.length})
        </button>
        <button class="chip ${activeTab === 'o' ? 'on' : ''}" data-tab="o">
          Đơn đặt món (${orders.length})
        </button>
      </div>
      ${activeTab === 'r' ? reservationsHtml : ordersHtml}
    `;
  };

  /* ------------------------------------------------------------------------
     Global Event Delegation & Bootstrap
     ------------------------------------------------------------------------ */
  document.addEventListener('click', (e) => {
    const target = e.target;
    const find = (selector) => target.closest(selector);

    const addBtn = find('[data-add]');
    if (addBtn) {
      addToCart(addBtn.dataset.add);
      return;
    }

    const addQtyBtn = find('[data-addq]');
    if (addQtyBtn) {
      addToCart(addQtyBtn.dataset.addq, +$('#dq').textContent);
      return;
    }

    const deltaQtyBtn = find('[data-dq]');
    if (deltaQtyBtn) {
      const qtyEl = $('#dq');
      qtyEl.textContent = Math.min(
        20,
        Math.max(1, +qtyEl.textContent + +deltaQtyBtn.dataset.dq)
      );
      return;
    }

    const cartQtyBtn = find('[data-q]');
    if (cartQtyBtn) {
      const [id, delta] = cartQtyBtn.dataset.q.split('|');
      addToCart(id, +delta);
      return;
    }

    const tabBtn = find('[data-tab]');
    if (tabBtn) {
      PAGES._t = tabBtn.dataset.tab;
      PAGES.account();
      return;
    }

    if (find('[data-logout]')) {
      storage.set('mx_user', null);
      showToast('Đã đăng xuất');
      setTimeout(() => go('index.html'), 600);
      return;
    }

    const cancelBtn = find('[data-cancel]');
    if (cancelBtn) {
      const [kind, itemCode] = cancelBtn.dataset.cancel.split('|');
      const key = kind === 'r' ? 'mx_resv' : 'mx_orders';
      if (!confirm('Bạn chắc chắn muốn hủy?')) return;

      const updated = storage
        .get(key, [])
        .map((entry) =>
          entry.code === itemCode ? { ...entry, status: 'Đã hủy' } : entry
        );
      storage.set(key, updated);
      showToast('Đã hủy ' + itemCode);
      PAGES.account();
      return;
    }

    if (find('[data-map]')) {
      window.open(
        `https://www.google.com/maps/dir/?api=1&destination=${CONFIG.lat},${CONFIG.lng}`,
        '_blank',
        'noopener'
      );
      return;
    }

    if (IS_PREVIEW) {
      const link = find('a[href]');
      if (link) {
        const href = link.getAttribute('href');
        if (/^[a-z]+\.html(\?id=.+)?$/.test(href)) {
          e.preventDefault();
          go(href);
        }
      }
    }
  });

  function boot(page) {
    if (!$('#cnt')) {
      renderChrome(page);
    } else {
      $$('.nav-link').forEach((link) => {
        link.classList.toggle('on', link.getAttribute('href') === page + '.html');
      });
      const currentUser = getUser();
      const authBtn = $('.acts .btn');
      if (authBtn) {
        authBtn.textContent = currentUser
          ? currentUser.name.split(' ').pop()
          : 'Đăng nhập';
        authBtn.href = currentUser ? 'account.html' : 'login.html';
      }
      updateCartBadge();
    }

    if (page !== 'index' && window._mxHeroTimer) {
      clearInterval(window._mxHeroTimer);
      window._mxHeroTimer = null;
    }

    if (PAGES[page]) {
      PAGES[page]();
    }
    initScrollReveals();
  }

  window.MX = { boot, go };

  if (!IS_PREVIEW) {
    document.addEventListener('DOMContentLoaded', () =>
      boot(document.body.dataset.page)
    );
  }
})();
