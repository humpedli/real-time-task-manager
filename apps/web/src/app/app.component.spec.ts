import { EMPTY } from 'rxjs';
import { WebsocketService } from './core/websocket';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { AppComponent } from './app.component';
import { appRoutes } from './app.routes';

describe('AppComponent', () => {
  it('should redirect unknown paths to the tasks page', async () => {
    TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter(appRoutes),
        MessageService,
        {
          provide: WebsocketService,
          useValue: {
            connectionStatus: () => 'connected',
            connected$: EMPTY,
            on: () => EMPTY,
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/unknown');
    fixture.detectChanges();

    expect(router.url).toBe('/tasks');
    expect(fixture.nativeElement.querySelector('app-tasks-page')).toBeTruthy();
  });
});
