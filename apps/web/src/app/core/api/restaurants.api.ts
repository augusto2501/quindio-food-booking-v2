import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  AvailabilityResponse,
  OpeningPeriod,
  OwnerRestaurant,
  Page,
  RestaurantDetail,
  RestaurantProfileInput,
  RestaurantSearch,
  RestaurantSummary,
  TableInput,
} from '@qfb/contracts';
import { firstValueFrom } from 'rxjs';

function params(values: object): HttpParams {
  let p = new HttpParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== '') p = p.set(key, String(value));
  }
  return p;
}

@Injectable({ providedIn: 'root' })
export class RestaurantsApi {
  private readonly http = inject(HttpClient);

  search(query: Partial<RestaurantSearch>): Promise<Page<RestaurantSummary>> {
    return firstValueFrom(this.http.get<Page<RestaurantSummary>>('/api/restaurants', { params: params(query) }));
  }

  detail(slug: string): Promise<RestaurantDetail> {
    return firstValueFrom(this.http.get<RestaurantDetail>(`/api/restaurants/${encodeURIComponent(slug)}`));
  }

  availability(restaurantId: string, date: string, partySize: number): Promise<AvailabilityResponse> {
    return firstValueFrom(
      this.http.get<AvailabilityResponse>(`/api/restaurants/${restaurantId}/availability`, {
        params: params({ date, partySize }),
      }),
    );
  }
}

@Injectable({ providedIn: 'root' })
export class OwnerApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/owner/restaurants';

  list(): Promise<OwnerRestaurant[]> {
    return firstValueFrom(this.http.get<OwnerRestaurant[]>(this.base));
  }
  get(id: string): Promise<OwnerRestaurant> {
    return firstValueFrom(this.http.get<OwnerRestaurant>(`${this.base}/${id}`));
  }
  create(profile: RestaurantProfileInput): Promise<OwnerRestaurant> {
    return firstValueFrom(this.http.post<OwnerRestaurant>(this.base, profile));
  }
  updateProfile(id: string, profile: RestaurantProfileInput): Promise<OwnerRestaurant> {
    return firstValueFrom(this.http.put<OwnerRestaurant>(`${this.base}/${id}`, profile));
  }
  setOpeningHours(id: string, periods: OpeningPeriod[]): Promise<OwnerRestaurant> {
    return firstValueFrom(this.http.put<OwnerRestaurant>(`${this.base}/${id}/opening-hours`, { periods }));
  }
  addTable(id: string, table: Required<TableInput>): Promise<OwnerRestaurant> {
    return firstValueFrom(this.http.post<OwnerRestaurant>(`${this.base}/${id}/tables`, table));
  }
  updateTable(id: string, tableId: string, table: Required<TableInput>): Promise<OwnerRestaurant> {
    return firstValueFrom(this.http.patch<OwnerRestaurant>(`${this.base}/${id}/tables/${tableId}`, table));
  }
  publish(id: string, publish: boolean): Promise<OwnerRestaurant> {
    return firstValueFrom(this.http.post<OwnerRestaurant>(`${this.base}/${id}/${publish ? 'publish' : 'unpublish'}`, null));
  }
}
