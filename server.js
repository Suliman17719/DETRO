// DETRO conversion server: DXF -> DWG and DWG -> DXF. Zero dependencies (Node 18+).
// Run: CONVERTER=libredwg|oda|cmd node server.js   (see README for Docker)
const http=require('http'),fs=require('fs'),os=require('os'),path=require('path'),{execFile,exec}=require('child_process');
const PORT=+process.env.PORT||8080,CONV=(process.env.CONVERTER||'none').toLowerCase();
const ORIGINS=(process.env.ALLOWED_ORIGINS||'*').split(',').map(s=>s.trim()).filter(Boolean);
const MAX=(+process.env.MAX_MB||20)*1024*1024,TIMEOUT=+process.env.TIMEOUT_MS||60000,KEY=process.env.API_KEY||'';
const ODA_VER=process.env.ODA_VERSION||'ACAD2018',MAX_PAR=+process.env.MAX_PARALLEL||2,RATE=+process.env.RATE_PER_10MIN||40;
let busy=0;const hits=new Map();
function cors(req,res){const o=req.headers.origin;if(ORIGINS.includes('*'))res.setHeader('Access-Control-Allow-Origin','*');else if(o&&ORIGINS.includes(o)){res.setHeader('Access-Control-Allow-Origin',o);res.setHeader('Vary','Origin')}
 res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type,X-Api-Key');res.setHeader('Access-Control-Max-Age','600')}
function send(res,code,body,type='application/json'){res.writeHead(code,{'Content-Type':type});res.end(typeof body=='string'||Buffer.isBuffer(body)?body:JSON.stringify(body))}
function limited(ip){const now=Date.now(),a=(hits.get(ip)||[]).filter(t=>now-t<600000);a.push(now);hits.set(ip,a);return a.length>RATE}
function readBody(req){return new Promise((ok,no)=>{const ch=[];let n=0;req.on('data',d=>{n+=d.length;if(n>MAX){no(Object.assign(new Error('too large'),{code:413}));req.destroy();return}ch.push(d)});req.on('end',()=>ok(Buffer.concat(ch)));req.on('error',no)})}
const run=(cmd,args,opt={})=>new Promise((ok,no)=>execFile(cmd,args,{timeout:TIMEOUT,...opt},(e,so,se)=>e?no(Object.assign(e,{se})):ok(so)));
const shq=s=>"'"+String(s).replace(/'/g,"'\\''")+"'";
async function convert(dir,dir_in,from,to){ // from/to: 'dxf'|'dwg'
 const inF=path.join(dir,'in.'+from),outF=path.join(dir,'out.'+to);
 if(CONV=='libredwg'){
  if(from=='dxf')await run('dwgwrite',['-y','-o',outF,inF]);else await run('dwg2dxf',['-y','-o',outF,inF]);
 }else if(CONV=='oda'){
  const idir=path.join(dir,'i'),odir=path.join(dir,'o');fs.mkdirSync(idir);fs.mkdirSync(odir);fs.renameSync(inF,path.join(idir,'in.'+from));
  await run('xvfb-run',['-a','ODAFileConverter',idir,odir,ODA_VER,to.toUpperCase(),'0','1']);
  const f=fs.readdirSync(odir).find(n=>n.toLowerCase().endsWith('.'+to));if(!f)throw new Error('converter produced no output');fs.renameSync(path.join(odir,f),outF);
 }else if(CONV=='cmd'){
  const tpl=process.env[from=='dxf'?'CMD_TO_DWG':'CMD_TO_DXF'];if(!tpl)throw new Error('CMD template missing');
  await new Promise((ok,no)=>exec(tpl.split('{in}').join(shq(inF)).split('{out}').join(shq(outF)),{timeout:TIMEOUT},e=>e?no(e):ok()));
 }else throw Object.assign(new Error('no converter configured'),{code:501});
 if(!fs.existsSync(outF))throw new Error('converter produced no output');return fs.readFileSync(outF);
}
http.createServer(async(req,res)=>{
 cors(req,res);if(req.method=='OPTIONS'){res.writeHead(204);return res.end()}
 const url=(req.url||'').split('?')[0];
 if(req.method=='GET'&&(url=='/health'||url=='/'))return send(res,200,{ok:true,converter:CONV,limits:{mb:MAX/1048576}});
 if(req.method!='POST'||(url!='/dxf-to-dwg'&&url!='/dwg-to-dxf'))return send(res,404,{error:'not found'});
 if(KEY&&req.headers['x-api-key']!==KEY)return send(res,401,{error:'bad api key'});
 const ip=(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();
 if(limited(ip))return send(res,429,{error:'rate limit'});
 if(busy>=MAX_PAR)return send(res,503,{error:'busy, retry shortly'});
 busy++;let dir;
 try{
  const body=await readBody(req),toDwg=url=='/dxf-to-dwg';
  if(!body.length)return send(res,400,{error:'empty body'});
  if(toDwg&&!/SECTION/.test(body.slice(0,4096).toString('latin1')))return send(res,400,{error:'not a DXF file'});
  if(!toDwg&&!/^AC10/.test(body.slice(0,6).toString('latin1')))return send(res,400,{error:'not a DWG file'});
  dir=fs.mkdtempSync(path.join(os.tmpdir(),'detro-'));fs.writeFileSync(path.join(dir,toDwg?'in.dxf':'in.dwg'),body);
  const out=await convert(dir,null,toDwg?'dxf':'dwg',toDwg?'dwg':'dxf');
  send(res,200,out,toDwg?'application/octet-stream':'text/plain; charset=utf-8');
 }catch(e){const c=e.code==413?413:e.code==501?501:422;console.error('convert failed:',e.message,e.se||'');send(res,c,{error:c==413?'file too large':c==501?'no converter configured':'conversion failed',detail:String(e.se||e.message).slice(0,300)})}
 finally{busy--;if(dir)fs.rm(dir,{recursive:true,force:true},()=>{})}
}).listen(PORT,()=>console.log(`DETRO server on :${PORT} converter=${CONV}`));
