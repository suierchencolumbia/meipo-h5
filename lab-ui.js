const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={store:'M3 10v10h18V10M3 10 5 4h14l3 6M3 10q3 5 6 0 3 5 6 0 3 5 7 0M10 20v-5h4v5',calc:'M5 2.5h14v19H5zM8 6h8M9 11h.3M15 11h.3M9 16h.3M15 16h.3',chart:'M4 3v17h17M8 16v-5m5 5V6m5 10V9',user:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 7 0 0 1 16 0',data:'M4 6a8 3.4 0 1 0 16 0A8 3.4 0 1 0 4 6M4 6v12a8 3.4 0 0 0 16 0V6M4 12a8 3.4 0 0 0 16 0',pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 16l5 5',close:'M6 6l12 12m0-12L6 18',down:'M5 9l7 7 7-7',i:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.2',print:'M6 7V3h12v4M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h.1'};
function icon(k,w=18){return `<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`}
const modes=['挂牌','竞价','询价','邀约'],nav=['交易大厅','定价测算','交易复盘','我的模拟'],verbs=['模拟摘牌','模拟竞价','提交报价','确认邀约'];
const invite={id:'DEMO',seller:'示范能源 A（虚构）',product:'洗选动力煤',tons:5000,ask:680,q:5000,status:'模拟邀约',day:'2026-12-16',time:'10:00',party:'演示采购方 B'};
let current=0,mode=-1,heat=4500,expanded=false,g=0,selDay='',until='',one='',exact=false,pricing=0,transfer=577,localOnly=false;
let state={events:[],posts:[]};try{let loc=JSON.parse(localStorage.getItem('meijianDemo1'));if(loc?.events&&loc?.posts)state=loc}catch{}
function save(){try{localStorage.setItem('meijianDemo1',JSON.stringify(state))}catch{localOnly=true}}
const offer=(r,m)=>({...r,mode:m});
const samples=[offer(auctions[0],1),offer(listing,0),offer(inquiry,2),offer(invite,3),offer(auctions[1],1),offer(other[0],1),offer(auctions[2],1)];
const listings=()=>[...state.posts,...samples],item=id=>listings().find(o=>o.id===id);
const fmtDate=r=>r.day.slice(5).replace('-','/')+' '+r.time;
const link=(url,name)=>url?`<a href="${esc(url)}" target="_blank" rel="noreferrer">${esc(name)}</a>`:'';
const tag=(txt,c='')=>`<span class="tag ${c}">${esc(txt)}</span>`;
const stat=(k,v,c='')=>`<div class="stat"><span class="meta">${k}</span><strong class="${c}">${v}</strong></div>`;
const field=(k,title,v,min,max,step='any')=>`<label>${title}<input id="${k}" type="number" required value="${v}" min="${min}" max="${max}" step="${step}" inputmode="decimal"></label>`;
const textField=(k,title,v='')=>`<label>${title}<input id="${k}" required value="${esc(v)}" maxlength="40" pattern=".*\\S.*"></label>`;
const val=id=>$(id).value.trim()===''?NaN:+$(id).value;
const buttons=(opts,active,fn,css='pillbar')=>`<div class="${css}">${opts.map((t,i)=>`<button type="button" aria-pressed="${i===active}" class="${i===active?'active':''}" onclick="${fn}(${i})">${t}</button>`).join('')}</div>`;
const select=(name,choices,value,change)=>`<select id="${name}" onchange="${change}">${choices.map(([id,t])=>`<option value="${esc(id)}" ${value===id?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
function dialog(title,body){
 $('sheet').innerHTML=`<div class="spread modalhead"><h2 id="modalLabel">${title}</h2><button class="close" aria-label="关闭" onclick="hide()">${icon('close',21)}</button></div>${body}`;
 $('modal').setAttribute('aria-labelledby','modalLabel');$('modal').showModal();$('modal').scrollTop=0
}
function hide(){$('modal').close()}
$('modal').addEventListener('click',e=>{if(e.target===$('modal')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)hide()}});
let toastTimer;function toast(msg){$('snack').textContent=msg;$('snack').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('snack').style.display='none',3000)}
function download(name,body,type='application/json'){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:type+';charset=utf-8'}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function go(i){
 hide();current=i;
 $('nav').innerHTML=nav.map((t,j)=>`<button class="${j===i?'active':''}" onclick="go(${j})">${icon(['store','calc','chart','user'][j],22)}${t}</button>`).join('');
 $('datasrc').innerHTML=icon('data')+'数据来源';
 $('page').innerHTML=[home,pricingPage,review,mine][i]()+`<div class="foot">煤婆 · 非官方演示　｜　数据快照 2026-12-16 上午　｜　仅本地模拟</div>`;
 if(i===0)feed();if(i===1)reprice();if(i===2)renderReport();window.scrollTo(0,0);
}
function coal(j){
 return `<div class="thumb"><svg width="56" height="56" viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="31" cy="49" rx="27" ry="6" fill="#233e47" opacity=".14"/><g ${j%2?'transform="translate(63 1) scale(-1 1)"':''}><path fill="${j===2?'#46352a':'#22313b'}" d="M5 44 9 26 21 14 34 11 46 20 51 35 33 48 15 50Z"/><path fill="#465765" d="m9 26 12-12 13-3-8 11-7 12z"/><path fill="#697883" d="m21 14 13-3 12 9-20 2 1-4Z"/><path fill="#354853" d="m46 20-5 12-15-10 9-4z"/><path fill="#17252e" d="M9 26 19 34 15 50 5 44ZM26 22l15 10-8 16-14-14Z"/><path fill="#576672" d="M19 34 26 22l-3 14-8 14ZM41 32l5-12-2 16-11 12Z"/><path fill="#091e26" d="m29 49 4-12 14-10 9 5 4 12-9 7-13 1Z"/><path fill="#475763" d="M33 37 47 27l-2 8-7 6Z"/><path fill="#74838a" d="m47 27 9 5-11 3Z"/><path fill="#273b45" d="m45 35 11-3-5 13-12 5 3-9Z"/><path fill="#455865" d="m22 51 4-7 6 2 2 6-8 2zM10 50l2 3H6z"/></g></svg></div>`
}
function plot(rows,w=320,h=150){
 const prices=rows.flatMap(r=>[r.ask,r.deal]).filter(v=>v!=null),span=Math.max(...prices)-Math.min(...prices);
 const step=Math.max(1,Math.ceil(span/3/5)*5),low=Math.floor(Math.min(...prices)/step)*step,high=Math.max(low+step,Math.ceil(Math.max(...prices)/step)*step);
 const x=i=>40+(w-58)*(rows.length===1?.5:i/(rows.length-1)),y=v=>h-29-(h-45)*(v-low)/(high-low);
 const pts=rows.map((r,i)=>x(i)+','+y(r.ask)).join(' ');
 const ticks=Array.from({length:Math.round((high-low)/step)+1},(_,i)=>low+i*step);
 return `<svg viewBox="0 0 ${w} ${h}" class="plot" role="img" aria-label="按场次先后展示起拍价与已知成交价，单位元每吨"><defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#00a884" stop-opacity=".17"/><stop offset="1" stop-color="#00a884" stop-opacity=".01"/></linearGradient></defs>
 ${ticks.map(v=>`<path d="M40 ${y(v)}H${w-17}" stroke="#dfebea" stroke-dasharray="4 4"/><text fill="#73878c" font-size="12" x="32" y="${y(v)+4}" text-anchor="end">${num(v,0)}</text>`).join('')}
 ${rows.length<2?'':`<polygon points="${pts} ${x(rows.length-1)},${h-29} 40,${h-29}" fill="url(#fill)"/><polyline points="${pts}" fill="none" stroke="#008977" stroke-width="2.5" stroke-linejoin="round"/>`}
 ${rows.map((r,i)=>`<g><title>${fmtDate(r)}　起拍 ${num(r.ask)}　成交 ${num(r.deal)}</title><circle cx="${x(i)}" cy="${y(r.ask)}" r="3.2" stroke="#008977" fill="white" stroke-width="1.9"/>${r.deal!=null?`<circle cx="${x(i)}" cy="${y(r.deal)}" r="4.5" stroke="white" stroke-width="1.5" fill="#ed8a36"/>`:''}${rows.length<=4||i===0||i===rows.length-1||i===Math.floor(rows.length/2)?`<text x="${x(i)}" y="${h-6}" font-size="12" text-anchor="middle" fill="#617680">${rows[0].day===rows.at(-1).day?r.time:r.day.slice(5).replace('-','/')}</text>`:''}</g>`).join('')}</svg>`
}
const legend=`<div class="legend"><span><i></i>起拍价</span><span><i class="orange"></i>成交价</span><span>元/吨</span></div>`;
function heroContents(){return `<div class="row herolabel">${icon('pin',21)}鄂尔多斯坑口价<span>12 月 11 日 · 含税</span></div>
 <div class="price">${benchmarks.pit[heat].join(' – ')}<small>元/吨</small></div>
 ${buttons(['Q4500','Q5000','Q5500'],[4500,5000,5500].indexOf(heat),'changeHeat')}
 <div class="herofoot"><span>动力煤 <span class="sep">· </span>${heat} kcal/kg</span><span class="sep">|</span><button class="action" onclick="pricing=0;go(1)">${icon('calc',16)} 定价测算</button></div>`}
