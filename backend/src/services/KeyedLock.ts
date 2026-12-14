/**
 * Anahtar bazlı, süreç içi eşzamanlılık kilidi.
 *
 * İki kullanıcı aynı anda A->B ve B->A bağımlılığını eklemeye çalışırsa,
 * her iki istek de döngü kontrolünü ayrı ayrı geçip birlikte döngü
 * oluşturabilir (check-then-act yarış durumu). Aynı projeye ait
 * değişiklikleri sıraya sokarak bunu önler. Tek sunucu süreci için yeterlidir;
 * yatay ölçeklemede veritabanı kilidi (SELECT ... FOR UPDATE) ile değiştirilebilir.
 */
export class KeyedLock {
  private readonly tails = new Map<string, Promise<unknown>>();

  async runExclusive<T>(key: string, work: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(key) ?? Promise.resolve();
    const current = previous.catch(() => undefined).then(work);
    this.tails.set(key, current);
    try {
      return await current;
    } finally {
      if (this.tails.get(key) === current) this.tails.delete(key);
    }
  }
}
