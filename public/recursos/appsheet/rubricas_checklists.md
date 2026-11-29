# Rúbricas / Checklists — AppSheet Nivel 1 (B1–B5)

Usar como verificación de entregable por módulo. Marcar solo cuando la evidencia esté validada.

## B1 — CRM Básico
- [ ] ID_Prospecto es Key con UNIQUEID() (no _RowNumber).
- [ ] Empresa es Label; Fecha_Registro usa TODAY() y Editable=FALSE.
- [ ] Registros se sincronizan desde AppSheet a Google Sheets.
- [ ] Require user sign-in habilitado.
- [ ] Entregable: app Prototype con ≥5 registros.

## B2 — Compras BD
- [ ] Tablas sin celdas combinadas, totales internos o columnas vacías intermedias.
- [ ] Proveedores sin Delete; usa Activo (Yes/No).
- [ ] Regenerate Schema ejecutado tras cambio controlado.
- [ ] Numero_OC genera código único legible.
- [ ] Entregable: Google Sheets normalizado + app conectada.

## B3 — Tickets Soporte
- [ ] Codigo_Activo con Scan?; ID_Ticket con UNIQUEID().
- [ ] Tipo_Falla Enum Buttons; Accesorios_Revisados EnumList.
- [ ] Ubicacion_GPS usa HERE().
- [ ] Fecha_Cierre ChangeTimestamp al Estado="Resuelto".
- [ ] Entregable: ≥3 tickets, 1 cerrado con timestamp.

## B4 — Proyectos y Horas
- [ ] Relación Ref Proyectos→Clientes y PartesHoras→Proyectos (Is a part of).
- [ ] Desreferenciación [Proyecto].[Cliente].[Tarifa_Hora] funciona.
- [ ] Total_Horas suma [Related PartesHorass][Horas].
- [ ] Slice Proyectos_Activos filtra Estado="Activo".
- [ ] Entregable: 3 tablas enlazadas, 2 virtual columns, 1 slice.

## B5 — Vacaciones RRHH (Mini-proyecto)
- [ ] Máx. 5 vistas en navegación principal; Calendar con rango inicio/fin.
- [ ] Acciones Aprobar/Rechazar solo cuando Estado="Pendiente".
- [ ] Dias_Solicitados calcula correctamente.
- [ ] Format Rules distinguen Pendiente/Aprobada/Rechazada.
- [ ] Entregable: 2 tablas, 2 slices, Deck, Calendar, 2 acciones, Format Rules.
