# DESIGN.md: Quindío Food Booking

> Brief redactado por el asistente con **delegación creativa explícita** del autor
> ("instálalas y aplícalas al rediseño"). Aplica las skills *impeccable*,
> *taste-skill*, *emil-design-eng* y *scroll-craft*.

## Mundo visual

Una sobremesa larga en una finca del Quindío al caer la tarde: papel marfil, verde
de cafetal casi negro, barro cocido de los balcones de Salento y latón envejecido
como único metal. Fotografía real (Wikimedia Commons, licencia libre), nunca
ilustración ni diorama.

- **Tipografía:** Fraunces (titulares, identidad ya establecida) + Manrope (interfaz).
  Un solo registro en el titular: sin palabras en cursiva de acento.
- **Color:** `forest-900` para fondos de peso, `paper`/`cream` para superficies,
  `terracotta` (barro) solo en la acción principal, `gold` (latón) para foco,
  selección y estados elegidos. Texto en tintas de texto, nunca en color de marca
  claro. Contraste AA medido.
- **Prohibido:** etiquetas pequeñas en mayúsculas sobre los títulos, numeración
  01/02 decorativa, barras de color a un costado de cajas, caracteres Unicode como
  íconos, texto con degradado, brillos sin desplazamiento, cifras héroe de plantilla.

## Modos (impeccable)

| Superficie | Modo | Ambición |
|---|---|---|
| Portada | Persuadir | Experiencia de scroll con una escena en capas |
| Restaurantes, experiencias, ficha | Leer / Persuadir | Ritmo editorial, fotografía grande |
| Panel del dueño, mis reservas | Operar | Precisión y calma: sin efectos de scroll |

## Portada (scroll-craft)

**Recorrido:** valle → ¿dónde comer? → lo que pasa esta semana → cómo funciona.

| Acto | Dispositivo | Sentimiento | Qué lo produce |
|---|---|---|---|
| 1. Valle de Cocora | `parallax` en capas | calma, llegada | el valle se aleja más lento que el texto; el tiquete de la reserva pasa por delante |
| 2. Municipios | `flow` (índice tipográfico) | orientación | nombres grandes con su número de restaurantes |
| 3. Experiencias | `reveal` (clip-path) | **pico**: antojo | la foto de la cata se abre de borde a borde |
| 4. Recién publicados | `flow` | elección | tarjetas con calificación real |
| 5. Cómo funciona | `pin` | confianza | el titular queda fijo mientras pasan los tres pasos |

**Pico:** "Al bajar, la foto de la finca se abre como una cortina y aparecen las catas
de esta semana con sus cupos."
**Frase para contarle a alguien:** "Es la página donde reservas una mesa en el Quindío
y el valle se queda atrás mientras bajas."

Capas del acto 1: fondo (paisaje, 0,7×), medio (foto del plato enmarcada, 0,85×),
frente (tiquete de la reserva, 1,15×). El texto siempre va a 1×. Sin recortes con
transparencia (no hay activos con canal alfa): la profundidad sale de objetos
físicos (marcos y tarjetas) que se tapan entre sí.

Animación ligada al scroll con `animation-timeline` de CSS (compositor, sin JS).
Sin soporte o con `prefers-reduced-motion`: composición estática completa.

## Movimiento (emil-design-eng)

- Botones: `scale(0.97)` al presionar, 160 ms.
- Desplegables: 150–250 ms, `ease-out` fuerte, origen en el control.
- Hover: solo color o desplazamientos mínimos, ≤ 300 ms, únicamente con puntero fino.
- Entradas: nunca desde `scale(0)`; mínimo 0,95 con opacidad.
- Nada se anima al usar el teclado.
