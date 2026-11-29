(() => {
  const exercises = [
    {
      title: 'If / else',
      challenge: 'Completá la condición para aprobar con 6 o más.',
      hint: 'Compará la nota con 6 e incluí el caso en que sean iguales.',
      before: 'int nota = 6;',
      line: 'if (___) {',
      after: '    System.out.println("Aprobado");\n} else {\n    System.out.println("No aprobado");\n}',
      answers: ['nota >= 6', '6 <= nota'],
      output: 'Aprobado'
    },
    {
      title: 'For clásico',
      challenge: 'Completá la actualización del contador para imprimir del 1 al 4.',
      hint: 'Sumale uno a i después de cada vuelta.',
      before: '',
      line: 'for (int i = 1; i <= 4; ___) {',
      after: '    System.out.println(i);\n}',
      answers: ['i++', '++i', 'i += 1', 'i = i + 1'],
      output: '1\n2\n3\n4'
    },
    {
      title: 'For-each',
      challenge: 'Elegí qué recorrer. El for-each entrega cada valor directamente y el for clásico permite usar el índice.',
      hint: 'Usá el nombre del array completo.',
      before: 'int[] numeros = {4, 7, 9};',
      line: 'for (int valor : ___) {',
      after: '    System.out.println(valor);\n}',
      answers: ['numeros'],
      output: '4\n7\n9'
    },
    {
      title: 'Array hacia adelante',
      challenge: 'Completá el acceso al elemento que corresponde al índice i.',
      hint: 'En Java, los índices empiezan en 0 y se escriben entre corchetes.',
      before: 'int[] numeros = {4, 7, 9};\nfor (int i = 0; i < numeros.length; i++) {',
      line: '    System.out.println(i + ": " + ___);',
      after: '}',
      answers: ['numeros[i]'],
      output: '0: 4\n1: 7\n2: 9'
    },
    {
      title: 'Array hacia atrás',
      challenge: 'Calculá el índice inicial para arrancar desde el último elemento.',
      hint: 'Si hay tres elementos, el último índice es 2.',
      before: 'int[] numeros = {4, 7, 9};',
      line: 'for (int i = ___; i >= 0; i--) {',
      after: '    System.out.println(numeros[i]);\n}',
      answers: ['numeros.length - 1'],
      output: '9\n7\n4'
    },
    {
      title: 'Matriz 2 × 3',
      challenge: 'Completá el acceso a la celda usando los índices de fila y columna.',
      hint: 'Primero va la fila y después la columna, cada una entre corchetes.',
      before: 'int[][] matriz = {{1, 2, 3}, {4, 5, 6}};\nfor (int fila = 0; fila < matriz.length; fila++) {\n    for (int columna = 0; columna < matriz[fila].length; columna++) {',
      line: '        System.out.print(___ + " ");',
      after: '    }\n    System.out.println();\n}',
      answers: ['matriz[fila][columna]'],
      output: '1 2 3 \n4 5 6 '
    }
  ];

  const lab = document.querySelector('#laboratorio');
  const select = lab.querySelector('select');
  const form = lab.querySelector('form');
  const input = form.querySelector('input');
  const code = lab.querySelector('[data-java-code]');
  const status = lab.querySelector('[data-java-status]');
  const output = lab.querySelector('[data-java-output]');
  const download = lab.querySelector('[data-java-download]');
  let exercise = exercises[0];

  function source(answer) {
    const lines = [exercise.before, exercise.line.replace('___', answer), exercise.after]
      .filter(Boolean).join('\n').split('\n');
    return [
      'public class Main {',
      '    public static void main(String[] args) {',
      ...lines.map(line => '        ' + line),
      '    }',
      '}'
    ].join('\n') + '\n';
  }

  function selectExercise() {
    exercise = exercises[Number(select.value)];
    lab.querySelector('[data-java-challenge]').textContent = exercise.challenge;
    lab.querySelector('[data-java-hint]').textContent = exercise.hint;
    lab.querySelector('details').open = false;
    code.textContent = source('___');
    input.value = '';
    status.textContent = '';
    output.textContent = '';
  }

  function showResult(answer, message) {
    code.textContent = source(answer);
    status.textContent = message;
    output.textContent = exercise.output;
  }

  exercises.forEach((item, index) => select.add(new Option(item.title, index)));
  select.addEventListener('change', selectExercise);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const normalize = value => value.match(/[a-zA-Z0-9_$]+|\+\+|\+=|>=|<=|[^\s]/g)?.join(' ');
    const answer = exercise.answers.find(candidate => normalize(candidate) === normalize(input.value));
    if (answer) {
      showResult(answer, '¡Correcto! Mirá la salida esperada.');
    } else {
      code.textContent = source('___');
      status.textContent = 'Probá otra expresión o abrí la pista.';
      output.textContent = '';
    }
  });
  lab.querySelector('[data-java-solution]').addEventListener('click', () => {
    input.value = exercise.answers[0];
    showResult(input.value, 'Solución del ejercicio.');
  });
  download.addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([source(exercise.answers[0])], {type: 'text/plain;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Main.java';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  selectExercise();
})();
