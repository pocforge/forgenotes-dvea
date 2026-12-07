/* ForgeMetrics analytics v3.2 (third-party, loaded over plain HTTP) */
(function () {
  window.forgeMetrics = {
    track: function (event) {
      (window.__fmQueue = window.__fmQueue || []).push({ event: event, at: Date.now() });
    },
  };
  window.forgeMetrics.track('app_open');
})();
