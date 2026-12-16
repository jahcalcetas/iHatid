import { inject } from '@angular/core';

import { CanActivateFn, Router } from '@angular/router';

import { Auth } from '../services/auth';

export const authGuard: CanActivateFn = async () => {
  const authService = inject(Auth);
  const router = inject(Router);

  const user = await authService.waitForAuthentication();

  if (user) {
    return true;
  }

  return router.createUrlTree(['/login']);
};
