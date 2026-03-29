# Changelog - Task Tracker v4.x

## v4.2 - 2026-03-29
- Estabilidad y aseguramiento de datos (persistencia robusta y migración de estructuras).
- Implementado guardado diferido (debounce) con escritura atómica y backups para data.json.
- Añadido autosave periódico cada 5 minutos para evitar pérdidas de datos durante la sesión.
- Introducido estado de aplicación en la UI para monitoreo rápido (OK / ERRORES).
- Preparación para futuras mejoras de seguridad (plan de migración a preload seguro).
- Registro de cambios en CHANGELOG para trazabilidad del desarrollo.

---

## v4.1 - 2026-03-29
- Estabilidad y correctos guardados: migración y saneamiento de datos, backups y escritura atómica.
- Debounce para guardar cambios y evitar IO excesivo.
- Notificaciones de deadline cercanas con lead days configurables.
- Persistencia en data.json y reordenamiento por drag & drop.

---

## v4.0 - 2026-03-29
- Inicio de Task Tracker v4 con manejo de tareas, sprint progress, drag & drop y notificaciones.
- Export CSV/PDF añadido (para futuras activaciones).
- Persistencia en data.json, filtros por tipo, sprint y búsqueda global.
