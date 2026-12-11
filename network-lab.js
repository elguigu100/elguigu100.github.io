(() => {
  const root = document.querySelector('[data-network-lab]');
  if (!root) return;

  const exercises = {
    switch: {
      title: 'Configurar la administración del switch',
      tasks: [
        ['enable', 'Entrá al modo privilegiado con enable.'],
        ['configure terminal', 'Abrí la configuración global con configure terminal.'],
        ['hostname SW1', 'Asigná el nombre SW1 con hostname SW1.'],
        ['interface vlan 1', 'Entrá a la interfaz virtual de administración con interface vlan 1.'],
        ['ip address 192.168.10.2 255.255.255.0', 'Asigná 192.168.10.2 con máscara 255.255.255.0.'],
        ['no shutdown', 'Habilitá la interfaz con no shutdown.'],
        ['end', 'Volvé al modo privilegiado con end.'],
        ['show ip interface brief', 'Comprobá dirección y estado con show ip interface brief.'],
        ['copy running-config startup-config', 'Guardá la configuración con copy running-config startup-config.']
      ]
    },
    arp: {
      title: 'Observar ARP desde PC-A',
      tasks: [
        ['arp -a', 'Consultá la caché inicial con arp -a.'],
        ['ping 192.168.10.20', 'Generá tráfico hacia PC-B con ping 192.168.10.20.'],
        ['arp -a', 'Volvé a consultar arp -a y observá la relación IP-MAC.'],
        ['arp -d', 'Limpiá la caché dinámica con arp -d en este PC simulado.'],
        ['arp -a', 'Verificá que la caché esté vacía con arp -a.'],
        ['ping 192.168.10.20', 'Repetí el ping para aprender nuevamente la MAC de PC-B.']
      ]
    }
  };
  const select = root.querySelector('[data-net-exercise]');
  const output = root.querySelector('[data-net-output]');
  const input = root.querySelector('[data-net-input]');
  const prompt = root.querySelector('[data-net-prompt]');
  const status = root.querySelector('[data-net-status]');
  const task = root.querySelector('[data-net-task]');
  let state;

  function write(text) {
    output.textContent += `${text}\n`;
    output.scrollTop = output.scrollHeight;
  }

  function update() {
    prompt.textContent = select.value === 'arp' ? 'C:\\>' : `${state.name}${state.mode}`;
    const exercise = exercises[select.value];
    task.textContent = state.step < exercise.tasks.length
      ? exercise.tasks[state.step][1]
      : 'Ejercicio completado. Podés seguir consultando o reiniciar la práctica.';
    status.textContent = `${exercise.title} · ${state.step} de ${exercise.tasks.length} objetivos completados.`;
  }

  function reset() {
    state = { step: 0, mode: '>', name: 'Switch', ip: false, up: false, arp: false, saved: false, saving: false };
    output.textContent = '';
    input.value = '';
    write(select.value === 'arp'
      ? 'PC-A simulado · 192.168.10.10/24 · PC-B conectado a la misma LAN.'
      : 'Switch 2960 simulado · PC-A y PC-B conectados a puertos activos de VLAN 1.');
    update();
  }

  function pc(command) {
    if (command === 'arp -a') return state.arp
      ? 'Internet Address     Physical Address      Type\n192.168.10.20        00d0.ba22.0020         dynamic'
      : 'Caché ARP vacía.';
    if (command === 'arp -d') { state.arp = false; return 'Entradas dinámicas eliminadas.'; }
    if (command === 'ipconfig') return 'IPv4: 192.168.10.10\nMáscara: 255.255.255.0\nGateway: sin configurar (prueba dentro de la misma subred).';
    if (command === 'ping 192.168.10.20') {
      const learned = state.arp;
      state.arp = true;
      return `${learned ? 'Entrada ARP reutilizada.' : 'ARP Request broadcast: ¿quién tiene 192.168.10.20?\nARP Reply de PC-B: 00d0.ba22.0020. Entrada guardada.'}\nRespuesta desde 192.168.10.20: bytes=32 TTL=128\nEn esta simulación el ping siempre responde si se usa la IP de PC-B.`;
    }
    return null;
  }

  function ios(command, original) {
    if (state.saving) {
      if (command !== '' && command !== 'startup-config') return null;
      state.saving = false;
      state.saved = true;
      return 'Building configuration...\n[OK]';
    }
    if (command === 'enable' && state.mode === '>') { state.mode = '#'; return 'Modo EXEC privilegiado.'; }
    if (command === 'disable' && state.mode === '#') { state.mode = '>'; return 'Modo EXEC usuario.'; }
    if (command === 'configure terminal' && state.mode === '#') { state.mode = '(config)#'; return 'Configuración global.'; }
    if (command === 'hostname sw1' && state.mode === '(config)#') { state.name = original.split(/\s+/)[1]; return 'Nombre del dispositivo actualizado.'; }
    if (command === 'interface vlan 1' && state.mode === '(config)#') { state.mode = '(config-if)#'; return 'Interfaz virtual VLAN 1 seleccionada.'; }
    if (command === 'ip address 192.168.10.2 255.255.255.0' && state.mode === '(config-if)#') { state.ip = true; return 'Dirección de administración asignada.'; }
    if (command === 'no shutdown' && state.mode === '(config-if)#') { state.up = true; return 'Vlan1 habilitada. Hay puertos activos de VLAN 1 en esta topología.'; }
    if (command === 'shutdown' && state.mode === '(config-if)#') { state.up = false; return 'Vlan1 deshabilitada administrativamente.'; }
    if (command === 'end' && state.mode.startsWith('(config')) { state.mode = '#'; return 'Modo EXEC privilegiado.'; }
    if (command === 'exit' && state.mode.startsWith('(config')) { state.mode = state.mode === '(config-if)#' ? '(config)#' : '#'; return 'Se salió del modo actual.'; }
    if (command === 'show ip interface brief' && ['>', '#'].includes(state.mode)) return `Interface  IP-Address       Status                    Protocol\nVlan1      ${state.ip ? '192.168.10.2' : 'unassigned'}       ${state.up ? 'up                        up' : 'administratively down     down'}`;
    if (command === 'show running-config' && state.mode === '#') return `hostname ${state.name}\ninterface Vlan1\n ${state.ip ? 'ip address 192.168.10.2 255.255.255.0' : 'no ip address'}\n ${state.up ? 'no shutdown' : 'shutdown'}`;
    if (command === 'show mac address-table' && ['>', '#'].includes(state.mode)) return 'Vlan  Mac Address       Type     Ports\n1     00d0.ba11.0010     DYNAMIC  Fa0/1\n1     00d0.ba22.0020     DYNAMIC  Fa0/2\nEntradas de ejemplo tras tráfico de ambos PCs.';
    if (command === 'copy running-config startup-config' && state.mode === '#') { state.saving = true; return 'Destination filename [startup-config]?\nPresioná Enter para confirmar.'; }
    return null;
  }

  root.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    const original = input.value.trim().replace(/\s+/g, ' ');
    const command = original.toLowerCase();
    if (!command && !state.saving) return;
    write(`${prompt.textContent} ${original}`);
    const confirming = state.saving;
    const reply = select.value === 'arp' ? pc(command) : ios(command, original);
    write(reply === null ? 'Comando o modo fuera de esta práctica. Revisá la consigna y la guía de comandos.' : reply);
    const exercise = exercises[select.value];
    const expected = exercise.tasks[state.step]?.[0].toLowerCase();
    if (reply !== null && ((command === expected && !state.saving) || (confirming && state.saved && expected === 'copy running-config startup-config'))) state.step += 1;
    input.value = '';
    update();
    input.focus();
  });
  select.addEventListener('change', reset);
  root.querySelector('[data-net-reset]').addEventListener('click', reset);
  reset();
})();
