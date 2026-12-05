import { Injectable } from '@angular/core';
import {
  User,
  getIdTokenResult,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  UserCredential,
} from 'firebase/auth';
import { Observable } from 'rxjs';
import { RolUsuario } from '../../models/academico.model';
import { FirebaseService } from '../services/firebase.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly usuario$: Observable<User | null>;

  constructor(private readonly firebase: FirebaseService) {
    this.usuario$ = new Observable((observer) =>
      onAuthStateChanged(
        this.firebase.auth,
        (usuario) => observer.next(usuario),
        (error) => observer.error(error),
      ),
    );
  }

  iniciarSesion(correo: string, clave: string): Promise<UserCredential> {
    return signInWithEmailAndPassword(this.firebase.auth, correo, clave);
  }

  cerrarSesion(): Promise<void> {
    return signOut(this.firebase.auth);
  }

  async obtenerRol(usuario: User): Promise<RolUsuario | null> {
    const resultado = await getIdTokenResult(usuario);
    const rol = resultado.claims['rol'];
    return rol === 'administrador' || rol === 'maestro' ? rol : null;
  }
}
