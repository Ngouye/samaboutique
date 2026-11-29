// Vitrine ouverte directement (lien partagé sur WhatsApp, QR code…) : la boutique et ses produits sont
// demandés dès l'ouverture de la page, pendant que le reste du site se télécharge.
// src/utils/shopCache.js reprend la réponse. Script minuscule, sans dépendance, chargé en « async ».
(function () {
  var match = window.location.pathname.match(/^\/boutique\/([^/?#]+)/);
  if (!match || !window.fetch) return;
  var meta = function (name) { var el = document.querySelector('meta[name="' + name + '"]'); return el ? el.getAttribute('content') : ''; };
  var url = meta('sb-url');
  var key = meta('sb-key');
  if (!url || !key || url.indexOf('%') === 0) return;
  try {
    var name = decodeURIComponent(match[1]).trim();
    var columns = 'id,shop_name,phone_number,email,address,logo_url,banner_url,description,theme_color,layout_style,social_links,delivery_zones,products(*)';
    window.__vitrine = {
      name: name.toLowerCase(),
      request: fetch(url + '/rest/v1/merchants?select=' + encodeURIComponent(columns) + '&shop_name=ilike.' + encodeURIComponent(name), {
        headers: { apikey: key, Authorization: 'Bearer ' + key, Accept: 'application/vnd.pgrst.object+json' },
      }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
    };
  } catch { /* adresse mal formée : la vitrine fera sa demande habituelle */ }
})();
