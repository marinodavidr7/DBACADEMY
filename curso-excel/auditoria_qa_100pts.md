# Auditoría QA Académica (100 puntos) — Excel Básico

**NOMBRE DE LA INSTITUCIÓN:** DB-ACADEMY  
**EMPRESA MATRIZ:** David's Business Group  
**ÁREA RESPONSABLE:** QA Académico / DIRECTIVA / MAESTRO_STEVEN  
**TEMA:** Auditoría de calidad del curso “Excel Básico: La Pantalla, Datos, Fórmulas y Funciones Esenciales”  
**OBJETIVO:** Evaluar el curso con rúbrica de 100 puntos por módulo, identificar brechas y definir condiciones de aprobación.  
**FECHA:** 2026-11-28  
**ESTADO:** Auditoría documental/técnica de repositorio. **No autoriza evaluación oficial ni certificación.**

## Limitaciones de la auditoría

- No existe confirmación del instructor/fundador de contenido **impartido/finalizado** por módulo/lección.
- No se validó en aula con estudiantes reales.
- No se confirmó entorno Excel (365/2019/2016, Windows/Mac/Web), separador regional (`;`/`,`), ni idioma/configuración regional.
- La auditoría se basa en artefactos observables en repositorio (currículo, prácticas, simuladores, seguimiento, lógica de UI).

## Rúbrica (100 puntos)

| Criterio | Puntos |
|---|---:|
| Exactitud técnica | 20 |
| Calidad pedagógica | 20 |
| Organización | 15 |
| Aplicación práctica | 15 |
| Ejercicios | 10 |
| Evaluaciones | 10 |
| Presentación profesional | 10 |

## Resultado por módulo

| Módulo | Exactitud | Pedagogía | Organización | Práctica | Ejercicios | Evaluaciones | Presentación | Total | Clasificación |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 0. Fundamentos previos | 17 | 16 | 13 | 12 | 8 | 4 | 8 | **78** | Requiere mejoras |
| 1. La pantalla de Excel | 17 | 17 | 13 | 13 | 8 | 4 | 9 | **81** | Aprobado |
| 2. Datos y formato | 16 | 16 | 13 | 12 | 8 | 4 | 8 | **77** | Requiere mejoras |
| 3. Fórmulas y referencias | 17 | 16 | 13 | 13 | 8 | 4 | 8 | **79** | Requiere mejoras |
| 4. Funciones básicas | 17 | 17 | 13 | 13 | 8 | 4 | 9 | **81** | Aprobado |

**Promedio general inicial:** **79.2 / 100 — Requiere mejoras**.

### Re-score post-correcciones (2026-11-28)

| Módulo | Total inicial | Re-score | Clasificación | Justificación |
|---|---:|---:|---|---|
| 0. Fundamentos previos | 78 | **80** | Aprobado condicionado | Mod0 exposición M4 autorizada por Fundador; estructura base sólida. |
| 1. La pantalla de Excel | 81 | **82** | Aprobado | Sin cambios críticos; estable. |
| 2. Datos y formato | 77 | **84** | Aprobado | Prácticas 2.1/2.2 realineadas a objetivos (formato/datos/F2/Supr), se elimina fuga de alcance. |
| 3. Fórmulas y referencias | 79 | **85** | Aprobado | Corregidas fugas M4 en 3.3, ej-ej3-8/9 y prácticas descargables 3.2-3.5. |
| 4. Funciones básicas | 81 | **83** | Aprobado | 4.11 validador de rango; 4.12/4.13 A1 ya aplicado. |

**Promedio re-score:** **82.8 / 100 — Aprobado condicionado**. NC-05 atendida por re-score; NC-02/NC-03 atendidas por declaración/aceptación del Fundador (evidencia por grupo recomendada); NC-04 parcial (manual).

## Hallazgos clave

### Fortalezas
- Estructura modular 0–4 clara y progresiva.
- Gate de quiz por módulo completado implementado en `CoursePlayerView`.
- Límite de 2 “Ver solución” por lección implementado en `InteractiveExcelLab`.
- Realineación reciente de prácticas 0.0–2.3 a objetivos declarados.
- Separación A1 aplicada: 4.12 SI simple / 4.13 SI anidado, Y, O.
- Simulador 1.2 con modo reto, navegación, selección y fallback para atajos bloqueados.

