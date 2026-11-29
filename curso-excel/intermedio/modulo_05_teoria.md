# Módulo 5 — Teoría: Funciones lógicas y condicionales intermedias

**Estado:** Borrador teórico para revisión del instructor. No impartido / no evaluable.  
**Prerrequisito recomendado:** Módulo 4 básico (especialmente SI simple) confirmado como impartido.  
**Regla MAESTRO_STEVEN:** No usar este contenido en evaluaciones hasta confirmación de impartición.

## Objetivo del módulo

Al finalizar este módulo, el estudiante podrá comprender y aplicar lógica condicional intermedia en Excel para evaluar condiciones simples, múltiples y anidadas, combinar criterios con Y/O, controlar errores con SI.ERROR y reconocer cuándo usar SI.CONJUNTO según la versión disponible.

---

## Lección 5.1 — Repaso controlado de SI

### Objetivo de aprendizaje
Comprender la estructura de la función SI y su lógica de decisión antes de trabajar con casos más complejos.

### Prerrequisitos
- Operadores de comparación: `=`, `<>`, `>`, `<`, `>=`, `<=`.
- Referencias de celda básicas.
- Concepto de VERDADERO/FALSO.

### Conceptos clave
- **Prueba lógica:** expresión que Excel evalúa como VERDADERO o FALSO.
- **Valor si verdadero:** resultado cuando la condición se cumple.
- **Valor si falso:** resultado cuando la condición no se cumple.
- **Decisión binaria:** SI simple devuelve una de dos salidas.

### Sintaxis

```excel
=SI(prueba_lógica; valor_si_verdadero; valor_si_falso)
```

| Argumento | Obligatorio | Descripción | Ejemplo |
|---|---|---|---|
| `prueba_lógica` | Sí | Comparación o expresión lógica. | `B2>=70` |
| `valor_si_verdadero` | Sí | Resultado si se cumple. | `"Aprobado"` |
| `valor_si_falso` | No (recomendado) | Resultado si no se cumple. | `"Revisar"` |

### Explicación didáctica
La función SI funciona como una pregunta de sí/no. Excel evalúa la prueba lógica:
- Si el resultado es **VERDADERO**, devuelve `valor_si_verdadero`.
- Si el resultado es **FALSO**, devuelve `valor_si_falso`.

Es importante que el estudiante lea la fórmula en lenguaje natural: “Si B2 es mayor o igual que 70, muestra Aprobado; de lo contrario, muestra Revisar”.

### Ejemplo demostrativo

**Contexto:** Lista de estudiantes con nota en B2.

| A | B | C |
|---|---:|---|
| Estudiante | Nota | Resultado |
| Ana | 85 |  |

**Fórmula en C2:**
```excel
=SI(B2>=70;"Aprobado";"Revisar")
```

**Resultado:** `Aprobado`

**Lectura:** La nota 85 es mayor o igual a 70, por lo tanto la condición es verdadera.

### Errores comunes
- **Texto sin comillas:** `"Aprobado"` es correcto; `Aprobado` sin comillas puede generar error o referencia no deseada.
- **Usar comas/punto y coma incorrectos:** depende de la configuración regional de Excel.
- **Comparar texto sin comillas:** `=SI(B2=Aprobado;...)` es incorrecto; debe ser `=SI(B2="Aprobado";...)`.
- **Olvidar el caso falso:** puede devolver FALSO o un resultado no deseado; mejor explicitarlo.

### Buenas prácticas
- Escribir primero la condición en lenguaje natural.
- Probar con un caso verdadero y uno falso.
- Usar paréntesis y formato claro en fórmulas largas.
- Confirmar separador de argumentos según configuración regional (`;` o `,`).

### Resumen
SI simple evalúa una condición y devuelve dos posibles resultados. Es la base para SI anidado, Y, O y SI.ERROR.

---

## Lección 5.2 — SI anidado

