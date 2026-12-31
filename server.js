const http=require('http'), fs=require('fs'), path=require('path'), crypto=require('crypto');
const rooms=new Map();
const html=fs.readFileSync(path.join(__dirname,'index.html'));
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
 if(url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(html);}
 if(!url.pathname.startsWith('/api/'))return send(404,{});
 const secret=req.headers['x-player']; if(typeof secret!=='string'||!/^[a-f0-9-]{24,64}$/i.test(secret))return send(400,{});
 const key=crypto.createHash('sha256').update(secret).digest('hex');
 const parts=url.pathname.slice(5).split('/');
 if(parts[0]==='ping')return send(200,{ok:true});
 if(parts[0]==='leaderboard')return send(200,{rows:[]});
 if(parts[0]!=='rooms')return send(404,{});
 let body={};if(['POST','PATCH'].includes(req.method)){try{let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>16000)return send(413,{});}body=JSON.parse(raw||'{}');}catch{return send(400,{});}}
 const now=Date.now();for(const [id,r] of rooms)if(now-r.t>1800000)rooms.delete(id);
 if(parts.length===1&&req.method==='GET')return send(200,{rows:[...rooms.values()].map(r=>r.data)});
 const id=parts[1];if(!/^[A-Z2-9]{6}$/.test(id||''))return send(400,{});
 let r=rooms.get(id);
 if(req.method==='GET')return send(200,{data:r?r.data:null});
 if(req.method==='POST'){
  if(r||rooms.size>=200)return send(409,{});
  if(!body.host||body.host.id!==key)return send(400,{});
  const data={id,hostNick:String(body.host.nick||'Игрок').slice(0,16),hostId:key,host:body.host,guest:null,status:'waiting',depth:1,updatedAt:now};
  rooms.set(id,{data,host:key,guest:null,t:now});return send(200,{ok:true});
 }
 if(!r)return send(404,{});
 if(req.method==='DELETE'){if(r.host!==key)return send(403,{});rooms.delete(id);return send(200,{ok:true});}
 if(req.method==='PATCH'){
  if(key===r.host){if(body.host&&body.host.id===key)r.data.host=body.host;else return send(400,{});}
  else if(body.guest===null&&key===r.guest){r.guest=null;r.data.guest=null;r.data.status='waiting';}
  else if(body.guest&&body.guest.id===key&&(!r.guest||r.guest===key)){r.guest=key;r.data.guest=body.guest;r.data.status='playing';}
  else return send(403,{});
  r.t=now;r.data.updatedAt=now;return send(200,{ok:true});
 }
 return send(405,{});
});
server.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Most V12 server ready'));
