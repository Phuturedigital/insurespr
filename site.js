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

  /* Appointment preferences are generated on-device. Personal details never enter
     a URL, local storage, analytics or an API. Native sharing hands the draft to
     the phone; only non-identifying preferences can enter generic chat links. */
  var callback = document.querySelector('[data-callback-preferences]');
  if (callback) {
    var dateField = callback.querySelector('#callback-date');
    var timeField = callback.querySelector('#callback-time');
    var message = callback.querySelector('[data-callback-message]');
    var dateError = callback.querySelector('#callback-date-error');
    var first = callback.querySelector('#callback-first-name');
    var surname = callback.querySelector('#callback-last-name');
    var phone = callback.querySelector('#callback-phone');
    var payment = callback.querySelector('#callback-payment');
    var copyButton = callback.querySelector('[data-copy-request]');
    var feedback = callback.querySelector('[data-copy-feedback]');
    var fallback = callback.querySelector('[data-copy-fallback]');
    var fallbackText = callback.querySelector('#callback-copy-text');
    var calendarGrid = callback.querySelector('[data-calendar-grid]');
    var calendarMonth = callback.querySelector('[data-calendar-month]');
    var prev = callback.querySelector('[data-calendar-prev]');
    var next = callback.querySelector('[data-calendar-next]');
    var selectedDate = callback.querySelector('[data-selected-date]');
    var timeButtons = Array.prototype.slice.call(callback.querySelectorAll('[data-time]'));
    var linksForCallback = Array.prototype.slice.call(document.querySelectorAll('[data-callback-whatsapp]'));
    var chat = 'https://wa.me/27834507861';
    var times = {flexible:'Flexible / please call', morning:'Morning (08:00-12:00)', afternoon:'Afternoon (12:00-17:00)'};
    for (var hour=8; hour<=16; hour++) { var value=String(hour).padStart(2,'0')+':00'; times[value]=value; }
    function clinicToday() {
      var parts = new Intl.DateTimeFormat('en-GB', {timeZone:'Africa/Johannesburg',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
      function pick(type) { return parts.find(function (part) {return part.type===type;}).value; }
      return pick('year')+'-'+pick('month')+'-'+pick('day');
    }
    function iso(day) { return day.toISOString().slice(0,10); }
    function dateObject(day) {return new Date(day+'T12:00:00Z');}
    function eligibleDay(day) {var d=dateObject(day);return !isNaN(d.getTime()) && d.getUTCDay()!==0 && d.getUTCDay()!==6 && day>=clinicToday();}
    function readableDay(day) {return new Intl.DateTimeFormat('en-ZA',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(dateObject(day));}
    var showing=dateObject(clinicToday()); showing.setUTCDate(1);
    function renderCalendar(focusDay) {
      var year=showing.getUTCFullYear(), month=showing.getUTCMonth();
      calendarMonth.textContent=new Intl.DateTimeFormat('en-ZA',{timeZone:'UTC',month:'long',year:'numeric'}).format(showing);
      while(calendarGrid.firstChild) calendarGrid.removeChild(calendarGrid.firstChild);
      var offset=(new Date(Date.UTC(year,month,1,12)).getUTCDay()+6)%7;
      for(var i=0;i<offset;i++){var empty=document.createElement('span');empty.setAttribute('aria-hidden','true');calendarGrid.appendChild(empty);}
      var days=new Date(Date.UTC(year,month+1,0,12)).getUTCDate();
      for(var d=1;d<=days;d++){
        var day=iso(new Date(Date.UTC(year,month,d,12)));
        var btn=document.createElement('button');btn.type='button';btn.textContent=String(d);btn.dataset.day=day;
        btn.setAttribute('aria-label',readableDay(day));btn.setAttribute('aria-pressed',String(dateField.value===day));
        btn.disabled=!eligibleDay(day);
        if(day===clinicToday())btn.classList.add('is-today');
        btn.addEventListener('click',function(){var value=this.dataset.day;dateField.value=value;validPreference();renderCalendar(value);});
        calendarGrid.appendChild(btn);
      }
      var current=dateObject(clinicToday());current.setUTCDate(1);
      prev.disabled=showing.getTime()<=current.getTime();
      if(focusDay){var target=calendarGrid.querySelector('[data-day="'+focusDay+'"]');if(target)target.focus();}
    }
    function syncTimeButtons(){timeButtons.forEach(function(btn){btn.setAttribute('aria-pressed',String(btn.dataset.time===timeField.value));});}
    function safeText(value){return String(value||'').replace(/[\r\n\t]+/g,' ').trim();}
    function requestedTime(){return Object.prototype.hasOwnProperty.call(times,timeField.value)?times[timeField.value]:times.flexible;}
    function personalDraft() {
      return ['Hello Motselisi, I would like to request an appointment at InsureSPR.',
        'First name: '+(safeText(first.value)||'Not provided'),
        'Surname: '+(safeText(surname.value)||'Not provided'),
        'Callback number: '+(safeText(phone.value)||'Please use my WhatsApp number'),
        'Preferred date: '+(dateField.value||'Flexible / please call'),
        'Preferred time: '+requestedTime(),
        'Payment preference: '+(['Self-pay','Medical aid','Not sure'].includes(payment.value)?payment.value:'Not sure'),
        'Please confirm whether this date and time are available. Thank you.'].join('\n');
    }
    function validPreference() {
      dateField.min=clinicToday();var day=dateField.value;
      var valid=dateField.validity.valid&&(!day||(/^\d{4}-\d{2}-\d{2}$/.test(day)&&eligibleDay(day)));
      dateField.setAttribute('aria-invalid',valid?'false':'true');
      dateError.textContent=valid?'':'Choose a future weekday, or keep your date flexible.';
      selectedDate.textContent=valid&&day?readableDay(day):'No date selected — flexible';
      var generic='Hello InsureSPR, please call me back to discuss an appointment. Preferred date: '+(day||'Flexible / please call')+'. Preferred time: '+requestedTime()+'. I understand this is a request, not a confirmed appointment.';
      message.textContent=valid?personalDraft():'Correct the preferred date to prepare your WhatsApp request.';
      // The generic link contains only non-identifying date/time preferences.
      linksForCallback.forEach(function(link){if(valid){link.href=chat+'?text='+encodeURIComponent(generic);link.removeAttribute('aria-disabled');}else{link.removeAttribute('href');link.setAttribute('aria-disabled','true');}});
      syncTimeButtons();return valid;
    }
    function focusDate(){var details=callback.querySelector('.request-native-date');if(details)details.open=true;dateField.focus();dateField.reportValidity();}
    function validateContact(){
      var fields=[[first,'Enter your first name.'],[surname,'Enter your surname.'],[phone,'Enter a callback number.']];
      fields.forEach(function(item){item[0].setCustomValidity(safeText(item[0].value)?'':item[1]);});
      if(safeText(phone.value)&&!/^\+?[0-9 ()-]{7,25}$/.test(safeText(phone.value)))phone.setCustomValidity('Enter a valid callback number, for example 082 123 4567.');
      for(var i=0;i<fields.length;i++){var input=fields[i][0];if(!input.validity.valid){input.reportValidity();input.focus();return false;}}
      return true;
    }
    prev.addEventListener('click',function(){showing.setUTCMonth(showing.getUTCMonth()-1);renderCalendar();});
    next.addEventListener('click',function(){showing.setUTCMonth(showing.getUTCMonth()+1);renderCalendar();});
    dateField.addEventListener('input',function(){if(validPreference()&&dateField.value){showing=dateObject(dateField.value);showing.setUTCDate(1);renderCalendar();}});
    dateField.addEventListener('change',validPreference);
    timeButtons.forEach(function(button){button.addEventListener('click',function(){timeField.value=button.dataset.time;validPreference();});});
    timeField.addEventListener('change',validPreference);
    [first,surname,phone].forEach(function(field){field.addEventListener('input',function(){field.setCustomValidity('');validPreference();});});
    payment.addEventListener('change',validPreference);
    callback.querySelector('[data-callback-clear]').addEventListener('click',function(){dateField.value='';timeField.value='flexible';validPreference();renderCalendar();});
    linksForCallback.forEach(function(link){link.addEventListener('click',function(event){if(!validPreference()){event.preventDefault();focusDate();}});});
    copyButton.addEventListener('click',async function(){
      if(!validPreference()){focusDate();return;}
      if(!validateContact())return;
      var draft=personalDraft();
      if(typeof navigator.share==='function'&&(!navigator.canShare||navigator.canShare({text:draft}))) {
        try {
          await navigator.share({text:draft});
          feedback.textContent='Request shared. Choose InsureSPR (083 450 7861) in WhatsApp and send it when ready. Wait for the practice to confirm.';
          return;
        } catch(error) {
          if(error&&error.name==='AbortError'){feedback.textContent='Sharing cancelled. Your request is ready when you are.';return;}
        }
      }
      if(window.matchMedia('(max-width: 860px)').matches){
        feedback.textContent='This browser cannot share the complete request. WhatsApp will open with your preferred date and time only; the practice can ask for your details there.';
        var genericLink=linksForCallback.find(function(link){return link.hasAttribute('href');});
        if(genericLink)window.open(genericLink.href,'_blank','noopener,noreferrer');
        return;
      }
      fallbackText.value=draft;
      try {
        if(!navigator.clipboard || !navigator.clipboard.writeText)throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(draft);
        feedback.textContent='Request copied. Paste it in WhatsApp and send when ready.';
        fallback.hidden=false;
        window.open(chat,'_blank','noopener,noreferrer');
      }catch(error){
        feedback.textContent='Copy the request below, then open WhatsApp and paste it.';
        fallback.hidden=false;fallbackText.focus();fallbackText.select();
      }
    });
    function syncShareCopy(){
      var mobile=window.matchMedia('(max-width: 860px)').matches;
      if(typeof navigator.share==='function'){copyButton.querySelector('span').textContent='Send via WhatsApp';feedback.textContent='Select WhatsApp, then choose InsureSPR (083 450 7861). The practice will confirm your appointment.';}
      else if(mobile){copyButton.querySelector('span').textContent='Continue to WhatsApp';feedback.textContent='This browser supports direct chat with your preferred date and time. The practice will ask for your contact details in WhatsApp.';}
      else {copyButton.querySelector('span').textContent='Copy & open WhatsApp';feedback.textContent='Paste the copied request in WhatsApp and send it when ready. The practice will confirm the appointment.';}
    }
    window.matchMedia('(max-width: 860px)').addEventListener('change',syncShareCopy);
    callback.hidden=false;validPreference();renderCalendar();syncShareCopy();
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
      bookingDialog.innerHTML = '<div class="booking-dialog-bar"><strong>Request an appointment</strong><button type="button" aria-label="Close booking"><svg class="icon" aria-hidden="true" focusable="false"><use href="#i-close"></use></svg></button></div><iframe title="InsureSPR appointment contact options" loading="eager" allow="web-share; clipboard-write"></iframe><span class="booking-dialog-focus-guard" tabindex="0"></span>';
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

/* The desktop hero is illustrative, not essential content. It never animates for
   reduced-motion users, on small screens, or while the page is out of view. */
(function(){
  const art=document.querySelector('.guide-home-art'), controls=art?.querySelector('.hero-art-controls');
  if(!art||!controls)return;
  const image=art.querySelector('img'), buttons=[...controls.querySelectorAll('[data-art-index]')], play=controls.querySelector('.hero-art-play');
  const desktop=matchMedia('(min-width: 861px)'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const scenes=[
    ['care-guide-welcome-20270102b.webp','Illustration of a wheelchair user speaking with a clinician in an accessible consultation room.'],
    ['care-guide-foot-20270102.webp','Illustration of a patient and clinician discussing an injured foot.'],
    ['care-guide-osteoporosis-20270102.webp','Illustration of an older patient discussing bone health.'],
    ['care-guide-workplace-20270102.webp','Illustration of a worker and medical professional discussing an occupational assessment.']
  ];
  let current=0,paused=false,visible=true,timer=null,serial=0;
  function update(){play.textContent=paused?'Play':'Pause';play.setAttribute('aria-label',paused?'Play rotating illustrations':'Pause rotating illustrations');}
  function schedule(){clearInterval(timer);if(desktop.matches&&!reduced.matches&&!paused&&visible&&!document.hidden)timer=setInterval(()=>select((current+1)%scenes.length),6500);}
  async function select(i){const request=++serial;const loaded=new Image();loaded.src='assets/'+scenes[i][0];try{await loaded.decode();}catch{return;}if(request!==serial||(!desktop.matches&&i!==0))return;
    if(!reduced.matches&&desktop.matches){image.classList.add('is-changing');await new Promise(r=>setTimeout(r,180));}
    if(request!==serial){image.classList.remove('is-changing');return;}image.src=loaded.src;image.alt=scenes[i][1];current=i;buttons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));image.classList.remove('is-changing');
  }
  function sync(){controls.hidden=!desktop.matches;play.hidden=reduced.matches;if(!desktop.matches)select(0);schedule();}
  buttons.forEach((b,i)=>b.addEventListener('click',()=>{paused=true;update();select(i);schedule();}));
  play.addEventListener('click',()=>{paused=!paused;update();schedule();});
  desktop.addEventListener('change',sync);reduced.addEventListener('change',sync);document.addEventListener('visibilitychange',schedule);
  if('IntersectionObserver' in window)new IntersectionObserver(([e])=>{visible=e.isIntersecting;schedule();},{threshold:.2}).observe(art);
  sync();
})();
