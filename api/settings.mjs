import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { defaults, validateSettings } from '../lib/tournament.mjs';

const cookieName = '__Host-yordleland-admin';
const lifetime = 60 * 60 * 8;
const prefix = 'yordleland-calculator:v1';
const json = (body,status=200,headers={}) => Response.json(body,{status,headers:{'Cache-Control':'no-store',...headers}});

function password() {
  return process.env.YORDLE_ADMIN_PASSWORD || '';
}
function digest(value) {
  return createHash('sha256').update(value).digest();
}
function sign(value) {
  return createHmac('sha256',password()).update('yordleland-admin/v1:'+value).digest('hex');
}
function authorized(request) {
  if(password().length < 20) return false;
  const value = (request.headers.get('cookie') || '').split(';').map(item=>item.trim())
    .find(item=>item.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  const m = /^(\d{10})\.([a-f0-9]{24})\.([a-f0-9]{64})$/.exec(value || '');
  return Boolean(m && Number(m[1]) > Math.floor(Date.now()/1000)
    && timingSafeEqual(Buffer.from(m[3],'hex'),Buffer.from(sign(m[1]+'.'+m[2]),'hex')));
}
function cookie(value,age) {
  return `${cookieName}=${value}; Max-Age=${age}; Path=/; Secure; HttpOnly; SameSite=Strict`;
}
async function redis(command) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if(!url || !token) throw new Error('Redis 환경변수가 필요합니다.');
  const response = await fetch(url,{
    method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(command),signal:AbortSignal.timeout(5000)
  });
  if(!response.ok) throw new Error('저장소 연결 실패');
  const value = await response.json();
  if(value.error) throw new Error('저장소 작업 실패');
  return value.result;
}

async function handler(request) {
  if(request.method==='GET') {
    if(!process.env.UPSTASH_REDIS_REST_URL && !process.env.UPSTASH_REDIS_REST_TOKEN)
      return json({settings:defaults,admin:false,configured:false});
    try {
      const stored = await redis(['GET',prefix]);
      const settings = stored ? validateSettings(JSON.parse(stored),{allowLegacy:true}) : defaults;
      return json({settings,admin:authorized(request),configured:password().length>=20});
    } catch {
      return json({error:'저장된 대회 설정을 읽지 못했습니다.'},503);
    }
  }
  if(request.method!=='POST') return json({error:'지원하지 않는 요청입니다.'},405,{Allow:'GET, POST'});
  if(request.headers.get('x-yordle-settings')!=='1') return json({error:'요청을 처리할 수 없습니다.'},403);
  if(password().length<20 || !process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN)
    return json({error:'관리자 비밀번호와 저장소 환경변수를 설정해 주세요.'},503);

  let body;
  try {
    const raw = await request.text();
    if(raw.length>20000) return json({error:'설정이 너무 큽니다.'},413);
    body = JSON.parse(raw);
    if(!body || typeof body!=='object') throw new Error();
  } catch { return json({error:'올바른 요청을 보내 주세요.'},400); }

  try {
    if(body.action==='login') {
      const period = Math.floor(Date.now()/600000);
      const address = request.headers.get('x-vercel-forwarded-for') || 'shared';
      const rateKey = `${prefix}:login:${period}:${digest(address).toString('hex').slice(0,24)}`;
      const attempts = await redis(['EVAL',"local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],660) end; return n",1,rateKey]);
      if(attempts>10) return json({error:'시도 횟수를 초과했습니다. 잠시 후 다시 시도해 주세요.'},429);
      if(typeof body.password!=='string' || !timingSafeEqual(digest(body.password),digest(password())))
        return json({error:'비밀번호가 맞지 않습니다.'},401);
      const value = `${Math.floor(Date.now()/1000)+lifetime}.${randomBytes(12).toString('hex')}`;
      return json({ok:true},200,{'Set-Cookie':cookie(value+'.'+sign(value),lifetime)});
    }
    if(body.action==='logout') return json({ok:true},200,{'Set-Cookie':cookie('',0)});
    if(!authorized(request)) return json({error:'관리자 로그인이 필요합니다.'},401);
    if(body.action!=='save') return json({error:'지원하지 않는 설정 작업입니다.'},400);
    let settings;
    try { settings=validateSettings(body.settings); }
    catch { return json({error:'설정값을 다시 확인해 주세요.'},400); }
    await redis(['SET',prefix,JSON.stringify(settings)]);
    return json({ok:true,settings});
  } catch {
    return json({error:'설정 저장소와 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.'},503);
  }
}

export default { fetch: handler };
