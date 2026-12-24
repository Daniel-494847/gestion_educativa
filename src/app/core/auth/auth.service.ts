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
import { doc, getDoc } from 'firebase/firestore';
import { Observable } from 'rxjs';
import { RolUsuario } from '../../models/academico.model';
import { FirebaseService } from '../services/firebase.service';
import { normalizarRol } from '../utils/roles.util';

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
    // El perfil de Firestore manda: el administrador puede cambiar roles desde el sistema
    // sin depender de Cloud Functions ni de la renovación de claims de Authentication.
    try {
      const perfil = await getDoc(doc(this.firebase.db, 'usuarios', usuario.uid));
      const rolPerfil = normalizarRol(perfil.data()?.['rol']);
      if (rolPerfil) return rolPerfil;
    } catch {
      // Si no se puede leer el perfil, se intenta con el claim del token.
    }
    const resultado = await getIdTokenResult(usuario);
    return normalizarRol(resultado.claims['rol']);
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
