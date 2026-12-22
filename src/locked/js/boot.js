/* ---------- Offline: service worker on the hosted site (not inside previews, which do not allow it) ---------- */
(function () { try { if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1') && window.self === window.top && !/^(id-preview|preview)(-[a-z0-9]+)?--/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(function () {}); } catch {} })();
/* ---------- Boot ---------- */
renderNav();
netState();
route();
})();
</script>
</body>
</html>
