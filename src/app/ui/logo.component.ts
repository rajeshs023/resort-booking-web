import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** The Rysen Stays mark and wordmark. "light" is for dark backgrounds, "ink" for light ones. */
@Component({
  selector: 'app-logo',
  standalone: true,
  imports: [RouterLink],
  template: `
    <a routerLink="/" class="logo" [class.logo-ink]="tone() === 'ink'" aria-label="Rysen Stays, home">
      <svg class="logo-mark" viewBox="245 217 535 589" aria-hidden="true" focusable="false">
        <path fill="#fff" fill-rule="evenodd" d="M253 225H512A167 167 0 0 1 512 559H348V798H253ZM348 320V464H510A72 72 0 0 0 510 320Z" />
        <path fill="#1fd1a0" d="M430 591H564L771 798H636Z" />
      </svg>
      <span class="logo-word">Rysen<span>Stays</span></span>
    </a>
  `
})
export class LogoComponent {
  readonly tone = input<'light' | 'ink'>('light');
}
