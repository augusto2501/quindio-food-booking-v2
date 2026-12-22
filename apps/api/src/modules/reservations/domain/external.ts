/**
 * Modelos de otros módulos tal como los ve reservas. Se definen aquí (y no se
 * importan) para que el dominio de reservas no dependa de otro módulo.
 */
export interface BookingProfile {
  id: string;
  name: string;
  ownerId: string;
  isPublished: boolean;
  reservationMinutes: number;
  openingHours: readonly { weekday: number; opens: string; closes: string }[];
  tables: readonly { id: string; label: string; capacity: number; active: boolean }[];
}

export interface UserContact {
  id: string;
  fullName: string;
  email: string;
  phone: string;
}
