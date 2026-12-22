import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LICENSE_URLS, PHOTOS, type PhotoKey } from '../../shared/photos';

/** Atribución que exigen las licencias Creative Commons de las fotos del sitio. */
@Component({
  selector: 'qfb-photo-credits-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="mx-auto max-w-5xl px-5 py-14 lg:px-8">
      <p class="eyebrow">Licencias libres</p>
      <h1 class="mt-3 text-5xl">Créditos de las fotografías</h1>
      <p class="mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
        Las fotos provienen de Wikimedia Commons. Se redimensionaron y convirtieron a WebP sin otros cambios.
        Las de licencia CC BY-SA se distribuyen con la misma licencia.
      </p>
      <ul class="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        @for (item of items; track item.key) {
          <li class="card overflow-hidden">
            <img class="aspect-[4/3] w-full object-cover" [src]="'/fotos/' + item.key + '-720.webp'" [alt]="item.photo.alt" width="720" height="540" loading="lazy" decoding="async" />
            <div class="space-y-1 p-4 text-sm">
              <p class="font-semibold text-forest-900">{{ item.photo.label }}</p>
              <p class="text-ink-soft">Foto: {{ item.photo.author }}</p>
              <p>
                <a class="font-semibold text-terracotta-700 underline-offset-2 hover:underline" [href]="item.photo.source" target="_blank" rel="noopener noreferrer">Original</a>
                ·
                <a class="font-semibold text-terracotta-700 underline-offset-2 hover:underline" [href]="licenseUrls[item.photo.license]" target="_blank" rel="noopener noreferrer license">{{ item.photo.license }}</a>
              </p>
            </div>
          </li>
        }
      </ul>
    </article>
  `,
})
export class PhotoCreditsPage {
  protected readonly licenseUrls = LICENSE_URLS;
  protected readonly items = (Object.keys(PHOTOS) as PhotoKey[]).map((key) => ({ key, photo: PHOTOS[key] }));
}