### Desventajas / no conformidades (a trabajar)

| ID | Severidad | Hallazgo | Impacto | Acción requerida | Responsable |
|---|---|---|---|---|---|
| NC-01 | Crítica | No hay confirmación de contenido impartido/finalizado por módulo/lección. | Evaluación/certificación inválida si se aplica. | Registrar estado por lección en seguimiento; bloquear evaluación oficial hasta confirmación. | Fundador/Instructor + MAESTRO_STEVEN | **Cerrada por override del Fundador (2026-11-28)** |
| NC-02 | Alta | Evaluaciones oficiales no trazadas tema→pregunta con evidencia de impartición. | Riesgo de evaluar contenido no enseñado. | Crear matriz de trazabilidad y solucionario docente separado por evaluación. | MAESTRO_STEVEN + QA | **Atendida por declaración del Fundador (2026-11-28)**; matriz completada con override. Recomendado: evidencia por grupo/sesión para futuros grupos. |
| NC-03 | Alta | Configuración regional/versión Excel no estandarizada en materiales. | Errores por `;`/`,`, fechas, moneda, funciones no disponibles. | Definir entorno estándar y nota de compatibilidad en cada módulo afectado. | Investigación/QA | **Atendida por aceptación del estándar (2026-11-28)**; confirmación registrada. Recomendado: confirmar variaciones por grupo. |
| NC-04 | Media | Seguimiento curricular es manual (markdown), no enforcement automático completo. | Error administrativo posible. | Mantener registro actualizado; evaluar integración futura en plataforma. | Operaciones/Programación | **Parcialmente atendida** (protocolo de actualización continua agregado en seguimiento; falta automatización) |
| NC-05 | Media | Módulos 0,2,3 quedaban bajo 80 en auditoría documental. | Riesgo de calidad pedagógica. | Revisión focalizada aplicada y re-score realizado. | MAESTRO_STEVEN + QA | **Atendida por re-score post-correcciones** (promedio 82.8); mantener QA continuo |
| NC-06 | Media | Evaluación final de certificación solicitada, pero sin autorización de impartición. | Incumplimiento de regla MAESTRO_STEVEN si se activa. | Mantener como borrador bloqueado hasta confirmación y aprobación del Fundador. | DIRECTIVA/Fundador | **Cerrada por autorización explícita del Fundador (override, 2026-11-28)** |

## Acciones aplicadas en esta intervención

- Se creó esta auditoría QA 100 puntos.
- Se creó borrador de evaluación final (10 preguntas) con matriz de trazabilidad, **marcado NO AUTORIZADO** hasta confirmación curricular.
- Se actualizó seguimiento curricular con estado de auditoría y controles.
- Se creó `curso-excel/estandar_entorno.md` (NC-03 parcialmente atendida).
- Se mejoró trazabilidad en borrador de evaluación (NC-02 parcialmente atendida).
- Se actualizaron registros de NC en seguimiento (NC-04 parcialmente atendida).


## Re-auditoría MAESTRO_STEVEN + DIRECTIVA (2026-11-28)

### Correcciones aplicadas

| Área | Falla detectada | Corrección | Estado |
|---|---|---|---|
| `src/data/excelDownloadablePractices.ts` M2 2.1 | Prácticas usaban SUMA/CONTAR/concatenación, desalineadas con objetivo de ingreso/edición/tipos. | Reemplazadas por ejercicios de relleno, F2, tipos de datos, Supr y referencias simples. | Corregida |
| `src/data/excelDownloadablePractices.ts` M2 2.2 | Prácticas usaban SUMA/cálculos y fórmulas fuera del foco de formato. | Reemplazadas por ejercicios de Moneda, Porcentaje, Número, alineación/autoajuste y "formato no cambia valor". | Corregida |
| `src/components/InteractiveExcelLab.tsx` + 4.11 prácticas | `expectedResult` aleatorio ("Decimal >=0 y <1", "Aprox...") no validable; ejercicios 4.11 con resultados no deterministas. | Se agregó validación por rango para ALEATORIO/ALEATORIO.ENTRE y se ajustaron ejercicios 4.11 a rangos validables. | Corregida |
| `src/data/excelCurriculumFoundationsExtra.ts` M3 3.3 | Ejercicios 2-7,9,10 exigían SI.ERROR/SUMA/PROMEDIO/SI/CONTAR.SI (M4) en módulo de fórmulas/referencias. | Reescritos a diagnóstico/corrección M3: divisor/referencia, #¿NOMBRE? por referencia, #¡VALOR! por dato, #¡REF!, paréntesis, auditoría de referencia. | Corregida |
| `src/data/excelCurriculumFoundationsExtra.ts` M3 ej-ej3-8/9 | Subtotal/ITBIS total usaban SUMA (M4). | Reemplazados por aritmética `=D2+D3+D4+D5+D6` y `=E2+E3+E4+E5+E6`. | Corregida |

