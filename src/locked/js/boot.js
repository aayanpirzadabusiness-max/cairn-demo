/* ---------- Offline: service worker on the hosted site, saved once the first screen has settled (not inside previews, which do not allow it) ---------- */
(function () { try { if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1') && window.self === window.top && !/^(id-preview|preview)(-[a-z0-9]+)?--/.test(location.hostname)) addEventListener('load', function () { setTimeout(function () { navigator.serviceWorker.register('sw.js').catch(function () {}); }, 2500); }); } catch {} })();
/* ---------- Boot ---------- */
renderNav();
netState();
route();
})();
</script>
</body>
</html>
