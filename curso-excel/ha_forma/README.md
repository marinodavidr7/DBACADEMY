# HA FORMA — Paquete de Preparación (Adaptable)

**Estado:** Preparado / Pendiente de validación en plataforma real HA FORMA  
**Regla MAESTRO_STEVEN/DIRECTIVA:** No se inventan funcionalidades, botones ni formatos propietarios de HA FORMA. Este paquete es portable y debe adaptarse tras confirmar la plataforma real.

## Contenido

| Archivo | Propósito |
|---|---|
| `README.md` | Índice y reglas de uso |
| `descubrimiento_plataforma.md` | Checklist para auditar HA FORMA real |
| `estructura_curso.md` | Estructura del curso M0–M4 lista para mapear |
| `manifiesto_curso.json` | Manifiesto portable del curso/módulos |
| `mapa_contenido_modulos.csv` | Mapa de módulos para importación/mapeo |
| `encuesta_final.csv` | Encuesta final de satisfacción (10 preguntas) en CSV portable |
| `plantilla_importacion_preguntas.csv` | Plantilla genérica de preguntas; adaptar columnas al formato real |
| `checklist_publicacion.md` | Checklist de QA/publicación (usar tras validar plataforma) |

## Flujo al recibir acceso a HA FORMA

1. Completar `descubrimiento_plataforma.md` con datos reales de la plataforma.
2. Mapear campos de `estructura_curso.md` a la UI/API/importador de HA FORMA.
3. Adaptar CSVs al formato de importación real (columnas, delimitador, codificación).
4. Realizar prueba de carga en entorno de prueba/sandbox.
5. Validar publicación y reportes antes de declarar completado.