### Objetivo de aprendizaje
Construir decisiones con más de dos resultados mediante funciones SI dentro de otra función SI.

### Prerrequisitos
- Lección 5.1 confirmada.
- Comparadores lógicos.

### Conceptos clave
- **Anidamiento:** colocar una función dentro de otra.
- **Evaluación en orden:** Excel evalúa la primera condición; si es falsa, pasa a la siguiente.
- **Rango de decisión:** clasificaciones por niveles, tramos o categorías.

### Sintaxis (patrón)

```excel
=SI(condición1; resultado1; SI(condición2; resultado2; resultado3))
```

### Explicación didáctica
Un SI simple solo responde dos caminos. Cuando hay tres o más resultados posibles, se puede colocar otro SI en el argumento `valor_si_falso` (o en el verdadero, según el caso). 

La regla didáctica clave: **evaluar de la condición más restrictiva o más alta a la más baja**, cuando se trabaja con rangos. Si se evalúa mal el orden, un valor puede caer en una categoría incorrecta.

### Ejemplo demostrativo

**Contexto:** Clasificar puntaje de desempeño.

| A | B | C |
|---|---:|---|
| Agente | Puntaje | Nivel |
| A1 | 95 |  |

**Fórmula en C2:**
```excel
=SI(B2>=90;"Excelente";SI(B2>=70;"Bueno";"Mejorar"))
```

**Evaluación:**
1. ¿B2>=90? 95>=90 = VERDADERO → devuelve `"Excelente"`.
2. Si fuera falso, evaluaría B2>=70.
3. Si también fuera falso, devolvería `"Mejorar"`.

### Ejemplo de orden incorrecto (error didáctico)

```excel
=SI(B2>=70;"Bueno";SI(B2>=90;"Excelente";"Mejorar"))
```

Con B2=95, la primera condición `B2>=70` ya es verdadera y devuelve `"Bueno"`, lo cual es incorrecto. Esto muestra por qué el orden importa.

### Errores comunes
- **Orden de condiciones incorrecto.**
- **Paréntesis faltantes o mal cerrados.**
- **Demasiados niveles anidados:** dificulta lectura y mantenimiento.
- **No cubrir el caso final:** dejar un resultado ambiguo.

### Buenas prácticas
- Evaluar de mayor a menor en rangos descendentes.
- Indentar mentalmente o escribir la fórmula por partes.
- Probar valores límite: 90, 89.9, 70, 69.9.
- En versiones modernas, considerar SI.CONJUNTO si fue impartido y está disponible.

### Resumen
SI anidado permite múltiples resultados, pero exige orden lógico correcto y cuidado con paréntesis. Es potente, pero puede volverse difícil de leer si se abusa.

---

## Lección 5.3 — Y, O dentro de SI

### Objetivo de aprendizaje
Evaluar múltiples condiciones usando Y() y O() dentro de la prueba lógica de SI.

### Prerrequisitos
- Lección 5.1 confirmada.
- Comprensión de VERDADERO/FALSO.

### Conceptos clave
- **Y (AND):** todas las condiciones deben cumplirse.
- **O (OR):** basta con que una condición se cumpla.
- **Condición compuesta:** combinación de varias pruebas lógicas.

### Sintaxis

```excel
=SI(Y(condición1;condición2);valor_si_verdadero;valor_si_falso)
=SI(O(condición1;condición2);valor_si_verdadero;valor_si_falso)
```

### Tabla lógica

| Condición A | Condición B | Y(A;B) | O(A;B) |
|---|---|---|---|
| VERDADERO | VERDADERO | VERDADERO | VERDADERO |
| VERDADERO | FALSO | FALSO | VERDADERO |
| FALSO | VERDADERO | FALSO | VERDADERO |
| FALSO | FALSO | FALSO | FALSO |

### Explicación didáctica
A veces una sola condición no basta. Por ejemplo: aprobar un crédito puede requerir antigüedad suficiente **y** ingreso suficiente. En otros casos, basta con una condición alternativa: envío gratis si el monto es alto **o** el cliente es VIP.

