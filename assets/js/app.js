/* A2A Маркет — поведение лендинга и юридических страниц.
 * Все значения берутся из assets/js/config.js (window.A2A_CONFIG). */
(function () {
  'use strict';

  var CFG = window.A2A_CONFIG || {};
  var motionPreference = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');

  function get(path) {
    return String(path).split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, CFG);
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (text != null) node.textContent = text;
    return node;
  }

  // Хранилища браузера могут быть недоступны (приватный режим, запрет) — всё в try/catch.
  function makeStore(kind) {
    return {
      get: function (k) { try { var v = window[kind].getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
      set: function (k, v) { try { window[kind].setItem(k, JSON.stringify(v)); } catch (e) { /* недоступно */ } },
      remove: function (k) { try { window[kind].removeItem(k); } catch (e) { /* недоступно */ } }
    };
  }
  var session = makeStore('sessionStorage');
  var local = makeStore('localStorage');

  function formatRub(n) {
    var num = Number(n);
    if (!isFinite(num)) return String(n);
    return num.toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' ₽';
  }

  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    var b = new Uint8Array(16);
    (window.crypto || window.msCrypto).getRandomValues(b);
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    var h = Array.prototype.map.call(b, function (x) { return (x + 0x100).toString(16).slice(1); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }

  /* ---------- Подстановка значений из config.js ---------- */
  function bindConfig() {
    $$('[data-config]').forEach(function (node) {
      var v = get(node.getAttribute('data-config'));
      if (v != null && v !== '') node.textContent = v;
    });
    $$('[data-config-href]').forEach(function (node) {
      var v = get(node.getAttribute('data-config-href'));
      if (v) node.setAttribute('href', v);
    });
    $$('[data-config-mailto]').forEach(function (node) {
      var v = get(node.getAttribute('data-config-mailto'));
      if (v) node.setAttribute('href', 'mailto:' + v);
    });
    $$('[data-show-if]').forEach(function (node) {
      node.hidden = !get(node.getAttribute('data-show-if'));
    });
  }

  /* ---------- Юридические страницы ---------- */
  function bindLegal() {
    var nodes = $$('[data-legal]');
    if (!nodes.length) return;
    var missing = 0;
    nodes.forEach(function (node) {
      var key = node.getAttribute('data-legal');
      var v = get(key);
      if (!v && key === 'operator.email') v = get('contacts.email');
      node.textContent = '';
      if (v) {
        node.textContent = v;
      } else {
        missing++;
        node.appendChild(el('mark', { 'class': 'fill' }, '[ЗАПОЛНИТЬ ДО ЗАПУСКА: ' + (node.getAttribute('data-placeholder') || key) + ']'));
      }
    });
    var banner = $('#template-banner');
    if (banner) banner.hidden = missing === 0;
  }

  /* ---------- Меню ---------- */
  function initMenu() {
    var toggle = $('.menu-toggle');
    var nav = $('#site-nav');
    if (!toggle || !nav) return;
    function setOpen(open) {
      toggle.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
    }
    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });
    document.addEventListener('click', function (e) {
      if (toggle.getAttribute('aria-expanded') === 'true' && !e.target.closest('.site-header')) setOpen(false);
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 860) setOpen(false);
    });
  }

  /* ---------- Плавное появление ---------- */
  function initStatusRipple() {
    var dot = $('.hero-note .dot');
    if (!dot || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      dot.classList.toggle('is-pulsing', entries[entries.length - 1].isIntersecting);
    });
    io.observe(dot);
  }

  function initReveal() {
    var items = $$('.timeline .reveal > .step-body, .timeline .reveal > .step-shot');
    if (!items.length || (motionPreference && motionPreference.matches) || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && en.intersectionRatio >= 0.12) {
          en.target.classList.remove('reveal-pending');
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -4% 0px', threshold: 0.12 });
    items.forEach(function (item) {
      item.classList.add('reveal-pending');
      io.observe(item);
    });
  }

  function initStatCounters() {
    var stats = $('.stats');
    if (!stats || (motionPreference && motionPreference.matches) || !('IntersectionObserver' in window)) return;

    var counters = [];
    $$('.stat-value > span', stats).forEach(function (total) {
      var value = total.textContent.trim().match(/^(\d+)(?:,(\d+))?%$/);
      if (!value) return;
      var precision = value[2] ? value[2].length : 0;
      counters.push({
        total: total,
        value: parseFloat(value[0].replace(',', '.')),
        precision: precision,
        ticker: el('span', { 'class': 'stat-ticker', 'aria-hidden': 'true' })
      });
    });
    if (!counters.length) return;

    var io = new IntersectionObserver(function (entries) {
      if (entries[0].intersectionRatio < 0.25) return;
      io.disconnect();
      if (motionPreference && motionPreference.matches) return;

      counters.forEach(function (counter) {
        counter.ticker.textContent = (0).toFixed(counter.precision).replace('.', ',') + '%';
        counter.total.before(counter.ticker);
      });
      var start = performance.now();
      requestAnimationFrame(function tick(now) {
        var progress = Math.max(0, (now - start) / 1600);
        if (progress >= 1 || (motionPreference && motionPreference.matches)) {
          counters.forEach(function (counter) { counter.ticker.remove(); });
          return;
        }
        var eased = progress * progress * (3 - 2 * progress);
        counters.forEach(function (counter) {
          counter.ticker.textContent = (counter.value * eased).toFixed(counter.precision).replace('.', ',') + '%';
        });
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.25 });
    io.observe(stats);
  }

  /* ---------- Тарифы ---------- */
  var plans = Array.isArray(CFG.plans) ? CFG.plans : [];
  function planById(id) {
    for (var i = 0; i < plans.length; i++) if (plans[i].id === id) return plans[i];
    return null;
  }

  function renderPlans() {
    var wrap = $('#plans');
    if (!wrap || !plans.length) return;
    wrap.textContent = '';
    plans.forEach(function (p, i) {
      var card = el('article', { 'class': 'card plan', 'data-plan': p.id });
      var nameId = 'plan-name-' + i;
      card.appendChild(el('h3', { 'class': 'plan-name', id: nameId }, p.name));
      if (p.title) card.appendChild(el('p', { 'class': 'plan-title' }, p.title));
      var price = el('p', { 'class': 'plan-price' });
      price.appendChild(el('span', { 'class': 'price' }, formatRub(p.price)));
      price.appendChild(document.createTextNode(' '));
      price.appendChild(el('span', { 'class': 'period' }, p.period || ''));
      card.appendChild(price);
      if (p.note) card.appendChild(el('p', { 'class': 'plan-note' }, p.note));
      if (Array.isArray(p.features) && p.features.length) {
        var ul = el('ul', { 'class': 'plan-extra' });
        p.features.forEach(function (f) { ul.appendChild(el('li', null, f)); });
        card.appendChild(ul);
      }
      if (p.limits) card.appendChild(el('p', { 'class': 'plan-meta' }, 'Лимиты: ' + p.limits));
      if (p.support) card.appendChild(el('p', { 'class': 'plan-meta' }, 'Поддержка: ' + p.support));
      card.appendChild(el('div', { 'class': 'plan-spacer' }));
      var btn = el('button', { type: 'button', 'class': 'btn btn-primary plan-btn', 'aria-describedby': nameId }, 'Выбрать подписку');
      card.appendChild(btn);
      card.addEventListener('click', function () { choosePlan(p.id); });
      wrap.appendChild(card);
    });
  }

  function renderPlanOptions() {
    var box = $('#plan-options');
    if (!box) return;
    box.textContent = '';
    plans.forEach(function (p, i) {
      var label = el('label');
      var input = el('input', { type: 'radio', name: 'plan', value: p.id, id: 'plan-opt-' + i, 'aria-describedby': 'plan-error' });
      if (i === 0) input.required = true;
      var text = el('span');
      text.appendChild(document.createTextNode(p.name));
      text.appendChild(el('span', { 'class': 'seg-price' }, formatRub(p.price) + ' ' + (p.period || '')));
      label.appendChild(input);
      label.appendChild(text);
      box.appendChild(label);
    });
  }

  function highlightPlan(id) {
    $$('.plan[data-plan]').forEach(function (c) { c.classList.toggle('is-selected', c.getAttribute('data-plan') === id); });
  }

  function choosePlan(id) {
    var input = $('#plan-options input[value="' + id + '"]');
    if (!input) return;
    input.checked = true;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    var target = $('#apply');
    if (target) target.scrollIntoView({ behavior: motionPreference && motionPreference.matches ? 'auto' : 'smooth', block: 'start' });
    try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
  }

  /* ---------- Проверки ---------- */
  function innValid(inn) {
    var d = inn.split('').map(Number);
    function check(weights) {
      var sum = 0;
      for (var i = 0; i < weights.length; i++) sum += weights[i] * d[i];
      return (sum % 11) % 10;
    }
    if (d.length === 10) return check([2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[9];
    if (d.length === 12) {
      return check([7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[10] &&
             check([3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[11];
    }
    return false;
  }
  function innError(v) {
    if (!v) return 'Укажите ИНН.';
    if (/\D/.test(v)) return 'ИНН состоит только из цифр.';
    if (v.length !== 10 && v.length !== 12) return 'В ИНН должно быть 10 цифр для организации или 12 цифр для ИП. Сейчас — ' + v.length + '.';
    if (!innValid(v)) return 'Такого ИНН не бывает: не сходятся контрольные цифры. Проверьте, нет ли опечатки.';
    return '';
  }

  // Телефон: маска +7 (___) ___-__-__
  // Возвращает 10 цифр номера без кода страны. Если набрано 11 цифр и первая 7 или 8,
  // она считается кодом страны (привычка набирать «8 916…»); номера на 8xx без кода остаются как есть.
  function phoneBody(raw) {
    var s = String(raw || '').trim();
    var d = s.replace(/\D/g, '');
    if (s.indexOf('+7') === 0) d = d.slice(1);
    if (d.length >= 11 && (d[0] === '7' || d[0] === '8')) d = d.slice(1);
    return d.slice(0, 10);
  }
  function formatPhone(d) {
    if (!d.length) return '';
    var out = '+7 (' + d.slice(0, 3);
    if (d.length > 3) out += ') ' + d.slice(3, 6);
    if (d.length > 6) out += '-' + d.slice(6, 8);
    if (d.length > 8) out += '-' + d.slice(8, 10);
    return out;
  }
  function caretAfterDigits(formatted, n) {
    if (n <= 0) return Math.min(formatted.length, 4);
    var seen = 0;
    for (var i = 4; i < formatted.length; i++) {
      if (/\d/.test(formatted[i])) { seen++; if (seen === n) return i + 1; }
    }
    return formatted.length;
  }

  var EMAIL_RE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/;

  /* ---------- Форма ---------- */
  function initForm() {
    var form = $('#apply-form');
    if (!form) return;

    var DRAFT_KEY = 'a2a-apply-draft';
    var COOLDOWN_KEY = 'a2a-apply-last-sent';
    var cooldown = Number(CFG.submitCooldownSeconds) || 30;
    var submitBtn = $('#submit-btn');
    var statusBox = $('#form-status');
    var sphere = $('#f-sphere');
    var sphereOtherWrap = $('#sphere-other-wrap');
    var sphereOther = $('#f-sphere-other');
    var telegramWrap = $('#telegram-wrap');
    var phone = $('#f-phone');
    var inn = $('#f-inn');
    var org = $('#f-org');
    var details = $('#more-details');
    var honeypot = $('#f-website');
    var submitting = false;
    var attempted = false;

    var mailMode = !CFG.formEndpoint;

    // Источник перехода и UTM запоминаем при первом заходе в этой вкладке
    if (!session.get('a2a-ref')) session.set('a2a-ref', { referrer: document.referrer || '' });
    var utm = {};
    try {
      new URLSearchParams(window.location.search).forEach(function (v, k) {
        if (/^utm_/i.test(k)) utm[k.toLowerCase()] = v;
      });
    } catch (e) { /* старый браузер */ }
    if (Object.keys(utm).length) session.set('a2a-utm', utm);

    /* --- Черновик --- */
    var draft = session.get(DRAFT_KEY) || {};
    if (!draft.idempotencyKey) draft.idempotencyKey = uuid();

    function fieldsToSave() {
      return $$('input, select, textarea', form).filter(function (n) {
        return n.name && n.name !== 'website' && n.name !== 'consent';
      });
    }
    function saveDraft() {
      var values = {};
      fieldsToSave().forEach(function (n) {
        if (n.type === 'radio') { if (n.checked) values[n.name] = n.value; }
        else values[n.name] = n.value;
      });
      draft.values = values;
      draft.detailsOpen = details ? details.open : false;
      session.set(DRAFT_KEY, draft);
    }
    function restoreDraft() {
      var values = draft.values || {};
      fieldsToSave().forEach(function (n) {
        if (!(n.name in values)) return;
        if (n.type === 'radio') n.checked = n.value === values[n.name];
        else n.value = values[n.name];
      });
      if (details && draft.detailsOpen) details.open = true;
    }

    /* --- Ошибки у полей --- */
    function errorNodeFor(name) {
      var map = { plan: 'plan-error', role: 'role-error' };
      if (map[name]) return document.getElementById(map[name]);
      var ctrl = form.elements[name];
      return ctrl && ctrl.id ? document.getElementById(ctrl.id + '-error') : null;
    }
    function controlsFor(name) {
      var c = form.elements[name];
      if (!c) return [];
      return c.length !== undefined && !c.tagName ? Array.prototype.slice.call(c) : [c];
    }
    function setError(name, msg) {
      var node = errorNodeFor(name);
      controlsFor(name).forEach(function (c) {
        if (msg) c.setAttribute('aria-invalid', 'true'); else c.removeAttribute('aria-invalid');
      });
      if (node) { node.textContent = msg || ''; node.hidden = !msg; }
    }
    function radioValue(name) {
      var c = controlsFor(name).filter(function (n) { return n.checked; })[0];
      return c ? c.value : '';
    }

    var validators = {
      plan: function () { return radioValue('plan') ? '' : 'Выберите тариф.'; },
      organization: function () { return org.value.trim() ? '' : 'Укажите наименование организации или ИП.'; },
      inn: function () { return innError(inn.value.trim()); },
      role: function () { return radioValue('role') ? '' : 'Выберите роль компании.'; },
      sphere: function () { return sphere.value ? '' : 'Выберите сферу деятельности.'; },
      sphereOther: function () {
        return sphere.value === 'Другое' && !sphereOther.value.trim() ? 'Напишите, чем занимается компания.' : '';
      },
      contactName: function () {
        var v = $('#f-name').value.trim();
        if (!v) return 'Укажите фамилию и имя.';
        if (v.split(/\s+/).length < 2) return 'Укажите и фамилию, и имя — через пробел.';
        return '';
      },
      phone: function () {
        var d = phoneBody(phone.value);
        if (!d.length) return 'Укажите рабочий телефон.';
        if (d.length < 10) return 'В номере не хватает цифр. Формат: +7 (900) 123-45-67.';
        return '';
      },
      email: function () {
        var v = $('#f-email').value.trim();
        if (!v) return 'Укажите рабочую почту.';
        if (!EMAIL_RE.test(v)) return 'Почта указана с ошибкой. Пример: ivanov@company.ru.';
        return '';
      },
      consent: function () {
        return $('#f-consent').checked ? '' : 'Чтобы отправить заявку, подтвердите согласие на обработку персональных данных.';
      }
    };
    var order = ['plan', 'organization', 'inn', 'role', 'sphere', 'sphereOther', 'contactName', 'phone', 'email', 'consent'];

    function validateField(name) {
      var msg = validators[name] ? validators[name]() : '';
      setError(name, msg);
      return msg;
    }
    function validateAll() {
      var first = null;
      order.forEach(function (name) {
        if (validateField(name) && !first) first = controlsFor(name)[0];
      });
      return first;
    }

    /* --- Зависимые поля --- */
    function syncDependent() {
      var other = sphere.value === 'Другое';
      sphereOtherWrap.hidden = !other;
      sphereOther.required = other;
      if (!other) setError('sphereOther', '');
      telegramWrap.hidden = radioValue('contactMethod') !== 'Telegram';
      highlightPlan(radioValue('plan'));
    }

    /* --- Маска телефона --- */
    var prevPhone = phone.value;
    phone.addEventListener('input', function (e) {
      var raw = phone.value;
      var pos = phone.selectionStart == null ? raw.length : phone.selectionStart;
      var body = phoneBody(raw);
      var before = phoneBody(raw.slice(0, pos)).length;
      // Стёрли скобку, пробел или дефис — стираем соседнюю цифру, иначе маска вернёт символ на место
      var deleting = e.inputType && e.inputType.indexOf('delete') === 0;
      if (deleting && body === phoneBody(prevPhone) && raw.length < prevPhone.length) {
        if (e.inputType === 'deleteContentBackward' && before > 0) {
          body = body.slice(0, before - 1) + body.slice(before);
          before--;
        } else if (e.inputType === 'deleteContentForward') {
          body = body.slice(0, before) + body.slice(before + 1);
        }
      }
      var formatted = formatPhone(body);
      phone.value = formatted;
      prevPhone = formatted;
      if (document.activeElement === phone) {
        var c = caretAfterDigits(formatted, before);
        try { phone.setSelectionRange(c, c); } catch (err) { /* тип поля без выделения */ }
      }
    });
    phone.addEventListener('focus', function () {
      if (!phone.value) { phone.value = '+7 ('; prevPhone = phone.value; }
    });
    phone.addEventListener('blur', function () {
      if (!phoneBody(phone.value).length) { phone.value = ''; prevPhone = ''; }
    });

    /* --- ИНН: только цифры и необязательный поиск --- */
    inn.addEventListener('input', function () {
      var clean = inn.value.replace(/\D/g, '').slice(0, 12);
      if (clean !== inn.value) inn.value = clean;
    });

    var lookupUrl = CFG.innLookupUrl;
    var lookupBtn = $('#inn-lookup');
    var innResult = $('#inn-result');
    var lastLookup = '';
    function runLookup() {
      var v = inn.value.trim();
      if (!lookupUrl || innError(v) || v === lastLookup) return;
      lastLookup = v;
      innResult.textContent = 'Ищем организацию…';
      var url = lookupUrl.indexOf('{inn}') >= 0
        ? lookupUrl.replace('{inn}', encodeURIComponent(v))
        : lookupUrl + (lookupUrl.indexOf('?') >= 0 ? '&' : '?') + 'inn=' + encodeURIComponent(v);
      fetch(url, { headers: { Accept: 'application/json' } })
        .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
        .then(function (json) {
          if (inn.value.trim() !== v) return;
          var s = json && json.suggestions && json.suggestions[0];
          var name = (json && (json.name || json.organization || json.value)) || (s && s.value) || '';
          innResult.textContent = '';
          if (!name) {
            innResult.textContent = 'Организация по этому ИНН не найдена. Заполните название вручную.';
            return;
          }
          var p = el('p', { style: 'margin:0' });
          p.appendChild(document.createTextNode('Найдено: '));
          p.appendChild(el('strong', null, name));
          innResult.appendChild(p);
          var use = el('button', { type: 'button', 'class': 'btn btn-secondary btn-small' }, 'Подставить в поле «Наименование»');
          use.addEventListener('click', function () {
            org.value = name;
            validateField('organization');
            saveDraft();
            innResult.textContent = 'Название подставлено. Проверьте его перед отправкой.';
            org.focus();
          });
          innResult.appendChild(use);
        })
        .catch(function () {
          if (inn.value.trim() !== v) return;
          lastLookup = '';
          innResult.textContent = 'Не удалось проверить ИНН. Заполните название организации вручную.';
        });
    }
    if (lookupUrl) {
      lookupBtn.hidden = false;
      lookupBtn.addEventListener('click', function () {
        var msg = validateField('inn');
        if (msg) { inn.focus(); return; }
        lastLookup = '';
        runLookup();
      });
      inn.addEventListener('input', function () {
        if (!innError(inn.value.trim())) runLookup(); else { innResult.textContent = ''; lastLookup = ''; }
      });
    }

    /* --- Живая проверка после первой попытки или ухода с поля --- */
    var nameToKey = { organization: 'organization', inn: 'inn', role: 'role', sphere: 'sphere', sphereOther: 'sphereOther', contactName: 'contactName', phone: 'phone', email: 'email', consent: 'consent', plan: 'plan' };
    form.addEventListener('input', function (e) {
      var key = nameToKey[e.target.name];
      if (key && (attempted || e.target.getAttribute('aria-invalid') === 'true')) validateField(key);
      saveDraft();
    });
    form.addEventListener('change', function (e) {
      syncDependent();
      var key = nameToKey[e.target.name];
      if (key && (attempted || e.target.getAttribute('aria-invalid') === 'true')) validateField(key);
      saveDraft();
    });
    form.addEventListener('focusout', function (e) {
      var t = e.target;
      var key = nameToKey[t.name];
      if (!key || t.type === 'radio' || t.type === 'checkbox') return;
      if (t.value.trim() && !(t === phone && phone.value === '+7 (')) validateField(key);
    });
    if (details) details.addEventListener('toggle', saveDraft);

    /* --- Сбор данных --- */
    function val(id) { var n = document.getElementById(id); return n ? n.value.trim() : ''; }
    function collect() {
      var plan = planById(radioValue('plan')) || {};
      var ref = session.get('a2a-ref') || {};
      return {
        idempotencyKey: draft.idempotencyKey,
        plan: { id: plan.id, name: plan.name, price: plan.price, currency: 'RUB', period: plan.period },
        organization: val('f-org'),
        inn: val('f-inn'),
        role: radioValue('role'),
        sphere: sphere.value,
        sphereOther: sphere.value === 'Другое' ? val('f-sphere-other') : '',
        contactName: val('f-name'),
        phone: phone.value.trim(),
        email: val('f-email'),
        details: {
          position: val('f-position'),
          region: val('f-region'),
          task: val('f-task'),
          requestsPerMonth: val('f-volume'),
          startTime: val('f-start'),
          contactMethod: radioValue('contactMethod'),
          telegram: radioValue('contactMethod') === 'Telegram' ? val('f-telegram') : ''
        },
        consent: { given: true, version: get('legal.consentVersion') || '', acceptedAt: new Date().toISOString() },
        referrer: ref.referrer || document.referrer || '',
        utm: session.get('a2a-utm') || {},
        page: window.location.href.split('#')[0],
        submittedAt: new Date().toISOString()
      };
    }

    function asText(data) {
      var na = 'не указано';
      var lines = [
        'Тариф: ' + data.plan.name + ' (' + formatRub(data.plan.price) + ' ' + (data.plan.period || '') + ')',
        'Организация: ' + data.organization,
        'ИНН: ' + data.inn,
        'Роль компании: ' + data.role,
        'Сфера деятельности: ' + data.sphere + (data.sphereOther ? ' — ' + data.sphereOther : ''),
        'Контактное лицо: ' + data.contactName,
        'Телефон: ' + data.phone,
        'Почта: ' + data.email,
        '',
        'Должность: ' + (data.details.position || na),
        'Регион: ' + (data.details.region || na),
        'Описание задачи: ' + (data.details.task || na),
        'Заявок в месяц: ' + (data.details.requestsPerMonth || na),
        'Срок подключения: ' + (data.details.startTime || na),
        'Способ связи: ' + (data.details.contactMethod || na) + (data.details.telegram ? ' — ' + data.details.telegram : ''),
        '',
        'Согласие на обработку ПДн: дано, версия ' + data.consent.version + ', ' + data.consent.acceptedAt,
        'Источник перехода: ' + (data.referrer || 'прямой заход'),
        'UTM: ' + (Object.keys(data.utm).length ? Object.keys(data.utm).map(function (k) { return k + '=' + data.utm[k]; }).join(', ') : 'нет'),
        'Ключ заявки: ' + data.idempotencyKey
      ];
      return lines.join('\r\n');
    }

    /* --- Сообщения под формой --- */
    function showStatus(kind, parts, focus) {
      statusBox.className = 'form-status is-' + kind;
      statusBox.textContent = '';
      parts.forEach(function (p) { statusBox.appendChild(p); });
      if (focus) { try { statusBox.focus({ preventScroll: false }); } catch (e) { statusBox.focus(); } }
    }
    function para(text) { return el('p', null, text); }

    function setBusy(busy) {
      submitting = busy;
      submitBtn.disabled = busy;
      submitBtn.setAttribute('aria-busy', String(busy));
      submitBtn.textContent = busy ? 'Отправляем…' : 'Отправить заявку';
    }

    function cooldownLeft() {
      var last = local.get(COOLDOWN_KEY);
      if (!last) return 0;
      var left = Math.ceil((last + cooldown * 1000 - Date.now()) / 1000);
      return left > 0 ? left : 0;
    }

    function copyText(text, btn) {
      function done() { btn.textContent = 'Текст скопирован'; }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done, fallback);
      } else fallback();
      function fallback() {
        var ta = el('textarea', { readonly: '', style: 'position:absolute;left:-9999px' });
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { /* не удалось */ }
        document.body.removeChild(ta);
      }
    }

    function sendByMail(data) {
      var email = get('contacts.email') || '';
      var subject = 'Заявка на подписку A2A Маркет — ' + data.plan.name;
      var body = asText(data);
      local.set(COOLDOWN_KEY, Date.now());
      var link = el('a', { href: 'mailto:' + email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body), 'data-mailto-submit': '' });
      link.hidden = true;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      var p2 = el('p');
      p2.appendChild(document.createTextNode('Если письмо не открылось, отправьте текст заявки на '));
      p2.appendChild(el('a', { href: 'mailto:' + email }, email));
      p2.appendChild(document.createTextNode('.'));
      var copy = el('button', { type: 'button', 'class': 'btn btn-secondary btn-small' }, 'Скопировать текст заявки');
      copy.addEventListener('click', function () { copyText('Тема: ' + subject + '\r\n\r\n' + body, copy); });
      showStatus('info', [
        para('Мы открыли письмо с заявкой в вашей почтовой программе. Проверьте его и нажмите «Отправить» — заявка уйдёт только после этого.'),
        p2,
        copy
      ], true);
    }

    function sendToEndpoint(data) {
      setBusy(true);
      var controller = 'AbortController' in window ? new AbortController() : null;
      var timer = controller ? setTimeout(function () { controller.abort(); }, 20000) : null;
      fetch(CFG.formEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'Idempotency-Key': data.idempotencyKey },
        body: JSON.stringify(data),
        signal: controller ? controller.signal : undefined
      })
        .then(function (res) {
          return res.text().then(function (txt) {
            var json = null;
            try { json = txt ? JSON.parse(txt) : null; } catch (e) { json = null; }
            return { ok: res.ok, status: res.status, json: json };
          });
        })
        .then(function (r) {
          var j = r.json || {};
          var number = j.requestId || j.applicationId || j.number || j.id;
          if (!r.ok || !number) {
            var err = new Error(r.ok ? 'no-number' : 'http-' + r.status);
            err.serverMessage = j.message || j.error || '';
            throw err;
          }
          onSuccess(String(number), data);
        })
        .catch(function (err) {
          var reason = err && err.name === 'AbortError'
            ? 'Сервер не ответил вовремя.'
            : (err && err.message === 'no-number')
              ? 'Сервер не подтвердил приём заявки.'
              : (err && /^http-/.test(err.message))
                ? 'Сервер вернул ошибку (' + err.message.replace('http-', '') + ').'
                : 'Не удалось связаться с сервером. Проверьте подключение к интернету.';
          var retry = el('button', { type: 'button', 'class': 'btn btn-primary btn-small' }, 'Повторить отправку');
          retry.addEventListener('click', function () {
            if (form.requestSubmit) form.requestSubmit(); else submitBtn.click();
          });
          showStatus('error', [
            para('Заявка не отправлена. ' + reason + ' Введённые данные сохранены — можно повторить отправку.'),
            retry
          ], true);
        })
        .then(function () {
          if (timer) clearTimeout(timer);
          setBusy(false);
        });
    }

    function onSuccess(number, data) {
      local.set(COOLDOWN_KEY, Date.now());
      session.remove(DRAFT_KEY);
      draft = { idempotencyKey: uuid() };
      form.reset();
      prevPhone = '';
      attempted = false;
      syncDependent();
      var p1 = el('p');
      p1.appendChild(el('strong', null, 'Спасибо! Заявка получена. Мы свяжемся с вами по указанным контактам.'));
      showStatus('success', [
        p1,
        para('Номер заявки: ' + number),
        para('Тариф: ' + data.plan.name + ' — ' + formatRub(data.plan.price) + ' ' + (data.plan.period || ''))
      ], true);
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (submitting) return;
      if (honeypot && honeypot.value) return; // бот: тихо ничего не делаем
      attempted = true;
      var firstInvalid = validateAll();
      if (firstInvalid) {
        statusBox.textContent = '';
        statusBox.className = 'form-status';
        firstInvalid.focus();
        return;
      }
      var wait = cooldownLeft();
      if (wait > 0) {
        showStatus('info', [para('Заявку можно отправлять не чаще одного раза в ' + cooldown + ' секунд. Попробуйте через ' + wait + ' с.')], true);
        return;
      }
      var data = collect();
      if (mailMode) sendByMail(data); else sendToEndpoint(data);
    });

    /* --- Старт --- */
    renderPlanOptions();
    restoreDraft();
    prevPhone = phone.value;
    syncDependent();
    session.set(DRAFT_KEY, draft);
  }

  function start() {
    bindConfig();
    bindLegal();
    initMenu();
    initStatusRipple();
    initReveal();
    initStatCounters();
    renderPlans();
    initForm();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
