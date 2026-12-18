(() => {
  const frame = document.querySelector('#java-lab-frame');
  if (!frame) return;

  function syncTheme() {
    const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
    frame.contentWindow?.postMessage({ type: 'java-lab:theme', theme }, '*');
  }

  window.addEventListener('message', event => {
    if (event.source !== frame.contentWindow || event.origin !== 'null') return;
    const data = event.data;
    if (data?.type !== 'java-lab:height' || !Number.isFinite(data.height)) return;
    frame.style.height = Math.max(420, Math.min(3200, Math.ceil(data.height))) + 'px';
  });

  frame.addEventListener('load', syncTheme);
  new MutationObserver(syncTheme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme']
  });
})();