- **Y()** es exigente: todas deben ser verdaderas.
- **O()** es flexible: con una verdadera es suficiente.

### Ejemplo demostrativo con Y

| A | B | C | D |
|---|---:|---:|---|
| Solicitante | Años | Ingreso | Dictamen |
| Jorge | 4 | 2200 |  |

```excel
=SI(Y(B2>=2;C2>=1500);"Aprobado";"Rechazado")
```

**Resultado:** `Aprobado`, porque ambas condiciones se cumplen.

### Ejemplo demostrativo con O

| A | B | C | D |
|---|---:|---|---|
| Pedido | Monto | VIP | Envío |
| P-1 | 95 | Sí |  |

```excel
=SI(O(B2>=200;C2="Sí");"Gratis";"Cobrar")
```

**Resultado:** `Gratis`, porque aunque el monto no llega a 200, el cliente es VIP.

### Errores comunes
- **Confundir Y con O.** Es el error conceptual más frecuente.
- **Escribir condiciones incompletas:** `Y(B2>=2;>=1500)` es inválido; cada condición debe ser completa.
- **Comparar texto sin normalizar:** "sí", "Sí", "SI" pueden causar problemas si los datos no están limpios.
- **Olvidar comillas en texto.**

### Buenas prácticas
- Leer la regla en lenguaje natural antes de escribirla.
- Probar los 4 escenarios lógicos cuando sea posible.
- Mantener los datos consistentes (por ejemplo, "Sí"/"No").
- No combinar demasiadas condiciones sin documentar la regla.

### Resumen
Y y O amplían SI para decisiones reales con múltiples criterios. Y exige cumplimiento total; O acepta alternativas.

---

## Lección 5.4 — SI.ERROR

### Objetivo de aprendizaje
Usar SI.ERROR para controlar errores de fórmula y mostrar resultados más claros al usuario.

### Prerrequisitos
- Lección 5.1 confirmada.
- Conocer errores comunes básicos: `#DIV/0!`, `#N/A`, `#VALUE!` (nivel conceptual).

### Conceptos clave
- **Error de cálculo:** resultado que Excel no puede resolver correctamente.
- **Manejo de error:** capturar el error y mostrar una salida controlada.
- **Calidad de presentación:** evitar que la hoja muestre errores crudos al usuario final.

### Sintaxis

```excel
=SI.ERROR(valor; valor_si_error)
```

| Argumento | Descripción |
|---|---|
| `valor` | Fórmula o expresión a evaluar. |
| `valor_si_error` | Resultado a mostrar si hay error. |

### Explicación didáctica
SI.ERROR no corrige la causa del error; lo **gestiona**. Esto es importante: el estudiante debe entender que ocultar un error no siempre es la solución. Primero se diagnostica; luego se decide si conviene mostrar un mensaje alternativo.

Uso adecuado: reportes, paneles o hojas donde el usuario final necesita ver "Sin dato", "0" o "Verificar" en lugar de `#DIV/0!`.

Uso inadecuado: ocultar errores durante el desarrollo, porque puede esconder problemas reales.

### Ejemplo demostrativo

**Contexto:** Cálculo de costo unitario.

| A | B | C |
|---|---:|---|
| Producto | Costo total | Unidades |
| A | 100 | 0 |

Fórmula directa en D2:
```excel
=B2/C2
```
Resultado: `#DIV/0!`

Fórmula con control:
```excel
=SI.ERROR(B2/C2;"Verificar unidades")
```
Resultado: `Verificar unidades`

### Errores comunes
- **Usar SI.ERROR para ocultar todo sin revisar.**
- **Devolver un valor engañoso:** por ejemplo, devolver 0 cuando en realidad falta un dato.
- **No documentar el significado del mensaje de error.**

