import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  AvailabilityResponse,
  MenuItemInput,
  MenuItemView,
  MunicipalityCount,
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
  private municipalitiesRequest?: Promise<MunicipalityCount[]>;

  search(query: Partial<RestaurantSearch>): Promise<Page<RestaurantSummary>> {
    return firstValueFrom(this.http.get<Page<RestaurantSummary>>('/api/restaurants', { params: params(query) }));
  }

  /**
   * Municipios con restaurantes publicados. Lo piden la portada y el pie de
   * página a la vez: se comparte una sola petición por carga de la app.
   */
  municipalities(): Promise<MunicipalityCount[]> {
    this.municipalitiesRequest ??= firstValueFrom(this.http.get<MunicipalityCount[]>('/api/restaurants/municipalities')).catch(
      (error: unknown) => {
        this.municipalitiesRequest = undefined;
        throw error;
      },
    );
    return this.municipalitiesRequest;
  }

  /** Carta pública de un restaurante publicado. */
  menu(slug: string): Promise<MenuItemView[]> {
    return firstValueFrom(this.http.get<MenuItemView[]>(`/api/restaurants/${encodeURIComponent(slug)}/menu`));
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
  menu(id: string): Promise<MenuItemView[]> {
    return firstValueFrom(this.http.get<MenuItemView[]>(`${this.base}/${id}/menu`));
  }
  addMenuItem(id: string, item: MenuItemInput): Promise<MenuItemView> {
    return firstValueFrom(this.http.post<MenuItemView>(`${this.base}/${id}/menu`, item));
  }
  updateMenuItem(id: string, itemId: string, item: MenuItemInput): Promise<MenuItemView> {
    return firstValueFrom(this.http.put<MenuItemView>(`${this.base}/${id}/menu/${itemId}`, item));
  }
  deleteMenuItem(id: string, itemId: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.base}/${id}/menu/${itemId}`));
  }
  publish(id: string, publish: boolean): Promise<OwnerRestaurant> {
    return firstValueFrom(this.http.post<OwnerRestaurant>(`${this.base}/${id}/${publish ? 'publish' : 'unpublish'}`, null));
  }
}
