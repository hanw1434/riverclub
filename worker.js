
export default {
 async fetch(req,env){
  const path=new URL(req.url).pathname
  if(path==='/api'){
    try{return await handler(req,env)}catch{return Response.json({error:'Unable to load the table. Try again.'},{status:500})}
  }
  if(req.method!=='GET'&&req.method!=='HEAD')return new Response('',{status:405})
  if(path==='/river.jpg')return new Response(Uint8Array.from(atob(art),x=>x.charCodeAt(0)),{headers:{'Content-Type':'image/jpeg','Cache-Control':'public,max-age=86400'}})
  if(path!=='/'&&path!=='/index.html')return new Response('Not found',{status:404})
  return new Response(page,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'self'"}})
 }
}

