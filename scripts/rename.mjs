import {writeFileSync} from 'node:fs'
const name=process.argv.slice(2).join(' ').trim()
if(!name || name.length>40 || /[<>\x00-\x1f]/.test(name)) throw Error('Use npm run rename -- "New name" (1–40 characters)')
writeFileSync('brand.json',JSON.stringify(name)+'\n')
await import('./build.mjs')
console.log('Name saved. Refresh local tables. Redeploy for hosted tables.')
