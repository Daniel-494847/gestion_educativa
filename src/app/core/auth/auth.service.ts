import { Injectable } from '@angular/core';
import {
  User,
  confirmPasswordReset,
  getIdTokenResult,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  UserCredential,
  verifyPasswordResetCode,
} from 'firebase/auth';
import { Observable } from 'rxjs';
import { RolUsuario } from '../../models/academico.model';
import { FirebaseService } from '../services/firebase.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly usuario$: Observable<User | null>;

  constructor(private readonly firebase: FirebaseService) {
    this.usuario$ = new Observable((observer) => {
      const cancelar = onAuthStateChanged(
        this.firebase.auth,
        (usuario) => observer.next(usuario),
        (error) => observer.error(error),
      );
      return () => cancelar();
    });
  }

  get usuarioActual(): User | null {
    return this.firebase.auth.currentUser;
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

  async enviarRecuperacion(correo: string): Promise<void> {
    const continuarUrl = `${window.location.origin}/restablecer`;
    await sendPasswordResetEmail(this.firebase.auth, correo.trim(), { url: continuarUrl });
  }

  verificarCodigoRecuperacion(codigo: string): Promise<string> {
    return verifyPasswordResetCode(this.firebase.auth, codigo);
  }

  async restablecerContrasena(codigo: string, nuevaClave: string): Promise<void> {
    await confirmPasswordReset(this.firebase.auth, codigo, nuevaClave);
  }
}
