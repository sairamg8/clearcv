import { useRef, useState } from 'react';
import { DayField } from '@/components/job/Field';
import { useCommitOnUnmount } from '@/hooks/useCommitOnUnmount';
import { Button, Select, TextArea, TextField } from '@/components/ui';
import { PREDEFINED_STAGES, useJobStages } from '@/hooks/useJobStages';
import { listOwner } from '@/hooks/useJobStore';
import { interviewValues, isBlankInterview } from '@/utils/jobInterviews';

/**
 * An interview's date, time, kind and notes, to add one (`interview` null) or change one in its place.
 * `onSave(values)` gets only the fields changed here, with the interview's id: another tab's change to the others
 * stays. Nothing to save (no date, kind or notes) keeps Save off. Left open as the page goes (the browser's Back,
 * another tab of the job), what was typed is saved, as in the page's other fields.
 */
export function InterviewsForm({ interview = null, onSave, onCancel }) {
  const [start] = useState(() => interviewValues(interview));
  const [draft, setDraft] = useState(start);
  // The draft as typed so far, not as last drawn: the date box may hand on its day only as the page goes.
  const typed = useRef(start);
  // The user's own stages are the account's whose job list this is (as the job form's are the signed-in one's).
  const [owner] = useState(listOwner);
  const { customStages } = useJobStages(owner);
  // The kind this interview has is offered even when it is in neither list: imported, or a stage removed since.
  const kinds = [...new Set([...PREDEFINED_STAGES, ...customStages, start.kind].filter(Boolean))].map((k) => ({ value: k, label: k }));
  const blank = isBlankInterview(draft);
  const set = (key, value) => {
    typed.current = { ...typed.current, [key]: value };
    setDraft(typed.current);
  };
  const field = (key) => ({ value: draft[key], onChange: (e) => set(key, e.target.value) });
  // Save or Cancel ended the edit: nothing is left to save as the form goes.
  const ended = useRef(false);

  const changed = () => Object.fromEntries(Object.entries(typed.current).filter(([key, value]) => value !== start[key]));
  const save = (values) => onSave(interview ? { ...values, id: interview.id } : values);
  function submit(e) {
    e.preventDefault();
    if (blank) return;
    ended.current = true;
    const values = changed();
    // Left as it was, it closes as Cancel does: written over itself, the job read as updated just now.
    if (Object.keys(values).length) save(values);
    else onCancel();
  }
  useCommitOnUnmount(() => {
    if (ended.current || isBlankInterview(typed.current)) return;
    const values = changed();
    // A time box reads as '' while a part of it is blank too: not known to be cleared.
    if (!values.time) delete values.time;
    if (Object.keys(values).length) save(values);
  });

  return (
    <form onSubmit={submit} aria-label={interview ? 'Edit interview' : 'New interview'} className="flex flex-col gap-3 rounded-cv-control border border-cv-hairline bg-sunken/60 p-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <DayField label="Date" autoFocus value={draft.date} onChange={(day) => set('date', day)} />
        <TextField label="Time" type="time" {...field('time')} />
        <Select label="Kind" placeholder="— Not set —" allowEmpty options={kinds} {...field('kind')} />
      </div>
      <TextArea label="Notes" rows={2} placeholder="Who you will meet, the link, what to prepare…" {...field('notes')} />
      <div className="flex gap-2">
        <Button type="submit" variant="primary" disabled={blank} className="pointer-coarse:h-11">Save</Button>
        <Button variant="ghost" onClick={() => { ended.current = true; onCancel(); }} className="pointer-coarse:h-11">Cancel</Button>
      </div>
    </form>
  );
}
