import assert from 'node:assert/strict'
import site from '../dist/server/index.js'
import {Script} from 'node:vm'
import {readFileSync} from 'node:fs'
const res=await site.fetch(new Request('https://example.org/'),{})
assert.equal(res.status,200)
for (const html of [await res.text(),readFileSync('outputs/Practice.html','utf8')]){
 const code=html.match(/<script>([\s\S]+)<\/script>/)?.[1]
 assert.ok(code)
 new Script(code)
}
console.log('Application and practice builds validated')
