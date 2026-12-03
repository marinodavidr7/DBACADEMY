import { describe, it, expect } from 'vitest';
import {
  buildAutoFlipCards,
  classifySectionKind,
  estimateReadingMinutes,
  parseCyberSections,
} from './cyberLessonParser';

describe('cyberLessonParser', () => {
  it('parses intro, ### sections, and trailing image gallery', () => {
    const md = `
Bienvenido a la lección de ciberseguridad.

### Qué es la tríada CIA
La tríada protege Confidencialidad, Integridad y Disponibilidad.

### Caso práctico: Farmacia en Santo Domingo
Un ejemplo real de datos sensibles.

![Diagrama 1](https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz1234567890/view)
![Diagrama 2](https://example.com/img2.png)
`;
    const parsed = parseCyberSections(md);
    expect(parsed.intro).toContain('Bienvenido a la lección');
    expect(parsed.sections).toHaveLength(2);
    expect(parsed.sections[0].title).toBe('Qué es la tríada CIA');
    expect(parsed.sections[0].kind).toBe('theory');
    expect(parsed.sections[1].kind).toBe('case');
    expect(parsed.trailingImages).toHaveLength(2);
    expect(parsed.trailingImages[0].src).toBe(
      'https://lh3.googleusercontent.com/d/1AbCdEfGhIjKlMnOpQrStUvWxYz1234567890'
    );
    expect(parsed.sections[1].body).not.toContain('Diagrama 1');
  });

  it('classifies section kinds accurately', () => {
    expect(classifySectionKind('Resumen de la lección', '')).toBe('summary');
    expect(classifySectionKind('Para recordar', '')).toBe('summary');
    expect(classifySectionKind('Mito vs Realidad', '')).toBe('comparison');
    expect(classifySectionKind('Alerta de phishing', '')).toBe('alert');
    expect(classifySectionKind('Ejemplo en República Dominicana', '')).toBe('case');
  });

  it('builds deduplicated flip cards from MAL/BIEN and definition lists', () => {
    const parsed = parseCyberSections(`
### Mito vs Realidad
MAL: Usar la misma clave en todas partes
BIEN: Usar un gestor de contraseñas

### Conceptos clave
- **Phishing**: Engaño por correo o mensaje para robar credenciales.
- **Ransomware**: Malware que cifra archivos y exige rescate.
`);
    const cards = buildAutoFlipCards(parsed.sections);
    expect(cards.length).toBe(3);
    expect(cards[0].frontLabel).toBe('MAL');
    expect(cards[0].backLabel).toBe('BIEN');
    expect(cards[1].frontTitle).toBe('Phishing');
  });

  it('does not parse MAL vs BIEN inside markdown image alt text as a flip card', () => {
    const parsed = parseCyberSections(`
### Hábitos de estudio
![MAL vs BIEN: maratones de estudio, saltarse «Prueba tú», estudiar sin cuaderno, 5 horas un sábado](https://drive.google.com/uc?export=view&id=1t6jUJ0KRKdwjv3Z0imJZipvR5GgwAu8w)
`);
    const cards = buildAutoFlipCards(parsed.sections);
    expect(cards).toHaveLength(0);
  });

  it('estimates at least 1 reading minute', () => {
    expect(estimateReadingMinutes('Hola mundo')).toBe(1);
    expect(estimateReadingMinutes('palabra '.repeat(400))).toBe(2);
  });
});
