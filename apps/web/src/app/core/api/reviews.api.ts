import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { CreateReviewInput, MyReviewView, ReviewsPage, ReviewView } from '@qfb/contracts';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ReviewsApi {
  private readonly http = inject(HttpClient);

  forRestaurant(slug: string, page = 1): Promise<ReviewsPage> {
    return firstValueFrom(
      this.http.get<ReviewsPage>(`/api/restaurants/${encodeURIComponent(slug)}/reviews`, { params: { page } }),
    );
  }
  write(input: CreateReviewInput): Promise<MyReviewView> {
    return firstValueFrom(this.http.post<MyReviewView>('/api/reviews', input));
  }
  mine(): Promise<MyReviewView[]> {
    return firstValueFrom(this.http.get<MyReviewView[]>('/api/reviews/mine'));
  }
  ownerPage(restaurantId: string, page = 1): Promise<ReviewsPage> {
    return firstValueFrom(
      this.http.get<ReviewsPage>(`/api/owner/restaurants/${restaurantId}/reviews`, { params: { page, pageSize: 10 } }),
    );
  }
  reply(restaurantId: string, reviewId: string, reply: string): Promise<ReviewView> {
    return firstValueFrom(
      this.http.put<ReviewView>(`/api/owner/restaurants/${restaurantId}/reviews/${reviewId}/reply`, { reply }),
    );
  }
}
