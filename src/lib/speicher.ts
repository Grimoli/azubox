// Bittet den Browser, die Daten der App (IndexedDB) nicht von selbst zu löschen,
// z. B. wenn die Festplatte voll wird. Chrome und Edge entscheiden still
// (meist ja, wenn die App installiert ist), Firefox fragt einmal nach.
// Gegen manuelles Löschen der Browserdaten hilft nur die Sicherung.
export async function dauerhaftSpeichern(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
