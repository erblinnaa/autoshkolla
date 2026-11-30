'use client';

import { useState } from 'react';

const ROLE_LABELS = { kandidat: 'Kandidat', instruktor: 'Instruktor', admin: 'Admin' };

export default function AdminUsers({ users: initial, currentId, packages, readOnly }) {
  const [users, setUsers] = useState(initial);
  const [filter, setFilter] = useState('kandidat');
  const [error, setError] = useState('');

  async function changeRequired(id, requiredLessons) {
    setError('');
    const prev = users;
    setUsers((list) => list.map((u) => (u.id === id ? { ...u, required_lessons: requiredLessons } : u)));
    const res = await fetch(`/api/admin/users/${id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requiredLessons }),
    }).catch(() => null);
    if (!res?.ok) { setUsers(prev); setError((await res?.json().catch(() => null))?.error || 'Ndryshimi nuk u ruajt.'); }
  }

  async function changeRole(id, role) {
    setError('');
    const prev = users;
    setUsers((list) => list.map((u) => (u.id === id ? { ...u, role } : u)));
    const res = await fetch(`/api/admin/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    }).catch(() => null);
    if (!res?.ok) {
      setUsers(prev);
      setError((await res?.json().catch(() => null))?.error || 'Roli nuk u ndryshua.');
    }
  }

  const visible = users.filter((u) => u.role === filter);
  const count = (r) => users.filter((u) => u.role === r).length;

  return (
    <>
      <div className="segmented" role="group">
        {Object.entries(ROLE_LABELS).map(([r, label]) => (
          <button key={r} aria-pressed={filter === r} onClick={() => setFilter(r)}>{label} ({count(r)})</button>
        ))}
      </div>
      {readOnly && <div className="notice notice-neutral">Llogari demo: vetëm shikim. Email-et janë të fshehura.</div>}
      {error && <div className="notice notice-error">{error}</div>}

      {visible.length === 0 ? <p className="muted">Asnjë përdorues me këtë rol.</p> : (
        <div className="card list">
          {visible.map((u) => (
            <div key={u.id} className="card-pad row">
              <div className="grow">
                <strong className="truncate" style={{ display: 'block' }}>{u.name}</strong>
                <span className="small muted truncate" style={{ display: 'block' }}>{u.email || 'Pa email'}</span>
                {u.role === 'kandidat' && (
                  <div className="row small" style={{ marginTop: 6, gap: 8 }}>
                    <div className="progress grow" style={{ margin: 0 }}>
                      <div style={{ width: `${Math.min(100, (u.done / u.required_lessons) * 100)}%` }} />
                    </div>
                    <span className="muted tabular">{u.done}/</span>
                    <select
                      className="input" style={{ width: 'auto', height: 30, fontSize: 13, padding: '0 6px' }}
                      value={u.required_lessons} disabled={readOnly}
                      onChange={(e) => changeRequired(u.id, Number(e.target.value))}
                      aria-label={`Orët e paketës për ${u.name}`}
                    >
                      {[...new Set([...packages, u.required_lessons])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n} orë</option>)}
                    </select>
                  </div>
                )}
              </div>
              <select
                className="input"
                style={{ width: 'auto', height: 36, fontSize: 13 }}
                value={u.role}
                disabled={readOnly || u.id === currentId}
                onChange={(e) => changeRole(u.id, e.target.value)}
                aria-label={`Roli i ${u.name}`}
              >
                {Object.entries(ROLE_LABELS).map(([r, label]) => <option key={r} value={r}>{label}</option>)}
              </select>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
