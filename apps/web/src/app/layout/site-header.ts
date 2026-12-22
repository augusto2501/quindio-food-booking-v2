import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { AuthStore } from '../core/auth/auth.store';

@Component({
  selector: 'qfb-site-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <header class="sticky top-0 z-40 border-b border-line/70 bg-paper/85 backdrop-blur-md">
      <nav class="mx-auto flex h-18 max-w-7xl items-center justify-between px-5 lg:px-8" aria-label="Principal">
        <a routerLink="/" class="group flex items-center gap-3" aria-label="Quindío Food Booking, inicio">
          <span class="grid size-10 place-items-center rounded-2xl bg-forest-900 text-terracotta-500 transition group-hover:rotate-[-6deg]">
            <svg viewBox="0 0 32 32" class="size-6" aria-hidden="true"><path d="M16 4c-5 4-8 9-8 14a8 8 0 0 0 16 0c0-5-3-10-8-14z" fill="currentColor"/><path d="M16 8v18" stroke="#f6f0e6" stroke-width="1.6" stroke-linecap="round"/></svg>
          </span>
          <span class="leading-none">
            <span class="block font-display text-xl font-semibold text-forest-900">Quindío</span>
            <span class="block text-[0.62rem] font-bold tracking-[0.32em] text-terracotta-600 uppercase">Food Booking</span>
          </span>
        </a>

        <div class="hidden items-center gap-8 text-sm font-semibold text-ink-soft md:flex">
          <a routerLink="/restaurantes" routerLinkActive="!text-forest-900" class="transition hover:text-forest-900">Restaurantes</a>
          <a routerLink="/experiencias" routerLinkActive="!text-forest-900" class="transition hover:text-forest-900">Experiencias</a>
          @if (store.hasRole('CUSTOMER')) {
            <a routerLink="/mis-reservas" routerLinkActive="!text-forest-900" class="transition hover:text-forest-900">Mis reservas</a>
          }
          @if (store.hasRole('RESTAURANT_OWNER', 'ADMIN')) {
            <a routerLink="/panel" routerLinkActive="!text-forest-900" class="transition hover:text-forest-900">Mi panel</a>
          }
        </div>

        <div class="flex items-center gap-3">
          @if (store.isAuthenticated()) {
            <span class="hidden text-sm text-ink-soft sm:inline">Hola, <strong class="text-forest-900">{{ store.firstName() }}</strong></span>
            <button type="button" class="btn-ghost !px-4 !py-2" (click)="auth.logout()">Salir</button>
          } @else {
            <a routerLink="/ingresar" class="hidden text-sm font-semibold text-forest-900 hover:text-terracotta-700 sm:inline">Ingresar</a>
            <a routerLink="/registro" class="btn-primary !px-5 !py-2.5">Crear cuenta</a>
          }
          <button
            type="button"
            class="grid size-10 place-items-center rounded-full border border-line md:hidden"
            [attr.aria-expanded]="open()"
            aria-controls="menu-movil"
            aria-label="Menú"
            (click)="open.set(!open())"
          >
            <span class="block h-0.5 w-4 bg-forest-900 shadow-[0_5px_0_#16281f,0_-5px_0_#16281f]"></span>
          </button>
        </div>
      </nav>
      @if (open()) {
        <div id="menu-movil" class="border-t border-line bg-cream px-5 py-4 md:hidden" (click)="open.set(false)">
          <a routerLink="/restaurantes" class="block py-2 font-semibold">Restaurantes</a>
          <a routerLink="/experiencias" class="block py-2 font-semibold">Experiencias</a>
          @if (store.hasRole('CUSTOMER')) { <a routerLink="/mis-reservas" class="block py-2 font-semibold">Mis reservas</a> }
          @if (store.hasRole('RESTAURANT_OWNER', 'ADMIN')) { <a routerLink="/panel" class="block py-2 font-semibold">Mi panel</a> }
          @if (!store.isAuthenticated()) { <a routerLink="/ingresar" class="block py-2 font-semibold">Ingresar</a> }
        </div>
      }
    </header>
  `,
})
export class SiteHeader {
  protected readonly store = inject(AuthStore);
  protected readonly auth = inject(AuthService);
  protected readonly open = signal(false);
}
