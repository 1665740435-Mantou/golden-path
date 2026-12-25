// SPDX-FileCopyrightText: 2026 1665740435-Mantou
// SPDX-License-Identifier: MIT
// No bundle. Check every script served directly to browsers and the installed animation file.
import {execFileSync} from 'node:child_process'
import {accessSync, readdirSync} from 'node:fs'

const scripts = ['server.mjs']
for (const dir of ['public','scripts','examples']) {
  for (const name of readdirSync(dir)) {
    if (/\.m?js$/.test(name) && name !== 'gsap.min.js') scripts.push(dir+'/'+name)
  }
}
for (const file of scripts) execFileSync(process.execPath,['--check',file],{stdio:'inherit'})
accessSync('node_modules/gsap/dist/gsap.min.js')
console.log(scripts.length+' scripts parse, local GSAP distribution found')
