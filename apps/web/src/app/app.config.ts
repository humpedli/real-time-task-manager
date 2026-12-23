import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { environment } from '../environment.generated';
import Aura from '@primeuix/themes/aura';
import { appRoutes } from './app.routes';
import { definePreset } from '@primeuix/themes';
import { provideHttpClient } from '@angular/common/http';
import { MessageService } from 'primeng/api';

const AppPreset = definePreset(Aura, {
  semantic: {
    primary: Aura.primitive?.indigo,
  },
});

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(appRoutes),
    providePrimeNG({
      license: environment.primeUiLicense,
      theme: {
        preset: AppPreset,
        options: {
          darkModeSelector: 'none',
          cssLayer: {
            name: 'primeng',
            order: 'theme, base, primeng, components, utilities',
          },
        },
      },
    }),
    provideHttpClient(),
    MessageService,
  ],
};