### Buenas prácticas
- Primero entender por qué ocurre el error.
- Usar mensajes claros: "Sin dato", "Verificar", "No encontrado".
- En cálculos numéricos, decidir con cuidado si conviene devolver 0, vacío o texto.
- No reemplazar errores masivamente sin validar la lógica.

### Resumen
SI.ERROR mejora la presentación y robustez de hojas, pero debe usarse con criterio. Controlar un error no es lo mismo que solucionarlo.

---

## Lección 5.5 — SI.CONJUNTO (opcional por versión)

### Objetivo de aprendizaje
Conocer SI.CONJUNTO como alternativa moderna a varios SI anidados, identificando su sintaxis, ventajas y limitación de compatibilidad.

### Prerrequisitos
- Lecciones 5.1 y 5.2 confirmadas.
- Confirmar versión de Excel compatible.

### Compatibilidad
- **Disponible:** Microsoft 365, Excel 2019 y versiones posteriores compatibles.
- **No disponible o limitado:** versiones antiguas pueden no tenerla.
- **Regla:** No impartir ni evaluar si el entorno del curso no la soporta.

### Conceptos clave
- **Evaluación por pares:** condición, resultado; condición, resultado...
- **Alternativa a anidamiento:** reduce paréntesis y mejora legibilidad.
- **Valor predeterminado:** se puede usar `VERDADERO` al final para cubrir el caso restante.

### Sintaxis

```excel
=SI.CONJUNTO(condición1; resultado1; condición2; resultado2; ...)
```

Ejemplo con valor final:
```excel
=SI.CONJUNTO(B2>=90;"Excelente"; B2>=70;"Bueno"; VERDADERO;"Mejorar")
```

### Explicación didáctica
SI.CONJUNTO hace lo mismo que varios SI anidados, pero con una estructura más legible. Cada par representa una prueba y su resultado. Excel evalúa en orden y devuelve el resultado de la primera condición verdadera.

El `VERDADERO` final funciona como “en cualquier otro caso”.

### Ejemplo demostrativo

| A | B | C |
|---|---:|---|
| Estudiante | Nota | Nivel |
| Luis | 78 |  |

```excel
=SI.CONJUNTO(B2>=90;"Excelente";B2>=70;"Bueno";VERDADERO;"Mejorar")
```

**Resultado:** `Bueno`.

### Comparación con SI anidado

| Aspecto | SI anidado | SI.CONJUNTO |
|---|---|---|
| Compatibilidad | Amplia | Depende de versión |
| Legibilidad | Baja en casos largos | Mejor en casos largos |
| Paréntesis | Muchos | Menos |
| Lógica | Igual | Igual |

### Errores comunes
- **Usarla en versión no compatible.**
- **Olvidar el caso final.**
- **Orden incorrecto de condiciones**, igual que en SI anidado.

### Buenas prácticas
- Confirmar versión antes de enseñarla.
- Mostrar equivalencia con SI anidado para que el estudiante entienda la lógica.
- Incluir caso final con `VERDADERO` cuando corresponda.

### Resumen
SI.CONJUNTO es una forma moderna y legible de resolver múltiples condiciones. Se enseña solo si el entorno lo soporta y después de comprender SI anidado.

---

## Cierre teórico del Módulo 5

### Lo que el estudiante debe comprender al terminar la teoría
- Cómo funciona una decisión lógica en Excel.
- Cuándo usar SI simple, SI anidado, Y, O y SI.ERROR.
- Cómo el orden de evaluación afecta el resultado.
- Por qué la compatibilidad de versión importa.

### Contenido que queda fuera (hasta impartición/validación)
- Prácticas guiadas de estudiante.
- Simuladores.
- Evaluación oficial del módulo.

### Siguiente paso didáctico
Tras validar este material teórico con el instructor, se diseñarán:
1. Prácticas formativas por lección.
2. Simulador/laboratorio del Módulo 5.
3. Evaluación oficial solo si el módulo se confirma como impartido/finalizado.
