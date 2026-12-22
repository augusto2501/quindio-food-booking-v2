import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  ExperienceAttendee,
  ExperienceBookingView,
  ExperienceInput,
  ExperienceSearch,
  ExperienceView,
} from '@qfb/contracts';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ExperiencesApi {
  private readonly http = inject(HttpClient);
  private readonly owner = (restaurantId: string) => `/api/owner/restaurants/${restaurantId}/experiences`;

  list(search: ExperienceSearch = {}): Promise<ExperienceView[]> {
    const params = Object.fromEntries(Object.entries(search).filter(([, v]) => v !== undefined)) as Record<string, string>;
    return firstValueFrom(this.http.get<ExperienceView[]>('/api/experiences', { params }));
  }
  detail(id: string): Promise<ExperienceView> {
    return firstValueFrom(this.http.get<ExperienceView>(`/api/experiences/${encodeURIComponent(id)}`));
  }
  forRestaurant(slug: string): Promise<ExperienceView[]> {
    return firstValueFrom(this.http.get<ExperienceView[]>(`/api/restaurants/${encodeURIComponent(slug)}/experiences`));
  }
  book(id: string, seats: number): Promise<ExperienceBookingView> {
    return firstValueFrom(this.http.post<ExperienceBookingView>(`/api/experiences/${id}/bookings`, { seats }));
  }
  mine(): Promise<ExperienceBookingView[]> {
    return firstValueFrom(this.http.get<ExperienceBookingView[]>('/api/experiences/bookings/mine'));
  }
  cancelBooking(id: string): Promise<ExperienceBookingView> {
    return firstValueFrom(this.http.post<ExperienceBookingView>(`/api/experiences/bookings/${id}/cancel`, null));
  }

  ownerList(restaurantId: string): Promise<ExperienceView[]> {
    return firstValueFrom(this.http.get<ExperienceView[]>(this.owner(restaurantId)));
  }
  create(restaurantId: string, input: ExperienceInput): Promise<ExperienceView> {
    return firstValueFrom(this.http.post<ExperienceView>(this.owner(restaurantId), input));
  }
  update(restaurantId: string, id: string, input: ExperienceInput): Promise<ExperienceView> {
    return firstValueFrom(this.http.put<ExperienceView>(`${this.owner(restaurantId)}/${id}`, input));
  }
  publish(restaurantId: string, id: string): Promise<ExperienceView> {
    return firstValueFrom(this.http.post<ExperienceView>(`${this.owner(restaurantId)}/${id}/publish`, null));
  }
  cancel(restaurantId: string, id: string): Promise<ExperienceView> {
    return firstValueFrom(this.http.post<ExperienceView>(`${this.owner(restaurantId)}/${id}/cancel`, null));
  }
  attendees(restaurantId: string, id: string): Promise<ExperienceAttendee[]> {
    return firstValueFrom(this.http.get<ExperienceAttendee[]>(`${this.owner(restaurantId)}/${id}/attendees`));
  }
}
