
import React, { useEffect, useState } from 'react';
import {
  apiRequest,
  downloadAuthorizedFile
} from '../../lib/api';

import type {
  AdmitCardData,
  ExamStudentRecord
} from '../../types';

type Row = ExamStudentRecord & {
  card_status: 'Not generated' | 'Draft' | 'Published';
  issued_at?: string;
};

type Props = {
  examId: number;
  showToast: (
    type: 'success' | 'error',
    text: string
  ) => void;
};

type Action =
  | 'generate'
  | 'publish'
  | 'unpublish'
  | 'reissue';

const button =
  'rounded-lg bg-[#38251b] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40';

const input =
  'rounded-lg border border-slate-300 bg-white p-2 text-sm';

const batchSize = 100;

function batches<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];

  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }

  return result;
}

function formatDay(date?: string) {
  if (!date) return '—';

  const d = new Date(date + 'T00:00:00Z');

  if (!Number.isFinite(d.getTime())) {
    return '—';
  }

  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    timeZone: 'UTC'
  });
}

function formatTime(start?: string, end?: string) {
  if (!start && !end) {
    return 'To be announced';
  }

  return `${start || '—'} – ${end || '—'}`;
}

export function AdmitCardManagement({
  examId,
  showToast
}: Props) {

  const base =
    `/api/exam-controller/offline-examinations/${examId}/admit-cards`;

  const [rows, setRows] = useState<Row[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [classFilter, setClassFilter] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');

  const [preview, setPreview] =
    useState<AdmitCardData | null>(null);

  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [progress, setProgress] = useState('');

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError('');
    setRows([]);
    setSelected([]);
    setPreview(null);

    apiRequest<{ students: Row[] }>(base)
      .then(r => {
        if (!active) return;

        if (!Array.isArray(r.students)) {
          throw new Error('Invalid student response.');
        }

        setRows(r.students);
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
  }, [base, revision]);

  useEffect(() => {
    setClassFilter('');
    setSearch('');
    setStatus('');
  }, [examId]);

  const eligible = (r: Row) =>
    String(r.eligibility || '').toLowerCase() === 'eligible';

  const generated = (r: Row) =>
    r.card_status === 'Draft' ||
    r.card_status === 'Published';

  const classKey = (r: Row) =>
    `${r.class_name}::${r.section_name || ''}`;

  const classes = Array.from(
    new Map(
      rows.map(r => [
        classKey(r),
        `${r.class_name} ${r.section_name || ''}`.trim()
      ])
    ).entries()
  );

  const visible = rows.filter(r =>
    (!classFilter || classKey(r) === classFilter) &&
    (!status || r.card_status === status) &&
    `${r.full_name} ${r.admission_no} ${r.roll_no}`
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  );

  const classRows = classFilter
    ? rows.filter(r => classKey(r) === classFilter)
    : [];

  const visibleIds = visible
    .filter(eligible)
    .map(r => r.id);

  const chosen = rows.filter(
    r => selected.includes(r.id) && eligible(r)
  );

  const pendingClass = classRows.filter(
    r => eligible(r) && !generated(r)
  );

  const draftClass = classRows.filter(
    r => eligible(r) && r.card_status === 'Draft'
  );

  const generatedClass = classRows.filter(generated);

  const publishedClass = classRows.filter(
    r => r.card_status === 'Published'
  );

  const pendingAll = rows.filter(
    r => eligible(r) && !generated(r)
  );

  const draftAll = rows.filter(
    r => eligible(r) && r.card_status === 'Draft'
  );

  // Generate, publish, unpublish and reissue cards.
  async function act(action: Action, targets: Row[]) {

    if (busy || loading) return;

    if (!targets.length) {
      showToast('error', 'No applicable students found.');
      return;
    }

    let reason = '';

    if (action === 'unpublish' || action === 'reissue') {

      const entered = window.prompt(
        `Enter the reason for ${action}:`
      );

      if (entered === null) return;

      reason = entered.trim();

      if (!reason) {
        showToast('error', 'A reason is required.');
        return;
      }
    }

    if (!window.confirm(
      `${action.toUpperCase()} admit cards for ${targets.length} student(s)?`
    )) {
      return;
    }

    setBusy(true);
    setProgress('');

    let completed = 0;

    try {

      const groups = batches(targets, batchSize);

      for (let i = 0; i < groups.length; i++) {

        setProgress(
          `${action}: Batch ${i + 1} of ${groups.length}`
        );

        await apiRequest<{ message: string }>(
          `${base}/${action}`,
          {
            method: 'POST',
            body: JSON.stringify({
              student_ids: groups[i].map(s => s.id),
              reason
            })
          }
        );

        completed += groups[i].length;
      }

      showToast(
        'success',
        `${completed} admit card(s): ${action} completed.`
      );

    } catch (e) {

      showToast(
        'error',
        `${completed} completed before error: ${(e as Error).message}`
      );

    } finally {

      setProgress('');
      setBusy(false);
      setRevision(v => v + 1);

    }
  }

  // Preview individual admit card.
  async function view(r: Row) {

    if (busy || loading) return;

    setBusy(true);
    setPreview(null);

    try {

      const data = await apiRequest<AdmitCardData>(
        `${base}/${r.id}`
      );

      setPreview(data);

    } catch (e) {

      showToast('error', (e as Error).message);

    } finally {

      setBusy(false);

    }
  }

  // Download individual or bulk PDF/ZIP.
  async function download(
    targets: Row[],
    format: 'pdf' | 'zip',
    label = 'selected'
  ) {

    if (busy || loading) return;

    if (!targets.length) {
      showToast('error', 'No generated admit cards found.');
      return;
    }

    const groups = batches(targets, batchSize);

    if (
      groups.length > 1 &&
      !window.confirm(
        `${targets.length} cards will be downloaded in ${groups.length} separate files. Continue?`
      )
    ) {
      return;
    }

    setBusy(true);

    try {

      const safeLabel = label.replace(
        /[^a-zA-Z0-9_-]/g,
        '-'
      );

      for (let i = 0; i < groups.length; i++) {

        setProgress(
          `Downloading ${i + 1} of ${groups.length}`
        );

        const q = new URLSearchParams({
          student_ids: groups[i]
            .map(r => r.id)
            .join(','),
          format
        });

        const suffix = groups.length > 1
          ? `-part-${i + 1}`
          : '';

        await downloadAuthorizedFile(
          `${base}/download?${q}`,
          `admit-cards-${examId}-${safeLabel}${suffix}.${format}`
        );
      }

      showToast('success', 'Download completed.');

    } catch (e) {

      showToast('error', (e as Error).message);

    } finally {

      setBusy(false);
      setProgress('');

    }
  }

  const selectedClassLabel =
    classes.find(c => c[0] === classFilter)?.[1] ||
    'class';

  return (

    <section className="space-y-4 p-4">

      <div className="no-print space-y-4">

        {/* Header */}

        <header className="rounded-xl bg-[#38251b] p-5 text-white">

          <h2 className="text-xl font-bold">
            Admit Card Management
          </h2>

          <p className="text-amber-200">
            Examination #{examId}
          </p>

        </header>

        {/* Statistics */}

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">

          {[
            ['Registered', rows.length],
            ['Eligible', rows.filter(eligible).length],
            ['Generated', rows.filter(generated).length],
            [
              'Published',
              rows.filter(
                r => r.card_status === 'Published'
              ).length
            ]
          ].map(([label, n]) => (

            <div
              key={label}
              className="rounded-xl border bg-white p-4"
            >

              <p className="text-sm text-slate-600">
                {label}
              </p>

              <strong className="text-2xl text-[#38251b]">
                {n}
              </strong>

            </div>

          ))}

        </div>

        {progress && (

          <div
            role="status"
            className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm"
          >
            {progress}
          </div>

        )}

        <fieldset
          disabled={busy || loading}
          className="space-y-4"
        >

          {/* Search and Filters */}

          <div className="flex flex-wrap gap-2">

            <input
              aria-label="Search students"
              className={input}
              placeholder="Name, admission or roll no."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />

            <select
              aria-label="Class and section"
              className={input}
              value={classFilter}
              onChange={e => {
                setClassFilter(e.target.value);
                setSelected([]);
              }}
            >

              <option value="">All classes</option>

              {classes.map(([key, label]) => (

                <option key={key} value={key}>
                  {label}
                </option>

              ))}

            </select>

            <select
              aria-label="Card status"
              className={input}
              value={status}
              onChange={e => setStatus(e.target.value)}
            >

              <option value="">All statuses</option>

              {[
                'Not generated',
                'Draft',
                'Published'
              ].map(s => (

                <option key={s} value={s}>
                  {s}
                </option>

              ))}

            </select>

            <button
              type="button"
              className={button}
              onClick={() => setRevision(v => v + 1)}
            >
              Refresh
            </button>

          </div>

          {/* Class-wise Admit Cards */}

          <div className="rounded-xl border bg-white p-4">

            <h3 className="mb-2 font-bold text-[#38251b]">
              Class-wise Admit Card Management
            </h3>

            {!classFilter ? (

              <p className="text-sm text-slate-600">
                Select a class and section to manage
                its admit cards.
              </p>

            ) : (

              <>

                <p className="mb-3 font-semibold">
                  {selectedClassLabel}
                </p>

                <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4">

                  <div className="rounded-lg bg-slate-100 p-3">
                    <p className="text-xs">Students</p>
                    <strong>{classRows.length}</strong>
                  </div>

                  <div className="rounded-lg bg-amber-50 p-3">
                    <p className="text-xs">Not generated</p>
                    <strong>{pendingClass.length}</strong>
                  </div>

                  <div className="rounded-lg bg-blue-50 p-3">
                    <p className="text-xs">Draft</p>
                    <strong>{draftClass.length}</strong>
                  </div>

                  <div className="rounded-lg bg-green-50 p-3">
                    <p className="text-xs">Published</p>
                    <strong>{publishedClass.length}</strong>
                  </div>

                </div>

                <div className="flex flex-wrap gap-2">

                  <button
                    className={button}
                    disabled={!pendingClass.length}
                    onClick={() =>
                      void act('generate', pendingClass)
                    }
                  >
                    Generate Class Admit Cards
                  </button>

                  <button
                    className={button}
                    disabled={!draftClass.length}
                    onClick={() =>
                      void act('publish', draftClass)
                    }
                  >
                    Publish Class Admit Cards
                  </button>

                  <button
                    className={button}
                    disabled={!publishedClass.length}
                    onClick={() =>
                      void act('unpublish', publishedClass)
                    }
                  >
                    Unpublish Class
                  </button>

                  <button
                    className={button}
                    disabled={!generatedClass.length}
                    onClick={() =>
                      void download(
                        generatedClass,
                        'pdf',
                        selectedClassLabel
                      )
                    }
                  >
                    Download Class PDF
                  </button>

                  <button
                    className={button}
                    disabled={!generatedClass.length}
                    onClick={() =>
                      void download(
                        generatedClass,
                        'zip',
                        selectedClassLabel
                      )
                    }
                  >
                    Download Class ZIP
                  </button>

                </div>

              </>

            )}

          </div>

          {/* All Students */}

          <div className="rounded-xl border bg-white p-4">

            <h3 className="mb-3 font-bold text-[#38251b]">
              All Students — Bulk Operations
            </h3>

            <div className="flex flex-wrap gap-2">

              <button
                className={button}
                disabled={!pendingAll.length}
                onClick={() =>
                  void act('generate', pendingAll)
                }
              >
                Generate All Eligible
              </button>

              <button
                className={button}
                disabled={!draftAll.length}
                onClick={() =>
                  void act('publish', draftAll)
                }
              >
                Publish All Draft Cards
              </button>

              <button
                className={button}
                disabled={!rows.some(generated)}
                onClick={() =>
                  void download(
                    rows.filter(generated),
                    'pdf',
                    'all-classes'
                  )
                }
              >
                Download All PDF
              </button>

              <button
                className={button}
                disabled={!rows.some(generated)}
                onClick={() =>
                  void download(
                    rows.filter(generated),
                    'zip',
                    'all-classes'
                  )
                }
              >
                Download All ZIP
              </button>

            </div>

          </div>

          {/* Selected Students */}

          <div className="rounded-xl border bg-white p-4">

            <h3 className="mb-2 font-bold text-[#38251b]">
              Selected Students
            </h3>

            <p className="mb-3 text-sm text-slate-600">
              {chosen.length} eligible students selected,
              including hidden selections.
            </p>

            <div className="flex flex-wrap gap-2">

              <button
                className={button}
                disabled={!chosen.some(r => !generated(r))}
                onClick={() =>
                  void act(
                    'generate',
                    chosen.filter(r => !generated(r))
                  )
                }
              >
                Generate Selected
              </button>

              <button
                className={button}
                disabled={!chosen.some(
                  r => r.card_status === 'Draft'
                )}
                onClick={() =>
                  void act(
                    'publish',
                    chosen.filter(
                      r => r.card_status === 'Draft'
                    )
                  )
                }
              >
                Publish Selected
              </button>

              <button
                className={button}
                disabled={!chosen.some(
                  r => r.card_status === 'Published'
                )}
                onClick={() =>
                  void act(
                    'unpublish',
                    chosen.filter(
                      r => r.card_status === 'Published'
                    )
                  )
                }
              >
                Unpublish Selected
              </button>

              <button
                className={button}
                disabled={!chosen.some(generated)}
                onClick={() =>
                  void act(
                    'reissue',
                    chosen.filter(generated)
                  )
                }
              >
                Reissue Selected
              </button>

              <button
                className={button}
                disabled={!chosen.some(generated)}
                onClick={() =>
                  void download(
                    chosen.filter(generated),
                    'pdf'
                  )
                }
              >
                Combined PDF
              </button>

              <button
                className={button}
                disabled={!chosen.some(generated)}
                onClick={() =>
                  void download(
                    chosen.filter(generated),
                    'zip'
                  )
                }
              >
                Download ZIP
              </button>

              <button
                className={button}
                onClick={() => setSelected([])}
              >
                Clear Selection
              </button>

            </div>

          </div>

          {/* Student Table */}

          <div className="overflow-x-auto rounded-xl border bg-white">

            <table className="w-full text-left text-sm">

              <thead className="bg-[#38251b] text-white">

                <tr>

                  <th className="p-3">

                    <input
                      aria-label="Select visible eligible students"
                      type="checkbox"
                      checked={
                        visibleIds.length > 0 &&
                        visibleIds.every(
                          id => selected.includes(id)
                        )
                      }
                      onChange={e => {

                        const checked = e.target.checked;

                        setSelected(old =>
                          checked
                            ? Array.from(
                                new Set([
                                  ...old,
                                  ...visibleIds
                                ])
                              )
                            : old.filter(
                                id => !visibleIds.includes(id)
                              )
                        );

                      }}
                    />

                  </th>

                  {[
                    'Photo',
                    'Admission',
                    'Name',
                    'Class',
                    'Roll',
                    'Eligibility',
                    'Card Status',
                    'Actions'
                  ].map(h => (

                    <th key={h} className="p-3">
                      {h}
                    </th>

                  ))}

                </tr>

              </thead>

              <tbody>

                {visible.map(r => (

                  <tr
                    key={r.id}
                    className="border-b hover:bg-slate-50"
                  >

                    <td className="p-3">

                      <input
                        aria-label={`Select ${r.full_name}`}
                        type="checkbox"
                        disabled={!eligible(r)}
                        checked={selected.includes(r.id)}
                        onChange={e => {

                          const checked = e.target.checked;

                          setSelected(old =>
                            checked
                              ? Array.from(
                                  new Set([...old, r.id])
                                )
                              : old.filter(
                                  id => id !== r.id
                                )
                          );

                        }}
                      />

                    </td>

                    <td className="p-2">

                      {r.photo_path ? (

                        <img
                          className="h-12 w-10 rounded object-cover"
                          src={r.photo_path}
                          alt="Student"
                        />

                      ) : (

                        <span>—</span>

                      )}

                    </td>

                    <td className="p-2">
                      {r.admission_no}
                    </td>

                    <td className="p-2 font-semibold">
                      {r.full_name}
                    </td>

                    <td className="p-2">
                      {r.class_name} {r.section_name}
                    </td>

                    <td className="p-2">
                      {r.roll_no || '—'}
                    </td>

                    <td className="p-2">

                      <span className={
                        eligible(r)
                          ? 'rounded bg-green-100 px-2 py-1 text-green-800'
                          : 'rounded bg-red-100 px-2 py-1 text-red-800'
                      }>
                        {r.eligibility}
                      </span>

                    </td>

                    <td className="p-2">

                      <span className={
                        r.card_status === 'Published'
                          ? 'rounded bg-green-100 px-2 py-1 text-green-800'
                          : r.card_status === 'Draft'
                            ? 'rounded bg-amber-100 px-2 py-1 text-amber-800'
                            : 'rounded bg-slate-100 px-2 py-1 text-slate-700'
                      }>
                        {r.card_status}
                      </span>

                    </td>

                    <td className="p-2">

                      <div className="flex flex-wrap gap-2">

                        <button
                          className={button}
                          disabled={
                            !eligible(r) && !generated(r)
                          }
                          onClick={() => void view(r)}
                        >
                          Preview
                        </button>

                        {!generated(r) && (

                          <button
                            className={button}
                            disabled={!eligible(r)}
                            onClick={() =>
                              void act('generate', [r])
                            }
                          >
                            Generate
                          </button>

                        )}

                        {generated(r) && (

                          <>

                            <button
                              className={button}
                              onClick={() =>
                                void download(
                                  [r],
                                  'pdf',
                                  r.admission_no
                                )
                              }
                            >
                              PDF
                            </button>

                            <button
                              className={button}
                              disabled={!eligible(r)}
                              onClick={() =>
                                void act('reissue', [r])
                              }
                            >
                              Reissue
                            </button>

                          </>

                        )}

                        {r.card_status === 'Draft' && (

                          <button
                            className={button}
                            disabled={!eligible(r)}
                            onClick={() =>
                              void act('publish', [r])
                            }
                          >
                            Publish
                          </button>

                        )}

                        {r.card_status === 'Published' && (

                          <button
                            className={button}
                            onClick={() =>
                              void act('unpublish', [r])
                            }
                          >
                            Unpublish
                          </button>

                        )}

                      </div>

                    </td>

                  </tr>

                ))}

                {!loading && !visible.length && (

                  <tr>

                    <td
                      colSpan={9}
                      className="p-5 text-center text-slate-500"
                    >
                      No matching students found.
                    </td>

                  </tr>

                )}

              </tbody>

            </table>

          </div>

        </fieldset>

        {loading && <p>Loading students…</p>}

        {error && (

          <p role="alert" className="text-red-700">
            {error}
          </p>

        )}

      </div>

      {/* Admit Card Preview */}

      {preview && (

        <>

          <div className="no-print flex gap-2">

            <button
              className={button}
              onClick={() => window.print()}
            >
              Print Preview
            </button>

            <button
              className={button}
              onClick={() => setPreview(null)}
            >
              Close Preview
            </button>

          </div>

          <AdmitCardPreview data={preview} />

        </>

      )}

    </section>

  );
}

// Admit card preview with optional timetable.

function AdmitCardPreview({
  data: d
}: {
  data: AdmitCardData
}) {

  const h = d.header;
  const s = d.student;

  const schedule = Array.isArray(d.schedule)
    ? d.schedule
    : [];

  return (

    <article className="exam-document">

      {/* School Header */}

      <header className="exam-document-header">

        {h.logo_url && (

          <img
            src={h.logo_url}
            alt="School logo"
          />

        )}

        <div>

          <h1 className="text-2xl font-bold">
            {h.school_name}
          </h1>

          <p className="exam-gold-band">
            {h.school_information}
          </p>

          <p>{h.school_address}</p>

          <p>
            Affiliation: {h.affiliation_no || '—'}
            {' · '}
            UDISE: {h.udise_code || '—'}
          </p>

        </div>

        {h.school_building_url && (

          <img
            src={h.school_building_url}
            alt="School building"
          />

        )}

      </header>

      <h2 className="exam-document-title">
        ADMIT CARD
      </h2>

      <p className="mb-3 text-center font-bold">
        {d.exam_name} — {d.session_year}
      </p>

      {/* Student Details */}

      <div className="exam-student-details">

        <div>

          Name: {s.full_name}
          <br />

          Father: {s.father_name || '—'}
          <br />

          Mother: {s.mother_name || '—'}
          <br />

          Admission No.: {s.admission_no}

        </div>

        <div>

          Class: {s.class_name} {s.section_name}
          <br />

          Roll No.: {s.roll_no || '—'}
          <br />

          DOB: {s.dob || '—'}
          <br />

          Session: {d.session_year}

        </div>

        {s.photo_path && (

          <img
            className="exam-student-photo"
            src={s.photo_path}
            alt="Student"
          />

        )}

      </div>

      {/* Optional Examination Schedule */}

      {schedule.length > 0 ? (

        <table className="exam-table mt-4">

          <thead>

            <tr>

              {[
                'No.',
                'Date',
                'Day',
                'Subject',
                'Time',
                'Max Marks'
              ].map(x => (

                <th key={x}>{x}</th>

              ))}

            </tr>

          </thead>

          <tbody>

            {schedule.map((r, i) => (

              <tr key={r.id}>

                <td>{i + 1}</td>

                <td>
                  {r.exam_date || 'To be announced'}
                </td>

                <td>{formatDay(r.exam_date)}</td>

                <td>

                  {r.subject_name}

                  {' ('}

                  {r.component === 'theory'
                    ? 'Theory'
                    : 'Practical'}

                  {')'}

                </td>

                <td>
                  {formatTime(r.start_time, r.end_time)}
                </td>

                <td>{r.max_marks}</td>

              </tr>

            ))}

          </tbody>

        </table>

      ) : (

        <div className="mt-4 rounded-lg border p-4 text-center">

          <h3 className="font-bold">
            Examination Schedule
          </h3>

          <p className="mt-2 text-sm">
            The examination timetable will be
            communicated separately by the school.
          </p>

        </div>

      )}

      {/* Instructions and Seal */}

      <div className="exam-summary">

        <div>

          <strong>Instructions</strong>

          <p className="whitespace-pre-wrap text-xs">

            {d.instructions ||
              'Students must carry their admit card and follow the examination instructions issued by the school.'}

          </p>

        </div>

        {h.school_seal_url && (

          <img
            className="exam-seal ml-auto"
            src={h.school_seal_url}
            alt="School seal"
          />

        )}

      </div>

      {/* Official Signatures */}

      <footer className="exam-signatures">

        <div>

          {h.exam_controller_signature_url && (

            <img
              src={h.exam_controller_signature_url}
              alt="Exam Controller signature"
            />

          )}

          Exam Controller

        </div>

        <div>
          Issue date: {d.issue_date || '—'}
        </div>

        <div>

          {h.principal_signature_url && (

            <img
              src={h.principal_signature_url}
              alt="Principal signature"
            />

          )}

          Principal

        </div>

      </footer>

    </article>

  );
}

export default AdmitCardManagement;
