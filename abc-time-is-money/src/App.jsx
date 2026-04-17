import React, { useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'abc-time-is-money-v1';

const CUSTOMERS = [
  'Danhostel Silkeborg',
  'Danhostel Vejle',
  'Park Fermé',
  'EasyVan',
  'ABC Intern',
  'Anden kunde',
];

const TASK_TYPES = [
  'DTP',
  'Korrektur',
  'Opsætning',
  'Rentegning',
  'Produktionsklargøring',
  'Kundetilretning',
  'Andet',
];

function formatElapsed(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

function formatDecimalHours(ms) {
  return (ms / 3600000).toFixed(2);
}

function formatDuration(ms) {
  const totalMinutes = Math.round(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  if (minutes === 0) return `${hours} t`;
  return `${hours} t ${minutes} min`;
}

function longDate() {
  return new Date().toLocaleDateString('da-DK', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function App() {
  const [entries, setEntries] = useState([]);
  const [status, setStatus] = useState('idle');
  const [startedAt, setStartedAt] = useState(null);
  const [elapsedBeforePause, setElapsedBeforePause] = useState(0);
  const [tick, setTick] = useState(Date.now());
  const [showFinalize, setShowFinalize] = useState(false);
  const [draftDuration, setDraftDuration] = useState(0);
  const [form, setForm] = useState({
    customer: '',
    taskType: 'DTP',
    billable: true,
    note: '',
  });

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    try {
      const saved = JSON.parse(raw);
      setEntries(saved.entries || []);
      setStatus(saved.status || 'idle');
      setStartedAt(saved.startedAt || null);
      setElapsedBeforePause(saved.elapsedBeforePause || 0);
      setForm(saved.form || { customer: '', taskType: 'DTP', billable: true, note: '' });
    } catch (error) {
      console.error('Kunne ikke læse lagrede data', error);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ entries, status, startedAt, elapsedBeforePause, form })
    );
  }, [entries, status, startedAt, elapsedBeforePause, form]);

  useEffect(() => {
    if (status !== 'running') return undefined;
    const intervalId = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, [status]);

  const currentElapsed = useMemo(() => {
    if (status === 'running' && startedAt) {
      return elapsedBeforePause + (tick - startedAt);
    }
    return elapsedBeforePause;
  }, [status, startedAt, elapsedBeforePause, tick]);

  const todayString = new Date().toLocaleDateString('da-DK');
  const todayEntries = entries.filter((entry) => entry.dateLabel === todayString);
  const totalTodayMs = todayEntries.reduce((sum, entry) => sum + entry.durationMs, 0);
  const totalBillableMs = entries.filter((entry) => entry.billable).reduce((sum, entry) => sum + entry.durationMs, 0);

  function startTimer() {
    if (status === 'running') return;
    setStartedAt(Date.now());
    setStatus('running');
  }

  function pauseTimer() {
    if (status !== 'running' || !startedAt) return;
    setElapsedBeforePause((prev) => prev + (Date.now() - startedAt));
    setStartedAt(null);
    setStatus('paused');
  }

  function stopTimer() {
    const total = status === 'running' && startedAt
      ? elapsedBeforePause + (Date.now() - startedAt)
      : elapsedBeforePause;

    if (total < 1000) return;

    setDraftDuration(total);
    setShowFinalize(true);
    setStartedAt(null);
    setElapsedBeforePause(0);
    setStatus('idle');
  }

  function resetTimer() {
    setStartedAt(null);
    setElapsedBeforePause(0);
    setStatus('idle');
  }

  function saveEntry() {
    const entry = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      dateLabel: new Date().toLocaleDateString('da-DK'),
      timeLabel: new Date().toLocaleTimeString('da-DK', { hour: '2-digit', minute: '2-digit' }),
      durationMs: draftDuration,
      customer: form.customer || 'Ikke valgt endnu',
      taskType: form.taskType,
      billable: form.billable,
      note: form.note.trim(),
    };

    setEntries((prev) => [entry, ...prev]);
    setShowFinalize(false);
    setDraftDuration(0);
    setForm((prev) => ({ ...prev, note: '' }));
  }

  function deleteEntry(id) {
    setEntries((prev) => prev.filter((entry) => entry.id !== id));
  }

  return (
    <div className="app-shell">
      <div className="page">
        <header className="hero card">
          <div className="hero-top">
            <div>
              <p className="eyebrow">ABC Skilte</p>
              <h1>Time is money</h1>
              <p className="subtext">Tryk start først. Udfyld kunde og opgave bagefter.</p>
            </div>
            <span className={`status-pill ${status}`}>{status === 'running' ? 'Kører' : status === 'paused' ? 'Pauset' : 'Klar'}</span>
          </div>

          <div className="timer-panel">
            <p className="date-text">{longDate()}</p>
            <div className="timer-display">{formatElapsed(currentElapsed)}</div>

            <div className="button-row">
              <button className="action-btn start" onClick={startTimer} disabled={status === 'running'}>Start</button>
              <button className="action-btn pause" onClick={pauseTimer} disabled={status !== 'running'}>Pause</button>
              <button className="action-btn stop" onClick={stopTimer} disabled={status === 'idle' && currentElapsed === 0}>Stop</button>
            </div>

            {(status !== 'idle' || currentElapsed > 0) && (
              <button className="ghost-btn" onClick={resetTimer}>Nulstil aktiv registrering</button>
            )}
          </div>
        </header>

        <section className="stats-grid">
          <article className="card stat-card">
            <p className="stat-label">Timer i dag</p>
            <p className="stat-value">{formatDecimalHours(totalTodayMs)} t</p>
          </article>
          <article className="card stat-card">
            <p className="stat-label">Fakturerbare timer</p>
            <p className="stat-value">{formatDecimalHours(totalBillableMs)} t</p>
          </article>
          <article className="card stat-card">
            <p className="stat-label">Registreringer i alt</p>
            <p className="stat-value">{entries.length}</p>
          </article>
        </section>

        {showFinalize && (
          <section className="card finalize-card">
            <div className="section-head">
              <div>
                <h2>Afslut registrering</h2>
                <p>Tid registreret: <strong>{formatDuration(draftDuration)}</strong></p>
              </div>
            </div>

            <div className="form-grid">
              <label>
                <span>Kunde</span>
                <select value={form.customer} onChange={(e) => setForm((prev) => ({ ...prev, customer: e.target.value }))}>
                  <option value="">Vælg kunde</option>
                  {CUSTOMERS.map((customer) => (
                    <option key={customer} value={customer}>{customer}</option>
                  ))}
                </select>
              </label>

              <label>
                <span>Opgavetype</span>
                <select value={form.taskType} onChange={(e) => setForm((prev) => ({ ...prev, taskType: e.target.value }))}>
                  {TASK_TYPES.map((task) => (
                    <option key={task} value={task}>{task}</option>
                  ))}
                </select>
              </label>

              <label className="toggle-row full-width">
                <div>
                  <span>Fakturerbar tid</span>
                  <p>Slå fra hvis tiden ikke skal videre til kundegrundlag.</p>
                </div>
                <input
                  type="checkbox"
                  checked={form.billable}
                  onChange={(e) => setForm((prev) => ({ ...prev, billable: e.target.checked }))}
                />
              </label>

              <label className="full-width">
                <span>Note</span>
                <textarea
                  rows="4"
                  placeholder="Kort note om opgaven..."
                  value={form.note}
                  onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
                />
              </label>
            </div>

            <div className="button-row left">
              <button className="solid-btn" onClick={saveEntry}>Gem registrering</button>
              <button className="outline-btn" onClick={() => setShowFinalize(false)}>Luk uden at gemme</button>
            </div>
          </section>
        )}

        <section className="card">
          <div className="section-head">
            <div>
              <h2>Seneste registreringer</h2>
              <p>Dine registreringer gemmes lokalt i browseren på telefonen.</p>
            </div>
          </div>

          {entries.length === 0 ? (
            <div className="empty-state">Ingen registreringer endnu. Tryk Start, når næste DTP-opgave går i gang.</div>
          ) : (
            <div className="entries">
              {entries.map((entry) => (
                <article className="entry" key={entry.id}>
                  <div className="entry-main">
                    <div className="chips">
                      <span className="chip dark">{entry.customer}</span>
                      <span className="chip">{entry.taskType}</span>
                      {!entry.billable && <span className="chip outline">Ikke fakturerbar</span>}
                    </div>
                    <p className="entry-note">{entry.note || 'Ingen note'}</p>
                  </div>
                  <div className="entry-meta">
                    <div>{entry.dateLabel} kl. {entry.timeLabel}</div>
                    <div className="entry-hours">{formatDecimalHours(entry.durationMs)} t</div>
                  </div>
                  <div>
                    <button className="delete-btn" onClick={() => deleteEntry(entry.id)}>Slet</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default App;
