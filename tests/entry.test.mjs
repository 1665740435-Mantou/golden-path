// SPDX-FileCopyrightText: 2026 1665740435-Mantou
// SPDX-License-Identifier: MIT
import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn, spawnSync} from 'node:child_process'
import {mkdtempSync, rmSync, existsSync, readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {durationMinutes, parseTime} from '../public/core.mjs'

function sandbox(t) {
  const dir = mkdtempSync(join(tmpdir(), 'gp-test-'))
  t.after(() => rmSync(dir,{recursive:true,force:true,maxRetries:3}))
  const env = {...process.env, GP_DATA_DIR:dir, GOLDEN_PATH_PORT:'0', GP_AUTO_REVIEW:'0'}
  const cli = (...args) => spawnSync(process.execPath,['scripts/gp.mjs', ...args,'--json'],
    {env, encoding:'utf8', timeout:10000})
  return {env, cli, file:join(dir,'state.json')}
}

test('day durations and timestamp labels are parsed consistently', () => {
  assert.equal(durationMinutes('2 days'), 2880)
  assert.equal(durationMinutes('0.5 day'), 720)
  assert.equal(parseTime('timestamp: 09:12'), '')
  assert.equal(parseTime('Timecode 00:19:36, call at 2 PM'), '14:00')
  assert.equal(parseTime('Replay: 03:41, meet at 18:00'), '18:00')
})

test('CLI dry run creates no state and ambiguous commands preserve every byte', t => {
  const {cli,file} = sandbox(t)
  const date = ['--date','2032-02-29']
  const dry = cli('batch','Mark east','Mark west','--dry-run',...date)
  assert.equal(dry.status,0,dry.stderr)
  assert.equal(JSON.parse(dry.stdout).count,2)
  assert.equal(existsSync(file),false)
  assert.equal(cli('batch','Mark east','Mark west',...date).status,0)
  const before = readFileSync(file)
  const ambiguous = cli('done','Mark',...date)
  assert.equal(ambiguous.status,2)
  assert.equal(JSON.parse(ambiguous.stderr).matches.length,2)
  assert.deepEqual(readFileSync(file),before)
})

test('browser capture and CLI share one record on an ephemeral loopback port', {timeout:20000}, async t => {
  const {cli,env} = sandbox(t)
  const child = spawn(process.execPath,['server.mjs'],{env,stdio:['ignore','pipe','inherit']})
  try {
    const [line] = await once(child.stdout,'data',{signal:AbortSignal.timeout(8000)})
    const base = line.toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0]
    assert.match(await (await fetch(base)).text(),/Golden Path/)
    assert.equal((await fetch(base+'/gsap.min.js')).status,200)
    const res = await fetch(base+'/api/capture',{method:'POST', headers:{'content-type':'application/json'},
      body:JSON.stringify({text:'Record the bridge crossing',date:'2032-03-01'})})
    const item = await res.json()
    assert.equal(res.status,200,item.error)
    const result = cli('done',item.id,'--date','2032-03-01','--result','Both angles match')
    assert.equal(result.status,0,result.stderr)
    const state = await fetch(base+'/api/state')
    const day = (await state.json()).state.days['2032-03-01']
    assert.equal(day.actions.find(a=>a.id===item.id).result,'Both angles match')
    const cached = await fetch(base+'/api/state',{headers:{'if-none-match':state.headers.get('etag')}})
    assert.equal(cached.status,304)
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      const done = once(child,'exit')
      child.kill()
      await done
    }
  }
})
