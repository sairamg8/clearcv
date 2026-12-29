// SWEEP: two of the ATS dock's one-click changes said nothing and had no way back, where every other fix there raises
// a notice with Undo: "+" on a missing keyword, which writes into a Skills section the dock does not show, and "Keep
// Sidebar · switch to Single column". The real Editor with its dock (180-ui-b3-editor-mount).
import { before, after, it } from 'node:test';
import assert from 'node:assert/strict';
import { prepare, finish, openEditor, until, sleep, attr, text } from './180-ui-b3-editor-mount.mjs';

before(prepare);
after(finish);

const named = (t, name) => t.body().find((el) => el.tagName === 'BUTTON' && text(el) === name);
const skills = (t) => t.store().activeResume.sections.find((s) => s.type === 'skills').items[0].skills;

it('"+" on a missing keyword says where it went, and Undo takes just that keyword out', async () => {
  const t = await openEditor({ path: '?dock=ats', toasts: true });
  try {
    const box = () => t.all().find((el) => el.tagName === 'TEXTAREA' && attr(el, 'placeholder').startsWith('Paste job posting'));
    const chip = (kw) => t.all().find((el) => el.tagName === 'BUTTON' && attr(el, 'title') === 'Click to add to Skills' && text(el) === kw);
    await until(box, 'the posting box');
    t.call(box(), 'onChange', { target: { value: 'Kubernetes Kubernetes Terraform Terraform' } });
    await until(() => chip('Terraform'), 'the missing keywords');
    const was = skills(t);
    t.call(chip('Kubernetes'), 'onClick');
    t.call(chip('Terraform'), 'onClick');
    assert.equal(skills(t), `${was}, Kubernetes, Terraform`);
    await until(() => t.body().some((el) => text(el).includes('“Terraform” added to')), 'the notice names the keyword');
    t.call(named(t, 'Undo'), 'onClick');
    assert.equal(skills(t), `${was}, Kubernetes`, 'the keyword added before it stays');
    await sleep(2100); // the panel's own 2 s tick on the added chip
  } finally { await t.close(); }
});

it('the switch to a single column says so, and Undo brings the two columns back', async () => {
  const t = await openEditor({ path: '?dock=ats', toasts: true, extra: { template: 'sidebar' } });
  try {
    const single = () => Boolean(t.store().activeResume.settings.sidebarSingleColumn);
    await until(() => named(t, 'Keep Sidebar · switch to Single column'), 'the layout fix');
    t.call(named(t, 'Keep Sidebar · switch to Single column'), 'onClick');
    assert.equal(single(), true);
    await until(() => named(t, 'Undo'), 'its notice has an Undo');
    t.call(named(t, 'Undo'), 'onClick');
    assert.equal(single(), false);
    assert.equal(t.store().activeResume.template, 'sidebar');
  } finally { await t.close(); }
});
