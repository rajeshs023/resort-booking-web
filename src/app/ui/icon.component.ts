import { Component, input } from '@angular/core';

/** The icon set used across the site. All icons are drawn on a 24px grid with a 1.6px line. */
@Component({
  selector: 'app-icon',
  standalone: true,
  template: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"
         stroke-linejoin="round" aria-hidden="true" focusable="false">
      @switch (name()) {
        @case ('wifi') { <path d="M2 9a15 15 0 0 1 20 0M5 12.5a10.5 10.5 0 0 1 14 0M8.5 16a5.5 5.5 0 0 1 7 0" /><circle cx="12" cy="19.5" r="1" /> }
        @case ('snow') { <path d="M12 2v20M4.2 7l15.6 10M19.8 7L4.2 17M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5" /> }
        @case ('waves') { <path d="M2 8c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 13c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 18c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2" /> }
        @case ('leaf') { <path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15M5 19c3-5 6-8 10-10" /> }
        @case ('balcony') { <path d="M7 11V7a5 5 0 0 1 10 0v4M3 11h18M5 11v9M9.5 11v9M14.5 11v9M19 11v9M3 20h18" /> }
        @case ('coffee') { <path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h2a2.5 2.5 0 0 1 0 5h-2M7 3v3M10.5 3v3M14 3v3" /> }
        @case ('pool') { <path d="M3 17c2 0 2-1.5 4-1.5S9 17 11 17s2-1.5 4-1.5 2 1.5 4 1.5M3 21c2 0 2-1.5 4-1.5S9 21 11 21s2-1.5 4-1.5 2 1.5 4 1.5M8 14V5a2 2 0 0 1 4 0M15 14V5a2 2 0 0 1 4 0M8 9h7" /> }
        @case ('bath') { <path d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM6 12V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2" /> }
        @case ('sofa') { <path d="M5 11V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3M3 14a2 2 0 0 1 4 0v1h10v-1a2 2 0 0 1 4 0v4H3zM6 18v2M18 18v2" /> }
        @case ('bell') { <path d="M3 17h18M5 17a7 7 0 0 1 14 0M12 6V4M10 4h4" /> }
        @case ('glass') { <path d="M7 3h10l-1 8a4 4 0 0 1-8 0zM12 15v6M8.5 21h7" /> }
        @case ('tv') { <rect x="3" y="5" width="18" height="12" rx="2" /><path d="M8 21h8M12 17v4" /> }
        @case ('beach') { <circle cx="12" cy="8" r="4" /><path d="M2 16c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 21c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2" /> }
        @case ('users') { <circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.2a6.5 6.5 0 0 1 3.5 5.8" /> }
        @case ('bed') { <path d="M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6" /><circle cx="7" cy="11.5" r="1.6" /> }
        @case ('heart') { <path d="M12 20.5s-8-4.6-8-10.3A4.5 4.5 0 0 1 12 7.8a4.5 4.5 0 0 1 8 2.4c0 5.7-8 10.3-8 10.3z" /> }
        @case ('heart-fill') { <path fill="currentColor" d="M12 20.5s-8-4.6-8-10.3A4.5 4.5 0 0 1 12 7.8a4.5 4.5 0 0 1 8 2.4c0 5.7-8 10.3-8 10.3z" /> }
        @case ('calendar') { <rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /> }
        @case ('check') { <path d="M5 12.5l4.5 4.5L19 7.5" /> }
        @case ('x') { <path d="M6 6l12 12M18 6L6 18" /> }
        @case ('menu') { <path d="M4 7h16M4 12h16M4 17h16" /> }
        @case ('shield') { <path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /> }
        @case ('clock') { <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /> }
        @case ('mail') { <rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /> }
        @case ('download') { <path d="M12 4v11M7 11l5 5 5-5M5 20h14" /> }
        @case ('chevron-left') { <path d="M15 5l-7 7 7 7" /> }
        @case ('chevron-right') { <path d="M9 5l7 7-7 7" /> }
        @case ('grid') { <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" /> }
        @case ('search') { <circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /> }
        @case ('card') { <rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M2.5 10h19M6 15h4" /> }
        @case ('lock') { <rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /> }
        @case ('user') { <circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /> }
        @case ('sliders') { <path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /> }
        @case ('dashboard') { <rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /> }
        @case ('logout') { <path d="M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M16 8l4 4-4 4M20 12H9" /> }
        @default { <path d="M5 12.5l4.5 4.5L19 7.5" /> }
      }
    </svg>
  `,
  styles: [':host { display: inline-flex; width: 1.25em; height: 1.25em; flex: none; } svg { width: 100%; height: 100%; }']
})
export class IconComponent {
  readonly name = input.required<string>();
}
