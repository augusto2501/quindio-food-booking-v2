-- Integridad del negocio en la propia base de datos (ISO/IEC 25012: consistencia).
-- Aunque dos peticiones lleguen en el mismo milisegundo, PostgreSQL impide dos
-- reservas CONFIRMADAS de la misma mesa en horarios que se cruzan. Las
-- canceladas, cumplidas o inasistencias no bloquean la mesa.
-- btree_gist es una extensión "trusted": la crea el dueño de la base, sin superusuario.
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
ALTER TABLE "reservations"."reservations"
  ADD CONSTRAINT "reservations_no_overlap"
  EXCLUDE USING gist (
    "table_id" WITH =,
    tstzrange("starts_at", "ends_at", '[)') WITH &&
  ) WHERE ("status" = 'CONFIRMED');
