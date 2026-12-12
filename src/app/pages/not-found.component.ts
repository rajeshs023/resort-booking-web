import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="container page">
      <div class="empty" style="padding-block:96px">
        <h1>This page does not exist</h1>
        <p>The link may be old or mistyped. You can head back to the stays and pick up from there.</p>
        <a class="btn" routerLink="/stays">Browse stays</a>
      </div>
    </div>
  `
})
export class NotFoundComponent {}
