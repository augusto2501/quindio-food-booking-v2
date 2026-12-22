# ADR-0003: Evitar reservas solapadas con una restricción EXCLUDE

- Estado: aceptada
- Fecha: 2026-12-21

## Contexto

Dos personas pueden pedir la misma mesa y hora en el mismo instante. Comprobar en el código y luego insertar deja una ventana de carrera.

## Decisión

Una restricción de PostgreSQL hace imposible el solape:

```sql
EXCLUDE USING gist (table_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&)
  WHERE (status = 'CONFIRMED')
```

El servicio calcula la disponibilidad para la experiencia de usuario; si el `INSERT` choca con la restricción (código `23P01`), prueba la siguiente mesa disponible y, si no queda ninguna, responde 409.

## Consecuencias

- Integridad garantizada aunque haya varias instancias de la API o alguien escriba directo en la base.
- El rango semiabierto `[)` permite que una reserva empiece exactamente cuando termina la anterior.
- Requiere la extensión `btree_gist` (incluida en PostgreSQL).
- Verificado en `scripts/smoke.sh` con dos reservas simultáneas y con un `INSERT` directo.
