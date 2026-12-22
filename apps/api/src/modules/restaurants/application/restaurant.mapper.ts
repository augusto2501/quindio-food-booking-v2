import type { OwnerRestaurant, RestaurantDetail, RestaurantSummary } from '@qfb/contracts';
import type { Restaurant } from '../domain/restaurant.js';

export function toSummary(r: Restaurant): RestaurantSummary {
  return {
    id: r.id,
    slug: r.slug,
    name: r.profile.name,
    municipality: r.profile.municipality,
    cuisine: r.profile.cuisine,
    priceLevel: r.profile.priceLevel,
    maxPartySize: r.maxPartySize,
    coverPhoto: r.profile.coverPhoto,
    rating: r.rating,
  };
}

export function toDetail(r: Restaurant): RestaurantDetail {
  return {
    ...toSummary(r),
    description: r.profile.description,
    address: r.profile.address,
    phone: r.profile.phone,
    reservationMinutes: r.profile.reservationMinutes,
    openingHours: [...r.openingHours],
  };
}

export function toOwnerView(r: Restaurant): OwnerRestaurant {
  return {
    ...toDetail(r),
    status: r.status,
    tables: r.tables.map((t) => ({ ...t })),
    updatedAt: r.updatedAt.toISOString(),
  };
}
