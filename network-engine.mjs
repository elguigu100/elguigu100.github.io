// Modelo educativo de Ethernet e IPv4 con switches y routers de redes directamente conectadas.
export function ipv4(value) {
  const parts = value.split('.');
  if (parts.length !== 4 || parts.some(part => !/^(0|[1-9]\d{0,2})$/.test(part) || Number(part) > 255)) return null;
  return parts.reduce((number, part) => (number * 256 + Number(part)) >>> 0, 0);
}

export function validAddress(ip, mask) {
  const address = ipv4(ip), subnet = ipv4(mask);
  if (address === null || subnet === null || !subnet || subnet === 0xffffffff) return false;
  const hostMask = (~subnet) >>> 0;
  const host = (address & hostMask) >>> 0;
  return (hostMask & (hostMask + 1)) === 0 && host !== 0 && host !== hostMask && address >>> 24 > 0 && address >>> 24 < 224 && address >>> 24 !== 127;
}

export class Network {
  constructor() { this.devices = []; this.links = []; this.sequence = 0; }

  add(type, x, y) {
    const bytes = new Uint8Array(5);
    crypto.getRandomValues(bytes);
    const mac = ['02', ...Array.from(bytes, value => value.toString(16).padStart(2, '0'))].join(':');
    const device = { id: ++this.sequence, type, name: `${type === 'pc' ? 'PC' : type === 'router' ? 'R' : 'SW'}${this.sequence}`, x, y,
      mac, ip: '', mask: '', up: type === 'pc', mode: '>', saving: false, saved: null,
      gateway: '', interface: 'G0/0', interfaces: [], arp: new Map(), learned: new Map(), log: [] };
    if (type === 'router') device.interfaces = ['G0/0', 'G0/1'].map((port, i) => ({ port, ip: '', mask: '', up: false, mac: mac.slice(0, -2) + ((parseInt(mac.slice(-2), 16) + i) % 256).toString(16).padStart(2, '0') }));
    this.devices.push(device);
    return device;
  }

  device(id) { return this.devices.find(device => device.id === id); }
  ports(device) { return device.type === 'pc' ? ['Fa0'] : device.type === 'router' ? device.interfaces.map(item => item.port) : Array.from({ length: 4 }, (_, i) => `Fa0/${i + 1}`); }
  endpoint(link, id) { return link.a === id ? { id: link.b, port: link.ap } : { id: link.a, port: link.bp }; }
  attached(id) { return this.links.filter(link => link.a === id || link.b === id); }
  clearTables() { this.devices.forEach(device => { device.arp.clear(); device.learned.clear(); }); }

  connect(a, b) {
    if (a === b) throw new Error('Elegí dos equipos diferentes.');
    const devices = [this.device(a), this.device(b)];
    if (devices.some(device => !device)) throw new Error('Seleccioná ambos equipos.');
    if (this.links.some(link => [link.a, link.b].includes(a) && [link.a, link.b].includes(b))) throw new Error('Estos equipos ya están conectados.');
    if (this.path(a, b, null, null, true)) throw new Error('Esta práctica admite conexiones sin bucles. Elegí otro enlace o quitá un cable.');
    const ports = devices.map(device => this.ports(device).find(port => !this.attached(device.id).some(link => this.endpoint(link, device.id).port === port)));
    if (ports.some(port => !port)) throw new Error('Un equipo tiene todos sus puertos ocupados. Quitá un cable antes de conectar.');
    const link = { id: ++this.sequence, a, b, ap: ports[0], bp: ports[1] };
    this.links.push(link);
    this.clearTables();
    return link;
  }

  disconnect(id) { this.links = this.links.filter(link => link.id !== id); this.clearTables(); }
  remove(id) { this.devices = this.devices.filter(device => device.id !== id); this.links = this.links.filter(link => link.a !== id && link.b !== id); this.clearTables(); }

