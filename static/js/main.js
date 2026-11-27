// ======================================================
// Sidebar AJAX Navigation (SPA-lite)
// ======================================================
(function () {
  'use strict';

  // Mobile sidebar toggle
  var toggle = document.getElementById('sidebarToggle');
  var sidebar = document.querySelector('.sidebar');
  if (toggle && sidebar) {
    toggle.addEventListener('click', function () {
      sidebar.classList.toggle('show');
    });
    document.addEventListener('click', function (e) {
      if (sidebar.classList.contains('show') &&
          !sidebar.contains(e.target) && e.target !== toggle) {
        sidebar.classList.remove('show');
      }
    });
  }

  // ── AJAX navigation ──────────────────────────────────
  var mainEl = document.querySelector('main.content-body');
  if (!mainEl) return; // not authenticated layout

  var parser = new DOMParser();
  var isLoading = false;

  function setActive(url) {
    var path = url.replace(location.origin, '').split('?')[0];
    document.querySelectorAll('.sidebar a').forEach(function (a) {
      var aPath = a.getAttribute('href') || '';
      a.classList.toggle('active', aPath === path || (aPath !== '/' && path.startsWith(aPath)));
    });
  }

  function showSpinner() {
    var el = document.getElementById('ajax-spinner');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ajax-spinner';
      el.style.cssText = 'position:fixed;top:0;left:0;right:0;height:3px;background:linear-gradient(90deg,#198754,#0d6efd);z-index:9999;animation:ajaxbar 1s ease infinite alternate';
      document.head.insertAdjacentHTML('beforeend', '<style>@keyframes ajaxbar{from{opacity:.5}to{opacity:1}}</style>');
      document.body.appendChild(el);
    }
    el.style.display = 'block';
  }

  function hideSpinner() {
    var el = document.getElementById('ajax-spinner');
    if (el) el.style.display = 'none';
  }

  function navigate(url, pushState) {
    if (isLoading) return;
    isLoading = true;
    showSpinner();

    fetch(url, { headers: { 'X-Requested-With': 'XMLHttpRequest' } })
      .then(function (res) {
        // If redirected to login or external, follow normally
        if (res.redirected && res.url.includes('/login')) {
          location.href = res.url;
          return null;
        }
        return res.text();
      })
      .then(function (html) {
        if (!html) return;
        var doc = parser.parseFromString(html, 'text/html');

        // Extract new content
        var newMain = doc.querySelector('main.content-body');
        if (!newMain) {
          // Page doesn't use base layout (print page etc.) — navigate normally
          location.href = url;
          return;
        }

        // Replace content
        mainEl.innerHTML = newMain.innerHTML;

        // Replace title
        document.title = doc.title || document.title;

        // Update topbar active shift badge if present
        var newTopbar = doc.querySelector('.topbar');
        var curTopbar = document.querySelector('.topbar');
        if (newTopbar && curTopbar) {
          curTopbar.innerHTML = newTopbar.innerHTML;
          // Re-attach sidebar toggle
          var newToggle = curTopbar.querySelector('#sidebarToggle');
          if (newToggle && sidebar) {
            newToggle.addEventListener('click', function () {
              sidebar.classList.toggle('show');
            });
          }
        }

        // Push browser history
        if (pushState !== false) {
          history.pushState({ url: url }, '', url);
        }

        // Update active sidebar link
        setActive(url);

        // Re-run any inline scripts in new content
        mainEl.querySelectorAll('script').forEach(function (old) {
          var s = document.createElement('script');
          if (old.src) { s.src = old.src; } else { s.textContent = old.textContent; }
          old.parentNode.replaceChild(s, old);
        });

        // Scroll to top of content
        mainEl.scrollTo(0, 0);

        // Close mobile sidebar
        if (sidebar) sidebar.classList.remove('show');

        // Re-init Bootstrap components (modals, tooltips) if Bootstrap loaded
        if (window.bootstrap) {
          mainEl.querySelectorAll('[data-bs-toggle="tooltip"]').forEach(function (el) {
            new bootstrap.Tooltip(el);
          });
        }

        hideSpinner();
        isLoading = false;
      })
      .catch(function () {
        // On network error fall back to normal navigation
        location.href = url;
        hideSpinner();
        isLoading = false;
      });
  }

  // Intercept sidebar link clicks
  if (sidebar) {
    sidebar.addEventListener('click', function (e) {
      var a = e.target.closest('a[href]');
      if (!a) return;
      var href = a.getAttribute('href');
      // Skip external, anchor, javascript: links
      if (!href || href.startsWith('#') || href.startsWith('javascript') ||
          href.startsWith('http') || a.target === '_blank') return;
      // Skip print/export/download links
      if (href.includes('/export/') || href.includes('/print') ||
          href.includes('/download') || href.includes('report.') ||
          href.includes('.pdf') || href.includes('.xlsx') || href.includes('.zip')) return;
      e.preventDefault();
      navigate(href);
    });
  }

  // Handle browser back/forward
  window.addEventListener('popstate', function (e) {
    if (e.state && e.state.url) {
      navigate(e.state.url, false);
    } else {
      navigate(location.pathname + location.search, false);
    }
  });

  // Set initial history state
  history.replaceState({ url: location.pathname + location.search }, '', location.pathname + location.search);

  // Set initial active
  setActive(location.pathname);

})();