function changeHeat(i){heat=4500+500*i;$('hero').innerHTML=heroContents()}
function home(){
 const rows=groups[0].rows;
 return `<section class="hero" id="hero">${heroContents()}</section>
 <div class="grid"><section class="card board"><div class="spread"><div class="titleline"><h2>交易大厅</h2>${tag('模拟交易')}</div><label class="search">${icon('search',17)}<input type="search" id="lookup" aria-label="搜索煤种或企业" placeholder="煤种或企业" oninput="feed()"></label></div>
 <div class="filters"><div id="filters" style="width:100%"></div></div>
 <div id="feed"></div></section>
 <aside class="stack"><section class="card"><div class="spread"><h2>场次走势</h2><button class="action" onclick="openReport(0)">查看复盘</button></div>
 <p class="meta gap">陶忽图煤矿 · 工程煤 Q6200</p>
 <div class="kpis sp">${stat('最近成交价','882','hot')}${stat('较当场起拍','+71','green')}${stat('历史场次','9')}</div>
 ${plot(rows)}<div class="gap">${legend}</div></section>
 <section class="card"><div class="spread"><h2>市场参考</h2><button class="lite" aria-label="行情说明" onclick="dataInfo()">${icon('i')}</button></div>
 ${marketRef()}</section></aside></div>`
}
function marketRef(){return [['鄂尔多斯煤价指数','12/11 · 点','831'],['秦皇岛港 Q5500','12/11 · 元/吨','781'],['澳大利亚煤价','10 月 · 美元/公吨','158.80'],['美国煤炭出口均价','二季度 · 美元/短吨','110.68']].map(([name,d,v])=>`<div class="line"><div>${name}<div class="small muted">${d}</div></div><strong>${v}</strong></div>`).join('')}
function setMode(i){mode=i-1;expanded=false;feed()}
function feed(){
 $('filters').innerHTML=buttons(['全部',...modes],mode+1,'setMode');
 const query=$('lookup').value.trim().toLowerCase();
 const all=listings().filter(r=>(mode<0||r.mode===mode)&&[r.seller,r.mine,r.product,'Q'+r.q,r.id,r.side,modes[r.mode]].join(' ').toLowerCase().includes(query));
 $('feed').innerHTML=(expanded?all:all.slice(0,5)).map(r=>{
 const action=({0:'模拟摘牌',1:'模拟出价',2:'一次报价',3:'查看邀约'})[r.mode],side=r.side||'销售';
 const label=['挂牌价','起拍价','成交价','邀约价'][r.mode],price=r.ask??r.deal;
 return `<article class="trade">${coal(r.mode)}<div>
 <div class="badges">${tag(modes[r.mode],'c'+r.mode)}<button class="name" onclick="trade('${r.id}')">${esc(r.product)} Q${r.q}</button></div>
 <div class="sub"><span class="desktopName">${esc(r.seller)}</span><span class="phoneName">${esc(r.custom?r.seller:r.seller.replace(/^鄂尔多斯市|^内蒙古|^赤峰市|^乌审旗/,"").replace(/有限责任公司|有限公司/,""))}</span> <span style="white-space:nowrap">· ${num(r.tons)} 吨</span></div>
 <div class="meta">${icon('clock',14)}${fmtDate(r)}　${esc(r.custom?side+' · '+r.status:r.status==='已成交'?'历史回放':r.status)}</div></div>
 <div class="value"><span class="caption">${r.custom&&r.mode===2?'参考价':label}</span><b>${num(price)}</b>元/吨<button class="${r.id===auctions[0].id?'primary':'ghost'}" onclick="trade('${r.id}')">${r.pending?'模拟审核':action}</button></div></article>`
 }).join('')+(all.length>5?`<button class="more" onclick="expanded=!expanded;feed()">${expanded?'收起场次':'展开全部 '+all.length+' 个场次'} ${icon('down',16)}</button>`:all.length?'':`<div class="empty">未找到匹配场次<br><button class="action" onclick="$('lookup').value='';setMode(0)">重置筛选</button></div>`)
}
function dataInfo(){
 dialog('数据来源与口径',`<div class="summary teal">2026 年 12 月 16 日上午采集的公开快照。所有出价均为本机模拟，无法进入真实交易系统。</div>
 <h3 class="sp">交易中心 · 公开场次</h3>
 <p class="notice gap">${link(sources.catalog,'竞价信息')}　${link(sources.deals,'成交公告')}　${link(sources.rules,'现货交易规则')}</p>
 <p class="notice gap">成达矿业共 33 场，匹配 11 份成交公告。另有国联能源 3 场、东新挂牌与建昌营询价各 1 场。按发起方、品种、日期、计划量和委托价等人工配对。没有公告的历史场次保留为未知。邀约仅用虚构样例。</p>
 <h3 class="sp">本地与港口 · 2026 年 12 月 11 日</h3>
 <p class="notice gap">${link(sources.pit,'Mysteel 鄂尔多斯日评')}，坑口含税报价区间。${link(sources.port,'CCTD 秦皇岛动力煤')}，综合交易口径。${link(sources.index,'交易中心煤价指数')} 831 点，环比 −1.22%。三者口径不同。</p>
 <h3 class="sp">美国公开数据</h3>
 <p class="notice gap">${link(sources.fred,'美联储圣路易斯分行 FRED / IMF')} 的澳煤月价为美元/公吨。${link(sources.eia,'美国 EIA 季报')} 为全煤种出口均价，美元/短吨，2026 年第二季度初值。仅供市场背景参考。</p>
 <p class="notice gap">站点链接会更新，单场来源见复盘表。研究演示用，商业使用前确认数据授权。</p>
 <button class="primary full sp" onclick="download('煤婆_公开快照_20261216.json',JSON.stringify(catalogue,null,2))">下载公开数据与原始链接</button>`)
}
let selected=null,draft=null;
function trade(id){
 const r=selected=item(id),m=r.mode,past=state.events.filter(x=>x.id===id),last=past.at(-1),lock=last&&m!==1,isBuy=r.side==='采购',dir=isBuy?-1:1;
 const cur=last?.p??r.ask;
 if(r.pending)return dialog('模拟平台审核',`<h3>${esc(r.seller)} · ${esc(r.product)} Q${r.q}</h3><p class="sp">${r.side}${modes[m]}，${num(r.tons)} 吨，${num(r.ask)} 元/吨</p><div class="summary sp">已收到场次申请。模拟工作人员核对规格、数量与交易方向后发布。</div><button class="primary full sp" onclick="approve()">模拟审核并发布</button>`);
 const title=['整批摘牌','竞价','一次报价','定向邀约'][m];
 const rules=[
 r.custom?'按发布方定价整批摘牌。':'仅限定向交易商，整批 4,260 吨。挂牌价为暂定价，坑口交货、预付款。',
 r.id===auctions[0].id?'15:00 开始，固定竞价 15 分钟，末段出价可延时 120 秒。至少三家报名，整批成交。买方保证金 100 万元，手续费 0.2 元/吨。演示假设报名条件满足。':(isBuy?'采购竞价，价格越低越有利。':'销售竞价，价格越高越有利。')+'按整批模拟报价，首报后每次变动 1 至 100 元/吨，按示例规则演练。',
 r.custom?'每位参与方仅能报一次，提交后锁定。':'历史成交 720 元/吨，买方保证金 8 万元。每位参与方仅报一次。报价提交后锁定，无法撤改。',
 '向 '+esc(r.party||'示范交易方')+' 定向发出。双方协商一致后才进入合同环节，本页只记录意向。'][m];
 const init=m===1?cur+(last?dir:0):m===2?(r.ask??r.deal):r.ask;
 const allowed=m===1&&last?(isBuy?[Math.max(cur-100,1),cur-1]:[cur+1,cur+100]):m===1?(isBuy?[1,r.ask]:[r.ask,99999]):[1,99999];
 const specs=[r.s!=null?'硫分 '+r.s+'%':'',r.a!=null?'灰分 '+r.a+'%':'',r.m!=null?'全水 '+r.m+'%':''].filter(Boolean);
 dialog('模拟'+title,`<div class="row">${tag(modes[m],'c'+m)}<h3>${esc(r.product)} Q${r.q}</h3></div><p class="meta gap">${esc(r.seller)} · ${esc(r.status)}</p>
 ${specs.length?`<p class="meta">${specs.join('　')}</p>`:''}
 <div class="kpis pad">${stat(m===2&&!r.custom?'历史成交价':m===1&&last?'上次模拟报价':['挂牌价','起拍价','参考价','邀约价'][m],num(cur??r.deal),'hot')}${stat('整批数量（吨）',num(r.tons))}</div>
 <div class="summary">${rules}</div>
 <div class="row gap wraprow">${link(r.notice||r.url,'查看原始公告')}${link(r.result,'成交公告')}${id===auctions[0].id?'<button class="action" onclick="transfer=577;pricing=1;go(1)">测算热值结算价</button>':''}${m===1&&!r.custom?`<button class="action" onclick="openReport(${groups.findIndex(a=>a.q===r.q)})">同品种复盘</button>`:''}</div>
 ${lock?`<div class="summary teal sp">本次演练已记录　${esc(last.action)} · ${num(last.p)} 元/吨。可在“我的模拟”重置演练。</div><button class="soft full sp" onclick="go(3)">我的模拟</button>`:
 `<form class="sp" onsubmit="confirmOffer(event)">
 ${m===1||m===2?field('offerPrice','我的报价（元/吨）',init,allowed[0],allowed[1],m===1?1:.01):`<input type="hidden" id="offerPrice" value="${init}">`}
 ${m===1?`<p class="notice gap">${last?'本次模拟允许 '+allowed[0]+' 至 '+allowed[1]+' 元/吨。':('首报'+(isBuy?'不高于':'不低于')+'起拍价，之后可继续'+(isBuy?'降价':'加价')+'。')}</p>`:''}
 ${m===0&&!r.custom||m===3?`<label class="check gap"><input required type="checkbox">模拟以${m===3?'受邀方':'指定交易商'}身份参与</label>`:''}
 <p class="notice sp">仅本地演练，不提交订单、不扣款，不生成合同。</p>
 <div class="row gap">${m===3?'<button type="button" class="ghost" onclick="finishOffer(true)">婉拒</button>':''}<button class="primary full" ${allowed[1]<allowed[0]?'disabled':''}>${verbs[m]}</button></div></form>`}`)
}
function approve(){selected.pending=false;selected.status='模拟发布';save();go(0);setMode(0);toast('审核通过，已加入本地大厅')}
function confirmOffer(e){
 e.preventDefault();const r=selected;draft=val('offerPrice');const amount=draft*r.tons;
 const analysis=r.id===auctions[0].id?'<div class="summary warn sp"><strong>报价检查</strong><br>本批为预付款，保证金 100 万元，整批买方交易手续费 4,000 元。两者分列，保证金不计入煤价。'+(draft>630?'模拟报价高于 12 月 11 日区域 Q4500 报价上沿 '+num(draft-630)+' 元/吨，需核对时点和煤质。':draft<550?'低于历史区域区间，需核对时点和煤质。':'模拟报价在 12 月 11 日区域 Q4500 报价区间内，仍需核对煤质。')+'</div>':'';
 dialog('确认模拟操作',`<p>${esc(r.product)} Q${r.q}　·　${verbs[r.mode]}</p>
 <div class="result sp"><div class="muted meta">模拟货款（元）</div><div class="big">${num(amount)}</div>${num(draft)} 元/吨 × ${num(r.tons)} 吨</div>
 ${analysis}<p class="notice sp">${r.mode===2?'本轮询价只有一次机会，确认后锁定。':''}按报价暂算，不含运费、保证金、手续费及煤质调整。仅保存到当前浏览器。</p>
 <div class="row sp"><button class="ghost" onclick="trade(selected.id)">返回</button><button class="primary full" onclick="finishOffer(false)">确认模拟</button></div>`)
}
function finishOffer(refuse){
 const r=selected;if(refuse&&!$('sheet').querySelector('[type=checkbox]')?.checked){$('sheet').querySelector('form').reportValidity();return}
 if(r.mode!==1&&state.events.some(x=>x.id===r.id))return trade(r.id);
 state.events.push({id:r.id,p:refuse?r.ask:draft,action:refuse?'婉拒邀约':verbs[r.mode],date:new Date().toLocaleString('zh-CN')});save();
 dialog('模拟记录已保存',`<div class="summary teal">${esc(r.product)} Q${r.q} · ${refuse?'已婉拒':num(draft)+' 元/吨'}。${r.mode===1?'可继续出价，最终成交需由交易中心确认。':'本轮操作已锁定。'}未向交易平台提交。</div>
 <div class="row sp">${r.mode===1?'<button class="ghost" onclick="trade(selected.id)">继续出价</button>':''}<button class="primary full" onclick="go(3)">查看模拟记录</button></div>
 ${r.id===auctions[0].id?'<button class="soft full gap" onclick="transfer=draft;pricing=1;go(1)">按此报价试算结算价</button>':''}`)
}
function post(){
 dialog('发布供需',`<form onsubmit="publishPost(event)">
 <div class="fields"><label>交易方向${select('side',[['销售','销售'],['采购','采购']],'销售','')}</label><label>交易模式${select('pm',modes.map((t,i)=>[i,t]),1,'postFields()')}</label>
 ${textField('seller','发布企业（演示名称）','示范煤业')+textField('kind','煤种','动力煤')+field('q','热值 kcal/kg',4500,1000,9000,1)+field('tons','整批数量（吨）',20000,1,10000000,1)}
 </div><div id="pmore" class="sp"></div><p class="summary gap" id="hint"></p>
 <button class="primary full sp" id="pbtn"></button><p class="notice gap">仅供本机演示，使用虚构企业名，不会对外发送。</p></form>`);
 postFields()
}
function postFields(){const m=val('pm'),p=$('pprice')?.value||577;
 $('pmore').innerHTML=field('pprice',['挂牌价','起拍价','参考价','邀约价'][m]+'（元/吨）',p,1,99999,1)+(m===3?'<div class="gap">'+textField('party','受邀企业','示范贸易公司')+'</div>':'');
 $('pbtn').textContent=m===1||m===2?'模拟提交场次申请':'发布到本机';
 $('hint').textContent=['由发布方定价，参与方整批摘牌。','由工作人员审核后开放场次，模拟参与方可多次报价。','由工作人员审核后开放场次，每个参与方只能报价一次。','定向邀约，受邀方可确认或婉拒。'][m]}
