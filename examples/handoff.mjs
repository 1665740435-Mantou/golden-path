// SPDX-FileCopyrightText: 2026 1665740435-Mantou
// SPDX-License-Identifier: MIT
import {execFileSync} from 'node:child_process'
import {mkdtempSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {shiftDate} from '../public/core.mjs'

const dir = mkdtempSync(join(tmpdir(), 'gp-handoff-'))
const cli = (...args) => JSON.parse(execFileSync(process.execPath,
  ['scripts/gp.mjs', ...args, '--json'], {env:{...process.env, GP_DATA_DIR:dir}, encoding:'utf8'}))
try {
  const item = cli('add', 'Compare the two bridge cameras', '--dur', '15min', '--pin')
  const date = item.date
  const closed = cli('done', item.id, '--date', date, '--result', 'The west camera cuts early',
    '--follow-up', 'Tomorrow at 9:15 AM check the last frame')
  const next = cli('status', '--date', shiftDate(date, 1))
  const review = cli('review', '--date', date, '--local')
  const week = cli('week', '--date', date)
  assert.equal(week.done, 1)
  assert.equal(next.inbox.length, 1)
  assert.equal(review.reviews.mode, 'local')
  console.log(JSON.stringify({result:closed.result, tomorrow:next.inbox[0].text,
    weeklyCompletions:week.done, review:review.reviews.mode}, null, 2))
} finally {
  rmSync(dir, {recursive:true, force:true})
}