  settings(device) { return device.type === 'router' ? device.interfaces.find(item => item.port === device.interface) : device; }
  addresses() {
    return this.devices.flatMap(device => (device.type === 'router' ? device.interfaces : [device])
      .map(settings => ({ device, settings })));
  }
  configure(device, ip, mask, gateway = device.gateway) {
    if (!validAddress(ip, mask)) throw new Error('Ingresá una IPv4 de host y una máscara contigua válida, entre /1 y /30.');
    const settings = this.settings(device);
    if (this.addresses().some(other => other.settings !== settings && other.settings.ip === ip)) throw new Error('Esa dirección ya está asignada a otro equipo.');
    if (gateway && (!validAddress(gateway, mask) || !this.sameSubnet(ip, gateway, mask) || gateway === ip)) throw new Error('El gateway debe ser otra dirección de host dentro de la subred del equipo.');
    if (device.type === 'router' && device.interfaces.some(other => other !== settings && other.ip &&
      (this.sameSubnet(ip, other.ip, mask) || this.sameSubnet(ip, other.ip, other.mask)))) throw new Error('Las interfaces del router deben usar subredes diferentes, sin superposición.');
    settings.ip = ip; settings.mask = mask;
    device.gateway = device.type === 'router' ? '' : gateway;
    this.clearTables();
  }
  sameSubnet(a, b, mask) { return (ipv4(a) & ipv4(mask)) === (ipv4(b) & ipv4(mask)); }

  // El recorrido Ethernet atraviesa switches. Los routers delimitan cada enlace IP.
  path(from, to, fromPort = null, toPort = null, physical = false) {
    const queue = [[from]], visited = new Set([from]);
    while (queue.length) {
      const path = queue.shift(), current = path.at(-1);
      if (current === to) return path;
      if (current !== from && this.device(current).type !== 'switch' && !physical) continue;
      for (const link of this.attached(current)) {
        if (current === from && fromPort && this.endpoint(link, current).port !== fromPort) continue;
        const next = this.endpoint(link, current).id;
        if (next === to && toPort && this.endpoint(link, next).port !== toPort) continue;
        if (!visited.has(next)) { visited.add(next); queue.push([...path, next]); }
      }
    }
    return null;
  }
  active(device, settings = this.settings(device)) {
    return settings.up && (device.type === 'pc' || this.attached(device.id).some(link =>
      device.type !== 'router' || this.endpoint(link, device.id).port === settings.port));
  }
  connectedRoutes(device) {
    return device.interfaces.filter(item => item.ip && this.active(device, item));
  }
  route(origin, destination, sourceSettings = null) {
    let device = origin;
    const segments = [], visited = new Set();
    let source = sourceSettings || this.settings(origin);
    for (let ttl = 0; ttl < this.devices.length + 1; ttl++) {
      if (visited.has(device.id)) throw new Error('Bucle de enrutamiento detectado.');
      visited.add(device.id);
      if (device.type === 'router') {
        source = this.connectedRoutes(device).find(item => this.sameSubnet(item.ip, destination, item.mask));
        if (!source) throw new Error(device.name + ': sin ruta directamente conectada hacia el destino.');
      }
      if (!source.ip || !this.active(device, source)) throw new Error(device.name + ': configurá y habilitá la interfaz de origen.');
      if (device.type === 'router' && device.interfaces.some(item => item.ip === destination && this.active(device, item))) return { segments, endpoint: { device, settings: source } };
      const local = this.sameSubnet(source.ip, destination, source.mask);
      const nextIP = local ? destination : device.gateway;
      if (!nextIP) throw new Error(device.name + ': falta el gateway para salir de la subred.');
      const next = this.addresses().find(item => item.settings.ip === nextIP);
      if (!next || !this.active(next.device, next.settings)) throw new Error('Sin respuesta ARP de ' + nextIP + '. Revisá dirección e interfaz.');
      const path = this.path(device.id, next.device.id, source.port, next.settings.port);
      if (!path) throw new Error('Sin enlace Ethernet hacia ' + nextIP + '. Revisá cables y puertos.');
      segments.push({ from: { device, settings: source }, to: next, path });
      if (nextIP === destination) return { segments, endpoint: next };
      if (next.device.type !== 'router') throw new Error('El gateway seleccionado no es un router.');
      device = next.device;
    }
    throw new Error('Se agotó el límite de saltos.');
  }
  ping(source, destination) {
    if (ipv4(destination) === null) throw new Error('Usá ping seguido de una dirección IPv4.');
    if (this.addresses().some(item => item.device === source && item.settings.ip === destination && this.active(source, item.settings))) return { text: 'Respuesta local de ' + destination + '.', path: [source.id], arp: false };
    const outward = this.route(source, destination);
    const originIP = outward.segments[0]?.from.settings.ip;
    if (!originIP) throw new Error('Sin interfaz de origen.');
    // Se comprueba la vuelta antes de declarar éxito o aprender entradas.
    const inward = this.route(outward.endpoint.device, originIP, outward.endpoint.settings);
    const messages = [], fullPath = [source.id];
    let learned = true;
    for (const segment of [...outward.segments, ...inward.segments]) {
      const { from, to, path } = segment;
      if (from.device.arp.get(to.settings.ip) !== to.settings.mac) {
        learned = false;
        messages.push(from.device.name + ' consulta ARP por ' + to.settings.ip + '; responde ' + to.settings.mac + '.');
      }
      from.device.arp.set(to.settings.ip, to.settings.mac);
      to.device.arp.set(from.settings.ip, from.settings.mac);
      for (let i = 1; i < path.length - 1; i++) {
        const bridge = this.device(path[i]);
        const incoming = this.links.find(link => [link.a, link.b].includes(bridge.id) && [link.a, link.b].includes(path[i - 1]));
        const outgoing = this.links.find(link => [link.a, link.b].includes(bridge.id) && [link.a, link.b].includes(path[i + 1]));
        bridge.learned.set(from.settings.mac, this.endpoint(incoming, bridge.id).port);
        bridge.learned.set(to.settings.mac, this.endpoint(outgoing, bridge.id).port);
      }
    }
    for (const segment of outward.segments) fullPath.push(...segment.path.slice(1));
    return { path: fullPath, arp: !learned, text: (messages.join('\n') || 'Entradas ARP reutilizadas.') + '\nRespuesta ICMP de ' + destination + '. Ida y vuelta verificadas en la topología actual.' };
  }

