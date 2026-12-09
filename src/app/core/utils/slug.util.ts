/**
 * Normaliza un texto para usarlo como identificador de documento/área en Firestore.
 * Elimina tildes, pasa a minúsculas y reemplaza caracteres no alfanuméricos por guiones bajos.
 */
export function slug(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}
