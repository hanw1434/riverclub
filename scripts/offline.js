
// A per-tab, ephemeral test adapter for the self-contained practice build.
const dataStore=new Map()
const offlineCall=payload=>handler(new Request('https://example.org/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}),{DB:{
 prepare(sql){return {bind(...args){return {
  async first(){return dataStore.get(args[0])},
  async run(){
    if(sql.startsWith('INSERT'))dataStore.set(args[0],{data:args[1],rev:1})
    if(sql.startsWith('UPDATE'))dataStore.set(args[2],{data:args[0],rev:args[3]+1})
    if(sql.startsWith('DELETE FROM rooms WHERE code'))dataStore.delete(args[0])
    return {meta:{changes:1}}
  }
 }}}}
}})

