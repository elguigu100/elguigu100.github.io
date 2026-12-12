import { Network } from './network-engine.mjs?v=4';

const root = document.querySelector('[data-network-lab]');
if (root) {
  const get = selector => root.querySelector(selector);
  const board = get('[data-net-board]');
  const nodes = get('[data-net-nodes]');
  const cables = get('[data-net-cables]');
  const context = cables.getContext('2d');
  const output = get('[data-net-output]');
  const input = get('[data-net-input]');
  const connectButton = get('[data-net-connect]');
  let network, selected, connecting = false, start = null, animation = null, frame = null;
  const nodeElements = new Map();

  function message(text) { get('[data-net-message]').textContent = text; }
  function current() { return network.device(selected); }
  function prompt(device) { return device.type === 'pc' ? device.name + '>' : device.name + device.mode; }
  function log(device, text) {
    device.log.push(text);
    if (device.log.length > 80) device.log.shift();
    output.textContent = device.log.join('\n');
    output.scrollTop = output.scrollHeight;
  }

  function draw(now = performance.now()) {
    cancelAnimationFrame(frame);
    const box = board.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(box.width * ratio);
    const height = Math.round(box.height * ratio);
    // Resizing clears the canvas and resets its context; only do it when needed.
    if (cables.width !== width) cables.width = width;
    if (cables.height !== height) cables.height = height;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, cables.width, cables.height);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.lineWidth = 2;
    const colors = getComputedStyle(root);
    context.strokeStyle = colors.getPropertyValue('--green').trim();
    for (const link of network.links) {
      const a = network.device(link.a), b = network.device(link.b);
      context.beginPath();
      context.moveTo(a.x * box.width, a.y * box.height);
      context.lineTo(b.x * box.width, b.y * box.height);
      context.stroke();
    }
    if (animation) {
      const elapsed = (now - animation.time) / 650;
      const phase = Math.floor(elapsed), segment = phase % Math.max(1, animation.path.length - 1);
      const returning = phase >= animation.path.length - 1;
      const path = returning ? [...animation.path].reverse() : animation.path;
      const a = network.device(path[segment]), b = network.device(path[segment + 1]);
      if (a && b && elapsed < (path.length - 1) * 2) {
        const progress = elapsed % 1;
        context.fillStyle = animation.arp && !returning ? '#f6c76d' : '#77badd';
        context.beginPath();
        context.arc((a.x + (b.x - a.x) * progress) * box.width, (a.y + (b.y - a.y) * progress) * box.height, 5, 0, Math.PI * 2);
        context.fill();
        frame = requestAnimationFrame(draw);
      } else animation = null;
    }
  }

  function stopAnimation() {
    cancelAnimationFrame(frame);
    animation = null;
  }

  function loadSettings() {
    const device = current();
    if (!device) return;
    const settings = network.settings(device);
    get('#net-ip').value = settings.ip;
    get('#net-mask').value = settings.mask;
    get('#net-gateway').value = device.gateway;
    get('[data-net-up]').checked = settings.up;
    get('[data-net-device-info]').textContent = (device.type === 'router' ? 'Router · ' + device.interface + ' · ' : device.type === 'pc' ? 'PC · ' : 'Switch · ') + settings.mac;
  }

  function renderInspector() {
    const device = current();
    get('[data-net-selected]').textContent = device ? device.name : 'Seleccioná un equipo';
    get('[data-net-device-info]').textContent = device ? (device.type === 'pc' ? 'PC · ' : 'Switch · ') + device.mac : '';
    get('[data-net-config]').hidden = !device;
    get('[data-net-remove]').hidden = !device;
    get('[data-net-interface-field]').hidden = device?.type !== 'router';
    get('[data-net-gateway-field]').hidden = device?.type === 'router';
    get('[data-net-up-field]').hidden = !device || device.type === 'pc';
    const interfaces = get('[data-net-interface]');
    interfaces.replaceChildren();
    if (device?.type === 'router') {
      for (const item of device.interfaces) {
        const option = document.createElement('option');
        option.value = item.port;
        option.textContent = item.port + ' · ' + (item.ip || 'Sin IP');
        interfaces.append(option);
      }
      interfaces.value = device.interface;
    }
    loadSettings();
    get('[data-net-prompt]').textContent = device ? prompt(device) : 'Equipo';
    input.disabled = !device;
    output.textContent = device ? device.log.join('\n') : '';
    for (const [id, element] of nodeElements) element.setAttribute('aria-pressed', String(id === selected));
  }

  function select(id) {
    selected = id;
    renderInspector();
    if (!connecting) return;
    if (start === null) {
      start = id;
      message('Elegí el otro equipo para conectar el cable.');
      return;
    }
    try {
      const link = network.connect(start, id);
      stopAnimation();
      message(network.device(link.a).name + ' ' + link.ap + ' conectado a ' + network.device(link.b).name + ' ' + link.bp + '.');
      renderLinks();
    } catch (error) { message(error.message); }
    start = null;
  }

  function move(device, x, y) {
    device.x = Math.max(.12, Math.min(.88, x));
    device.y = Math.max(.17, Math.min(.83, y));
    const element = nodeElements.get(device.id);
    element.style.left = device.x * 100 + '%';
    element.style.top = device.y * 100 + '%';
    draw();
  }

  function addNode(device) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'net-node';
    element.dataset.device = String(device.id);
    element.setAttribute('aria-label', device.name + ', ' + (device.type === 'pc' ? 'PC' : device.type === 'router' ? 'router' : 'switch'));
    element.setAttribute('aria-pressed', 'false');
    const icon = document.createElement('span');
    icon.className = 'net-icon ' + device.type;
    icon.setAttribute('aria-hidden', 'true');
    const name = document.createElement('span');
    name.textContent = device.name;
    const address = document.createElement('small');
    address.textContent = device.ip || 'Sin IP';
    element.append(icon, name, address);
    nodes.append(element);
    nodeElements.set(device.id, element);
    let drag = null, dragged = false;
    element.addEventListener('pointerdown', event => {
      if (event.button !== 0 || connecting) return;
      const box = board.getBoundingClientRect();
      drag = { px: event.clientX, py: event.clientY, x: device.x, y: device.y, width: box.width, height: box.height };
      dragged = false;
      element.setPointerCapture(event.pointerId);
    });
    element.addEventListener('pointermove', event => {
      if (!drag) return;
      const dx = event.clientX - drag.px, dy = event.clientY - drag.py;
      if (Math.abs(dx) + Math.abs(dy) > 5) dragged = true;
      if (dragged) move(device, drag.x + dx / drag.width, drag.y + dy / drag.height);
    });
    element.addEventListener('pointerup', () => { drag = null; });
    element.addEventListener('pointercancel', () => { drag = null; dragged = false; });
    element.addEventListener('click', () => { if (!dragged) select(device.id); dragged = false; });
    element.addEventListener('keydown', event => {
      const directions = { ArrowLeft: [-.03, 0], ArrowRight: [.03, 0], ArrowUp: [0, -.04], ArrowDown: [0, .04] };
      const direction = directions[event.key];
      if (!direction) return;
      event.preventDefault();
      move(device, device.x + direction[0], device.y + direction[1]);
    });
    move(device, device.x, device.y);
  }

  function refreshLabels() {
    for (const device of network.devices) {
      const element = nodeElements.get(device.id);
      element.children[1].textContent = device.name;
      element.children[2].textContent = device.type === 'router' ? device.interfaces.filter(item => item.ip).length + '/2 IP' : device.ip || 'Sin IP';
      element.setAttribute('aria-label', device.name + ', ' + (device.type === 'pc' ? 'PC' : device.type === 'router' ? 'router' : 'switch'));
    }
  }

  function renderLinks() {
    const list = get('[data-net-links]');
    list.replaceChildren();
    if (!network.links.length) {
      const item = document.createElement('li');
      item.textContent = 'Todavía no hay cables.';
      list.append(item);
    }
    for (const link of network.links) {
      const item = document.createElement('li');
      const label = network.device(link.a).name + ' ' + link.ap + ' — ' + network.device(link.b).name + ' ' + link.bp;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Quitar cable';
      button.setAttribute('aria-label', 'Quitar cable ' + label);
      button.addEventListener('click', () => {
        network.disconnect(link.id);
        stopAnimation();
        renderLinks();
        message('Cable quitado. Probá de nuevo el ping.');
      });
      item.append(document.createTextNode(label + ' '), button);
      list.append(item);
    }
    draw();
  }

  function reset() {
    stopAnimation();
    network = new Network();
    selected = null; connecting = false; start = null;
    connectButton.setAttribute('aria-pressed', 'false');
    nodes.replaceChildren();
    nodeElements.clear();
    for (const [type, x, y] of [['pc', .2, .45], ['switch', .5, .45], ['pc', .8, .45]]) addNode(network.add(type, x, y));
    renderInspector();
    renderLinks();
    message('Conectá las dos PCs al switch y asignales direcciones de la misma subred.');
  }

  connectButton.addEventListener('click', () => {
    connecting = !connecting; start = null;
    connectButton.setAttribute('aria-pressed', String(connecting));
    message(connecting ? 'Elegí el primer equipo y después el segundo. Se usará el primer puerto libre.' : 'Seleccioná un equipo para configurar su IP o abrir su consola.');
  });
  root.querySelectorAll('[data-net-add]').forEach(button => button.addEventListener('click', () => {
    if (network.devices.length >= 8) { message('El tablero admite hasta ocho equipos. Quitá uno para agregar otro.'); return; }
    const device = network.add(button.dataset.netAdd, .2 + Math.random() * .6, .2 + Math.random() * .6);
    addNode(device);
    selected = device.id;
    renderInspector();
    message(device.name + ' agregado. Podés moverlo y conectarlo.');
  }));
  get('[data-net-remove]').addEventListener('click', () => {
    if (!current()) return;
    network.remove(selected);
    nodeElements.get(selected).remove();
    nodeElements.delete(selected);
    selected = null; start = null;
    stopAnimation();
    renderInspector(); renderLinks();
    message('Equipo y cables asociados eliminados.');
  });
  get('[data-net-interface]').addEventListener('change', () => {
    const device = current();
    if (device?.type !== 'router') return;
    device.interface = get('[data-net-interface]').value;
    loadSettings();
  });
  get('[data-net-config]').addEventListener('submit', event => {
    event.preventDefault();
    const device = current();
    if (!device) return;
    try {
      network.configure(device, get('#net-ip').value.trim(), get('#net-mask').value.trim(), device.type === 'router' ? '' : get('#net-gateway').value.trim());
      if (device.type !== 'pc') { network.settings(device).up = get('[data-net-up]').checked; network.clearTables(); }
      stopAnimation(); refreshLabels(); renderInspector();
      message('IP aplicada a ' + device.name + '. ' + (device.type === 'switch' && !device.up ? 'Habilitá VLAN 1 con no shutdown desde la consola.' : 'Podés comprobar la conectividad.'));
    } catch (error) { message(error.message); }
  });
  get('[data-net-command]').addEventListener('submit', event => {
    event.preventDefault();
    const device = current(), line = input.value.trim();
    if (!device || (!line && !device.saving)) return;
    if (line.toLowerCase() === 'clear') { device.log = []; output.textContent = ''; input.value = ''; return; }
    log(device, prompt(device) + ' ' + line);
    try {
      const result = network.command(device, line);
      log(device, result.text);
      if (result.path?.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        stopAnimation();
        animation = { path: result.path, arp: result.arp, time: performance.now() };
        frame = requestAnimationFrame(draw);
      }
      message(result.path ? 'Prueba completada. Consultá las tablas ARP y MAC.' : 'Comando procesado en ' + device.name + '.');
    } catch (error) { log(device, error.message); message(error.message); }
    input.value = '';
    refreshLabels();
    loadSettings();
    if (device.type === 'router') get('[data-net-interface]').value = device.interface;
    get('[data-net-prompt]').textContent = prompt(device);
    renderLinks();
    input.focus();
  });
  get('[data-net-clear]').addEventListener('click', () => { if (current()) current().log = []; output.textContent = ''; });
  get('[data-net-reset]').addEventListener('click', reset);
  new ResizeObserver(() => draw()).observe(board);
  new MutationObserver(() => draw()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  reset();
}
