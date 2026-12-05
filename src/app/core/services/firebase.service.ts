import { Injectable } from '@angular/core';
import { initializeApp } from 'firebase/app';
import {
  initializeAppCheck,
  ReCaptchaV3Provider,
} from 'firebase/app-check';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getFunctions } from 'firebase/functions';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class FirebaseService {
  private readonly app = initializeApp(environment.firebase);
  readonly auth = getAuth(this.app);
  readonly db = getFirestore(this.app);
  readonly functions = getFunctions(this.app);

  constructor() {
    if (environment.firebase.appCheckSiteKey) {
      initializeAppCheck(this.app, {
        provider: new ReCaptchaV3Provider(environment.firebase.appCheckSiteKey),
        isTokenAutoRefreshEnabled: true,
      });
    }
  }
}
