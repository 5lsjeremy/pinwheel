// PINWHEEL_PNET_A2_TRANSPORT_V1
const endpoint = 'http://127.0.0.1:5188';
const badge = document.createElement('div');
badge.setAttribute('role', 'status');
badge.setAttribute('aria-live', 'polite');
badge.style.cssText = 'position:absolute;right:18px;top:72px;z-index:50;background:#20182ce8;color:#fff;padding:10px 14px;border:1px solid #a17fbd;border-radius:9px;font:12px system-ui;max-width:240px;box-shadow:0 8px 22px #0007';
badge.textContent = 'Runtime: checking...';
document.querySelector('#app')?.appendChild(badge);
async function checkTransport() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch(`${endpoint}/api/transport`, { signal: controller.signal, cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (data.contract !== 'pinwheel.transport.v1' || data.status !== 'ready') throw new Error('Unexpected contract');
    badge.textContent = 'â— .NET transport ready Â· simulation not connected';
    badge.style.borderColor = '#4bd8a0';
  } catch (error) {
    badge.textContent = 'â— .NET transport unavailable';
    badge.title = String(error);
    badge.style.borderColor = '#fa788a';
  } finally { clearTimeout(timer); }
}
checkTransport();