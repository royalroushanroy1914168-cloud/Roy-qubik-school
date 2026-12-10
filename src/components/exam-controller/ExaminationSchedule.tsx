
import React, { useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';

type Props = {
  examId: number;
  showToast: (
    type: 'success' | 'error',
    text: string
  ) => void;
};

type Subject = {
  class_id: number;
  class_name: string;
  section_name: string;
  subject_id: number;
  subject_name: string;
  theory_max: number;
  theory_pass: number;
  practical_max: number;
  practical_pass: number;
};

type Entry = {
  id: number;
  class_id: number;
  subject_id: number;
  component: 'theory' | 'practical';
  exam_date: string;
  start_time: string;
  end_time: string;
  reporting_time: string;
  room: string;
  max_marks: number;
  passing_marks: number;
};

type Schedule = {
  exam_name: string;
  session_year: string;
  start_date: string;
  end_date: string;
  status: string;
  locked: boolean;
  schedule: Entry[];
};

const blank = (): Entry => ({
  id: 0,
  class_id: 0,
  subject_id: 0,
  component: 'theory',
  exam_date: '',
  start_time: '',
  end_time: '',
  reporting_time: '',
  room: '',
  max_marks: 0,
  passing_marks: 0
});

const input =
  'w-full rounded-lg border border-slate-300 bg-white p-2 text-sm';

const btn =
  'rounded-lg border border-amber-700 px-3 py-2 text-sm font-semibold disabled:opacity-50';

const validTime = (t: string) =>
  /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

const minutes = (t: string) => {
  if (!validTime(t)) return NaN;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

const day = (d: string) => {
  if (!d) return '—';

  const value = new Date(d + 'T00:00:00Z');

  if (!Number.isFinite(value.getTime())) {
    return '—';
  }

  return value.toLocaleDateString('en-IN', {
    weekday: 'long',
    timeZone: 'UTC'
  });
};

const duration = (start: string, end: string) => {
  if (!validTime(start) || !validTime(end)) {
    return '—';
  }

  const total = minutes(end) - minutes(start);

  return total > 0 ? `${total} min` : '—';
};

const displayTime = (start: string, end: string) => {
  if (!start && !end) return '—';
  return `${start || '—'} – ${end || '—'}`;
};

export function ExaminationSchedule({
  examId,
  showToast
}: Props) {

  const base =
    `/api/exam-controller/offline-examinations/${examId}`;

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [data, setData] = useState<Schedule | null>(null);
  const [form, setForm] = useState<Entry>(blank);
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError('');
    setData(null);
    setSubjects([]);
    setForm(blank());

    Promise.all([
      apiRequest<{ subjects: Subject[] }>(
        base + '/subjects'
      ),
      apiRequest<Schedule>(
        base + '/schedule'
      )
    ])
      .then(([s, d]) => {
        if (!active) return;

        if (
          !Array.isArray(s.subjects) ||
          !Array.isArray(d.schedule) ||
          typeof d.status !== 'string'
        ) {
          throw new Error('Invalid examination API response.');
        }

        setSubjects(s.subjects);
        setData(d);
      })
      .catch(e => {
        if (active) {
          setError((e as Error).message);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [base, refresh]);

  useEffect(() => {
    setFilter('');
    setSearch('');
  }, [examId]);

  const classes = Array.from(
    new Map(
      subjects.map(s => [
        s.class_id,
        `${s.class_name} ${s.section_name || ''}`.trim()
      ])
    ).entries()
  );

  const subject = (r: Entry) =>
    subjects.find(
      s =>
        s.class_id === r.class_id &&
        s.subject_id === r.subject_id
    );

  const classLabel = (id: number) =>
    classes.find(c => c[0] === id)?.[1] ||
    String(id);

  const rows = data?.schedule || [];

  const visible = rows
    .filter(
      r =>
        (!filter || String(r.class_id) === filter) &&
        `${subject(r)?.subject_name || ''} ${r.component} ${r.room || ''}`
          .toLowerCase()
          .includes(search.toLowerCase())
    )
    .sort((a, b) =>
      ((a.exam_date || '9999-12-31') + (a.start_time || ''))
        .localeCompare(
          (b.exam_date || '9999-12-31') + (b.start_time || '')
        )
    );

  const disabled =
    busy ||
    loading ||
    !data ||
    !!data.locked ||
    data.status.toLowerCase() === 'published';

  function configure(p: Partial<Entry>) {
    setForm(old => {
      const next = { ...old, ...p };
      const s = subject(next);

      return {
        ...next,
        max_marks: s
          ? next.component === 'theory'
            ? s.theory_max
            : s.practical_max
          : 0,

        passing_marks: s
          ? next.component === 'theory'
            ? s.theory_pass
            : s.practical_pass
          : 0
      };
    });
  }

  async function mutate(
    path: string,
    method: string,
    body?: object
  ) {
    if (busy || loading) return;

    setBusy(true);

    try {
      const r = await apiRequest<{ message: string }>(
        base + path,
        {
          method,
          ...(body
            ? { body: JSON.stringify(body) }
            : {})
        }
      );

      showToast(
        'success',
        r.message || 'Operation completed successfully.'
      );

      setRefresh(x => x + 1);

    } catch (e) {
      showToast('error', (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function save(e: React.FormEvent) {
    e.preventDefault();

    if (disabled || !data) return;

    const s = subject(form);

    // Class, subject and applicable marks are required.
    if (
      !form.class_id ||
      !form.subject_id ||
      !s ||
      form.max_marks <= 0
    ) {
      showToast(
        'error',
        'Select a valid class, subject and component.'
      );
      return;
    }

    // Theory date is compulsory.
    if (
      form.component === 'theory' &&
      !form.exam_date
    ) {
      showToast(
        'error',
        'Examination date is required for theory.'
      );
      return;
    }

    // Practical date is optional.
    // Validate dates only when entered.
    if (
      form.exam_date &&
      (
        form.exam_date < data.start_date ||
        form.exam_date > data.end_date
      )
    ) {
      showToast(
        'error',
        'Date must be within the examination period.'
      );
      return;
    }

    // All time fields are optional.
    if (
      [form.start_time, form.end_time, form.reporting_time]
        .some(t => t && !validTime(t))
    ) {
      showToast('error', 'Invalid time format.');
      return;
    }

    // Compare only when both times exist.
    if (
      form.start_time &&
      form.end_time &&
      minutes(form.end_time) <= minutes(form.start_time)
    ) {
      showToast(
        'error',
        'End time must be after start time.'
      );
      return;
    }

    if (
      form.reporting_time &&
      form.start_time &&
      minutes(form.reporting_time) >
        minutes(form.start_time)
    ) {
      showToast(
        'error',
        'Reporting time cannot be after start time.'
      );
      return;
    }

    // Only duplicate subject components are blocked.
    // Overlapping examination schedules are allowed.
    if (
      rows.some(
        r =>
          r.id !== form.id &&
          r.class_id === form.class_id &&
          r.subject_id === form.subject_id &&
          r.component === form.component
      )
    ) {
      showToast(
        'error',
        'This subject component is already scheduled.'
      );
      return;
    }

    const { id, ...payload } = form;

    void mutate(
      '/schedule' + (id ? `/${id}` : ''),
      id ? 'PUT' : 'POST',
      payload
    );
  }

  function editSchedule(r: Entry) {
    setForm({
      ...r,
      exam_date: r.exam_date || '',
      start_time: r.start_time || '',
      end_time: r.end_time || '',
      reporting_time: r.reporting_time || '',
      room: r.room || ''
    });
  }

  return (
    <section className="space-y-4 p-4">

      {/* Header */}
      <header className="no-print rounded-xl bg-[#38251b] p-5 text-white">
        <h2 className="text-xl font-bold">
          Examination Schedule
        </h2>

        <p className="text-amber-200">
          {data?.exam_name || `Examination #${examId}`}
          {' · '}
          {data?.session_year}
          {' · '}
          {data?.status}
        </p>
      </header>

      {loading && <p>Loading schedule…</p>}

      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}

      {/* Schedule Form */}
      <form
        onSubmit={save}
        className="no-print rounded-xl border bg-white p-4"
      >
        <h3 className="mb-3 font-bold">
          {form.id
            ? 'Edit schedule'
            : 'Add examination period'}
        </h3>

        <fieldset
          disabled={disabled}
          className="grid gap-3 md:grid-cols-3"
        >

          <label>
            Class *
            <select
              required
              className={input}
              value={form.class_id || ''}
              onChange={e =>
                configure({
                  class_id: Number(e.target.value),
                  subject_id: 0
                })
              }
            >
              <option value="">Select class</option>

              {classes.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Subject *
            <select
              required
              className={input}
              value={form.subject_id || ''}
              onChange={e =>
                configure({
                  subject_id: Number(e.target.value)
                })
              }
            >
              <option value="">Select subject</option>

              {subjects
                .filter(s => s.class_id === form.class_id)
                .map(s => (
                  <option
                    key={s.subject_id}
                    value={s.subject_id}
                  >
                    {s.subject_name}
                  </option>
                ))}
            </select>
          </label>

          <label>
            Component *
            <select
              required
              className={input}
              value={form.component}
              onChange={e =>
                configure({
                  component:
                    e.target.value as Entry['component']
                })
              }
            >
              <option value="theory">Theory</option>
              <option value="practical">Practical</option>
            </select>
          </label>

          {/* Conditional date requirement */}
          <label>
            Examination Date
            {form.component === 'theory'
              ? ' *'
              : ' (Optional)'}

            <input
              type="date"
              required={form.component === 'theory'}
              className={input}
              min={data?.start_date}
              max={data?.end_date}
              value={form.exam_date}
              onChange={e =>
                configure({
                  exam_date: e.target.value
                })
              }
            />
          </label>

          <label>
            Start Time (Optional)
            <input
              type="time"
              className={input}
              value={form.start_time}
              onChange={e =>
                configure({
                  start_time: e.target.value
                })
              }
            />
          </label>

          <label>
            End Time (Optional)
            <input
              type="time"
              className={input}
              value={form.end_time}
              onChange={e =>
                configure({
                  end_time: e.target.value
                })
              }
            />
          </label>

          <label>
            Reporting Time (Optional)
            <input
              type="time"
              className={input}
              value={form.reporting_time}
              onChange={e =>
                configure({
                  reporting_time: e.target.value
                })
              }
            />
          </label>

          <label>
            Room (Optional)
            <input
              className={input}
              placeholder="Room number"
              value={form.room}
              onChange={e =>
                configure({
                  room: e.target.value
                })
              }
            />
          </label>

          <div className="rounded bg-amber-50 p-2 text-sm">
            Day: {day(form.exam_date)}
            <br />
            Duration: {
              duration(form.start_time, form.end_time)
            }
            <br />
            Maximum: {form.max_marks}
            {' · '}
            Passing: {form.passing_marks}
          </div>

          <div className="flex flex-wrap gap-2">

            <button
              type="submit"
              className={btn + ' bg-[#38251b] text-white'}
            >
              {busy
                ? 'Saving…'
                : form.id
                  ? 'Update Schedule'
                  : 'Save Schedule'}
            </button>

            <button
              type="button"
              className={btn}
              onClick={() => setForm(blank())}
            >
              Cancel / Reset
            </button>

          </div>

        </fieldset>
      </form>

      {/* Filter and Print */}
      <div className="no-print flex flex-wrap gap-2">

        <select
          aria-label="Filter class"
          className={input + ' max-w-xs'}
          value={filter}
          onChange={e => setFilter(e.target.value)}
        >
          <option value="">All classes</option>

          {classes.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>

        <input
          className={input + ' max-w-xs'}
          placeholder="Search subject or room"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        <button
          className={btn}
          disabled={busy || loading}
          onClick={() => setRefresh(x => x + 1)}
        >
          Refresh
        </button>

        <button
          className={btn}
          disabled={!visible.length}
          onClick={() => window.print()}
        >
          Print / Save PDF
        </button>

      </div>

      {/* Examination Timetable */}
      <article className="exam-document exam-landscape">

        <h2 className="exam-document-title">
          EXAMINATION TIMETABLE
        </h2>

        <p className="mb-3 text-center">
          {data?.exam_name}
          {' · '}
          {data?.session_year}
          {' · '}
          {data?.status || 'Not loaded'}
        </p>

        <div className="exam-table-scroll">

          <table className="exam-table">

            <thead>
              <tr>
                {[
                  'Class',
                  'Subject',
                  'Type',
                  'Date',
                  'Day',
                  'Time',
                  'Duration',
                  'Reporting',
                  'Room',
                  'Max',
                  'Pass'
                ].map(h => (
                  <th key={h}>{h}</th>
                ))}

                <th className="no-print">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody>

              {visible.map(r => (
                <tr key={r.id}>

                  <td>{classLabel(r.class_id)}</td>

                  <td>
                    {subject(r)?.subject_name ||
                      r.subject_id}
                  </td>

                  <td>
                    {r.component === 'theory'
                      ? 'Theory'
                      : 'Practical'}
                  </td>

                  <td>{r.exam_date || '—'}</td>

                  <td>{day(r.exam_date)}</td>

                  <td>
                    {displayTime(
                      r.start_time,
                      r.end_time
                    )}
                  </td>

                  <td>
                    {duration(
                      r.start_time,
                      r.end_time
                    )}
                  </td>

                  <td>{r.reporting_time || '—'}</td>

                  <td>{r.room || '—'}</td>

                  <td>{r.max_marks}</td>

                  <td>{r.passing_marks}</td>

                  <td className="no-print">

                    <button
                      className={btn}
                      disabled={disabled}
                      onClick={() => editSchedule(r)}
                    >
                      Edit
                    </button>

                    {' '}

                    <button
                      className={btn}
                      disabled={disabled}
                      onClick={() => {
                        if (
                          window.confirm(
                            'Delete this examination period?'
                          )
                        ) {
                          void mutate(
                            `/schedule/${r.id}`,
                            'DELETE'
                          );
                        }
                      }}
                    >
                      Delete
                    </button>

                  </td>

                </tr>
              ))}

              {!visible.length && (
                <tr>
                  <td
                    colSpan={12}
                    className="p-4 text-center"
                  >
                    No matching schedule entries.
                  </td>
                </tr>
              )}

            </tbody>

          </table>

        </div>

      </article>

      {/* Publication Controls */}
      <div className="no-print flex flex-wrap items-center gap-3">

        <button
          className={btn + ' bg-[#38251b] text-white'}
          disabled={disabled}
          onClick={() => {
            if (
              window.confirm(
                rows.length
                  ? 'Publish the available examination timetable?'
                  : 'Publish the examination without timetable entries?'
              )
            ) {
              void mutate(
                '/schedule/publish',
                'POST',
                {}
              );
            }
          }}
        >
          Publish Timetable
        </button>

        <button
          className={btn}
          disabled={
            busy ||
            loading ||
            !data ||
            data.locked ||
            data.status.toLowerCase() !== 'published'
          }
          onClick={() => {
            if (
              window.confirm(
                'Unpublish timetable for correction?'
              )
            ) {
              void mutate(
                '/schedule/unpublish',
                'POST',
                {}
              );
            }
          }}
        >
          Unpublish
        </button>

      </div>

    </section>
  );
}

export default ExaminationSchedule;