function publishPost(e){e.preventDefault();const mode=val('pm'),pending=mode===1||mode===2,now=new Date(),stamp=new Date(now.getTime()+8*3600000).toISOString();
 state.posts.unshift({id:'L'+Date.now(),custom:true,seller:$('seller').value.trim(),product:$('kind').value.trim(),q:val('q'),tons:val('tons'),ask:val('pprice'),party:$('party')?.value.trim(),side:$('side').value,mode,pending,status:pending?'待审核':'模拟发布',day:stamp.slice(0,10),time:stamp.slice(11,16)});
 save();go(0);setMode(0);toast(pending?'场次已申请，可在首行模拟审核':'已发布到本机交易大厅')}
function mine(){
 const list=[...state.events].reverse().map(x=>{let r=item(x.id);return `<div class="line"><div><h3>${esc(r.product)} Q${r.q}</h3><div class="meta">${esc(x.action)} · ${num(x.p)} 元/吨 · ${num(r.tons)} 吨</div><div class="small muted">${esc(x.date)}</div></div><button class="ghost" onclick="trade('${r.id}')">详情</button></div>`}).join('');
 return `<div class="spread mainhead"><h1>我的模拟</h1><button class="ghost" onclick="resetSim()">重置演练</button></div>
 <div class="grid"><section class="card"><h2>参与记录 · ${state.events.length}</h2>${list||'<div class="empty">还没有模拟记录<br><button class="soft sp" onclick="go(0)">去交易大厅</button></div>'}</section>
 <aside class="card"><h2>我发布的供需</h2>${state.posts.map(r=>`<div class="line"><div>${esc(r.product)} Q${r.q}<div class="meta">${r.side}${modes[r.mode]} · ${r.status}</div></div><button class="action" onclick="trade('${r.id}')">${r.pending?'模拟审核':'查看'}</button></div>`).join('')||'<p class="muted sp">暂无本地发布</p>'}
 <button class="primary full sp" onclick="post()">＋ 发布供需</button>
 <p class="notice sp">${localOnly?'浏览器未开放持久存储，请在关闭前导出。':'仅当前浏览器留存，不会与其他用户同步。'}模拟记录与官方历史数据分开。</p>
 <button class="action gap" onclick="download('本机模拟记录.json',JSON.stringify(state,null,2))">导出本机模拟记录</button></aside></div>`
}
function resetSim(){dialog('重置本机演练？','<p>本机模拟发布和报价记录将清空，公开历史数据不受影响。</p><button class="primary full sp" onclick="state={events:[],posts:[]};save();go(3)">确认清空模拟记录</button>')}
function pricingPage(){
 return `<div class="spread mainhead wraprow"><h1>定价测算</h1>${buttons(['市场估值','按质结算','起拍价预测'],pricing,'setPricing','switch')}</div>
 <div class="grid equal" id="priceArea"><section class="card">${[priceFields,settleFields,forecastFields][pricing]()}</section>
 <aside class="stack" id="presult" aria-live="polite"></aside></div>`
}
function setPricing(i){pricing=i;go(1)}
function priceFields(){return `<h2>鄂尔多斯动力煤</h2><p class="meta gap">2026 年 12 月 11 日 · 坑口含税报价</p>
 <div id="pf" oninput="reprice()">
 <div class="fields triple sp">${field('heat','热值 kcal/kg',heat,4500,5500,1)+field('sulfur','硫分 %',1,0,10)+field('ash','灰分 %',12,0,80)}</div>
 <div class="divider"></div><h3>煤质调整</h3>
 <p class="notice gap">以硫分 1%、灰分 12% 为演示基准。每高 1 个百分点，扣减以下元/吨，低于基准则反向调整。</p>
 <div class="fields gap">${field('ds','硫分扣减',0,0,200)+field('da','灰分扣减',0,0,200)}</div>
 <div class="divider"></div><h3>未来 7 天情景假设</h3><p class="notice gap">填入对本地价格的假设影响，港口和国际影响均已折成元/吨。留在 0 即不调整。</p>
 <div class="fields triple gap">${field('shock','本地变化 %',0,-30,30)+field('port','港口影响',0,-30,30)+field('world','国际影响',0,-30,30)}</div>
 </div><button class="action sp" onclick="go(1)">恢复默认参数</button>`}
