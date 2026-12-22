/**
 * Movimiento de la portada ligado al scroll (scroll-craft + emil-design-eng).
 *
 * - Capas del valle: diferencias pequeñas entre planos (≤ 200 px de recorrido
 *   total), el texto no se mueve. El tiquete "se sella": gira de 3° a 0°.
 * - Pico: la foto de la finca se abre de los bordes hacia afuera (clip-path).
 * - Solo `transform`, `opacity` y `clip-path`: corre en el compositor.
 * - Sin `animation-timeline` o con movimiento reducido no se aplica nada y la
 *   composición estática queda completa.
 */
export const HOME_MOTION = `
  .ticket { rotate: -3deg; }
  .plane-mid { rotate: 2deg; }

  @supports (animation-timeline: view()) {
    @media (prefers-reduced-motion: no-preference) {
      .hero { view-timeline: --hero block; }

      .plane-back, .plane-mid, .plane-front {
        animation-timing-function: linear;
        animation-fill-mode: both;
        animation-timeline: --hero;
        animation-range: exit 0% exit 100%;
      }
      .plane-back { animation-name: qfb-back; }
      .plane-mid { animation-name: qfb-mid; }
      .plane-front { animation-name: qfb-front; }

      .reveal {
        animation: qfb-reveal linear both;
        animation-timeline: view();
        animation-range: entry 0% cover 45%;
      }
    }
  }

  /* Fondo: se queda atrás (más lento que el texto) y se acerca un poco. */
  @keyframes qfb-back {
    from { transform: translateY(0) scale(1.06); }
    to { transform: translateY(170px) scale(1); }
  }
  /* Marco del plato: un poco más lento que el texto. */
  @keyframes qfb-mid {
    from { transform: translateY(0); }
    to { transform: translateY(70px); }
  }
  /* Tiquete al frente: se adelanta y se endereza, como un sello. */
  @keyframes qfb-front {
    from { transform: translateY(0); rotate: -3deg; }
    to { transform: translateY(-110px); rotate: 0deg; }
  }
  /* La finca se abre desde un marco más pequeño hasta ocupar todo el ancho. */
  @keyframes qfb-reveal {
    from { clip-path: inset(9% 7% 9% 7% round 2.5rem); }
    to { clip-path: inset(0 0 0 0 round 0); }
  }
`;
