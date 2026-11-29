(() => {
  const fundamentals = [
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

  const groups = [
    ['Condicionales', [
      {
        title: 'Par o impar',
        challenge: 'Completá la condición que detecta si el número es par.',
        hint: 'El resto al dividir un número par entre 2 es 0.',
        line: `int numero = 7;
if (___) {
    System.out.println("Par");
} else {
    System.out.println("Impar");
}`,
        answers: ['numero % 2 == 0', '0 == numero % 2'],
        output: 'Impar'
      }
    ]],
    ['For clásico', [
      {
        title: 'Sumar de 1 a 5',
        challenge: 'Completá la acumulación para sumar los números del 1 al 5.',
        hint: 'Sumale i al total en cada vuelta.',
        line: `int total = 0;
for (int i = 1; i <= 5; i++) {
    ___;
}
System.out.println(total);`,
        answers: ['total += i', 'total = total + i', 'total = i + total'],
        output: '15'
      }
    ]],
    ['For-each', [
      {
        title: 'Contar valores positivos',
        challenge: 'Completá la condición para contar solo los valores mayores que cero.',
        hint: 'La variable valor contiene el elemento actual, sin consultar su índice.',
        line: `int[] numeros = {-2, 0, 3, 8};
int positivos = 0;
for (int valor : numeros) {
    if (___) {
        positivos++;
    }
}
System.out.println(positivos);`,
        answers: ['valor > 0', '0 < valor'],
        output: '2'
      }
    ]],
    ['Arrays hacia adelante', [
      {
        title: 'Recorrer posiciones pares',
        challenge: 'Actualizá el índice para visitar las posiciones 0, 2 y 4.',
        hint: 'El salto entre dos posiciones pares es 2.',
        line: `int[] numeros = {10, 20, 30, 40, 50};
for (int i = 0; i < numeros.length; ___) {
    System.out.println(numeros[i]);
}`,
        answers: ['i += 2', 'i = i + 2', 'i = 2 + i'],
        output: '10\n30\n50'
      }
    ]],
    ['Arrays hacia atrás', [
      {
        title: 'Llegar hasta el índice 0',
        challenge: 'Completá la condición para imprimir hasta el primer elemento inclusive.',
        hint: 'El recorrido termina cuando i se vuelve negativo.',
        line: `int[] numeros = {2, 5, 8};
for (int i = numeros.length - 1; ___; i--) {
    System.out.println(numeros[i]);
}`,
        answers: ['i >= 0', '0 <= i', 'i > -1', '-1 < i'],
        output: '8\n5\n2'
      }
    ]],
    ['Matrices', [
      {
        title: 'Sumar la diagonal',
        challenge: 'Completá el acceso a cada celda de la diagonal principal.',
        hint: 'En esa diagonal, fila y columna tienen el mismo índice.',
        line: `int[][] matriz = {{1, 2, 3}, {4, 5, 6}, {7, 8, 9}};
int total = 0;
for (int i = 0; i < matriz.length; i++) {
    total += ___;
}
System.out.println(total);`,
        answers: ['matriz[i][i]'],
        output: '15'
      }
    ]],
    ['Ordenamiento · Burbuja', [
      {
        title: 'Intercambiar vecinos',
        challenge: 'Ordená de menor a mayor. ¿Cuándo hay que intercambiar dos vecinos?',
        hint: 'Intercambiá si el elemento de la izquierda es mayor que el siguiente.',
        line: `int[] a = {5, 2, 4, 1};
for (int pasada = 0; pasada < a.length - 1; pasada++) {
    for (int j = 0; j < a.length - 1 - pasada; j++) {
        if (___) {
            int aux = a[j];
            a[j] = a[j + 1];
            a[j + 1] = aux;
        }
    }
}
System.out.println(java.util.Arrays.toString(a));`,
        answers: ['a[j] > a[j + 1]', 'a[j + 1] < a[j]'],
        output: '[1, 2, 4, 5]'
      },
      {
        title: 'Reducir el tramo de cada pasada',
        challenge: 'Completá el límite exclusivo de j para evitar salir del array y saltar los elementos ya ordenados.',
        hint: 'Necesitás espacio para j + 1. Además, cada pasada anterior deja un elemento fijo al final.',
        line: `int[] a = {5, 2, 4, 1};
for (int pasada = 0; pasada < a.length - 1; pasada++) {
    for (int j = 0; j < ___; j++) {
        if (a[j] > a[j + 1]) {
            int aux = a[j];
            a[j] = a[j + 1];
            a[j + 1] = aux;
        }
    }
}
System.out.println(java.util.Arrays.toString(a));`,
        answers: ['a.length - 1 - pasada', 'a.length - pasada - 1'],
        output: '[1, 2, 4, 5]'
      }
    ]],
    ['Ordenamiento · Selección', [
      {
        title: 'Detectar un nuevo mínimo',
        challenge: 'Completá la comparación para encontrar el menor valor del tramo pendiente.',
        hint: 'menor guarda un índice. Compará los valores que hay en j y en menor.',
        line: `int[] a = {7, 3, 5, 2};
for (int i = 0; i < a.length - 1; i++) {
    int menor = i;
    for (int j = i + 1; j < a.length; j++) {
        if (___) {
            menor = j;
        }
    }
    int aux = a[i];
    a[i] = a[menor];
    a[menor] = aux;
}
System.out.println(java.util.Arrays.toString(a));`,
        answers: ['a[j] < a[menor]', 'a[menor] > a[j]'],
        output: '[2, 3, 5, 7]'
      },
      {
        title: 'Guardar la posición del mínimo',
        challenge: 'Actualizá menor cuando encontrás un valor más chico. El intercambio ocurre al terminar la búsqueda.',
        hint: 'Guardá la posición j, que se usa después para acceder al valor.',
        line: `int[] a = {7, 3, 5, 2};
for (int i = 0; i < a.length - 1; i++) {
    int menor = i;
    for (int j = i + 1; j < a.length; j++) {
        if (a[j] < a[menor]) {
            ___;
        }
    }
    int aux = a[i];
    a[i] = a[menor];
    a[menor] = aux;
}
System.out.println(java.util.Arrays.toString(a));`,
        answers: ['menor = j'],
        output: '[2, 3, 5, 7]'
      }
    ]],
    ['Búsqueda · Binaria', [
      {
        title: 'Encontrar un valor',
        challenge: 'Calculá el índice del medio entre los límites de un array ordenado. La salida es el índice del objetivo.',
        hint: 'Sumá al límite izquierdo la mitad de la distancia entre los dos límites.',
        line: `int[] a = {2, 5, 8, 12, 16, 23};
int objetivo = 16;
int izquierda = 0;
int derecha = a.length - 1;
int indice = -1;
while (izquierda <= derecha) {
    int medio = ___;
    if (a[medio] == objetivo) {
        indice = medio;
        break;
    } else if (a[medio] < objetivo) {
        izquierda = medio + 1;
    } else {
        derecha = medio - 1;
    }
}
System.out.println(indice);`,
        answers: ['izquierda + (derecha - izquierda) / 2', '(izquierda + derecha) / 2', '(derecha + izquierda) / 2'],
        output: '4'
      },
      {
        title: 'Descartar la mitad izquierda',
        challenge: 'Si el valor del medio es menor al objetivo, ¿desde qué índice continúa la búsqueda? El 11 está ausente y la salida esperada es -1.',
        hint: 'Empezá justo después del medio para descartarlo y seguir avanzando.',
        line: `int[] a = {2, 5, 8, 12, 16, 23};
int objetivo = 11;
int izquierda = 0;
int derecha = a.length - 1;
int indice = -1;
while (izquierda <= derecha) {
    int medio = izquierda + (derecha - izquierda) / 2;
    if (a[medio] == objetivo) {
        indice = medio;
        break;
    } else if (a[medio] < objetivo) {
        izquierda = ___;
    } else {
        derecha = medio - 1;
    }
}
System.out.println(indice);`,
        answers: ['medio + 1', '1 + medio'],
        output: '-1'
      }
    ]]
  ].map(([label, variants], index) => [
    label, index < fundamentals.length ? [fundamentals[index], ...variants] : variants
  ]);
  const exercises = groups.flatMap(([, items]) => items);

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

  let optionIndex = 0;
  groups.forEach(([label, items]) => {
    const group = document.createElement('optgroup');
    group.label = label;
    items.forEach(item => group.append(new Option(item.title, optionIndex++)));
    select.append(group);
  });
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
