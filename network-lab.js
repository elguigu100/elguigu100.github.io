import { Network } from './network-engine.mjs?v=5';

let loadScenario;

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

  function reset(scenario = 0) {
    stopAnimation();
    network = new Network();
    selected = null; connecting = false; start = null;
    connectButton.setAttribute('aria-pressed', 'false');
    nodes.replaceChildren();
    nodeElements.clear();
    const twoNetworks = scenario === 2 || scenario === 3 || scenario === 5;
    const layout = twoNetworks ? [['pc', .11, .28], ['switch', .31, .28], ['pc', .89, .72], ['router', .50, .50], ['switch', .69, .72]] : [['pc', .2, .45], ['switch', .5, .45], ['pc', .8, .45]];
    const equipment = layout.map(([type,x,y]) => network.add(type,x,y));
    const [pc1, sw2, pc3, router, sw5] = equipment;
    const mask = '255.255.255.0';
    if (scenario === 1 || scenario === 4) {
      network.connect(pc1.id,sw2.id); network.connect(sw2.id,pc3.id);
      network.configure(pc1,'192.168.10.10',mask,''); network.configure(pc3,'192.168.10.20',mask,'');
    }
    if (scenario === 3 || scenario === 5) {
      network.connect(pc1.id,sw2.id); network.connect(sw2.id,router.id); network.connect(router.id,sw5.id); network.connect(sw5.id,pc3.id);
      network.configure(pc1,'192.168.10.10',mask,scenario === 5 ? '192.168.10.1' : ''); network.configure(pc3,'192.168.20.20',mask,'192.168.20.1');
      if (scenario === 3) {
        network.configure(router,'192.168.10.1',mask,''); network.settings(router).up = true;
        router.interface = 'G0/1'; network.configure(router,'192.168.20.1',mask,''); network.settings(router).up = true; router.interface = 'G0/0';
      }
    }
    equipment.forEach(addNode); refreshLabels();
    renderInspector();
    renderLinks();
    message('Seguí los pasos de la práctica o experimentá en el tablero.');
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
    get('[data-net-prompt]').textContent = prompt(device);
    renderLinks();
    input.focus();
  });
  get('[data-net-clear]').addEventListener('click', () => { if (current()) current().log = []; output.textContent = ''; });
  loadScenario = reset; get('[data-net-reset]').addEventListener('click', () => reset(typeof lessonIndex === 'number' ? lessonIndex : 0));
  new ResizeObserver(() => draw()).observe(board);
  new MutationObserver(() => draw()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  reset();
}