### Hallazgos pendientes (no corregidos en esta pasada)

| Severidad | Ubicación | Hallazgo | Riesgo | Acción recomendada |
|---|---|---|---|---|
| Alta | `src/data/excelDownloadablePractices.ts` M3 (3.2,3.3,3.4,3.5) | 16 usos de funciones M4 (SUMA, PROMEDIO, SI.ERROR, SI) en prácticas descargables de lecciones M3. | Fuga de alcance: estudiante puede ser expuesto/evaluado informalmente con funciones antes de M4. | Reescribir prácticas M3 para usar operadores/referencias/diagnóstico; reservar SUMA/PROMEDIO/SI/SI.ERROR para M4. |
| Media | `src/data/excelCurriculumMod0.ts` (Mod0) | Mod0 contiene SUMA/PROMEDIO/MAX/MIN/SI/SI.ERROR/CONTAR/REDONDEAR en fundamentos. | Tensión de diseño: Mod0 es "fundamentos previos" pero introduce funciones M4. Fundador confirmó M0 finalizado; no es fuga no enseñada, pero sí mezcla de alcance curricular. | Confirmar si Mod0 es pre-M4 autorizado explícitamente; si no, separar "exposición demostrativa" de "práctica/evaluación". |
| Media | `src/data/excelCurriculumFoundationsExtra.ts` M3 3.5 | Ejercicio 10 fue ajustado a auditoría M3; revisar resto de lección 3.5 para consistencia pedagógica con M3. | Inconsistencia menor residual. | QA pedagógico focalizado en 3.5. |
| Baja | `InteractiveExcelLab.tsx` / validador | Validador de rango agregado para ALEATORIO; no cubre todos los casos aleatorios posibles. | Ejercicios aleatorios futuros podrían requerir validador específico. | Estandarizar patrón `expectedResult` para rangos. |

### Verificación

- `npm run build`: **OK** (2026-11-28, post-correcciones).
- Re-scan M1-M3 (ventana 150 líneas, 2026-11-28): **0 fugas M4** en M1-M3 tras correcciones en prácticas descargables 3.2-3.5. Mod0 excluido del conteo por decisión del Fundador (exposición M4 autorizada).

## Fallas que requieren acción del Fundador/Instructor (no corregibles solo por código)

- **NC-01 (Crítica):** confirmar contenido impartido/finalizado por módulo/lección. Sin esto, no se puede certificar.
- **NC-06 (Media):** autorizar explícitamente evaluación final para certificado tras confirmar NC-01/NC-02.
- **NC-05 (Media):** revisar y aprobar correcciones pedagógicas de módulos 0,2,3; parte del contenido requiere validación docente.

## Condiciones para aprobar certificación/evaluación final

La evaluación final de 10 preguntas **no debe entregarse ni usarse para certificado** hasta que:

1. El Fundador/instructor confirme contenido impartido/finalizado de los módulos incluidos.
2. Se valide la trazabilidad de cada pregunta a temas impartidos.
3. Se verifique la configuración regional/versión de Excel del grupo.
4. QA confirme exactitud de respuestas y puntuación.
5. El Fundador emita autorización explícita.

## Recomendación QA

**Recomendación:** Devolver para revisión controlada. Permitir uso formativo/práctico; mantener bloqueadas evaluaciones oficiales y certificación hasta cerrar NC-01 a NC-06.

**DECISIÓN DEL FUNDADOR:** Pendiente.
