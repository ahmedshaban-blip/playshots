import test from 'node:test';
import assert from 'node:assert/strict';
import { resumeProject } from '../src/domain/rules/resume-project.ts';

const meta = (id: string, appName: string, updatedAt: number) => ({ id, name: '', appName, icon: '', updatedAt });

test('the studio reopens the project he was last editing', () => {
  const rows = [meta('b', 'Kiovex Reader', 900), meta('a', 'Nassy', 100)];
  assert.equal(resumeProject(rows, 'a')?.appName, 'Nassy', 'a newer record elsewhere must not win');
});

test('with nothing remembered it opens the most recent project', () => {
  const rows = [meta('b', 'Kiovex Reader', 900), meta('a', 'Nassy', 100)];
  assert.equal(resumeProject(rows, '')?.id, 'b');
});

test('a remembered project that no longer exists falls back to the newest', () => {
  const rows = [meta('b', 'Kivex', 900)];
  assert.equal(resumeProject(rows, 'gone')?.id, 'b');
});

test('no projects at all is null, not a crash', () => {
  assert.equal(resumeProject([], 'x'), null);
});