function settleFields(){return `<h2>陶忽图煤矿 · 工程煤 Q4500</h2><p class="meta gap">仅适用于 12 月 16 日 A 标段的分段规则</p>
 <div oninput="reprice()"><div class="sp">${field('basis','假设竞价成交价（元/吨）',transfer,1,9999)}</div>
 <div class="fields sp">${field('actual','实测热值 kcal/kg',4600,3000,9000,1)+field('t','当日拉运量（吨）',1000,1,20000,1)}</div></div>
 <p class="notice gap">公告起拍价 577 元/吨，整批 20,000 吨。按当日化验热值与当日过磅量计算，实际成交价未录入。</p>
 <div class="divider"></div><div class="spread"><h3>公告分段系数</h3>${link(sources.notice,'原始公告')}</div>
 <table class="gap"><thead><tr><th>热值区间</th><th>系数</th></tr></thead><tbody>${[['3000 – 3499','−0.032'],['3500 – 3999','−0.008'],['4000 – 4499','−0.008'],['4500 – 4999','0'],['5000 – 5499','+0.012'],['5500 及以上','+0.025']].map(([key,v])=>`<tr><td>${key}</td><td>${v}</td></tr>`).join('')}</tbody></table>`}
function groupOptions(){return groups.map((a,i)=>[i,'Q'+a.q+' · '+a.name])}
function forecastFields(){return `<h2>下一场起拍价</h2><p class="meta gap">按同组竞价次序建模，不预测成交价。</p>
 <label class="sp">场次分组${select('fgroup',groupOptions(),g,'g=+this.value;clearRange();go(1)')}</label>
 <div class="sp">${plot(groups[g].rows,window.innerWidth<540?326:410,198)}${legend}</div>
 <p class="notice sp">每次只用预测点之前的起拍价拟合一阶自回归，斜率使用岭回归惩罚 400。至少 6 场才演算，已公布的待开场预告不参与拟合。交易场次间距不等。</p>
 <button class="action gap" onclick="openReport(g)">查看逐场依据</button>`}
