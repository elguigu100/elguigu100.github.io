(() => {
  const section = document.querySelector('#juegos-dos');
  const form = section.querySelector('form');
  const input = form.querySelector('input');
  const prompt = section.querySelector('[data-dos-prompt]');
  const log = section.querySelector('[role="log"]');
  const player = section.querySelector('[data-dos-player]');
  const close = player.querySelector('button');
  const games = new Map([
    ['jill', { title: 'Jill of the Jungle v1.0 Shareware', executable: 'JILL.BAT' }],
    ['xargon', { title: 'Xargon', executable: 'XARGON.BAT' }],
    ['doom', { title: 'DOOM v1.9 Shareware', executable: 'MBF.EXE' }]
  ]);
  const localPreview = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
  if (localPreview) {
    section.querySelectorAll('[data-dos-preview-only]').forEach(item => { item.hidden = false; });
    for (const [name, game] of Object.entries({
      wolf3d: { title: 'Wolfenstein 3D v1.4 Shareware', executable: 'WOLF3D.EXE' },
      tyrian: { title: 'Tyrian 2000 v3.0', executable: 'TYRIAN.EXE' }
    })) games.set(name, game);
  }
  const folders = [];
  const currentPath = () => 'C:\\' + folders.join('\\').toUpperCase();

  function print(message) {
    const row = document.createElement('p');
    row.textContent = message;
    log.append(row);
    while (log.children.length > 28) log.firstElementChild.remove();
    log.scrollTop = log.scrollHeight;
  }

  function openGame(name, game) {
    if (!['http:', 'https:'].includes(location.protocol)) {
      print('Para jugar, abrí el portfolio por HTTP o HTTPS.');
      return;
    }
    print('Iniciando ' + game.executable + '...');
    const frame = document.createElement('iframe');
    frame.title = game.title + ' en js-dos';
    frame.src = './juegos/' + name + '/index.html';
    frame.setAttribute('sandbox', 'allow-scripts allow-pointer-lock');
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'no-referrer';
    player.setAttribute('aria-label', game.title);
    player.append(frame);
    player.showModal();
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const command = input.value.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!command) return;
    print(currentPath() + '>' + command);
    input.value = '';

    const [verb, target] = command.split(' ');
    const name = folders[1];
    const game = games.get(name);
    if (command === 'cd juegos' && folders.length === 0) folders.push('juegos');
    else if (verb === 'cd' && folders.length === 1 && games.has(target) && command === 'cd ' + target) folders.push(target);
    else if (command === 'cd ..' || command === 'cd..') folders.pop();
    else if (command === 'cd \\' || command === 'cd\\') folders.length = 0;
    else if (command === 'cd') print(currentPath());
    else if (command === 'dir') {
      print(' Directorio de ' + currentPath());
      if (game) print(game.executable);
      else if (folders.length === 1) games.forEach((_, key) => print(key.toUpperCase().padEnd(12) + '<DIR>'));
      else print('JUEGOS      <DIR>');
    } else if (command === 'help' || command === 'ayuda') {
      print(game ? 'Escribí ' + name + ' para jugar o cd.. para volver.' :
        folders.length ? 'Usá DIR y entrá con CD seguido del nombre de la carpeta.' : 'Escribí cd juegos para entrar.');
    } else if (command === 'cls') log.replaceChildren();
    else if (game && (command === name || command === game.executable.toLowerCase() ||
      (name === 'doom' && command === 'doom.exe'))) openGame(name, game);
    else print('Comando o carpeta no disponible. Escribí HELP.');
    prompt.textContent = currentPath() + '>';
  });

  close.addEventListener('click', () => player.close());
  player.addEventListener('close', () => {
    player.querySelector('iframe')?.remove();
    input.focus();
  });
})();
