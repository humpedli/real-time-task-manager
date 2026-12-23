import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { environment } from '../environment.generated';
import Aura from '@primeuix/themes/aura';
import { appRoutes } from './app.routes';
import { definePreset } from '@primeuix/themes';
import { provideHttpClient } from '@angular/common/http';
import { MessageService } from 'primeng/api';

const AppPreset = definePreset(Aura, {
  semantic: {
    primary: {
      ...Aura.primitive?.indigo,
      color: '{primary.600}',
      hoverColor: '{primary.700}',
      activeColor: '{primary.800}',
    },
    text: {
      mutedColor: '{surface.600}',
      hoverMutedColor: '{surface.700}',
    },
  },
  components: {
    togglebutton: {
      root: {
        color: '{text.muted.color}',
      },
    },
    button: {
      root: {
        danger: {
          background: '{red.600}',
          hoverBackground: '{red.700}',
          activeBackground: '{red.800}',
          borderColor: '{red.600}',
          hoverBorderColor: '{red.700}',
          activeBorderColor: '{red.800}',
        },
      },
    },
  },
});

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(appRoutes, withComponentInputBinding()),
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