const lessons = [
  { title: 'Red LAN', difficulty: 'Inicial', skill: 'Ethernet · IPv4', steps: [
    ['Prepará el tablero', 'Ya tenés PC1, SW2 y PC3. Arrastrá los equipos para ubicarlos en línea.', '', '', 'Dos computadoras y un switch, todavía sin cables.'],
    ['Conectá los equipos', 'Activá Conectar equipos. Seleccioná PC1 y SW2. Después seleccioná SW2 y PC3. Desactivá Conectar equipos.', '', '', 'Dos enlaces verdes. El switch queda en el medio.'],
    ['Asigná las direcciones', 'Seleccioná cada PC, ingresá su IP y máscara en el panel y pulsá Aplicar configuración. Dejá el gateway vacío.', 'Panel de configuración', 'PC1: 192.168.10.10\nPC3: 192.168.10.20\nMáscara: 255.255.255.0', 'Las dos PCs pertenecen a la red 192.168.10.0/24.'],
    ['Verificá la configuración', 'Seleccioná PC1 y ejecutá el comando en su consola. Repetilo en PC3.', 'Consola de cada PC', 'ipconfig', 'Cada equipo muestra su IP y máscara.'],
    ['Probá la comunicación', 'Seleccioná PC1, escribí el comando y pulsá Ejecutar.', 'Consola PC1', 'ping 192.168.10.20', 'Respuesta ICMP. Las dos PCs pueden comunicarse.'] ] },
  { title: 'ARP y MAC', difficulty: 'Inicial', skill: 'ARP · Switching', steps: [
    ['Observá la red', 'El tablero comienza conectado y configurado con las IP del nivel anterior. Seleccioná PC1.', 'Consola PC1', 'arp -d', 'La caché ARP queda vacía.'],
    ['Consultá la caché', 'Ejecutá el siguiente comando antes de generar tráfico.', 'Consola PC1', 'arp -a', 'Todavía no hay asociaciones IP–MAC.'],
    ['Generá tráfico', 'Enviá un ping de PC1 a PC3 y observá la animación.', 'Consola PC1', 'ping 192.168.10.20', 'ARP descubre la MAC de destino antes de la respuesta ICMP.'],
    ['Compará la caché', 'Repetí la consulta ARP desde PC1.', 'Consola PC1', 'arp -a', 'Aparece la IPv4 de PC3 asociada a su MAC virtual.'],
    ['Consultá la tabla del switch', 'Seleccioná SW2 y ejecutá cada comando por separado.', 'Consola SW2', 'enable\nshow mac address-table', 'El switch relaciona las MAC aprendidas con sus puertos.'] ] },
  { title: 'Dos subredes', difficulty: 'Intermedio', skill: 'Routing · Gateway', steps: [
    ['Armá la topología', 'El tablero tiene dos PCs, dos switches y un router. Conectá en este orden: PC1–SW2, SW2–R4, R4–SW5, SW5–PC3. Desactivá Conectar equipos.', '', '', 'El primer enlace del router usa G0/0 y el segundo G0/1.'],
    ['Configurá las interfaces', 'Seleccioná R4. Elegí cada interfaz, ingresá su IP y máscara, marcá Interfaz habilitada y aplicá.', 'Panel del router', 'G0/0: 192.168.10.1\nG0/1: 192.168.20.1\nMáscara: 255.255.255.0', 'Ambas interfaces tienen una IP de redes distintas.'],
    ['Configurá las PCs', 'Seleccioná cada PC y aplicá los tres valores correspondientes.', 'Panel de las PCs', 'PC1: 192.168.10.10 / 255.255.255.0\nGateway: 192.168.10.1\nPC3: 192.168.20.20 / 255.255.255.0\nGateway: 192.168.20.1', 'Cada PC utiliza la interfaz del router dentro de su subred.'],
    ['Consultá las rutas', 'Seleccioná R4 y ejecutá los comandos de a uno.', 'Consola R4', 'enable\nshow ip route', 'Aparecen dos rutas directamente conectadas por G0/0 y G0/1.'],
    ['Probá el enrutamiento', 'Seleccioná PC1 y hacé ping a PC3.', 'Consola PC1', 'ping 192.168.20.20', 'Respuesta ICMP a través de ambos switches y del router.'] ] },
  { title: 'Diagnóstico', difficulty: 'Intermedio', skill: 'Troubleshooting · ICMP', steps: [
    ['Detectá el problema', 'La red ya está armada, pero una PC no alcanza la otra. Probá desde PC1.', 'Consola PC1', 'ping 192.168.20.20', 'El ping falla. Buscá la causa.'],
    ['Revisá el direccionamiento', 'Consultá los datos de PC1. Fijate si falta algún parámetro para llegar a otra red.', 'Consola PC1', 'ipconfig', 'El gateway predeterminado de PC1 está vacío.'],
    ['Corregí el gateway', 'En PC1 conservá la IP y máscara. Ingresá el gateway y aplicá. Volvé a ejecutar el ping.', 'Panel PC1 / consola PC1', 'Gateway: 192.168.10.1\nping 192.168.20.20', 'El router permite alcanzar la otra red.'],
    ['Provocá otra falla', 'En R4 seleccioná G0/1. Desmarcá Interfaz habilitada y aplicá. Consultá las interfaces desde su consola.', 'Consola R4', 'enable\nshow ip interface brief', 'G0/1 figura administratively down.'],
    ['Restaurá el servicio', 'En R4 habilitá G0/1 nuevamente. Luego probá desde PC1.', 'Consola PC1', 'ping 192.168.20.20', 'Vuelve la respuesta ICMP. Identificaste y corregiste dos fallas.'] ] },
  { title: 'Cisco IOS', difficulty: 'Intermedio', skill: 'CLI · VLAN 1 · Configuración', steps: [
    ['Entrá al modo privilegiado', 'La LAN está conectada. Seleccioná SW2 e ingresá el comando.', 'Consola SW2', 'enable', 'El indicador cambia de > a #.'],
    ['Configurá el nombre', 'Ejecutá cada línea por separado en el switch.', 'Consola SW2', 'configure terminal\nhostname MiSwitch', 'El indicador muestra MiSwitch(config)#.'],
    ['Asigná una IP de administración', 'Seleccioná la interfaz VLAN 1 desde IOS y habilitala.', 'Consola MiSwitch', 'interface vlan 1\nip address 192.168.10.2 255.255.255.0\nno shutdown\nend', 'El switch obtiene una IP de administración dentro de la LAN.'],
    ['Verificá tus cambios', 'Consultá el estado del switch y después probá su IP desde PC1.', 'Consola MiSwitch, luego PC1', 'show ip interface brief\nshow running-config\n\nPC1: ping 192.168.10.2', 'Vlan1 aparece up/up y PC1 recibe una respuesta.'],
    ['Guardá la configuración', 'Volvé a MiSwitch, ejecutá el primer comando y confirmá el destino con Enter. Después consultá la copia.', 'Consola MiSwitch', 'copy running-config startup-config\n[Enter]\nshow startup-config', 'En el simulador, la copia guardada contiene el nombre y la IP configurados.'] ] },
  { title: 'Router IOS', difficulty: 'Intermedio', skill: 'CLI · Routing', steps: [
    ['Inspeccioná el router', 'La topología ya está conectada y las PCs tienen IP y gateway. Seleccioná R4 y consultá las interfaces.', 'Consola R4', 'enable\nshow ip interface brief', 'G0/0 y G0/1 están deshabilitadas y sin IP.'],
    ['Configurá la primera red', 'Entrá al modo de configuración y asigná la dirección de la interfaz conectada a PC1. Ejecutá cada línea por separado.', 'Consola R4', 'configure terminal\ninterface g0/0\nip address 192.168.10.1 255.255.255.0\nno shutdown', 'La primera interfaz queda habilitada.'],
    ['Configurá la segunda red', 'Configurá G0/1 con la IP 192.168.20.1 y máscara /24. Reutilizá los comandos del paso anterior.', 'Consola R4 · Pista', 'exit\ninterface g0/1', 'G0/1 queda habilitada con la IP de gateway de PC3.'],
    ['Revisá el enrutamiento', 'Volvé al modo privilegiado y verificá las interfaces y la tabla de rutas.', 'Consola R4', 'end\nshow ip interface brief\nshow ip route', 'Dos interfaces up/up y dos redes directamente conectadas.'],
    ['Comprobá desde el router', 'Comprobá que el router pueda llegar a ambas PCs. Luego seleccioná PC1 y probá llegar a PC3.', 'Consola R4', 'ping 192.168.10.10\nping 192.168.20.20', 'Las dos pruebas responden. Como desafío final, comprobá la comunicación entre las PCs.'] ] }
];
let lessonIndex = 0, stepIndex = 0;
const done = lessons.map(() => new Set());
const byId = id => document.getElementById(id);
const levelList = byId('lesson-levels');
lessons.forEach((lesson, index) => {
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'lesson-level';
  const number = document.createElement('small'); number.textContent = 'Nivel ' + (index + 1);
  const title = document.createElement('strong'); title.textContent = lesson.title;
  const skill = document.createElement('span'); skill.textContent = lesson.skill;
  button.append(number,title,skill); levelList.append(button);
  button.addEventListener('click', () => {
    if (index === lessonIndex && !byId('lesson-guide').hidden) return;
    lessonIndex = index; stepIndex = 0; done[index].clear(); byId('lesson-guide').hidden = false;
    loadScenario(index); renderLesson();
  });
});
function renderLesson() {
  const lesson = lessons[lessonIndex], step = lesson.steps[stepIndex];
  [...levelList.children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === lessonIndex && !byId('lesson-guide').hidden)));
  byId('lesson-count').textContent = 'Paso ' + (stepIndex + 1) + ' de 5 · ' + done[lessonIndex].size + '/5 completados';
  byId('lesson-difficulty').textContent = lesson.difficulty;
  byId('lesson-track').replaceChildren(); byId('lesson-steps').replaceChildren();
  lesson.steps.forEach((item, i) => {
    const segment = document.createElement('span'); segment.className = done[lessonIndex].has(i) ? 'is-done' : i === stepIndex ? 'is-current' : ''; byId('lesson-track').append(segment);
    const button = document.createElement('button'); button.type = 'button'; button.textContent = (done[lessonIndex].has(i) ? '✓' : i + 1) + ' · ' + item[0]; button.setAttribute('aria-pressed', String(i === stepIndex));
    button.addEventListener('click', () => { stepIndex = i; renderLesson(); }); byId('lesson-steps').append(button);
  });
  byId('task-title').textContent = step[0]; byId('task-text').textContent = step[1]; byId('task-device').textContent = step[2]; byId('task-code').textContent = step[3]; byId('task-code-wrap').hidden = !step[3]; byId('task-result').textContent = step[4];
  byId('previous-step').disabled = stepIndex === 0;
  byId('next-step').textContent = done[lessonIndex].size === 5 ? 'Práctica completada ✓' : stepIndex === 4 ? 'Finalizar práctica ✓' : 'Paso completado →';
}
byId('previous-step').addEventListener('click', () => { if (stepIndex > 0) stepIndex--; renderLesson(); });
byId('next-step').addEventListener('click', () => { done[lessonIndex].add(stepIndex); if (stepIndex < 4) stepIndex++; renderLesson(); });
byId('free-mode').addEventListener('click', () => { byId('lesson-guide').hidden = true; [...levelList.children].forEach(button => button.setAttribute('aria-pressed','false')); });
renderLesson();
