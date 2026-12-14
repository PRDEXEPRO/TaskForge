import { FormEvent, useState } from 'react';
import { TaskInput, TaskPriority } from '../api/types';
import { PRIORITIES, PRIORITY_LABEL } from '../labels';
import { ErrorMessage } from './common';

interface Props {
  initial?: TaskInput;
  submitLabel: string;
  onSubmit(input: TaskInput): Promise<void>;
  onCancel?(): void;
}

const EMPTY: TaskInput = { title: '', description: '', priority: 'MEDIUM', durationHours: 4 };

/** Görev oluşturma ve düzenleme için ortak form (DRY). */
export function TaskForm({ initial = EMPTY, submitLabel, onSubmit, onCancel }: Props) {
  const [form, setForm] = useState<TaskInput>(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const update = <K extends keyof TaskInput>(key: K, value: TaskInput[K]) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ ...form, durationHours: Number(form.durationHours) });
      if (!initial.title) setForm(EMPTY);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="task-form" onSubmit={submit}>
      <div className="form-row">
        <label className="grow">
          Başlık
          <input value={form.title} onChange={(e) => update('title', e.target.value)} required maxLength={200} />
        </label>
        <label>
          Öncelik
          <select value={form.priority} onChange={(e) => update('priority', e.target.value as TaskPriority)}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </select>
        </label>
        <label className="narrow">
          Süre (saat)
          <input
            type="number"
            min={0.25}
            step={0.25}
            value={form.durationHours}
            onChange={(e) => update('durationHours', e.target.value as unknown as number)}
            required
          />
        </label>
      </div>
      <label>
        Açıklama
        <textarea
          rows={2}
          value={form.description ?? ''}
          onChange={(e) => update('description', e.target.value)}
          maxLength={5000}
        />
      </label>
      <ErrorMessage message={error} />
      <div className="form-actions">
        {onCancel && (
          <button type="button" className="btn ghost" onClick={onCancel}>
            Vazgeç
          </button>
        )}
        <button className="btn primary" disabled={busy}>
          {busy ? 'Kaydediliyor…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
