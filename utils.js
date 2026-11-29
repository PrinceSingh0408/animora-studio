/* Small helper functions used everywhere. */
(function () {
  const A = window.Animora;

  function uid(prefix) {
    const bytes = new Uint8Array(8);
    if (window.crypto && crypto.getRandomValues) {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < 8; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return (prefix || 'id') + '_' + hex;
  }

  function now() { return new Date().toISOString(); }

  // Turns text into safe HTML text (stops broken layouts and script injection).
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function isValidIso(s) {
    return typeof s === 'string' && s.length < 40 && !isNaN(Date.parse(s));
  }

  function fmtDate(iso) {
    if (!isValidIso(iso)) return '-';
    return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function fmtDateTime(iso) {
    if (!isValidIso(iso)) return '-';
    return new Date(iso).toLocaleString('en-IN', {
      day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit'
    });
  }

  function timeAgo(iso) {
    if (!isValidIso(iso)) return '';
    const sec = Math.round((Date.now() - Date.parse(iso)) / 1000);
    if (sec < 45) return 'just now';
    const min = Math.round(sec / 60);
    if (min < 60) return min + ' min ago';
    const hr = Math.round(min / 60);
    if (hr < 24) return hr + ' h ago';
    const day = Math.round(hr / 24);
    if (day < 30) return day + ' d ago';
    return fmtDate(iso);
  }

  function fmtBytes(n) {
    if (!isFinite(n) || n < 0) return '-';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1024 / 1024).toFixed(1) + ' MB';
  }

  function debounce(fn, ms) {
    let t;
    return function () {
      const args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, ms);
    };
  }

  function slug(text) {
    return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'project';
  }

  function stamp() {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
  }

  A.util = { uid, now, esc, isValidIso, fmtDate, fmtDateTime, timeAgo, fmtBytes, debounce, slug, stamp };
})();
