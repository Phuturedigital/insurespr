/* InsureSPR Precision Healthcare — shared client-side behaviour.
 *
 * Deliberately small. Every page is fully usable with this file blocked: the
 * nav stays expanded, reveal targets are visible (they are only hidden under
 * `.site-ready`), the programme disclosures are native <details>, and the step rail is
 * a plain overflow-scroll list. Nothing here is load-bearing.
 */
(function () {
  'use strict';

  /* ---------------------------------------------------------- nav toggle -- */
  var toggle = document.querySelector('.nav-toggle');
  var links = document.getElementById('nav-links');

  if (toggle && links) {
    var setOpen = function (open) {
      links.setAttribute('data-open', open ? 'true' : 'false');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      var iconUse = toggle.querySelector('use');
      if (iconUse) iconUse.setAttribute('href', open ? '#i-close' : '#i-menu');
    };

    toggle.addEventListener('click', function () {
      setOpen(links.getAttribute('data-open') !== 'true');
    });

    /* Escape closes it and returns focus to the button that opened it —
       otherwise keyboard users are dropped at the top of the document. */
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && links.getAttribute('data-open') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });

    /* Following an in-page link should close the panel, or it covers the very
       thing it just scrolled to. */
    links.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });

    /* Returning to a desktop width must clear the collapsed state, or the nav
       is left with data-open="false" and simply never reappears. */
    var wide = window.matchMedia('(min-width: 1001px)');
    var sync = function () { if (wide.matches) setOpen(false); };
    wide.addEventListener ? wide.addEventListener('change', sync) : wide.addListener(sync);
  }


  /* Prioritize service choices on phones without changing desktop message or
     order. Real DOM order follows the view; preserve the original for resizing.
     With JS off, the original comprehensive pages still work and direct mobile
     service links remain available. */
  var mobileSections = Array.prototype.slice.call(document.querySelectorAll('main > section[data-patient-mobile-order]'));
  if (mobileSections.length) {
    var patientMain = mobileSections[0].parentNode;
    var patientNarrow = window.matchMedia('(max-width: 860px)');
    function syncPatientOrder() {
      var focused = document.activeElement;
      var list = patientNarrow.matches ? mobileSections.slice().sort(function (a, b) {
        return Number(a.dataset.patientMobileOrder) - Number(b.dataset.patientMobileOrder);
      }) : mobileSections;
      var current = Array.prototype.slice.call(patientMain.querySelectorAll(':scope > section[data-patient-mobile-order]'));
      if (list.every(function(section, index) { return current[index] === section; })) return;
      list.forEach(function(section) { patientMain.appendChild(section); });
      if (focused && focused !== document.body && focused.isConnected && document.activeElement !== focused) {
        focused.focus({preventScroll:true});
      }
    }
    syncPatientOrder();
    patientNarrow.addEventListener ? patientNarrow.addEventListener('change', syncPatientOrder) : patientNarrow.addListener(syncPatientOrder);
  }

  /* Direct callback preferences: all computation stays on this page.
     No form, storage, analytics, booking API, service name or personal details. */
  var callback = document.querySelector('[data-callback-preferences]');
  if (callback) {
    var dateField = callback.querySelector('#callback-date');
    var timeField = callback.querySelector('#callback-time');
    var message = callback.querySelector('[data-callback-message]');
    var dateError = callback.querySelector('#callback-date-error');
    var linksForCallback = Array.prototype.slice.call(document.querySelectorAll('[data-callback-whatsapp]'));
    var times = {flexible:'Flexible / please call', morning:'Morning (08:00–12:00)', afternoon:'Afternoon (12:00–17:00)'};
    function clinicToday() {
      var parts = new Intl.DateTimeFormat('en-GB', { timeZone:'Africa/Johannesburg', year:'numeric', month:'2-digit', day:'2-digit' }).formatToParts(new Date());
      function pick(type) { return parts.find(function (part) { return part.type === type; }).value; }
      return pick('year') + '-' + pick('month') + '-' + pick('day');
    }
    function validPreference() {
      dateField.min = clinicToday();
      var day = dateField.value;
      var valid = dateField.validity.valid && (!day || /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= dateField.min);
      dateField.setAttribute('aria-invalid', valid ? 'false' : 'true');
      dateError.textContent = valid ? '' : 'Choose today or a later date, or clear the date to stay flexible.';
      var time = Object.prototype.hasOwnProperty.call(times,timeField.value) ? times[timeField.value] : times.flexible;
      var draft = 'Hello InsureSPR, please call me back to discuss an appointment. Preferred date: ' + (day || 'Flexible / please call') + '. Preferred time: ' + time + '. I understand this is a request, not a confirmed appointment.';
      message.textContent = valid ? draft : 'Correct the preferred date to prepare your WhatsApp draft.';
      linksForCallback.forEach(function (link) {
        if (valid) {
          link.href = 'https://wa.me/27834507861?text=' + encodeURIComponent(draft);
          link.removeAttribute('aria-disabled');
        } else {
          link.removeAttribute('href');
          link.setAttribute('aria-disabled','true');
        }
      });
      return valid;
    }
    dateField.addEventListener('input', validPreference);
    dateField.addEventListener('change', validPreference);
    timeField.addEventListener('change', validPreference);
    callback.querySelector('[data-callback-clear]').addEventListener('click', function () {
      dateField.value = ''; timeField.value = 'flexible'; validPreference(); dateField.focus();
    });
    linksForCallback.forEach(function (link) {
      link.addEventListener('click', function(event) {
        if (!validPreference()) { event.preventDefault(); dateField.focus(); dateField.reportValidity(); }
      });
    });
    callback.hidden = false;
    validPreference();
  }

  /* --------------------------------------------------------- hero images -- */
  var heroCarousel = document.querySelector('[data-hero-carousel]');
  if (heroCarousel) {
    var heroSlides = Array.prototype.slice.call(heroCarousel.querySelectorAll('.hero-slide'));
    var heroDots = Array.prototype.slice.call(heroCarousel.querySelectorAll('.hero-dots button'));
    var heroIndex = 0;

    var showHero = function (nextIndex) {
      if (!heroSlides.length) return;
      heroIndex = (nextIndex + heroSlides.length) % heroSlides.length;
      heroSlides.forEach(function (slide, index) {
        var active = index === heroIndex;
        slide.classList.toggle('is-active', active);
        slide.setAttribute('aria-hidden', active ? 'false' : 'true');
      });
      heroDots.forEach(function (dot, index) {
        var active = index === heroIndex;
        dot.classList.toggle('is-active', active);
        dot.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    };
    /* Manual controls avoid unsolicited motion and let users read at their own pace. */
    heroDots.forEach(function (dot, index) {
      dot.addEventListener('click', function () { showHero(index); });
    });

  }

  /* ---------------------------------------------------- booking bottom sheet -- */
  var bookingTriggers = document.querySelectorAll('[data-booking-popover], a[href^="book.html"]');
  if (bookingTriggers.length && !document.getElementById('book-form') && !document.body.hasAttribute('data-direct-contact-page') && 'HTMLDialogElement' in window) {
    var bookingDialog = null;
    var bookingDialogTrigger = null;
    var ensureBookingDialog = function () {
      if (bookingDialog) return bookingDialog;
      bookingDialog = document.createElement('dialog');
      bookingDialog.className = 'booking-dialog';
      bookingDialog.setAttribute('aria-label', 'Request an appointment');
      bookingDialog.innerHTML = '<div class="booking-dialog-bar"><strong>Request an appointment</strong><button type="button" aria-label="Close booking"><svg class="icon" aria-hidden="true" focusable="false"><use href="#i-close"></use></svg></button></div><iframe title="InsureSPR appointment contact options" loading="eager"></iframe><span class="booking-dialog-focus-guard" tabindex="0"></span>';
      document.body.appendChild(bookingDialog);
      bookingDialog.querySelector('button').addEventListener('click', function () { bookingDialog.close(); });
      bookingDialog.querySelector('.booking-dialog-focus-guard').addEventListener('focus', function () {
        bookingDialog.querySelector('button').focus();
      });
      bookingDialog.addEventListener('click', function (event) { if (event.target === bookingDialog) bookingDialog.close(); });
      bookingDialog.addEventListener('keydown', function (event) {
        if (event.key !== 'Tab') return;
        var stops = [bookingDialog.querySelector('button'), bookingDialog.querySelector('iframe')]
          .filter(function (element) { return element && !element.disabled; });
        if (!stops.length) return;
        var first = stops[0];
        var last = stops[stops.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      });
      bookingDialog.addEventListener('close', function () {
        document.documentElement.classList.remove('booking-open');
        if (bookingDialogTrigger && bookingDialogTrigger.isConnected) bookingDialogTrigger.focus();
        bookingDialogTrigger = null;
      });
      return bookingDialog;
    };

    bookingTriggers.forEach(function (trigger) {
      trigger.addEventListener('click', function (event) {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
            event.shiftKey || event.altKey || (trigger.target && trigger.target !== '_self') ||
            trigger.hasAttribute('download')) return;
        var source = new URL(trigger.href, window.location.href);
        if (source.origin !== window.location.origin) return;
        var dialog = ensureBookingDialog();
        if (typeof dialog.showModal !== 'function') return;
        source.searchParams.set('embed', '1');
        source.searchParams.set('frame', '2');
        var frame = dialog.querySelector('iframe');
        try { dialog.showModal(); } catch (error) { return; }
        event.preventDefault();
        bookingDialogTrigger = trigger;
        if (frame.src !== source.href) frame.src = source.href;
        document.documentElement.classList.add('booking-open');
      });
    });
  }

  /* ------------------------------------------------------------- step rail -- */
  /* The reference drives its step cards with arrow buttons. Here the rail is a
     real scroll container, so it works by drag and swipe with the buttons
     blocked, and the buttons just nudge it. Disabled state is derived from
     actual scroll position rather than a counter, so it cannot drift. */
  document.querySelectorAll('[data-rail]').forEach(function (rail) {
    var prev = document.querySelector('[data-rail-prev="' + rail.id + '"]');
    var next = document.querySelector('[data-rail-next="' + rail.id + '"]');
    if (!prev || !next) return;

    var sync = function () {
      var max = rail.scrollWidth - rail.clientWidth;
      prev.disabled = rail.scrollLeft < 8;
      next.disabled = rail.scrollLeft > max - 8;
    };
    var step = function (dir) {
      var cards = rail.querySelectorAll('.step');
      var by = cards.length > 1 ? Math.abs(cards[1].getBoundingClientRect().left -
        cards[0].getBoundingClientRect().left) : rail.clientWidth * 0.8;
      rail.scrollBy({ left: dir * (by || rail.clientWidth * 0.8),
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };

    prev.addEventListener('click', function () { step(-1); });
    next.addEventListener('click', function () { step(1); });
    rail.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    sync();
  });

  /* ------------------------------------------------------------ sticky nav -- */
  /* A sentinel rather than a scroll listener: the browser reports the state
     change itself, so there is no work on every scroll frame. */
  var shell = document.querySelector('.nav-shell');
  if (shell && 'IntersectionObserver' in window) {
    var sentinel = document.createElement('div');
    sentinel.setAttribute('aria-hidden', 'true');
    sentinel.style.cssText = 'position:absolute;top:0;height:1px;width:1px';
    document.body.insertBefore(sentinel, document.body.firstChild);
    new IntersectionObserver(function (e) {
      shell.setAttribute('data-stuck', e[0].isIntersecting ? 'false' : 'true');
    }).observe(sentinel);
  }

  /* -------------------------------------------------------- counting stats -- */
  /* Counts the figure up once, when it first comes into view.
     Reduced motion is honoured HERE as well as in CSS: an animated number is
     motion regardless of how it is drawn, and CSS cannot suppress a value that
     JavaScript is rewriting. Anyone with motion turned down simply gets the
     final number immediately. */
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var counters = document.querySelectorAll('[data-count]');

  if (counters.length && 'IntersectionObserver' in window && !calm.matches) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        cio.unobserve(el);
        var target = parseFloat(el.getAttribute('data-count'));
        var suffix = el.getAttribute('data-suffix') || '';
        var t0 = null;
        var tick = function (now) {
          if (t0 === null) t0 = now;
          var k = Math.min((now - t0) / 900, 1);
          /* ease-out: fast then settling, which reads as a measurement coming
             to rest rather than a slot machine stopping. */
          var eased = 1 - Math.pow(1 - k, 3);
          el.textContent = Math.round(target * eased) + suffix;
          if (k < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }, { threshold: 0 });
    counters.forEach(function (el) { cio.observe(el); });
  }

  /* ------------------------------------------------------ density tile fade -- */
  var tiles = document.querySelectorAll('.ptile');
  if (tiles.length && 'IntersectionObserver' in window) {
    var tio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        tio.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -40px 0px', threshold: 0 });
    tiles.forEach(function (el) { tio.observe(el); });
  } else {
    tiles.forEach(function (el) { el.classList.add('in'); });
  }

  /* --------------------------------------------------------- scroll reveal -- */
  /* Reduced motion is handled entirely in CSS (targets forced back to opacity
     1). Bailing out here as well would be wrong: without the observer the
     elements keep whatever the stylesheet gave them, and any future change to
     that rule would silently blank the page. */
  var targets = document.querySelectorAll('.reveal');

  if (!('IntersectionObserver' in window)) {
    for (var i = 0; i < targets.length; i++) targets[i].classList.add('in');
    document.documentElement.classList.add('site-ready');
    return;
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in');
      io.unobserve(entry.target);        /* one-shot: never re-hide on scroll up */
    });
    /* threshold 0, not a fraction. `threshold` is a proportion of the ELEMENT's
       own area, not the viewport, so a percentage punishes tall elements — a
       1200px card would need ~100px on screen before firing and could sit at
       opacity 0 while plainly visible. Any pixel entering triggers instead, and
       a fixed-pixel rootMargin keeps the trigger independent of viewport height. */
  }, { rootMargin: '0px 0px -60px 0px', threshold: 0 });

  targets.forEach(function (el) { io.observe(el); });
  document.documentElement.classList.add('site-ready');
})();
