// Modelo educativo de Ethernet e IPv4 para una LAN con una sola VLAN.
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
    const device = { id: ++this.sequence, type, name: `${type === 'pc' ? 'PC' : 'SW'}${this.sequence}`, x, y,
      mac, ip: '', mask: '', up: type === 'pc', mode: '>', saving: false, saved: null,
      arp: new Map(), learned: new Map(), log: [] };
    this.devices.push(device);
    return device;
  }

  device(id) { return this.devices.find(device => device.id === id); }
  ports(device) { return device.type === 'pc' ? ['Fa0'] : Array.from({ length: 4 }, (_, i) => `Fa0/${i + 1}`); }
  endpoint(link, id) { return link.a === id ? { id: link.b, port: link.ap } : { id: link.a, port: link.bp }; }
  attached(id) { return this.links.filter(link => link.a === id || link.b === id); }
  clearTables() { this.devices.forEach(device => { device.arp.clear(); device.learned.clear(); }); }

  connect(a, b) {
    if (a === b) throw new Error('Elegí dos equipos diferentes.');
    const devices = [this.device(a), this.device(b)];
    if (devices.some(device => !device)) throw new Error('Seleccioná ambos equipos.');
    if (this.links.some(link => [link.a, link.b].includes(a) && [link.a, link.b].includes(b))) throw new Error('Estos equipos ya están conectados.');
    if (this.path(a, b)) throw new Error('Esta práctica admite conexiones sin bucles. Elegí otro enlace o quitá un cable.');
    const ports = devices.map(device => this.ports(device).find(port => !this.attached(device.id).some(link => this.endpoint(link, device.id).port === port)));
    if (ports.some(port => !port)) throw new Error('Un equipo tiene todos sus puertos ocupados. Quitá un cable antes de conectar.');
    const link = { id: ++this.sequence, a, b, ap: ports[0], bp: ports[1] };
    this.links.push(link);
    this.clearTables();
    return link;
  }

  disconnect(id) { this.links = this.links.filter(link => link.id !== id); this.clearTables(); }
  remove(id) { this.devices = this.devices.filter(device => device.id !== id); this.links = this.links.filter(link => link.a !== id && link.b !== id); this.clearTables(); }

  configure(device, ip, mask) {
    if (!validAddress(ip, mask)) throw new Error('Ingresá una IPv4 de host y una máscara contigua válida, entre /1 y /30.');
    if (this.devices.some(other => other.id !== device.id && other.ip === ip)) throw new Error('Esa dirección ya está asignada a otro equipo.');
    device.ip = ip; device.mask = mask;
    this.clearTables();
  }

  // Una PC puede ser origen o destino, pero nunca reenvía tráfico entre enlaces.
  path(from, to) {
    const queue = [[from]], visited = new Set([from]);
    while (queue.length) {
      const path = queue.shift(), current = path.at(-1);
      if (current === to) return path;
      if (current !== from && this.device(current).type !== 'switch') continue;
      for (const link of this.attached(current)) {
        const next = this.endpoint(link, current).id;
        if (!visited.has(next)) { visited.add(next); queue.push([...path, next]); }
      }
    }
    return null;
  }

  active(device) { return device.up && (device.type === 'pc' || this.attached(device.id).length > 0); }

  ping(source, destination) {
    if (ipv4(destination) === null) throw new Error('Usá ping seguido de una dirección IPv4.');
    if (!source.ip || !this.active(source)) throw new Error('El origen necesita una IP y una interfaz activa.');
    if (source.ip === destination) return { text: `Respuesta local de ${source.ip}.`, path: [source.id], arp: false };
    const target = this.devices.find(device => device.ip === destination);
    const mask = ipv4(source.mask);
    if ((ipv4(source.ip) & mask) !== (ipv4(destination) & mask)) throw new Error('Destino en otra subred. Esta LAN necesita un router para llegar hasta allí.');
    if (!target || !this.active(target)) throw new Error('Sin respuesta ARP. Revisá la IP de destino y el estado de su interfaz.');
    const targetMask = ipv4(target.mask);
    if ((ipv4(target.ip) & targetMask) !== (ipv4(source.ip) & targetMask)) throw new Error('El destino necesita enrutamiento para responder. Revisá las máscaras.');
    const path = this.path(source.id, target.id);
    if (!path) throw new Error('Sin enlace hasta el destino. Revisá los cables y puertos.');
    const learned = source.arp.get(target.ip) === target.mac;
    source.arp.set(target.ip, target.mac);
    target.arp.set(source.ip, source.mac);
    // El aprendizaje de origen usa los puertos reales recorridos por solicitud y respuesta.
    for (let i = 1; i < path.length - 1; i++) {
      const device = this.device(path[i]);
      const incoming = this.links.find(link => [link.a, link.b].includes(device.id) && [link.a, link.b].includes(path[i - 1]));
      const outgoing = this.links.find(link => [link.a, link.b].includes(device.id) && [link.a, link.b].includes(path[i + 1]));
      device.learned.set(source.mac, this.endpoint(incoming, device.id).port);
      device.learned.set(target.mac, this.endpoint(outgoing, device.id).port);
    }
    return { path, arp: !learned, text: `${learned ? 'Entrada ARP reutilizada.' : `ARP Request broadcast para ${target.ip}.\nARP Reply de ${target.name}: ${target.mac}.`}\nRespuesta ICMP de ${target.ip}. Conectividad verificada en la topología actual.` };
  }

  command(device, line) {
    const args = line.trim().split(/\s+/), command = args.map(arg => arg.toLowerCase()).join(' ');
    if (device.saving) {
      if (line.trim() && command !== 'startup-config') throw new Error('Confirmá el destino startup-config con Enter.');
      device.saved = { name: device.name, ip: device.ip, mask: device.mask, up: device.up };
      device.saving = false;
      return { text: 'Configuración guardada en este ejercicio.' };
    }
    if (command === 'help' || command === '?') return { text: device.type === 'pc'
      ? 'ipconfig · ping <IPv4> · arp -a · arp -d · clear'
      : 'enable · disable · configure terminal · hostname <nombre> · interface vlan 1 · ip address <IPv4> <máscara> · no shutdown · shutdown · exit · end · show ip interface brief · show running-config · show startup-config · show mac address-table · show ip arp · clear arp-cache · copy running-config startup-config · ping <IPv4> · clear' };
    const exec = device.type === 'pc' || ['>', '#'].includes(device.mode);
    if (args[0].toLowerCase() === 'ping' && args.length === 2 && exec) return this.ping(device, args[1]);
    if (device.type === 'pc') {
      if (command === 'ipconfig') return { text: `IPv4: ${device.ip || 'sin configurar'}\nMáscara: ${device.mask || 'sin configurar'}\nMAC: ${device.mac}` };
      if (command === 'arp -a') return { text: this.arpTable(device) };
      if (command === 'arp -d') { device.arp.clear(); return { text: 'Caché ARP eliminada.' }; }
    } else {
      if (command === 'enable' && device.mode === '>') device.mode = '#';
      else if (command === 'disable' && device.mode === '#') device.mode = '>';
      else if (command === 'configure terminal' && device.mode === '#') device.mode = '(config)#';
      else if (command === 'interface vlan 1' && device.mode === '(config)#') device.mode = '(config-if)#';
      else if (args[0].toLowerCase() === 'hostname' && args.length === 2 && device.mode === '(config)#') {
        if (!/^[a-z][a-z0-9-]{0,29}$/i.test(args[1])) throw new Error('Usá un nombre de hasta 30 caracteres, con letras, números o guiones.');
        device.name = args[1];
      } else if (args.slice(0, 2).join(' ').toLowerCase() === 'ip address' && args.length === 4 && device.mode === '(config-if)#') this.configure(device, args[2], args[3]);
      else if (['no shutdown', 'shutdown'].includes(command) && device.mode === '(config-if)#') { device.up = command === 'no shutdown'; this.clearTables(); }
      else if (command === 'end' && device.mode.startsWith('(config')) device.mode = '#';
      else if (command === 'exit' && device.mode.startsWith('(config')) device.mode = device.mode === '(config-if)#' ? '(config)#' : '#';
      else if (command === 'show ip interface brief' && exec) return { text: `Interface  IP-Address        Status\nVlan1      ${device.ip || 'unassigned'}  ${this.active(device) ? 'up/up' : device.up ? 'down/down' : 'administratively down'}` };
      else if (command === 'show mac address-table' && exec) return { text: device.learned.size ? [...device.learned].map(([mac, port]) => `VLAN 1  ${mac}  DYNAMIC  ${port}`).join('\n') : 'Tabla MAC vacía. Generá tráfico a través de este switch.' };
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
  configText(device) { return `hostname ${device.name}\ninterface Vlan1\n ${device.ip ? `ip address ${device.ip} ${device.mask}` : 'no ip address'}\n ${device.up ? 'no shutdown' : 'shutdown'}`; }
}
