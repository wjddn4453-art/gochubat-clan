export const defaults = {"scoreRevision":3,"title":"팀 점수 계산기","description":"5인 로스터를 구성하고 신청 명단을 준비하세요.","cap":187,"up":5,"up2":8,"down":-3,"down2":-5,"background":72,"notice":"","rows":[["마/그/챌 1800 이상",67.0,66.0,62.0,65.0,52.0],["마/그/챌 1700~1799",66.0,64.3,61.1,64.7,51.5],["마/그/챌 1600~1699",65.5,63.8,60.8,64.4,50.9],["마/그/챌 1500~1599",64.6,63.3,59.9,64.2,50.6],["마/그/챌 1400~1499",63.8,62.2,58.2,63.9,50.1],["마/그/챌 1300~1399",63.1,61.3,57.3,63.3,49.8],["마/그/챌 1200~1299",62.4,60.5,56.0,62.7,49.3],["마/그/챌 1100~1199",59.9,59.4,54.7,62.2,48.7],["마/그/챌 1000~1099",57.8,57.7,53.1,61.3,48.0],["마/그/챌 900~999",54.8,55.4,51.4,58.8,46.2],["마/그/챌 800~899",52.6,53.1,50.2,56.1,44.5],["마/그/챌 700~799",51.3,50.6,49.3,53.7,42.8],["마/그/챌 600~699",49.7,48.4,48.0,51.1,41.1],["마/그/챌 500~599",47.9,46.3,46.2,48.6,39.0],["마/그/챌 400~499",45.2,44.3,45.2,46.2,37.7],["마/그/챌 300~399",43.0,42.4,44.7,43.5,36.1],["마/그/챌 200~299",41.8,40.6,43.0,40.6,35.0],["마/그/챌 100~199",39.1,39.4,41.3,38.3,34.0],["마/그/챌 0~99",37.4,38.2,39.8,36.1,33.1],["다이아1",35.7,36.8,38.7,34.0,32.2],["다이아2",33.8,34.8,38.0,32.1,31.3],["다이아3",31.6,32.5,37.1,29.7,30.3],["다이아4",30.3,30.7,35.4,27.6,29.3],["에메랄드1",28.6,28.8,34.6,25.7,28.2],["에메랄드2",27.3,26.6,33.0,24.3,27.0],["에메랄드3",26.5,24.8,31.8,22.8,26.0],["에메랄드4",26.0,23.4,29.6,21.6,25.1],["플래티넘1",25.2,21.9,27.1,20.3,24.2],["플래티넘2",24.7,20.5,24.3,18.7,22.8],["플래티넘3",24.0,19.3,22.7,17.5,22.0],["플래티넘4",21.2,18.1,21.1,16.4,21.2],["골드1",19.0,16.7,19.7,15.1,20.5],["골드2",17.7,14.7,17.8,13.4,19.1],["골드3",15.9,13.8,16.8,12.6,18.3],["골드4",14.6,12.8,15.9,11.9,17.6],["실버1",13.0,11.9,14.8,11.3,16.7],["실버2",12.0,11.0,13.9,10.6,15.9],["실버3 이하",11.0,10.0,13.0,10.0,15.0]]};

export function validateSettings(value,{allowLegacy=false}={}) {
  const text = (input,max) => {
    if(typeof input!=='string' || input.length>max) throw new Error('invalid text');
    return input.trim();
  };
  const number = (input,min,max) => {
    if(typeof input!=='number' || !Number.isFinite(input) || input<min || input>max || Math.abs(input*10-Math.round(input*10))>1e-8)
      throw new Error('invalid number');
    return input;
  };
  if(!value || typeof value!=='object') throw new Error('invalid settings');
  if(value.scoreRevision !== defaults.scoreRevision) {
    if(!allowLegacy || (value.scoreRevision != null && ![1,2].includes(value.scoreRevision)))
      throw new Error("outdated score table");
    value={...value,scoreRevision:defaults.scoreRevision,cap:defaults.cap,rows:defaults.rows};
  }
  const title=text(value.title,54);
  if(!title || !Array.isArray(value.rows) || value.rows.length!==defaults.rows.length)
    throw new Error('invalid settings');
  const up=number(value.up,0,100);
  const down=number(value.down,-100,0);
  const up2=number(value.up2 ?? Math.max(defaults.up2,up),up,100);
  const down2=number(value.down2 ?? Math.min(defaults.down2,down),-100,down);
  return {
    scoreRevision:defaults.scoreRevision,
    title,description:text(value.description,110),notice:text(value.notice,300),
    cap:number(value.cap,0.1,999),up,up2,down,down2,
    background:number(value.background,0,100),
    rows:defaults.rows.map(([tier],index)=>{
      const row=value.rows[index];
      if(!Array.isArray(row) || row.length!==6 || row[0]!==tier) throw new Error('invalid tier');
      const points = row.slice(1).map(n=>number(n,0,200));
      return [tier,...points];
    })
  };
}
