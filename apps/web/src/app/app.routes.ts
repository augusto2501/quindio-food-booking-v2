import type { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/auth/guards';

/** Rutas en español; cada sección se carga bajo demanda (lazy loading). */
export const routes: Routes = [
  { path: '', title: 'Quindío Food Booking · Reserva tu mesa en el Eje Cafetero', loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage) },
  { path: 'restaurantes', title: 'Restaurantes | Quindío Food Booking', loadComponent: () => import('./features/restaurants/restaurant-list.page').then((m) => m.RestaurantListPage) },
  { path: 'restaurantes/:slug', loadComponent: () => import('./features/restaurants/restaurant-detail.page').then((m) => m.RestaurantDetailPage) },
  { path: 'experiencias', title: 'Experiencias | Quindío Food Booking', loadComponent: () => import('./features/experiences/experience-list.page').then((m) => m.ExperienceListPage) },
  { path: 'experiencias/:id', title: 'Experiencia | Quindío Food Booking', loadComponent: () => import('./features/experiences/experience-detail.page').then((m) => m.ExperienceDetailPage) },
  { path: 'ingresar', title: 'Ingresar | Quindío Food Booking', canActivate: [guestGuard], loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage) },
  { path: 'registro', title: 'Crear cuenta | Quindío Food Booking', canActivate: [guestGuard], loadComponent: () => import('./features/auth/register.page').then((m) => m.RegisterPage) },
  { path: 'mis-reservas', title: 'Mis reservas | Quindío Food Booking', canActivate: [authGuard, roleGuard('CUSTOMER')], loadComponent: () => import('./features/reservations/my-reservations.page').then((m) => m.MyReservationsPage) },
  {
    path: 'panel',
    canActivate: [roleGuard('RESTAURANT_OWNER', 'ADMIN')],
    children: [
      { path: '', title: 'Mi panel | Quindío Food Booking', loadComponent: () => import('./features/owner/owner-dashboard.page').then((m) => m.OwnerDashboardPage) },
      { path: ':id', title: 'Editar restaurante | Quindío Food Booking', loadComponent: () => import('./features/owner/restaurant-editor.page').then((m) => m.RestaurantEditorPage) },
    ],
  },
  { path: 'creditos-fotos', title: 'Créditos de fotos | Quindío Food Booking', loadComponent: () => import('./features/legal/photo-credits.page').then((m) => m.PhotoCreditsPage) },
  { path: 'privacidad', title: 'Privacidad | Quindío Food Booking', loadComponent: () => import('./features/legal/privacy.page').then((m) => m.PrivacyPage) },
  { path: '**', title: 'No encontrado | Quindío Food Booking', loadComponent: () => import('./features/legal/not-found.page').then((m) => m.NotFoundPage) },
];
