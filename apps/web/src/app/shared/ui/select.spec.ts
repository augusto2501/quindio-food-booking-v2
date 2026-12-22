import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { Select, type SelectOption } from './select';

@Component({
  imports: [Select],
  template: `<qfb-select inputId="m" placeholder="Todo el Quindío" [options]="options" [(value)]="value" />`,
})
class Host {
  readonly options: SelectOption[] = [
    { value: 'Armenia', label: 'Armenia' },
    { value: 'Calarcá', label: 'Calarcá' },
    { value: 'Salento', label: 'Salento' },
  ];
  readonly value = signal('');
}

function setup() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const button = fixture.nativeElement.querySelector('button[role=combobox]') as HTMLButtonElement;
  const key = (k: string) => {
    button.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
    fixture.detectChanges();
  };
  const options = () => [...fixture.nativeElement.querySelectorAll('[role=option]')] as HTMLElement[];
  return { fixture, button, key, options };
}

describe('Select', () => {
  it('muestra el placeholder y abre la lista con la flecha abajo', () => {
    const { button, key, options } = setup();
    expect(button.textContent).toContain('Todo el Quindío');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    key('ArrowDown');
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(options().map((o) => o.textContent?.trim())).toEqual(['Todo el Quindío', 'Armenia', 'Calarcá', 'Salento']);
  });

  it('elige con el teclado y comunica la opción activa', () => {
    const { fixture, button, key } = setup();
    key('ArrowDown');
    key('ArrowDown');
    key('ArrowDown');
    expect(button.getAttribute('aria-activedescendant')).toMatch(/-2$/);
    key('Enter');
    expect(fixture.componentInstance.value()).toBe('Calarcá');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.textContent).toContain('Calarcá');
  });

  it('busca al escribir, sin importar tildes', () => {
    const { fixture, key } = setup();
    key('s');
    key('Enter');
    expect(fixture.componentInstance.value()).toBe('Salento');
  });

  it('Escape cierra sin cambiar el valor', () => {
    const { fixture, button, key } = setup();
    key('ArrowDown');
    key('End');
    key('Escape');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(fixture.componentInstance.value()).toBe('');
  });

  it('marca la opción elegida con aria-selected y se elige con clic', () => {
    const { fixture, button, options } = setup();
    button.click();
    fixture.detectChanges();
    options()[1]?.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.value()).toBe('Armenia');
    button.click();
    fixture.detectChanges();
    expect(options()[1]?.getAttribute('aria-selected')).toBe('true');
  });
});
