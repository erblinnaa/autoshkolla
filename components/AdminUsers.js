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

  async function changeInstructor(id, primaryInstructorId) {
    setError('');
    const prev = users;
    setUsers((list) => list.map((u) => (u.id === id ? { ...u, primary_instructor_id: primaryInstructorId } : u)));
    const res = await fetch(`/api/admin/users/${id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ primaryInstructorId }),
    }).catch(() => null);
    if (!res?.ok) { setUsers(prev); setError((await res?.json().catch(() => null))?.error || 'Instruktori nuk u ndryshua.'); }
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
      return;
    }
    // Si në databazë: kandidatët e një ish-instruktori mbeten pa instruktor; stafi s'ka instruktor kryesor
    setUsers((list) => list.map((u) => (u.primary_instructor_id === id && role !== 'instruktor') || (u.id === id && role !== 'kandidat')
      ? { ...u, primary_instructor_id: null } : u));
  }

  const instructors = users.filter((u) => u.role === 'instruktor');

  const visible = users.filter((u) => u.role === filter);
  const count = (r) => users.filter((u) => u.role === r).length;

  return (
    <>
      <div className="tabs" role="group" aria-label="Rolet">
        {Object.entries(ROLE_LABELS).map(([r, label]) => (
          <button key={r} aria-pressed={filter === r} onClick={() => setFilter(r)}>{label} ({count(r)})</button>
        ))}
      </div>
      {readOnly && <div className="notice notice-neutral" style={{ marginTop: 16 }}>Llogari demo: vetëm shikim. Email-et janë të fshehura.</div>}
      {error && <div className="notice notice-error" style={{ marginTop: 16 }}>{error}</div>}

      {visible.length === 0 ? (
        <div className="ora-empty"><div><p>Asnjë përdorues</p><small>Nuk ka përdorues me këtë rol.</small></div></div>
      ) : (
        <div className="rows">
          {visible.map((u) => (
            <div key={u.id} className="adm-row">
              <div className="adm-who">
                <strong className="truncate">{u.name}</strong>
                <span className="small muted truncate">{u.email || 'Pa email'}</span>
              </div>
              {u.role === 'kandidat' && (
                <div className="adm-pack">
                  <div className="progress"><div style={{ width: `${Math.min(100, (u.done / u.required_lessons) * 100)}%` }} /></div>
                  <span className="muted tabular small">{u.done}/</span>
                  <select
                    className="input" style={{ width: 'auto', height: 34, fontSize: 13, padding: '0 6px' }}
                    value={u.required_lessons} disabled={readOnly}
                    onChange={(e) => changeRequired(u.id, Number(e.target.value))}
                    aria-label={`Orët e paketës për ${u.name}`}
                  >
                    {[...new Set([...packages, u.required_lessons])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n} orë</option>)}
                  </select>
                  <select
                    className="input" style={{ width: 'auto', maxWidth: 170, height: 34, fontSize: 13, padding: '0 6px' }}
                    value={u.primary_instructor_id ?? ''} disabled={readOnly}
                    onChange={(e) => changeInstructor(u.id, e.target.value === '' ? null : Number(e.target.value))}
                    aria-label={`Instruktori kryesor i ${u.name}`}
                  >
                    <option value="">Pa instruktor</option>
                    {instructors.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                  </select>
                </div>
              )}
              <select
                className="input adm-role"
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