function reprice(){
 const pane=$('presult');if(!pane)return;
 const err=txt=>pane.innerHTML=`<div class="summary warn">${txt}</div>`;
 if(pricing===0){
 const [q,s,a,ds,da,shock,port,world]=['heat','sulfur','ash','ds','da','shock','port','world'].map(val);
 const res=estimate(q,s,a,ds,da,shock,world,port);if(!res||!Number.isInteger(q))return err('请输入 4500 至 5500 的整数热值。煤质、扣减项及情景影响需在范围内，估值必须为正。');
 const {band,quality,vals,future}=res;
 pane.innerHTML=`<div class="card"><div class="result"><div class="muted">Q${q} · 调整后参考区间（元/吨）</div><div class="big">${vals.map(v=>num(v)).join(' – ')}</div><div>区间中点　${num(avg(vals))} 元/吨</div></div>
 <div class="line"><span>原始区间</span><strong>${band.map(v=>num(v)).join(' – ')}</strong></div><div class="line"><span>煤质调整（元/吨）</span><strong>${sign(quality)}</strong></div>
 <div class="line"><span>7 天情景（元/吨）</span><strong class="green">${future.map(v=>num(v)).join(' – ')}</strong></div>
 <p class="notice sp">按 Q4500、5000、5500 相邻档线性插值，再调整硫、灰。情景价 = 调整区间 ×（1 + 本地变化率）+ 两项外部影响。假设由使用者提供，未经历史校准。</p>
 ${ds===0&&da===0?'<div class="summary warn gap">扣减系数均为 0，当前硫分和灰分不影响估值。可填写企业系数后试算。</div>':''}
 <button class="primary full sp" onclick="post();$('q').value=${q};$('pprice').value=${Math.round(avg(vals))}">按中点创建模拟场次</button></div>
 <div class="card"><h3>外部参照 · 不直接折算</h3>${marketRef()}<button class="action sp" onclick="dataInfo()">价格来源与口径</button></div>`
 }else if(pricing===1){
 const [p,q,t]=['basis','actual','t'].map(val),r=settle(p,q,t);if(!r)return err('请核对正数报价、3000 至 9000 的整数热值和 1 至 20,000 吨的当日拉运量。低于公告区间时不外推。');
 pane.innerHTML=`<div class="card"><div class="result"><div class="muted">当日结算单价</div><div class="big">${num(r.rate)}<small>元/吨</small></div>（${num(p)} ÷ 4500 ${r.adj<0?'−':'+'} ${Math.abs(r.adj)}）× ${q}</div>
 <div class="line"><span>当日货款（元）</span><strong>${num(r.total)}</strong></div><div class="line"><span>相对假设价的差额（元）</span><strong class="hot">${sign(r.delta)}</strong></div>
 <p class="notice sp">先按完整精度计算，再显示两位小数。保证金、交易手续费和运费单独核算。</p>
 <h3 class="sp">热值变化对同批货款的影响</h3><table class="gap"><tr><th>实测热值</th><th>元/吨</th><th>货款（元）</th></tr>${[q-100,q,q+100].map(k=>{let v=settle(p,k,t);return v?`<tr class="${k===q?'green':''}"><td>${k}</td><td>${num(v.rate)}</td><td>${num(v.total)}</td></tr>`:''}).join('')}</table>
 <div class="summary warn sp">跨过 4500 或 5000 等分界时，整批当日适用系数会改变。应先核对化验结果和本场规则。</div><button class="action sp" onclick="trade(auctions[0].id)">查看对应竞价场次</button></div>`
 }else{
 const r=forecast(groups[g].rows);if(!r)return err('可用历史场次少于 6 场，暂不输出模型估算。请选择 Q6200 或 Q4500。');
 pane.innerHTML=`<div class="card"><div class="result"><div class="muted">下一场起拍价 · 统计试算</div><div class="big">${num(r.fit)}<small>元/吨</small></div>历史样本 ${r.n} 场 · 逐步回测 ${r.tests} 次</div>
 ${g===1?'<p class="notice gap">模拟站在 12 月 4 日收盘后预测，未用 12 月 16 日预告训练。该场公开起拍价为 577 元/吨。</p>':''}
 <h3 class="sp">回测平均绝对误差</h3><p class="notice gap">从第 5 场起，每次预测下一场后再加入真实值。误差越小越好。</p>
 <div class="line"><span>回归模型</span><strong>${num(r.mae)} 元/吨</strong></div><div class="line"><span>沿用上场起拍价</span><strong>${num(r.naive)} 元/吨</strong></div>
 <p class="summary warn sp">${r.mae>=r.naive?'回归没有优于沿用上一场价格。':'回归在这段历史样本上误差较低，仍需样本外验证。'}样本很少，批次、煤质和供应量会变化。此处仅展示回测方法，不用于实际报价。</p>
 <p class="notice sp">本模型只使用历史起拍价。港口与国际数据存在频率及口径差异，保留在市场估值页做情景分析。</p></div>`
 }
}
function clearRange(){one='';selDay='';until='';exact=false}
function openReport(index){g=index;clearRange();go(2)}
function review(){
 const a=groups[g],r=a.rows;
 return `<div class="spread mainhead"><h1>交易复盘</h1><div class="row"><button class="ghost" onclick="importPanel()">导入场次</button><button class="primary" onclick="window.print()">${icon('print')} 打印报告</button></div></div>
 <section class="card sp noprint"><div class="fields groupselect"><label>煤矿与品种${select('groups',groupOptions(),g,'openReport(+this.value)')}</label><label>指定场次${select('single',[['','多场对比'],...r.map(x=>[x.id,fmtDate(x)+' · 起拍 '+x.ask+' 元/吨'])],one,'one=this.value;renderReport()')}</label></div>
 <div class="fields gap"><label>起始日期<input id="start" type="date" min="${r[0].day}" max="${r.at(-1).day}" value="${selDay||r[0].day}" onchange="selDay=this.value;renderReport()"></label><label>结束日期<input id="end" type="date" min="${r[0].day}" max="${r.at(-1).day}" value="${until||r.at(-1).day}" onchange="until=this.value;renderReport()"></label></div>
 <div class="spread wraprow gap">${g===0?`<label class="check"><input type="checkbox" ${exact?'checked':''} id="exact" onchange="exact=this.checked;renderReport()">仅看硫 1.35%、灰 11% 的两场</label>`:'<span class="meta">按开场时间排序</span>'}
 <button class="action" onclick="openReport(g)">重置时段</button></div></section><div id="report"></div>`
}
function selectedRows(){return groups[g].rows.filter(r=>one?r.id===one:(!selDay||r.day>=selDay)&&(!until||r.day<=until)&&(!exact||r.s===1.35))}
function renderReport(){
 const a=groups[g],rows=selectedRows(),dest=$('report');
 $('start').disabled=$('end').disabled=!!one;if($('exact'))$('exact').disabled=!!one;
 if(!rows.length){dest.innerHTML='<div class="card empty sp">所选条件没有场次。请调整日期或重置时段。</div>';return}
 const r=report(rows),first=rows[0],last=rows.at(-1),name=esc(a.name)+' Q'+a.q;
 const premium=r.premium==null?'':`已核实的 ${r.closed.length} 场平均溢价为 ${sign(r.premium)} 元/吨。`;
 const same=rows.slice(1).map((v,i)=>v.tons===rows[i].tons&&v.s===rows[i].s&&v.a===rows[i].a&&v.m===rows[i].m&&v.ask<rows[i].ask?(1-v.ask/rows[i].ask)*100:null).filter(v=>v!=null);
 const pattern=same.length>=2?'公告中吨数与已录入煤质一致的相邻降价共 '+same.length+' 次，平均下调 '+num(avg(same))+'%。缺失指标未参与核验，无法确认是同批重挂。':'';
 const trend=rows.length===1?`本场起拍 ${first.ask} 元/吨，${first.deal!=null?'成交 '+num(first.deal)+' 元/吨。':'状态为'+first.status+'。'}`:`起拍价从 ${first.ask} 变为 ${last.ask} 元/吨。相邻 ${r.shifts.length} 次变化中有 ${r.falls} 次下调，${r.shifts.filter(v=>v>0).length} 次上调。`;
 const unknown=r.unknown?`有 ${r.unknown} 场结果未知，不能认定流标或计算完整成交率。`:'';
 const fact=r.closed.length?`最近一笔可核实成交为 ${fmtDate(r.closed.at(-1))}，成交 ${r.closed.at(-1).deal} 元/吨，较起拍 ${sign(r.closed.at(-1).deal-r.closed.at(-1).ask)} 元/吨。`:'所选记录没有已核实成交价。';
 let advice=rows.length===1?'切换到多场对比，观察同规格起拍变化。':r.failed?'核对流标原因、参与家数和交货期限，再比较下场调价。':r.unknown?'先向交易中心核对缺失场次的结果、报名数及是否属于同一批次重挂。':'增加同品种的跨日样本，分开比较批量和煤质变化。';
 if(a.q===6200&&!a.custom&&new Set(rows.map(v=>v.s)).size>1)advice+='本组有两种硫灰规格，可勾选相同煤质复核。';
 if(a.q!==6200&&!a.custom&&a.q!==5300)advice+='本组按销售企业和热值归集，部分矿点与硫灰待核。';
 dest.innerHTML=`<div class="grid">
 <div class="card"><div class="spread wraprow"><h2>${name}</h2>${tag(a.custom?'本机导入':'公开样本')}</div>
 <p class="meta gap">${first.day} 至 ${last.day} · 按场次等距排列</p>
 <div class="kpis sp">${stat('场次总数',rows.length)}${stat('已核实成交',r.closed.length,'green')}${stat('加权成交价',num(r.weighted),'hot')}</div>
 ${plot(rows,window.innerWidth<540?326:(rows.length>10?535:420),200)}${legend}</div>
 <aside class="card"><div class="spread"><h2>交易分析摘要</h2>${tag('规则生成')}</div>
 <p class="gap">${trend}${premium}</p>${pattern?`<p class="notice gap">${pattern}</p>`:''}<p class="notice gap">${fact}${unknown}</p>
 <div class="summary teal sp">${advice}</div>
 <div class="meta sp">已确认流标 ${r.failed} 场 · 未知 ${r.unknown} 场 · 预告 ${r.pre} 场</div>
 <button class="action sp" onclick="pricing=2;go(1)">用本组全部历史试算下一场</button></aside></div>
 <section class="card sp"><div class="spread"><h2>逐场明细</h2><button class="action" onclick="exportTable()">导出表格</button></div>
 <div class="scroll gap"><table><thead><tr><th>日期 / 时间</th><th>计划吨数</th><th>起拍价</th><th>成交价</th><th>溢价</th><th>状态</th><th>依据</th></tr></thead><tbody>
 ${rows.map((v,i)=>`<tr><td>${fmtDate(v)}</td><td>${num(v.tons)}</td><td>${num(v.ask)}</td><td>${num(v.deal)}</td><td>${v.deal==null?'—':sign(v.deal-v.ask)}</td><td>${tag(v.status,v.deal?'ok':'')}</td><td>${a.custom?esc(v.id):`<button class="action" onclick="sourceRow(${i})">查看</button>`}</td></tr>`).join('')}</tbody></table></div>
 <p class="notice sp">价格单位为元/吨。加权成交价按已知成交量加权，溢价按场次简单平均。空白项不补零。${a.custom?'导入数据仅在当前页面内存保留，刷新清除。':'结果按卖方、日期、品种、计划量与委托价匹配。未用官方内部主键核验。'}</p></section>`
}
function sourceRow(i){
 const r=selectedRows()[i];dialog('场次依据',`<h3>${esc(r.seller)}</h3><p class="meta gap">${r.day} ${r.time} · ${r.product} Q${r.q}</p><p class="notice">场次编号 ${r.id}</p>
 <div class="summary sp">${r.mine||'矿点待核'}，标的 ${num(r.tons)} 吨。硫分 ${r.s==null?'未录入':r.s+'%'}，灰分 ${r.a==null?'未录入':r.a+'%'}，全水分 ${r.m==null?'未录入':r.m+'%'}。</div>
 <p class="sp">起拍 ${r.ask} 元/吨。${r.deal?'成交 '+r.deal+' 元/吨，成交量 '+num(r.volume)+' 吨。':'当前快照没有相应成交结果。'}</p>
 <div class="row wraprow sp">${link(r.url,'场次详情')} ${link(r.notice,'交易预告')} ${link(r.result,'成交结果原文')}</div>`)
}
const columns='矿名,品种,热值,日期,时间,场次号,起拍价,计划吨数,状态,成交价,成交吨数';
function exportTable(){
 const data=selectedRows().map(r=>[r.mine||r.seller,r.product,r.q,r.day,r.time,r.id,r.ask,r.tons,r.status,r.deal,r.volume,r.url,r.result]);
 const quote=v=>{let t=String(v??'');if(/^[=+@\-\s]|^\d{15,}$/.test(t))t="'"+t;return '"'+t.replaceAll('"','""')+'"'};
 download('煤婆_复盘_Q'+groups[g].q+'.csv','\uFEFF'+columns.replace('矿名','矿名或销售方')+',场次链接,结果链接\r\n'+data.map(row=>row.map(quote).join(',')).join('\r\n'),'text/csv')
}
const example=columns+'\n示例矿,示例煤,5000,2026-12-01,10:00,X1,680,5000,已流标,,\n示例矿,示例煤,5000,2026-12-01,14:00,X2,660,5000,已成交,672,5000';
function importPanel(){
 dialog('导入企业历史',`<p class="notice">从 Excel 复制表头和数据粘贴在下方。一次只分析同矿、同品种、同热值，最多 500 场。日期为 YYYY-MM-DD，时间为 HH:mm，场次号列请设为文本。</p>
 <div class="row wraprow gap"><button class="action" onclick="$('paste').value=example">填入虚构示例</button><button class="action" onclick="download('场次导入模板.csv','\uFEFF'+example,'text/csv')">下载导入模板</button></div>
 <textarea id="paste" class="gap" rows="6" placeholder="${columns}"></textarea><p id="ierr" role="alert" class="red"></p>
 <p class="notice">只在当前页面内存分析，刷新后清除。示例中的流标为虚构数据。使用企业授权的脱敏样本。</p>
 <button class="primary full sp" onclick="doImport()">生成复盘</button>`)
}
function doImport(){try{groups[4]=importHistory($('paste').value);openReport(4)}catch(e){$('ierr').textContent=e.message}}
go(Number(new URLSearchParams(location.search).get("tab"))||0);