  command(device, line) {
    if (device.type !== 'pc' && !device.saving) {
      const aliases = [
        [/^en$/i, 'enable'], [/^conf(?:ig)? t$/i, 'configure terminal'],
        [/^int /i, 'interface '], [/^sh /i, 'show '], [/^show ip int br(?:ief)?$/i, 'show ip interface brief'],
        [/^show run$/i, 'show running-config'], [/^show start$/i, 'show startup-config'],
        [/^no shut$/i, 'no shutdown'], [/^shut$/i, 'shutdown'], [/^wr(?: mem)?$/i, 'write memory'],
        [/^show mac-address-table$/i, 'show mac address-table'], [/^show mac address-table dynamic$/i, 'show mac address-table']
      ];
      for (const [pattern, expanded] of aliases) line = line.trim().replace(pattern, expanded);
    }
    const args = line.trim().split(/\s+/), command = args.map(arg => arg.toLowerCase()).join(' ');
    if (device.saving) {
      if (line.trim() && command !== 'startup-config') throw new Error('Confirmá el destino startup-config con Enter.');
      device.saved = { name: device.name, type: device.type, ip: device.ip, mask: device.mask, up: device.up, gateway: device.gateway, interfaces: device.interfaces.map(item => ({ ...item })) };
      device.saving = false;
      return { text: 'Configuración guardada en este ejercicio.' };
    }
    if (command === 'help' || command === '?') return { text: device.type === 'pc'
      ? 'ipconfig · ping <IPv4> · arp -a · arp -d · clear'
      : 'enable · disable · configure terminal · hostname <nombre> · interface vlan 1 (switch) / interface g0/0 o g0/1 (router) · show ip route (router) · ip address <IPv4> <máscara> · no shutdown · shutdown · exit · end · show ip interface brief · show running-config · show startup-config · show mac address-table · show ip arp · clear arp-cache · copy running-config startup-config · ping <IPv4> · clear' };
    const exec = device.type === 'pc' || ['>', '#'].includes(device.mode);
    if (args[0].toLowerCase() === 'ping' && args.length === 2 && exec) return this.ping(device, args[1]);
    if (exec && args.length === 2 && (device.type === 'pc' ? command.startsWith('tracert ') : command.startsWith('traceroute '))) {
      const result = this.ping(device, args[1]);
      const hops = result.path.length === 1 ? [args[1]] : this.route(device, args[1]).segments.map(segment => segment.to.settings.ip);
      return { text: 'Traza virtual a ' + args[1] + '\n' + hops.map((ip, i) => (i + 1) + '  ' + ip).join('\n') + '\nTraza completa.' };
    }
    if (device.type !== 'pc' && device.mode.startsWith('(config') && /^do (show |ping |traceroute )/.test(command)) {
      const mode = device.mode;
      try { device.mode = '#'; return this.command(device, line.trim().slice(3)); }
      finally { device.mode = mode; }
    }
    if (device.type === 'pc') {
      if (command === 'getmac') return { text: device.mac };
      if (['ipconfig','ipconfig /all'].includes(command)) return { text: `IPv4: ${device.ip || 'sin configurar'}\nMáscara: ${device.mask || 'sin configurar'}\nGateway: ${device.gateway || 'sin configurar'}\nMAC: ${device.mac}` };
      if (command === 'arp -a') return { text: this.arpTable(device) };
      if (['arp -d','arp -d *'].includes(command)) { device.arp.clear(); return { text: 'Caché ARP eliminada.' }; }
    } else {
      if (command === 'enable' && ['>', '#'].includes(device.mode)) device.mode = '#';
      else if (command === 'disable' && device.mode === '#') device.mode = '>';
      else if (command === 'configure terminal' && device.mode === '#') device.mode = '(config)#';
      else if (command === 'interface vlan 1' && device.mode === '(config)#' && device.type === 'switch') device.mode = '(config-if)#';
      else if (/^interface (g|gigabitethernet)0\/[01]$/.test(command) && device.mode === '(config)#' && device.type === 'router') {
        device.interface = 'G' + args[1].replace(/^(gigabitethernet|g)/i, '');
        device.mode = '(config-if)#';
      }
      else if (args[0].toLowerCase() === 'hostname' && args.length === 2 && device.mode === '(config)#') {
        if (!/^[a-z][a-z0-9-]{0,29}$/i.test(args[1])) throw new Error('Usá un nombre de hasta 30 caracteres, con letras, números o guiones.');
        device.name = args[1];
      } else if (args.slice(0, 2).join(' ').toLowerCase() === 'ip address' && args.length === 4 && device.mode === '(config-if)#') this.configure(device, args[2], args[3]);
      else if (['no shutdown', 'shutdown'].includes(command) && device.mode === '(config-if)#') { this.settings(device).up = command === 'no shutdown'; this.clearTables(); }
      else if (command === 'no ip address' && device.mode === '(config-if)#') { const settings = this.settings(device); settings.ip = ''; settings.mask = ''; this.clearTables(); }
      else if (command === 'end' && device.mode.startsWith('(config')) device.mode = '#';
      else if (command === 'exit' && device.mode.startsWith('(config')) device.mode = device.mode === '(config-if)#' ? '(config)#' : '#';
      else if (command === 'show ip interface brief' && exec) return { text: (device.type === 'router' ? device.interfaces : [{ ...device, port: 'Vlan1' }]).map(item => item.port + '  ' + (item.ip || 'unassigned') + '  ' + (this.active(device, item) ? 'up/up' : item.up ? 'down/down' : 'administratively down')).join('\n') };
      else if ((command === 'show interfaces' || command.startsWith('show interfaces ')) && exec && command !== 'show interfaces status') {
        const interfaces = device.type === 'router' ? device.interfaces : [{ ...device, port: 'Vlan1' }];
        const names = command.split(' ').slice(2).join(' ').replace(/^gigabitethernet/i,'g').replace(/^vlan /i,'vlan');
        const matching = names ? interfaces.filter(item => item.port.toLowerCase() === names) : interfaces;
        if (!matching.length) throw new Error('Interfaz no reconocida.');
        return { text: matching.map(item => item.port + ' is ' + (this.active(device, item) ? 'up, line protocol is up' : item.up ? 'down, line protocol is down' : 'administratively down, line protocol is down') + '\n  MAC: ' + item.mac + '\n  IPv4: ' + (item.ip || 'unassigned') + (item.mask ? ' ' + item.mask : '')).join('\n') };
      }
      else if (command === 'show interfaces status' && exec && device.type === 'switch') {
        return { text: this.ports(device).map(port => port + '  ' + (this.attached(device.id).some(link => this.endpoint(link, device.id).port === port) ? 'connected' : 'notconnect') + '  1').join('\n') };
      }
      else if (command === 'show vlan brief' && exec && device.type === 'switch') return { text: 'VLAN  Name     Status  Ports\n1     default  active  ' + this.ports(device).join(', ') };
      else if (command === 'show version' && exec) return { text: 'Laboratorio virtual IOS\nEquipo: ' + device.name + '\nTipo: ' + device.type + '\nInterfaces: ' + this.ports(device).join(', ') };
      else if (command === 'show ip protocols' && exec && device.type === 'router') return { text: 'Sin protocolos de enrutamiento dinámico configurados.' };
      else if (command === 'clear mac address-table dynamic' && device.mode === '#' && device.type === 'switch') { device.learned.clear(); return { text: 'Tabla MAC dinámica eliminada.' }; }
      else if (command === 'write memory' && device.mode === '#') { this.command(device, 'copy running-config startup-config'); return this.command(device, ''); }
      else if (command === 'show ip route' && exec && device.type === 'router') return { text: this.connectedRoutes(device).map(item => 'C ' + this.networkAddress(item.ip, item.mask) + ' ' + item.mask + ' directamente conectada, ' + item.port).join('\n') || 'Sin rutas conectadas activas.' };
      else if (command === 'show mac address-table' && exec && device.type === 'switch') return { text: device.learned.size ? [...device.learned].map(([mac, port]) => `VLAN 1  ${mac}  DYNAMIC  ${port}`).join('\n') : 'Tabla MAC vacía. Generá tráfico a través de este switch.' };
      else if (command === 'show ip arp' && exec) return { text: this.arpTable(device) };
      else if (command === 'clear arp-cache' && device.mode === '#') { device.arp.clear(); return { text: 'Caché ARP eliminada.' }; }
      else if (command === 'show running-config' && device.mode === '#') return { text: this.configText(device) };
      else if (command === 'show startup-config' && device.mode === '#') return { text: device.saved ? this.configText(device.saved) : 'Todavía no hay configuración guardada.' };
      else if (command === 'copy running-config startup-config' && device.mode === '#') { device.saving = true; return { text: 'Destination filename [startup-config]? Presioná Enter.' }; }
      else throw new Error('Revisá el comando y el modo actual. Escribí help para consultar los comandos admitidos.');
      return { text: 'Configuración actualizada.' };
    }
    throw new Error('Comando no reconocido. Escribí help para consultar la ayuda.');
  }

  arpTable(device) { return device.arp.size ? [...device.arp].map(([ip, mac]) => `${ip}  ${mac}  dynamic`).join('\n') : 'Caché ARP vacía.'; }
  networkAddress(ip, mask) {
    const value = (ipv4(ip) & ipv4(mask)) >>> 0;
    return [24, 16, 8, 0].map(shift => (value >>> shift) & 255).join('.');
  }
  configText(device) {
    const interfaces = device.type === 'router' ? device.interfaces : [{ ...device, port: 'Vlan1' }];
    return 'hostname ' + device.name + '\n' + interfaces.map(item => 'interface ' + item.port + '\n ' + (item.ip ? 'ip address ' + item.ip + ' ' + item.mask : 'no ip address') + '\n ' + (item.up ? 'no shutdown' : 'shutdown')).join('\n');
  }
}
