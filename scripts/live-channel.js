
import {events} from 'hatchable'
export const access='public'
export const methods=['GET','POST']
export default async function grantTable(req,res){
 const code=req.query?.code
 if(typeof code!=='string'||!/^(?:[0-9]{4}|[A-Z0-9]{8})$/.test(code))return res.status(400).json({error:'Invalid table code'})
 res.setHeader('Cache-Control','private, no-store')
 return res.json(await events.grant(['table-'+code]))
}
