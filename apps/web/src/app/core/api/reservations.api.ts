import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { CreateReservationInput, OwnerReservationView, ReservationView, RestaurantStats } from '@qfb/contracts';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ReservationsApi {
  private readonly http = inject(HttpClient);

  book(input: CreateReservationInput): Promise<ReservationView> {
    return firstValueFrom(this.http.post<ReservationView>('/api/reservations', input));
  }
  mine(): Promise<ReservationView[]> {
    return firstValueFrom(this.http.get<ReservationView[]>('/api/reservations/mine'));
  }
  cancel(id: string, reason: string): Promise<ReservationView> {
    return firstValueFrom(this.http.post<ReservationView>(`/api/reservations/${id}/cancel`, { reason }));
  }
  close(id: string, outcome: 'COMPLETED' | 'NO_SHOW'): Promise<OwnerReservationView> {
    return firstValueFrom(this.http.post<OwnerReservationView>(`/api/reservations/${id}/close`, { outcome }));
  }
  restaurantDay(restaurantId: string, date: string): Promise<OwnerReservationView[]> {
    return firstValueFrom(
      this.http.get<OwnerReservationView[]>(`/api/owner/restaurants/${restaurantId}/reservations`, { params: { date } }),
    );
  }
  stats(restaurantId: string, days: number): Promise<RestaurantStats> {
    return firstValueFrom(
      this.http.get<RestaurantStats>(`/api/owner/restaurants/${restaurantId}/stats`, { params: { days } }),
    );
  }
}
