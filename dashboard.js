'use strict';

(() => {
  const $ = selector => document.querySelector(selector);
  const format = chart.format;
  const content = $('#page-content');
  const reportIndex = $('#report-index');
  const detail = $('#scenic-detail');
  const info = $('#information');
  const weatherImpact = $('#weather-impact');
  const state = {
    page:'home',county:'all',operation:'tickets',period:'year',end:qdn.batchDate,trend:'total',
    historyFlow:'total',historyMetric:'peak',nowFlow:'total',homeFlow:'total',homeSource:'province',homeStructure:'edu',holiday:'国庆',alerts:'active',
    consumptionMode:'day',consumptionDay:consumption.latestDay,consumptionPeriod:consumption.latestDay,consumptionHoliday:'national',
    consumptionMetric:'amount',liveSpot:'xijiang',batchGroup:'basis'
  };
  const scope = () => state.county === 'all' ? '黔东南州 · 全州' : qdn.countyName(state.county);
  const options = qdn.counties.map(county => `<option value="${county.id}">${county.name}</option>`).join('');
  const scopeRecords = () => qdn.scoped(state.county);
  const tone = {teal:'#46e5bc', cyan:'#52dcef', blue:'#559dff', gold:'#f0c56d'};
  const tabs = (field, entries, active, label) => `<div class="segments" role="group" aria-label="${label}">
    ${entries.map(([key, name]) => `<button data-${field}="${key}" aria-pressed="${String(key)===String(active)}">${name}</button>`).join('')}
  </div>`;
  const source = (label, detail) => `<button class="source-link" data-info="${detail}" title="查看数据口径">${label} ⓘ</button>`;
  const panel = (name, body, {tag='',cls='',action='',stamp}={}) => `<section class="p-panel ${cls}">
    <header class="p-panel-head"><h3>${name}</h3>${action || (tag && `<span class="panel-tag">${tag}</span>`)}</header>
    ${stamp!==undefined?updated(stamp):''}<div class="panel-body">${body}</div></section>`;
  const liveUpdated = qdn.snapshotDate+' '+qdn.snapshotTime;
  const updated = (stamp, label='更新时间') => `<small class="module-updated">${label} <time>${stamp||'暂无'}</time></small>`;
  const metric = (label, value, unit, icon, accent, note) => `<div class="headline-card" style="--accent:${accent}"><div class="headline-icon" aria-hidden="true"><span>${icon}</span></div>
    <div class="headline-copy"><p>${label}</p><div class="headline-value">${value}<small>${unit}</small></div><div class="metric-note">${note}</div></div></div>`;
  const metricRow = items => `<section class="headline-metrics" aria-label="核心指标">${items.map(item=>metric(...item)).join('')}</section>`;
  const flowLabels = {total:'总客流',visitor:'访客流'};
  const flowDefinitions='总客流＝区域内全部人群（含本地常住居民）；访客流＝非本地常住居民及短期到访者。两者为独立返回值，不支持相减推算。';
  const scenicTrafficSource = '百度 LBS';
  const warningLevels = {
    red:{label:'红色预警',tone:'#fb6770'},
    orange:{label:'橙色预警',tone:'#ffac54'},
    yellow:{label:'黄色预警',tone:'#f5d567'},
    blue:{label:'蓝色预警',tone:'#5ad8f3'}
  };
  const flowLevels = ['#12446f','#135984','#147497','#148a9f','#18b6be'];
  const ranking = records => [...records].sort((a,b)=>(qdn.publicFlow[b.id]??-1)-(qdn.publicFlow[a.id]??-1));
  const seriesWindow = `${qdn.lastWindow}–${qdn.snapshotTime}`;
  const dailyWindow = qdn.historicalEnd;
  function periodLabel(start) {
    const [hour,minute]=start.split(':').map(Number);
    const end=hour*60+minute+15;
    const clock=[Math.floor(end/60),end%60].map(value=>String(value).padStart(2,'0')).join(':');
    return `${start}–${clock}`;
  }
  const showNumber = value => value == null ? '—' : format(value);
  const showAverage = value => showNumber(value==null?null:Math.round(value));
  const calendarModes=[['month','月'],['quarter','季'],['year','年']];
  const statRange=()=>qdn.calendarRange(state.period,state.end,qdn.historicalEnd);
  const dateRangeText=range=>`${range.start} 至 ${range.end}`;
  function calendarSelect(id,mode,anchor,latest) {
    const year=latest.slice(0,4);
    const step=mode==='year'?12:mode==='quarter'?3:1;
    const current=qdn.calendarRange(mode,anchor,latest).start;
    const choices=Array.from({length:Math.ceil(Number(latest.slice(5,7))/step)},(_,index)=>{
      const value=`${year}-${String(index*step+1).padStart(2,'0')}-01`;
      return `<option value="${value}" ${value===current?'selected':''}>${qdn.calendarRange(mode,value,latest).label}</option>`;
    });
    return `<label class="calendar-control">周期 <select id="${id}" aria-label="统计周期">${choices.reverse().join('')}</select></label>`;
  }
  const rate = spot => spot.capacity ? qdn.onSite[spot.id] / spot.capacity * 100 : null;
  const capacityLevels = [
    {label:'低于 80%',color:tone.teal},
    {label:'80% 至低于 100%',color:tone.gold},
    {label:'100% 及以上',color:'#fd686b'}
  ];
  const risk = spot => rate(spot)==null ? '#83a7c2' : capacityLevels[rate(spot)>=100?2:rate(spot)>=80?1:0].color;
  let map;
  let monitorMap;
  let openSpot;
  let publicDetail;
  let detailTab = 'live';
  let detailPanel = '';
  let detailDate = qdn.historicalEnd;
  let detailPeriod = 'month';
  let focusTarget;

  const sectionHeading = (id,title,context,actions='') =>
    `<header class="report-heading"><div><h2 id="${id}">${title}</h2><p>${context}</p></div>${actions}</header>`;
  const sectionLinks = entries => `<nav class="section-links" aria-label="页内导航">${entries.map(([id,title])=>
    `<button data-section="${id}">${title} <span aria-hidden="true">↓</span></button>`).join('')}</nav>`;
  const overviewFields = {search:['age_dist','local_other_dist'],fence:['pmnt_city_dist']};
  function searchHeat(spot) {
    const indexes=[['search','搜索指数',tone.teal],['navi','导航指数',tone.blue]];
    return panel('搜索 / 导航指数',`<p class="chart-context">${spot.name} · 高德演示 · 仅景区 AOI</p><div class="interest-kpis">${indexes.map(([key,label,color])=>
      `<div style="--index-color:${color}"><span>${label}</span><b>${format(spot[key])}<small>指数</small></b>
        ${chart.trend(qdn.interestSeries(spot,key),'指数',{width:186,height:79,labels:2,tickSteps:4,tone:color})}</div>`).join('')}</div>`,
      {action:source('指数口径','search'),cls:'search-heat-panel',stamp:liveUpdated});
  }
  // ======================================================================
  // WB2.0 · 两张视角主屏（+ 保留的消费 / 公共数据）
  //   地州视角：全域最新日 + 历史客流（月=逐日，季/年=按月，点月份进月逐日）+ 先机 T+2 画像
  //   景区视角：15 分钟实时实况（地图点位 + 列表）+ 景区实时画像（单一维度，不分数据来源）
  // ======================================================================
  const latestDay = qdn.historicalEnd;
  const signedPct = value => value==null?'—':(value>=0?'+':'')+chart.percent(value);
  const meanOf = values => {
    const valid=values.filter(value=>value!=null);
    return valid.length?valid.reduce((total,value)=>total+value,0)/valid.length:null;
  };
  const capacityStatus = value => value==null?{label:'暂无数据',tone:'#83a7c2'}
    : value>=100?{label:'预警',tone:'#fd686b'}
    : value>=80?{label:'关注',tone:'#f0c56d'}
    : {label:'顺畅',tone:'#46e5bc'};
  const kpiCard = (label, value, unit, accent, note) =>
    `<div class="live-kpi" style="--accent:${accent}"><span>${label}</span><b>${value}${unit?`<small>${unit}</small>`:''}</b><p>${note}</p></div>`;

  // 景区视角 · 实时画像：单一维度（性别 / 年龄 / 学历 / 职业），不再区分数据来源
  function spotProfilePanel(spots) {
    const spot=spots.find(item=>item.id===state.liveSpot)??spots[0];
    const cells=[['sex_dist','性别分布','ring'],['age_dist','年龄分布','pie'],['education_dist','学历分布','columns'],['occupation_dist','职业分布','bars']];
    return panel(`景区实时画像 · ${spot.name}`,
      `<div class="live-portrait-tools">
        <label class="live-spot-select">景区 <select id="live-spot" aria-label="切换景区">${spots.map(item=>`<option value="${item.id}" ${item.id===spot.id?'selected':''}>${item.name}</option>`).join('')}</select></label>
        <span class="live-portrait-meta">15 分钟窗口 ${seriesWindow} · 更新 ${liveUpdated} · 仅景区 AOI</span>
      </div>
      <div class="live-portrait-grid">${cells.map(([key,name,style],index)=>{
        const rows=insightsData.profile('search',spot,'search',key);
        return `<div class="live-portrait-cell"><h4>${name}</h4>${displayChart(rows,style,index)}</div>`;
      }).join('')}</div>`,
      {cls:'live-portrait',action:source('景区实时口径','search')});
  }

  // ======================================================================
  // 首页 · 黔东南州地州视角（参照「贵州省智慧文旅服务平台」三栏结构）
  //   左：客流情况 / 客流来源 / 游客画像；中：州级客流热力图 + 景区点位；右：人群结构 / 消费能力 / 客流趋势
  //   画像维度取自《实时类 API2.0》客流洞察（fence/profile）10 项：性别、年龄、职业、行业、学历、
  //   资产等级、消费水平、常驻区县、常驻城市、常驻省份；热力参照 /rest/rt/fence/heat（100m · 15 分钟）。
  // ======================================================================
  // 首页画像类面板统一采用天级（先机数据集市 T+2，市州级）近 7 日样本
  const homeBatchEnd = qdn.batchDate;
  const homeBatchStart = qdn.day(6, homeBatchEnd);
  const homeProfile = field => qdn.distribution(field, qdn.prefecture.id, homeBatchStart, homeBatchEnd)?.rows ?? [];
  const homeLead = rows => {
    const top=[...rows].sort((a,b)=>b.value-a.value)[0];
    return top?`<p class="home-lead"><span>占比最高 · ${top.label}</span><b>${chart.percent(top.value)}</b></p>`:'';
  };

  function homeFlowPanel(spots, recTotal, recVisitor) {
    const flow=state.homeFlow==='visitor'?'visitor':'total';
    const flowLabel=flowLabels[flow];
    const rec=flow==='visitor'?recVisitor:recTotal;
    const unit=qdn.flowUnit;
    const last=rec.days.at(-1);
    const last7=rec.days.slice(-7);
    const mean7=meanOf(last7.map(day=>day.value));
    const prev7=meanOf(rec.days.slice(0,7).map(day=>day.value));
    const mean7Delta=mean7!=null&&prev7>0?(mean7-prev7)/prev7*100:null;
    const peak=rec.observed.reduce((best,day)=>!best||day.value>best.value?day:best,null);
    const total7=last7.reduce((sum,day)=>sum+(day.value??0),0);
    const previous7=last7.reduce((sum,day)=>sum+(day.previous??0),0);
    const total7Yoy=previous7>0?(total7-previous7)/previous7*100:null;
    const scenic7=last7.reduce((sum,day)=>sum+spots.reduce((total,spot)=>total+(qdn.dailyIndex(spot,day.date,flow)??0),0),0);
    const scenicPrev7=last7.reduce((sum,day)=>sum+spots.reduce((total,spot)=>total+(qdn.dailyIndex(spot,qdn.lastYear(day.date),flow)??0),0),0);
    const scenicYoy=scenicPrev7>0?(scenic7-scenicPrev7)/scenicPrev7*100:null;
    const trendClass=value=>value==null?'':value>=0?' is-up':' is-down';
    const sub=(label,value,subNote,title='')=>`<div${title?` title="${title}"`:''}><span>${label}</span><b>${format(Math.round(value??0))}<small>人</small></b><em class="${trendClass(subNote.delta)}">${subNote.text}</em></div>`;
    return `<section class="p-panel home-panel home-flow-panel" aria-labelledby="home-flow-title">
      <header class="p-panel-head"><h3 id="home-flow-title">客流情况</h3>${tabs('home-flow',Object.entries(flowLabels),flow,'客流类型')}</header>
      <div class="panel-body">
        <div class="home-hero">
          <div><span>最新日${flowLabel} · ${last.date}</span><b>${format(last.value??0)}<small>${unit}</small></b></div>
          <em class="home-yoy ${(last.yoy??0)>=0?'up':'down'}">日同比 ${signedPct(last.yoy)}</em>
        </div>
        <div class="home-submetrics">
          ${sub('全域 7 日累计',total7,{text:'同比 '+signedPct(total7Yoy),delta:total7Yoy},`${last7[0].date} 至 ${last7.at(-1).date} · 全域天级`)}
          ${sub('近 7 日日均',mean7,{text:'较前 7 日 '+signedPct(mean7Delta),delta:mean7Delta})}
          <div><span>近 14 日峰值</span><b>${format(peak?.value??0)}<small>人</small></b><em>${peak?.date??'—'} · 日客流指数</em></div>
          ${sub('景区 7 日累计',scenic7,{text:'同比 '+signedPct(scenicYoy),delta:scenicYoy},`${spots.length} 个景区 · ${last7[0].date} 至 ${last7.at(-1).date} · 按日客流指数累计`)}
        </div>
        <div class="home-flow-trend">
          <div class="home-flow-trend-head"><span>近 14 日客流趋势</span><span>${last.date} · 较上年同日 ${signedPct(last.yoy)}</span></div>
          ${chart.trend(rec.days.map(day=>({label:day.date,value:day.value})), qdn.flowUnit, {width:640,height:150,labels:4,
            compare:rec.days.map(day=>({label:day.date,value:day.previous??null}))})}
        </div>
      </div>
    </section>`;
  }

  function homeSourcePanel() {
    const guizhouCities=new Set(['贵阳市','六盘水市','遵义市','安顺市','毕节市','铜仁市','凯里市','都匀市','兴义市']);
    const provinces=homeProfile('pmnt_province_list');
    const cities=homeProfile('pmnt_city_list');
    const insideRaw=cities.filter(row=>guizhouCities.has(row.label)).sort((a,b)=>b.value-a.value);
    const provinceInside=provinces.find(row=>row.label.includes('贵州'))?.value??0;
    const insideShare=insideRaw.length?insideRaw.reduce((sum,row)=>sum+row.value,0):provinceInside;
    const outsideShare=Math.max(0,100-insideShare);
    const insideRows=[...insideRaw];
    if(!insideRows.length) insideRows.push({label:'贵州省内',value:+insideShare.toFixed(1)});
    const outsideAll=provinces.filter(row=>!row.label.includes('贵州')&&!row.label.includes('其他')).sort((a,b)=>b.value-a.value);
    const outsideTop=outsideAll.slice(0,4).map(row=>({...row}));
    const outsideRest=Math.max(0,outsideShare-outsideTop.reduce((sum,row)=>sum+row.value,0));
    const outsideRows=[...outsideTop];
    if(outsideRest>=.1) outsideRows.push({label:'其他省外',value:+outsideRest.toFixed(1)});
    if(!outsideRows.length) outsideRows.push({label:'贵州省外',value:+outsideShare.toFixed(1)});
    const fmt=value=>(Math.round(value*10)/10).toFixed(1).replace(/\.0$/,'')+'%';
    return panel('客流来源',
      `<div class="home-source-split">
        <div class="home-source-split-bar" role="img" aria-label="省内 ${fmt(insideShare)}，省外 ${fmt(outsideShare)}">
          <i style="--w:${insideShare}%;--tone:${tone.teal}"></i><i style="--w:${outsideShare}%;--tone:${tone.blue}"></i>
        </div>
        <div class="home-source-split-legend">
          <span><em style="--tone:${tone.teal}"></em>省内<b>${fmt(insideShare)}</b></span>
          <span><em style="--tone:${tone.blue}"></em>省外<b>${fmt(outsideShare)}</b></span>
        </div>
      </div>
      <div class="home-source-group">
        <div class="home-source-group-head"><span>省内 · 城市分布</span><b>${fmt(insideShare)}</b></div>
        ${chart.bars(insideRows,{limit:6,tone:tone.teal})}
      </div>
      <div class="home-source-group">
        <div class="home-source-group-head"><span>省外 · 省份分布</span><b>${fmt(outsideShare)}</b></div>
        ${chart.bars(outsideRows,{limit:6,tone:tone.blue})}
      </div>
      <p class="panel-note">省内城市 / 省外省份 · 先机 T+2 · 天级 · 近 7 日样本占比</p>`,
      {cls:'home-panel home-source-panel',tag:'先机 T+2 · 天级'});
  }

  function homePortraitPanel() {
    const age=homeProfile('age');
    const sex=homeProfile('sex');
    const sexTones=['#f08bb3','#49b7ff'];
    return panel('游客画像',
      `<div class="home-block-title"><span>年龄段分布</span><b>${age.length} 段</b></div>
       <div class="home-age-legend">${age.map((row,index)=>`<span><i style="--tone:${chart.colors[index%chart.colors.length]}"></i>${row.label}<b>${chart.percent(row.value)}</b></span>`).join('')}</div>
       <div class="home-seg" role="img" aria-label="年龄分布 ${age.map(row=>row.label+' '+chart.percent(row.value)).join('，')}">${age.map((row,index)=>`<i style="--w:${row.value}%;--tone:${chart.colors[index%chart.colors.length]}"></i>`).join('')}</div>
       <div class="home-block-title home-gender-title"><span>性别分布</span><b>${sex.map(row=>row.label+' '+chart.percent(row.value)).join(' / ')}</b></div>
       <div class="home-gender">${sex.map((row,index)=>`<div class="home-gender-row" style="--tone:${sexTones[index%2]}"><span>${row.label}</span><i><b style="--w:${row.value}%"></b></i><strong>${chart.percent(row.value)}</strong></div>`).join('')}</div>
       <p class="panel-note">年龄 × 性别 · 先机 T+2 · 天级 · 市州级样本占比</p>`,
      {cls:'home-panel home-portrait-panel',tag:'先机 T+2 · 天级'});
  }

  function homeStructurePanel() {
    const modes=[['edu','学历'],['occupation','职业'],['company','行业']];
    const docs={edu:['education','学历分布',tone.blue],occupation:['yt_occupation','职业分布',tone.teal],company:['company_type','行业分布',tone.gold]};
    const [key,title,color]=docs[state.homeStructure]??docs.edu;
    const rows=homeProfile(key);
    return panel('人群结构',
      `${homeLead(rows)}${chart.bars(rows,{limit:6,tone:color})}
       <p class="panel-note">${title} · 学历 / 职业 / 行业 · 先机 T+2 · 天级</p>`,
      {cls:'home-panel home-structure-panel',action:tabs('home-structure',modes,state.homeStructure,'人群结构维度')});
  }

  function homeAbilityPanel() {
    return panel('消费能力',
      `<div class="home-duo">
        <div class="home-duo-item"><h4>资产等级</h4>${chart.columns(homeProfile('property_level_new'),tone.gold)}</div>
        <div class="home-duo-item"><h4>消费水平</h4>${chart.columns(homeProfile('consumption_level_new'),tone.teal)}</div>
      </div>`,
      {cls:'home-panel home-ability-panel',tag:'先机 T+2 · 天级'});
  }

  function homeCenter(spots) {
    const flowSum=spots.reduce((total,spot)=>total+spot.base,0);
    const capacityRank=[...spots].map(spot=>({spot,rate:rate(spot)})).filter(item=>item.rate!=null).sort((a,b)=>b.rate-a.rate);
    const topCapacity=capacityRank[0];
    // 黔东南州 A 级景区公开名录（州政府网 2025-08）：5A 1、4A 23、3A 41，共 65 家
    const aLevel={total:65,detail:'5A 1 · 4A 23 · 3A 41'};
    const tickerSource=capacityRank.map(item=>`<span>${item.spot.name}<b>${chart.percent(item.rate)}</b></span>`).join('<i aria-hidden="true">·</i>')+'<i aria-hidden="true">·</i>';
    const capacitySub=topCapacity
      ? `<div class="home-chip-sub home-chip-ticker" title="最高：${topCapacity.spot.name} ${chart.percent(topCapacity.rate)}"><div class="home-chip-track" aria-label="${capacityRank.map(item=>item.spot.name+' '+chart.percent(item.rate)).join('，')}">${tickerSource}${tickerSource}</div></div>`
      : '<div class="home-chip-sub">暂无承载率数据</div>';
    const chips=[
      ['A级景区数',aLevel.total,'家',tone.teal,`<div class="home-chip-sub" title="来源：黔东南州人民政府《黔东南州A级景区名录》2025-08">${aLevel.detail}</div>`],
      ['监测景区数',spots.length,'处',tone.blue,'<div class="home-chip-sub">重点景区点位 · 15 分钟</div>'],
      ['景区实时客流',format(flowSum),'人',tone.gold,`<div class="home-chip-sub" title="更新时间 ${liveUpdated}">更新 ${qdn.snapshotDate.slice(5)} ${qdn.snapshotTime}</div>`],
      ['最高景区承载率',topCapacity?chart.percent(topCapacity.rate):'—','',tone.cyan,capacitySub]
    ];
    return `<div class="home-chips">${chips.map(([label,value,unit,color,sub])=>`<div class="home-chip" style="--accent:${color}"><span>${label}</span><b>${value}${unit?`<small>${unit}</small>`:''}</b>${sub??''}</div>`).join('')}</div>
      <section class="p-panel home-panel home-map-panel" aria-labelledby="home-map-title">
        <header class="p-panel-head"><h3 id="home-map-title">黔东南州 · 客流热力图</h3><span class="home-map-meta">网格 100m · 15 分钟窗口 ${seriesWindow} · 演示</span></header>
        <div class="home-map-stage"><div id="home-heat-map" class="home-map" role="region" aria-label="黔东南州客流热力图，含 5 个可点击景区点位"></div></div>
        <div class="home-map-foot">
          <span class="home-heat-legend">热力度 <em>低</em><i aria-hidden="true"></i><em>高</em></span>
          <span class="home-map-note">州级热力为演示示意（接口网格 100m×100m / 15 分钟，覆盖限小范围围栏）；点击景区点位查看详情</span>
        </div>
      </section>`;
  }

  function homeView() {
    const area=qdn.prefecture;
    const spots=qdn.scoped('all');
    const recTotal=qdn.dailyHistory(area,'total',14,latestDay);
    const recVisitor=qdn.dailyHistory(area,'visitor',14,latestDay);
    return `<div class="home-layout">
      <div class="home-col left">${homeFlowPanel(spots,recTotal,recVisitor)}${homeSourcePanel()}</div>
      <div class="home-center">${homeCenter(spots)}</div>
      <div class="home-col right">${homeStructurePanel()}${homeAbilityPanel()}${homePortraitPanel()}</div>
    </div>`;
  }

  function mountHomeHeatMap() {
    const wrapper=$('#home-heat-map');
    if (!wrapper || !window.L) return;
    const mercator=L.CRS.EPSG3857;
    const scale=1/(2*Math.PI*mercator.projection.R);
    const crs={...mercator,transformation:L.transformation(scale,.5,-scale*.68,.5)};
    const homeMap=L.map(wrapper,{crs,attributionControl:false,zoomControl:false,zoomAnimation:false,zoomSnap:.1,zoomDelta:.5,
      scrollWheelZoom:false,dragging:false,doubleClickZoom:false,boxZoom:false,keyboard:false,touchZoom:false});
    map=homeMap;
    const base=L.geoJSON(qdnBoundaries,{interactive:false,style:{color:'#7fe0ff',weight:1,opacity:.8,fillColor:'#1c49ae',fillOpacity:1,fillRule:'evenodd'}}).addTo(homeMap);
    const overlaySvg=wrapper.querySelector('.leaflet-overlay-pane svg');
    if (overlaySvg) {
      const ns='http://www.w3.org/2000/svg';
      const nums=(overlaySvg.getAttribute('viewBox')||'0 0 1000 700').trim().split(/\s+/).map(Number);
      const [vx,vy,vw,vh]=nums.length===4?nums:[0,0,1000,700];
      const defs=document.createElementNS(ns,'defs');
      const grad=document.createElementNS(ns,'linearGradient');
      grad.setAttribute('id','homeBodyGrad');
      grad.setAttribute('gradientUnits','userSpaceOnUse');
      grad.setAttribute('x1',vx+vw*.22); grad.setAttribute('y1',vy+vh);
      grad.setAttribute('x2',vx+vw*.62); grad.setAttribute('y2',vy);
      [['0','#3f8cf5'],['.38','#2764d4'],['.72','#1a44a8'],['1','#123382']].forEach(([offset,color])=>{
        const stop=document.createElementNS(ns,'stop');
        stop.setAttribute('offset',offset); stop.setAttribute('stop-color',color); grad.appendChild(stop);
      });
      defs.appendChild(grad);
      overlaySvg.insertBefore(defs,overlaySvg.firstChild);
      overlaySvg.querySelectorAll('path').forEach(path=>path.setAttribute('fill','url(#homeBodyGrad)'));
    }
    const heatPane=homeMap.createPane('homeHeat');
    heatPane.style.zIndex='420'; heatPane.style.pointerEvents='none';
    const canvas=L.DomUtil.create('canvas','home-heat-canvas',heatPane);
    canvas.setAttribute('aria-hidden','true');
    const spots=qdn.scoped('all');
    const countyHeat={'凯里市':.64,'雷山县':.6,'镇远县':.62,'黎平县':.5,'从江县':.48,'榕江县':.52,'台江县':.48,'剑河县':.42,'施秉县':.4,'黄平县':.38,'丹寨县':.37,'麻江县':.36,'三穗县':.34,'天柱县':.32,'锦屏县':.32,'岑巩县':.3};
    const points=qdn.counties.map(county=>({lat:county.center[1],lng:county.center[0],value:countyHeat[county.name]??.32,radius:52000}));
    for (const spot of spots) points.push({lat:spot.coord[1],lng:spot.coord[0],value:1,radius:18000});

    const paletteCanvas=document.createElement('canvas');
    paletteCanvas.width=256; paletteCanvas.height=1;
    const paletteContext=paletteCanvas.getContext('2d');
    const gradient=paletteContext.createLinearGradient(0,0,255,0);
    gradient.addColorStop(0,'#2851ed00'); gradient.addColorStop(.16,'#3e65ec59'); gradient.addColorStop(.34,'#38c5ee94');
    gradient.addColorStop(.5,'#12ce77c4'); gradient.addColorStop(.7,'#ece244e6'); gradient.addColorStop(.86,'#ff8b27f2'); gradient.addColorStop(1,'#e93124fa');
    paletteContext.fillStyle=gradient; paletteContext.fillRect(0,0,256,1);
    const palette=paletteContext.getImageData(0,0,256,1).data;

    function draw() {
      const size=homeMap.getSize();
      if (!size.x || !size.y) return;
      const ratio=Math.min(window.devicePixelRatio||1,2);
      canvas.width=Math.round(size.x*ratio); canvas.height=Math.round(size.y*ratio);
      canvas.style.width=size.x+'px'; canvas.style.height=size.y+'px';
      L.DomUtil.setPosition(canvas,homeMap.containerPointToLayerPoint([0,0]));
      const context=canvas.getContext('2d');
      context.scale(ratio,ratio);
      const field=document.createElement('canvas');
      field.width=size.x; field.height=size.y;
      const fieldContext=field.getContext('2d',{willReadFrequently:true});
      fieldContext.globalCompositeOperation='lighten';
      for (const point of points) {
        const center=homeMap.latLngToContainerPoint([point.lat,point.lng]);
        const edge=homeMap.latLngToContainerPoint([point.lat+point.radius/111320,point.lng]);
        const radius=Math.max(16,Math.abs(edge.y-center.y));
        if (center.x+radius<0 || center.x-radius>size.x || center.y+radius<0 || center.y-radius>size.y) continue;
        const intensity=Math.round(255*Math.sqrt(point.value));
        const shoulder=Math.round(intensity*.78);
        const spread=fieldContext.createRadialGradient(center.x,center.y,0,center.x,center.y,radius);
        spread.addColorStop(0,`rgb(${intensity} ${intensity} ${intensity})`);
        spread.addColorStop(.46,`rgb(${shoulder} ${shoulder} ${shoulder})`);
        spread.addColorStop(1,'#000');
        fieldContext.fillStyle=spread;
        fieldContext.fillRect(center.x-radius,center.y-radius,radius*2,radius*2);
      }
      const pixels=fieldContext.getImageData(0,0,field.width,field.height);
      for (let index=0;index<pixels.data.length;index+=4) {
        const tone=pixels.data[index]*4;
        pixels.data[index]=palette[tone]; pixels.data[index+1]=palette[tone+1];
        pixels.data[index+2]=palette[tone+2]; pixels.data[index+3]=palette[tone+3];
      }
      fieldContext.putImageData(pixels,0,0);
      const clip=new Path2D();
      for (const feature of qdnBoundaries.features) {
        for (const polygon of feature.geometry.coordinates) {
          for (const ring of polygon) {
            ring.forEach(([lng,lat],index)=>{
              const point=homeMap.latLngToContainerPoint([lat,lng]);
              index?clip.lineTo(point.x,point.y):clip.moveTo(point.x,point.y);
            });
            clip.closePath();
          }
        }
      }
      context.save(); context.clip(clip); context.drawImage(field,0,0); context.restore();
    }
    function fit() {
      homeMap.fitBounds(base.getBounds(),{padding:[12,8],animate:false,maxZoom:9.8});
      draw();
    }
    fit();
    homeMap.on('resize',fit);

    const dirs={xiasi:'left',xijiang:'top',cunba:'right',zhenyuan:'right',cunchao:'right'};
    spots.forEach(spot=>{
      const dir=dirs[spot.id]??'right';
      const html=`<button type="button" class="home-spot dir-${dir}" aria-label="查看${spot.name}详情"><i aria-hidden="true"></i><span>${spot.name}</span></button>`;
      const marker=L.marker([spot.coord[1],spot.coord[0]],{keyboard:false,zIndexOffset:900,icon:L.divIcon({className:'home-spot-marker',iconSize:[0,0],iconAnchor:[0,0],html})}).addTo(homeMap);
      const button=marker.getElement().querySelector('button');
      L.DomEvent.disableClickPropagation(button);
      button.addEventListener('click',()=>openDetail(spot,button));
    });
  }

  // 屏 1 · 地州视角：全域最新日 + 历史客流（月逐日 / 季·年按月）+ 先机 T+2 画像
  function liveView() {
    const area=qdn.prefecture;
    const range=statRange();
    const unit=qdn.flowUnit;
    const daily=state.period==='month';
    const recDayTotal=qdn.dailyHistory(area,'total',14,latestDay);
    const recDayVisitor=qdn.dailyHistory(area,'visitor',14,latestDay);
    const lastTotal=recDayTotal.days.at(-1), lastVisitor=recDayVisitor.days.at(-1);
    const dayShare=lastTotal.value&&lastVisitor.value?lastVisitor.value/lastTotal.value*100:null;
    const periodRecord=qdn.dailyHistory(area,state.historyFlow,range.days,range.end);
    const totalYoy=qdn.periodYoy(area,'total',range);
    const visitorYoy=qdn.periodYoy(area,'visitor',range);
    const currentYoy=qdn.periodYoy(area,state.historyFlow,range);
    const yoyLabel={month:'月同比',quarter:'季同比',year:'年同比'}[state.period];
    const yoyBasis=currentYoy.complete?'完整周期对比':'同期至今对比';
    const rows=dailyRows(periodRecord,state.period,area,state.historyFlow);
    const metric=daily?'peak':state.historyMetric;

    const kpis=`<section class="live-kpis dizhou-kpis" aria-label="地州视角核心指标">
      ${kpiCard('最新日总客流',format(lastTotal.value??0),unit,tone.teal,`${lastTotal.date} · 含本地常住居民 · 日同比 ${signedPct(lastTotal.yoy)}`)}
      ${kpiCard('最新日访客流',format(lastVisitor.value??0),unit,tone.cyan,`占 ${dayShare==null?'—':chart.percent(dayShare)} · 非本地常住`)}
      ${kpiCard('统计期日均客流',format(Math.round(totalYoy.current??0)),unit,tone.blue,`${range.label} · ${dateRangeText(range)}`)}
      ${kpiCard('统计期客流峰值',format(periodRecord.peakDay?.value??0),unit,tone.gold,`${periodRecord.peakDay?.date??'—'} · 日客流指数`)}
      ${kpiCard(yoyLabel,signedPct(currentYoy.yoy),'',tone.teal,yoyBasis)}
      <div class="yoy-panel">
        <div class="yoy-panel-head"><span>同比</span>${source('同比口径','compare')}</div>
        <div class="yoy-pair">${[['总客流',totalYoy],['访客流',visitorYoy]].map(([label,item])=>`<div class="yoy-item"><span>${label}同比</span><b class="${(item.yoy??0)>=0?'yoy-up':'yoy-down'}">${signedPct(item.yoy)}</b><small>上年同期 ${format(Math.round(item.previous??0))}</small></div>`).join('')}</div>
      </div>
    </section>`;

    const trendPanel=panel(daily?'历史客流趋势（逐日）':'历史客流趋势（按月）',
      `<div class="hist-tools">${tabs('history-flow',Object.entries(flowLabels),state.historyFlow,'客流类型')}
        ${daily?'':tabs('history-metric',[['peak','月内峰值'],['average','月均']],state.historyMetric,'按月趋势指标')}
        <span>${range.label} · ${dateRangeText(range)}</span></div>`+
      (periodRecord.count?chart.trend(dailyPoints(rows,metric),unit,{width:1200,height:150,labels:8,stretch:true,
        compare:rows.map(row=>({label:row.label,value:row.previous??null}))}):chart.empty('暂无可用历史曲线'))+
      `<p class="panel-note">${dailyCoverage(periodRecord)} · ${daily?'月维度逐日展示':'季／年维度按月展示'} · 实线本期、虚线上年同期</p>`,
      {cls:'hist-trend',tag:daily?'逐日 · 演示':'按月 · 演示'});
    const detailPanel=panel(daily?'逐日客流明细':'逐月客流明细',
      `<div class="history-table-scroll">${dailySummaries(rows,!daily)}</div>`,
      {cls:'hist-rank',action:source('同比与上期对比','compare')});
    const historyGrid=`<div class="view-history-grid">${trendPanel}${detailPanel}</div>`;

    const [groupId,groupTitle,groupFields]=insightsData.batchGroups.find(([id])=>id===state.batchGroup)??insightsData.batchGroups[0];
    const profileTabs=tabs('batch-group',insightsData.batchGroups.map(([id,title])=>[id,title]),state.batchGroup,'先机画像专题');
    const lead=rows=>{const top=[...rows].filter(row=>!String(row.label).startsWith('其他')).sort((a,b)=>b.value-a.value)[0];return top?`<p class="chart-lead"><span>占比最高 · ${top.label}</span><b>${chart.percent(top.value)}</b></p>`:'';};
    const cards=groupFields.map(([key,name,style],index)=>{
      const field=key==='property_level_new'?'property_level_custom':key;
      const batch=qdn.distribution(field,area.id,range.start,range.end);
      return panel(name,lead(batch?.rows??[])+displayChart(batch?.rows??[],style,index,6)+
        `<p class="panel-note chart-field">${field} · ${batchCoverage(batch)}</p>`,
        {tag:'先机 T+2 · 市州级',cls:`report-card chart-${style}`});
    });
    const profilesSection=`<section class="report-section view-profiles" aria-labelledby="stats-${groupId}">
      ${sectionHeading('stats-'+groupId,'先机画像 · '+groupTitle,
        `${area.name} · 全州 · ${range.label} · T+2 更新 · 市州级 · ${groupFields.length} 项`,
        `<div class="state-profile-actions">${profileTabs}${source('标签目录（130 项）','catalogue')}</div>`)}
      <div class="state-profile-grid" style="--cols:${cards.length<=5?cards.length:4}">${cards.join('')}</div></section>`;
    return kpis+historyGrid+profilesSection;
  }

  // 屏 2 · 景区视角：黔东南州地图点位 + 景区实况列表 + 景区实时画像
  function liveSpotRow(spot, index) {
    const capacity=rate(spot);
    const status=capacityStatus(capacity);
    return `<button type="button" class="live-spot-row" data-spot="${spot.id}" style="--status-tone:${status.tone}" aria-label="查看${spot.name}实时详情">
      <span class="live-spot-no" aria-hidden="true">${String(index+1).padStart(2,'0')}</span>
      <span class="live-spot-name"><strong>${spot.name}</strong><small>${qdn.countyName(spot.county)}</small></span>
      <span class="live-spot-status">${status.label}</span>
      <span class="live-spot-cap"><b>${capacity==null?'—':chart.percent(capacity)}</b><i aria-hidden="true"><b style="width:${Math.min(capacity??0,100)}%"></b></i></span>
      <span class="live-spot-flow"><small>15 分钟客流</small><b>${format(spot.base)} 人</b></span>
      <span class="live-spot-index"><small>搜索 / 导航</small><b>${format(spot.search)} / ${format(spot.navi)}</b></span>
      <span class="live-spot-go" aria-hidden="true">↗</span>
    </button>`;
  }

  function scenicView() {
    const spots=qdn.scoped('all');
    const flowSum=spots.reduce((total,spot)=>total+spot.base,0);
    const visitorSum=spots.reduce((total,spot)=>total+spot.visitor,0);
    const onSiteSum=spots.reduce((total,spot)=>total+(qdn.onSite[spot.id]??0),0);
    const searchSum=spots.reduce((total,spot)=>total+spot.search,0);
    const naviSum=spots.reduce((total,spot)=>total+spot.navi,0);
    const averageRate=meanOf(spots.map(rate));
    const riskSpots=spots.filter(spot=>(rate(spot)??-1)>=80);
    const peakSpot=[...spots].sort((a,b)=>(rate(b)??-1)-(rate(a)??-1))[0];
    const share=flowSum&&visitorSum?visitorSum/flowSum*100:null;

    const kpis=`<section class="live-kpis" aria-label="景区视角核心指标">
      ${kpiCard('景区 15 分钟客流',format(flowSum),'人',tone.teal,`${spots.length} 个景区合计 · ${seriesWindow}`)}
      ${kpiCard('景区 15 分钟访客流',format(visitorSum),'人',tone.cyan,`占 ${share==null?'—':chart.percent(share)} · 非本地常住`)}
      ${kpiCard('在园人数合计',format(onSiteSum),'人',tone.teal,`百度 LBS · ${seriesWindow}`)}
      ${kpiCard('平均承载率',averageRate==null?'—':chart.percent(averageRate),'',tone.blue,`最高 ${peakSpot?.name??'—'} ${rate(peakSpot)!=null?chart.percent(rate(peakSpot)):'—'}`)}
      ${kpiCard('搜索 / 导航指数合计',`${format(searchSum)} / ${format(naviSum)}`,'',tone.gold,'搜索指数 / 导航指数 · 不含关注热度')}
      ${kpiCard('关注 / 预警景区',`${riskSpots.length}`,'处',riskSpots.length?tone.gold:tone.teal,'承载率 ≥80% · 阈值演示')}
    </section>`;

    const legend=[['顺畅','#46e5bc'],['关注','#f0c56d'],['预警','#fd686b'],['暂无','#83a7c2']];
    const mapPanel=`<section class="p-panel live-map-panel" aria-labelledby="live-map-title">
      <header class="p-panel-head"><h3 id="live-map-title">黔东南州 · 景区实时点位</h3><span class="panel-tag">点击标记查看详情</span></header>
      <div class="live-map-context"><span>实时 ${liveUpdated} · 底图边界离线示意</span>
        <span class="live-map-legend">${legend.map(([label,color])=>`<span><i style="--tone:${color}"></i>${label}</span>`).join('')}</span></div>
      <div id="scenic-live-map" class="live-map" role="region" aria-label="黔东南州景区实时点位地图，可点击标记查看景区详情"></div>
    </section>`;

    const listPanel=panel('景区实时实况',
      `<div class="live-spot-list">${spots.map((spot,index)=>liveSpotRow(spot,index)).join('')}</div>`,
      {cls:'live-spot-panel',action:source('景区实时口径','search')});

    const mapGrid=`<div class="live-map-grid">${mapPanel}${listPanel}</div>`;
    return kpis+mapGrid+spotProfilePanel(spots);
  }

  function mountScenicMap(spots) {
    const wrapper=$('#scenic-live-map');
    if (!wrapper || !window.L) return;
    const scenicMap=createTerrainMap(wrapper);
    map=scenicMap;
    const boundaries=L.geoJSON(qdnBoundaries,{
      style:{color:'#90e5ec',weight:1.3,opacity:.82,fillColor:'#155977',fillOpacity:1},
      interactive:false
    }).addTo(scenicMap);
    for (const county of qdn.counties) {
      const [lng,lat]=county.center;
      L.marker([lat,lng],{interactive:false,keyboard:false,zIndexOffset:-200,icon:L.divIcon({
        className:'capacity-county-label',iconSize:[64,16],iconAnchor:[32,8],html:county.name
      })}).addTo(scenicMap);
    }
    function fit() {
      const bounds=boundaries.getBounds();
      for (const spot of spots) bounds.extend([spot.coord[1],spot.coord[0]]);
      const side=Math.min(66,scenicMap.getSize().x*.14);
      scenicMap.fitBounds(bounds,{paddingTopLeft:[side,18],paddingBottomRight:[side,24],animate:false,maxZoom:10.4});
    }
    fit();
    scenicMap.on('resize',fit);
    spots.forEach((spot,index)=>{
      const capacity=rate(spot);
      const status=capacityStatus(capacity);
      const percentage=capacity==null?'暂无数据':chart.percent(capacity);
      const [lng,lat]=spot.coord;
      const no=String(index+1).padStart(2,'0');
      const html=`<button type="button" class="live-map-pin" style="--pin-tone:${status.tone}" title="${spot.name} · 承载率 ${percentage}" aria-label="${no} ${spot.name}，承载率 ${percentage}，查看实时详情"><b>${no}</b></button>`;
      const marker=L.marker([lat,lng],{
        keyboard:false,zIndexOffset:100+Math.round(capacity??0),
        icon:L.divIcon({className:'live-map-marker',iconSize:[0,0],iconAnchor:[0,0],html})
      }).addTo(scenicMap);
      marker.bindTooltip(`<strong>${spot.name}</strong><span>承载率 ${percentage} · 15 分钟客流 ${format(spot.base)} 人</span>`,{direction:'top',offset:[0,-16],opacity:1,className:'live-map-tip'});
      const button=marker.getElement().querySelector('button');
      L.DomEvent.disableClickPropagation(button);
      button.addEventListener('click',()=>openDetail(spot,button));
    });
  }

  function createTerrainMap(wrapper) {
    const mercator=L.CRS.EPSG3857;
    const scale=1/(2*Math.PI*mercator.projection.R);
    const crs={...mercator,transformation:L.transformation(scale,.5,-scale*.68,.5)};
    const terrainMap=L.map(wrapper,{crs,attributionControl:false,zoomControl:true,zoomAnimation:false,zoomSnap:.1,zoomDelta:.5,scrollWheelZoom:false});
    const depth=terrainMap.createPane('terrainDepth');
    depth.style.zIndex='350';
    depth.style.pointerEvents='none';
    L.geoJSON(qdnBoundaries,{
      pane:'terrainDepth',interactive:false,
      style:{color:'#164d6c',weight:1,fillColor:'#113c59',fillOpacity:1}
    }).addTo(terrainMap);
    return terrainMap;
  }

  function mountHeatOverlay(baseMap,points,geoLength) {
    const maximum=Math.max(...points.map(point=>point.value));
    const pane=baseMap.createPane('scenicHeat');
    pane.style.zIndex='430';
    pane.style.pointerEvents='none';
    const canvas=L.DomUtil.create('canvas','map-heat-overlay',pane);
    canvas.setAttribute('aria-hidden','true');
    const context=canvas.getContext('2d');
    const field=document.createElement('canvas');
    const fieldContext=field.getContext('2d',{willReadFrequently:true});
    const paletteCanvas=document.createElement('canvas');
    paletteCanvas.width=256;
    paletteCanvas.height=1;
    const paletteContext=paletteCanvas.getContext('2d');
    const colors=paletteContext.createLinearGradient(0,0,255,0);
    colors.addColorStop(0,'#2851ed00');
    colors.addColorStop(.16,'#3e65ec4f');
    colors.addColorStop(.34,'#38c5ee8c');
    colors.addColorStop(.5,'#12ce77b8');
    colors.addColorStop(.7,'#ece244db');
    colors.addColorStop(.86,'#ff8b27ea');
    colors.addColorStop(1,'#e93124f5');
    paletteContext.fillStyle=colors;
    paletteContext.fillRect(0,0,256,1);
    const palette=paletteContext.getImageData(0,0,256,1).data;
    let frame=0;
    function draw() {
      const size=baseMap.getSize();
      if (!size.x || !size.y) return;
      const ratio=Math.min(window.devicePixelRatio||1,2);
      canvas.width=Math.round(size.x*ratio);
      canvas.height=Math.round(size.y*ratio);
      canvas.style.width=size.x+'px';
      canvas.style.height=size.y+'px';
      L.DomUtil.setPosition(canvas,baseMap.containerPointToLayerPoint([0,0]));
      context.scale(ratio,ratio);
      const fieldScale=.5;
      const origin=points[0];
      const originPoint=baseMap.latLngToContainerPoint([origin.lat,origin.lng]);
      const edge=baseMap.latLngToContainerPoint([origin.lat+geoLength/111320,origin.lng]);
      const radius=Math.max(14,Math.abs(edge.y-originPoint.y)*2.15);
      field.width=Math.ceil(size.x*fieldScale);
      field.height=Math.ceil(size.y*fieldScale);
      fieldContext.scale(fieldScale,fieldScale);
      fieldContext.globalCompositeOperation='lighten';
      for (const point of points) {
        const {x,y}=baseMap.latLngToContainerPoint([point.lat,point.lng]);
        const strength=point.value/maximum;
        if (x+radius<0 || x-radius>size.x || y+radius<0 || y-radius>size.y) continue;
        const intensity=Math.round(255*Math.sqrt(strength));
        const shoulder=Math.round(intensity*.78);
        const spread=fieldContext.createRadialGradient(x,y,0,x,y,radius);
        spread.addColorStop(0,`rgb(${intensity} ${intensity} ${intensity})`);
        spread.addColorStop(.44,`rgb(${shoulder} ${shoulder} ${shoulder})`);
        spread.addColorStop(1,'#000');
        fieldContext.fillStyle=spread;
        fieldContext.fillRect(x-radius,y-radius,radius*2,radius*2);
      }
      const pixels=fieldContext.getImageData(0,0,field.width,field.height);
      for(let index=0;index<pixels.data.length;index+=4) {
        const tone=pixels.data[index]*4;
        pixels.data[index]=palette[tone];
        pixels.data[index+1]=palette[tone+1];
        pixels.data[index+2]=palette[tone+2];
        pixels.data[index+3]=palette[tone+3];
      }
      fieldContext.putImageData(pixels,0,0);
      context.drawImage(field,0,0,size.x,size.y);
    }
    const redraw=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(draw);};
    baseMap.on('move zoom resize',redraw);
    baseMap.once('unload',()=>{cancelAnimationFrame(frame);baseMap.off('move zoom resize',redraw);});
    draw();
  }

  function mountMonitorMap(spot, heat) {
    const container=$('#scenic-monitor-map');
    if (!container || !window.L) return;
    const [lng,lat]=spot.coord;
    const points=Object.entries(heat.area_data).map(([key,value])=>{
      const [lng,lat]=key.split('_').map(Number);
      return {lat,lng,value};
    });
    monitorMap=L.map(container,{attributionControl:false,scrollWheelZoom:false,zoomAnimation:false,maxZoom:15,minZoom:13,zoomSnap:.5,zoomDelta:.5});
    const county=qdnBoundaries.features.find(feature=>String(feature.properties.adcode)===spot.county);
    if(county) L.geoJSON(county,{interactive:false,style:{color:'#9eaeb7',weight:1.2,fillColor:'#f0eee3',fillOpacity:.5}}).addTo(monitorMap);
    const bounds=L.latLngBounds(points.map(point=>[point.lat,point.lng]));
    const reset=()=>monitorMap.fitBounds(bounds,{padding:[58,46],maxZoom:14,animate:false});
    reset();
    monitorMap.on('resize',reset);
    L.control.scale({imperial:false,position:'bottomleft'}).addTo(monitorMap);
    L.circleMarker([lat,lng],{radius:5,color:'#fff',weight:2,fillColor:'#14536a',fillOpacity:1})
      .bindTooltip(spot.name,{permanent:true,direction:'top',offset:[0,-6],className:'monitor-map-label'})
      .addTo(monitorMap);
    mountHeatOverlay(monitorMap,points,heat.geoLength);
  }

  function countyDistribution(rows,index) {
    const byName=new Map(rows.map(row=>[row.label,row.value]));
    const maximum=Math.max(1,...rows.map(row=>row.value));
    const features=qdnBoundaries.features;
    const point=([lng,lat])=>[(lng-107.35)*80,(27.55-lat)*91];
    const outline=ring=>ring.map((coordinate,position)=>{
      const [x,y]=point(coordinate);
      return (position?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);
    }).join('')+'Z';
    const mapSvg=features.map(({geometry,properties})=>{
      const polygons=geometry.type==='MultiPolygon'?geometry.coordinates:[geometry.coordinates];
      const value=byName.get(properties.name);
      const level=Math.floor((value??0)/maximum*(flowLevels.length-1));
      return `<path d="${polygons.flatMap(polygon=>polygon.map(outline)).join('')}" fill="${value==null?'#142e49':flowLevels[level]}" stroke="#5acfe6" stroke-width=".6"><title>${properties.name}${value==null?'': ' '+chart.percent(value)}</title></path>`;
    }).join('');
    return `<div class="geo-chart"><svg viewBox="0 0 168 210" role="img" aria-label="黔东南州内县市的分布示意">${mapSvg}</svg>
      ${chart.bars(rows,{tone:chart.colors[index%chart.colors.length]})}</div>`;
  }
  function displayChart(rows,style,index,limit=8) {
    if (!rows.length) return chart.empty('当前范围暂无可用样本');
    const color=chart.colors[index%chart.colors.length];
    if (style==='pie') return chart.pie(rows);
    if (style==='ring') return chart.donut(rows,'','样本占比');
    if (style==='columns') return chart.columns(rows,color);
    if (style==='stack') return chart.stack(rows);
    const sorted=[...rows].sort((a,b)=>Number(a.label.startsWith('其他'))-Number(b.label.startsWith('其他'))||b.value-a.value);
    return style==='county'?countyDistribution(sorted,index):chart.bars(sorted,{tone:color,limit});
  }
  function batchCoverage(batch) {
    if (!batch) return '当前范围及周期暂无此标签的数据 · 更新时间暂无';
    const covered = batch.start===batch.end?batch.end:`${batch.start} 至 ${batch.end}`;
    return `${batch.start===batch.end?'单日快照':'实际覆盖'} ${covered} · 更新时间 ${batch.batch} · ${batch.sample}`;
  }
  function dailyCoverage(record) {
    if (!record.count) return '所选范围及周期暂无历史客流';
    return `实际覆盖 ${record.first===record.last?record.first:record.first+' 至 '+record.last} · 有数据日 ${format(record.count)} / ${format(record.expected)}`;
  }
  function dailyRows(record,period,area,flow) {
    if (period==='month') return record.days.map(day=>({...day,label:day.date,expected:1,count:day.value==null?0:1,average:day.value,peak:day.value==null?null:{value:day.value,label:''},complete:true}));
    const grouped=Object.groupBy(record.days,day=>day.date.slice(0,7));
    return Object.entries(grouped).map(([label,days])=>{
      const valid=days.filter(day=>day.value!=null);
      const peakDay=valid.reduce((best,day)=>!best||day.value>best.value?day:best,null);
      const yoy=qdn.monthYoy(area,flow,label);
      return {label,count:valid.length,expected:days.length,
        average:valid.length?valid.reduce((total,day)=>total+day.value,0)/valid.length:null,
        peak:peakDay?{value:peakDay.value,label:peakDay.date.slice(5)}:null,
        yoy:yoy?.yoy??null,previous:yoy?.previous??null,complete:yoy?.complete??false};
    });
  }
  function dailyPoints(rows,metric) {
    return rows.map(row=>({label:row.label,value:metric==='peak'?row.peak?.value??null:row.average==null?null:Math.round(row.average)}));
  }
  function dailySummaries(groups,grouped=false,monthAttr='month') {
    const rows=groups.filter(row=>row.count).reverse();
    if(!rows.length) return chart.empty('暂无有效日客流指数');
    const labelCell=row=>grouped
      ? `<button type="button" class="month-link" data-${monthAttr}="${row.label}" aria-label="查看 ${row.label} 的逐日客流">${row.label}${row.complete?'':' <small>至今</small>'}</button>`
      : row.label.slice(5);
    return `<table class="duty-table history-table"><thead><tr><th>${grouped?'月份':'日期'}</th><th>${grouped?'月日均客流指数':'日客流指数'}</th>
      <th>${grouped?'月同比':'日同比'}</th><th>上年同期</th></tr></thead>
      <tbody>${rows.map(row=>`<tr><td>${labelCell(row)}</td>
      <td>${format(Math.round(grouped?row.average:(row.peak?.value??row.average??0)))}</td>
      <td class="${(row.yoy??0)>=0?'yoy-up':'yoy-down'}">${row.yoy==null?'—':(row.yoy>=0?'+':'')+chart.percent(row.yoy)}</td>
      <td>${row.previous==null?'—':format(Math.round(row.previous))}</td></tr>`).join('')}</tbody></table>`+
      (grouped?'<p class="panel-note month-hint">点击任一月份，跳到「月」维度并选中该月逐日展示；完整月比完整月，未完整月比去年同期至今</p>'
        :'<p class="panel-note month-hint">月维度逐日展示；完整周期比完整周期，未完整周期比同期至今</p>');
  }
  function showCatalogue() {
    const categories=[...new Set(amapCatalogue.map(row=>row[0]))];
    showInfo('先机标签目录（130 项）',`<p>高德《先机数据集市基础标签》共 130 个字段、8 大类。标签按 <strong>T+2</strong> 更新；「查询周期」为原表「部件可查询周期」，「类型」为原表「挖掘类别（偏重）」。原表无「图表建议」列，大屏图表形态为我方设计。</p>
      <label class="catalogue-filter">标签分类 <select id="catalogue-category">
      <option value="">全部</option>${categories.map(name=>`<option>${name}</option>`).join('')}</select></label>
      <div class="catalogue-scroll"><table class="duty-table full catalogue-table">
      <thead><tr><th>分类</th><th>字段</th><th>查询周期</th><th>类型</th><th>更新时效</th></tr></thead><tbody>
      ${amapCatalogue.map(([category,name,key,period,kind])=>`<tr data-tag-category="${category}">
      <td>${category}</td><td><strong>${name}</strong><br><code>${key}</code></td><td>${period}</td><td>${kind}</td><td>T+2</td></tr>`).join('')}
      </tbody></table></div>`);
  }

  function cameraTile(spot, index, inDetail=false) {
    const camera = qdn.camera(spot,index);
    const key = `${spot.id}:${index}`;
    const preview=inDetail&&camera.state==='online'
      ? '<video class="monitor-camera-preview" src="legacy-assets/camera-demo.webm" preload="metadata" muted playsinline aria-hidden="true"></video>'
      : '<i class="camera-cross"></i>';
    return `<div class="camera-tile"><button class="camera-button" data-camera="${key}" aria-label="${camera.name} · ${camera.label}">
      <span class="camera-view camera-${camera.state}">${preview}<span class="camera-id">CAM ${String(index+1).padStart(2,'0')}</span><span class="camera-pending">${camera.label}</span></span></button>
      <div class="camera-name">${inDetail?`<strong>${camera.name}</strong>`:`<button data-spot="${spot.id}">${spot.name}</button><small>${camera.name}</small>`}
      ${camera.state==='online'?`<button class="camera-full" data-camera-full="${key}" aria-label="全屏查看${spot.name}${camera.name}">全屏</button>`:''}</div></div>`;
  }
  const alertTitle = alert => alert.signal+warningLevels[alert.level].label;
  const noticesForScope = () => qdn.alerts.filter(alert=>state.county==='all'||alert.county===state.county);
  const visibleNotices = notices => state.alerts==='all'?notices:notices.filter(alert=>alert.expiry>qdn.snapshotTime);
  function showWeatherImpact(level,selectedId) {
    const notices=visibleNotices(noticesForScope());
    const selected=level??Object.keys(warningLevels).find(key=>notices.some(alert=>alert.level===key))??'red';
    const summaries=Object.entries(warningLevels).map(([key,style])=>{
      const matching=notices.filter(alert=>alert.level===key);
      const counties=new Set(matching.map(alert=>alert.county));
      const spots=new Set(matching.flatMap(alert=>alert.spots));
      return `<button type="button" class="impact-grade" data-warning-level="${key}" aria-pressed="${key===selected}" style="--warning-color:${style.tone}">
        <strong>${style.label}</strong><span>${counties.size} 个区县 · ${spots.size} 处景区</span></button>`;
    }).join('');
    const matching=notices.filter(alert=>alert.level===selected).sort((first,second)=>second.issued.localeCompare(first.issued));
    const style=warningLevels[selected];
    weatherImpact.innerHTML=`<header class="impact-header"><h2 id="weather-impact-heading">天气预警影响景区</h2>
      <button type="button" data-close="weather" aria-label="关闭天气预警影响景区">×</button></header>
      <div class="impact-levels" role="group" aria-label="预警等级">${summaries}</div>
      <div class="impact-context"><strong>区域预警信号</strong><span>${scope()} · ${state.alerts==='all'?'全部时效':'生效中'} · 共 ${matching.length} 条${style.label} · 演练</span></div>
      <div class="impact-list" tabindex="0" aria-label="${style.label}影响景区" style="--warning-color:${style.tone}">
      ${matching.map(alert=>`<article class="impact-event" data-impact-id="${alert.id}" ${alert.id===selectedId?'data-selected="true"':''}>
        <header><h3>${qdn.countyName(alert.county)} · ${alertTitle(alert)}</h3><span>${style.label}</span></header>
        <dl><div><dt>发布时间</dt><dd>${qdn.snapshotDate} ${alert.issued}</dd></div>
        <div><dt>${alert.expiry<=qdn.snapshotTime?'已到期':'有效至'}</dt><dd>${qdn.snapshotDate} ${alert.expiry}</dd></div>
        <div><dt>影响景区</dt><dd>${new Set(alert.spots).size} 处</dd></div><div><dt>预警信号</dt><dd>${alert.signal}</dd></div></dl>
        <p>${alert.guidance}</p><div class="impact-spots">
        ${[...new Set(alert.spots)].map(id=>`<button type="button" data-spot="${id}" aria-label="查看${qdn.lookup(id).name}详情"><strong>${qdn.lookup(id).name}</strong><span>景区详情 ↗</span></button>`).join('')}
        </div></article>`).join('')||chart.empty('当前范围暂无'+style.label)}</div>`;
    if(!weatherImpact.open) weatherImpact.showModal();
    const target=selectedId?weatherImpact.querySelector(`[data-impact-id="${selectedId}"]`):null;
    if (target) {
      weatherImpact.querySelector('.impact-list').scrollTop=target.offsetTop;
    } else {
      weatherImpact.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    }
  }
  function publicView(records) {
    const scopeWarnings = noticesForScope();
    const activeCount = scopeWarnings.filter(alert=>alert.expiry>qdn.snapshotTime).length;
    const warnings = visibleNotices(scopeWarnings);
    const warningCards = warnings.map(alert=>`<button class="weather-warning-card" data-alert="${alert.id}" style="--warn-tone:${warningLevels[alert.level].tone}">
      <span><strong>${alertTitle(alert)}</strong><time>${alert.issued} 发布</time></span>
      <span class="warning-loc">${qdn.countyName(alert.county)} · ${alert.expiry<=qdn.snapshotTime?'已到期':'有效至'} ${alert.expiry}</span>
      <small>${alert.spots.map(id=>qdn.lookup(id).name).join('、')}</small></button>`).join('');
    const weather = panel('天气预警',tabs('alerts',[['active','生效中'],['all','全部']],state.alerts,'预警时效')+
      `<div class="weather-list">${warningCards||chart.empty('当前范围暂无演示预警')}</div>`,
      {action:`<button data-weather-impact title="${activeCount} 条生效预警">影响景区 ↗</button>`,cls:'public-weather',stamp:liveUpdated});
    const shiftDates = qdn.holidays[state.holiday];
    const duty = panel('节假日值班表',`<label class="select-line">节假日 <select id="holiday">
      ${Object.keys(qdn.holidays).map(name=>`<option ${name===state.holiday?'selected':''}>${name}</option>`).join('')}</select></label>
      ${shiftDates.length?`<table class="duty-table"><thead><tr><th>日期</th><th>班次</th><th>安排</th></tr></thead><tbody>${shiftDates.map((date,i)=>
      `<tr><td>${date.slice(5)}</td><td>${i===1?'夜班':'白班'}</td><td>${i===1?'应急联络岗':'文旅值守岗'}</td></tr>`).join('')}</tbody></table>
      <button class="jump-link" data-info="duty">查看州级示例班表 <span>↗</span></button>`:chart.empty('暂无已发布班表')}`,{tag:'州级 · 示例',cls:'public-duty',stamp:null});
    const cameras = records.filter(spot=>spot.cameras.length).map(spot=>cameraTile(spot,0));
    const monitors = panel('重点景区监控',`<div class="camera-grid">${cameras.join('')||chart.empty('当前范围暂无示例监控点')}</div>`,{tag:'通道状态演示',cls:'monitors',stamp:null});
    const crowd = panel('景区客流',`<div class="crowd-heading"><span>景区 / 预测峰值</span><span>时段客流</span><span>承载率</span></div><div class="crowd-list">${ranking(records).map(spot=>{
      const peak=qdn.forecastPeak(spot);
      const capacity=rate(spot);
      return `<button data-spot="${spot.id}" class="crowd-row" style="--warn-tone:${risk(spot)};--fill:${Math.min(capacity??0,100)}%">
        <span>${spot.name}<small>${qdn.countyName(spot.county)}${peak?` · ${peak.label} / ${format(peak.value)} 人`:''}</small></span><b>${showNumber(qdn.publicFlow[spot.id])}</b><strong>${capacity==null?'—':chart.percent(capacity)}</strong><i></i>
      </button>`;
      }).join('')||chart.empty()}</div><p class="panel-note">${scenicTrafficSource} · ${seriesWindow} · 演示</p>`,
      {action:source('查看口径','capacity'),cls:'crowd-panel',stamp:records.some(spot=>qdn.publicFlow[spot.id]!=null)?liveUpdated:null});
    const indicators = `<div class="public-metrics" aria-label="景区运行指标">
      ${[['生效天气预警',activeCount,'条'],['客流监测景区',records.filter(spot=>qdn.publicFlow[spot.id]!=null).length,'处'],['承载率达 80%',records.filter(spot=>rate(spot)>=80).length,'处']].map(([label,value,unit])=>
      `<div><span>${label}</span><b>${value}<small>${unit}</small></b></div>`).join('')}</div>`;
    return indicators+`<div class="public-layout">
      ${crowd}${operationsPanel()}${weather}${duty}${monitors}</div>`;
  }

  function operationsPanel() {
    const ticket=state.operation==='tickets';
    const records=qdn.operations[state.operation].filter(row=>state.county==='all'||row.county===state.county);
    const columns=ticket?[['sold','今日售票'],['redeemed','今日核销']]:[['capacity','总车位'],['available','剩余车位']];
    const latest=records.map(row=>row.updatedAt).filter(Boolean).sort().at(-1);
    return panel('景区票务与停车',tabs('operation',[['tickets','景区票务'],['parking','景区停车场']],state.operation,'景区运营数据')+
      `<p class="panel-note">黔东南州文旅 · 当前范围 ${records.length} 个已接入景区</p>
        ${records.length?`<table class="duty-table operation-table"><thead><tr><th>景区</th>${columns.map(([,label])=>`<th>${label}</th>`).join('')}<th>更新时间</th></tr></thead><tbody>
        ${records.map(row=>`<tr><td>${row.name}</td>${columns.map(([field])=>`<td>${showNumber(row[field])}</td>`).join('')}<td>${row.updatedAt??'暂无'}</td></tr>`).join('')}</tbody></table>`:
        chart.empty('当前区县暂无此类接入景区')}
        ${records.length&&!latest?'<p class="panel-note">暂无数据回传</p>':''}`,{cls:'operations-panel',stamp:latest??null});
  }

  function capacityMapPanel(records) {
    const legend=capacityLevels.map(({color,label})=>`<span><i style="--capacity-tone:${color}"></i>${label}</span>`).join('');
    return `<section class="p-panel map-panel capacity-map-panel">
      <header class="p-panel-head"><h3>景区承载率地图</h3></header>
      <div class="capacity-map-context"><span>黔东南州 · 全州 · ${scenicTrafficSource} 演示</span>${updated(records.some(spot=>rate(spot)!=null)?liveUpdated:null)}</div>
      <div id="scenic-map" class="terrain-map" aria-label="黔东南州景区点位与承载率地图"></div>
      <div class="capacity-legend" aria-label="演示承载率图例"><strong>承载率</strong>${legend}
        ${records.some(spot=>rate(spot)==null)?'<span><i style="--capacity-tone:#83a7c2"></i>暂无数据</span>':''}
        ${source('口径','capacity')}</div>
    </section>`;
  }

  function mountCapacityMap(records) {
    const wrapper=$('#scenic-map');
    if (!wrapper || !window.L) return;
    const capacityMap=createTerrainMap(wrapper);
    map=capacityMap;
    const boundaries=L.geoJSON(qdnBoundaries,{
      style:{color:'#90e5ec',weight:1.4,opacity:.84,fillColor:'#155977',fillOpacity:1},
      interactive:false
    }).addTo(capacityMap);
    for (const county of qdn.counties) {
      const [lng,lat]=county.center;
      L.marker([lat,lng],{interactive:false,keyboard:false,zIndexOffset:-200,icon:L.divIcon({
        className:'capacity-county-label',iconSize:[64,16],iconAnchor:[32,8],html:county.name
      })}).addTo(capacityMap);
    }
    function fit() {
      const bounds=boundaries.getBounds();
      for (const spot of records) bounds.extend([spot.coord[1],spot.coord[0]]);
      const side=Math.min(72,capacityMap.getSize().x*.18);
      capacityMap.fitBounds(bounds,{paddingTopLeft:[side,18],paddingBottomRight:[side,30],animate:false,maxZoom:9.4});
    }
    fit();
    capacityMap.on('resize',fit);
    for (const spot of records) {
      const value=rate(spot);
      const percentage=value==null?'暂无数据':chart.percent(value);
      const color=risk(spot);
      const [lng,lat]=spot.coord;
      const html=`<button type="button" class="capacity-pin" aria-label="${spot.name}，承载率 ${percentage}，查看景区详情"
        style="--capacity-tone:${color};--capacity-fill:${Math.min(value??0,100)}%">
        <span class="capacity-point" aria-hidden="true"></span><span class="capacity-callout">
        <span class="capacity-summary"><i class="capacity-bar" aria-hidden="true"></i><strong>${spot.name}</strong></span>
        <span class="capacity-detail" aria-hidden="true"><span>承载率 <b>${percentage}</b></span>
        <span>在园人数 <b>${qdn.onSite[spot.id]==null?'暂无数据':format(qdn.onSite[spot.id])+' 人'}</b></span></span>
        </span></button>`;
      const marker=L.marker([lat,lng],{
        keyboard:false,icon:L.divIcon({className:`capacity-marker ${spot.side} spot-${spot.id}`,iconSize:[20,28],iconAnchor:[10,14],html})
      }).addTo(capacityMap);
      const button=marker.getElement().querySelector('button');
      L.DomEvent.disableClickPropagation(button);
      button.addEventListener('click',()=>openDetail(spot,button));
    }
  }

  function consumptionControls() {
    const holiday=state.consumptionMode==='holiday';
    const period=holiday
      ? `<label>节假日 <select id="consumption-holiday">${Object.entries(consumption.holidays).map(([id,item])=>
        `<option value="${id}" ${id===state.consumptionHoliday?'selected':''}>${item.name}</option>`).join('')}</select></label>`
      : state.consumptionMode==='day'
        ? `<label class="date-control">统计日 <input type="date" id="consumption-day" min="${consumption.firstDay}" max="${consumption.latestDay}" value="${state.consumptionDay}"></label>`
        : calendarSelect('consumption-period',state.consumptionMode,state.consumptionPeriod,consumption.latestDay);
    return '<span class="overview-scope">黔东南州</span>'+
      tabs('consumption-mode',[['day','日'],...calendarModes,['holiday','节假日']],state.consumptionMode,'消费统计周期')+period;
  }

  function consumptionTable(rows, dimension, ratio) {
    const fields=Object.entries(consumption.measures);
    return `<div class="consumption-table-scroll"><table class="duty-table full consumption-table">
      <thead><tr><th scope="col">${dimension}</th>${fields.map(([,item])=>`<th scope="col">${item.label}${ratio?'占比':'（'+item.unit+'）'}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(row=>`<tr><th scope="row">${row.label.replace('_',' · ')}</th>${fields.map(([key])=>
        `<td>${ratio?chart.percent(row[key]/10):format(row[key])}${row.shares?.[key]!=null?` <small>· ${chart.percent(row.shares[key])}</small>`:''}</td>`).join('')}</tr>`).join('')}</tbody>
      </table></div>`;
  }

  function consumptionIndustry(rows,metric,measure) {
    return `<ul class="consumption-industry-list">${[...rows].sort((left,right)=>right[metric]-left[metric]).map(row=>
      `<li><span>${row.label}</span><b>${format(row[metric])} <small>${measure.unit}</small></b><strong>${row.shares[metric]==null?'—':chart.percent(row.shares[metric])}</strong>
        <i style="--share:${row.shares[metric]??0}%;--tone:${measure.color}"></i></li>`).join('')}</ul>`;
  }

  function dayNightValue(row,metric) {
    if (metric==='userCount') return row.shares.userCount==null?'—':chart.percent(row.shares.userCount);
    if (!row.userCount) return '—';
    return new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}).format(row[metric]/row.userCount)+
      (metric==='amount'?' 元/人':' 笔/人');
  }

  function consumptionDayNight(rows,metric) {
    const title={amount:'人均消费金额',count:'人均消费笔数',userCount:'消费人数占比'}[metric];
    return `<div class="day-night-compare" aria-label="${title}">
      <div class="day-night-title">${title}</div>
      ${rows.map((row,index)=>`<div class="day-night-cell ${index?'night-cell':'day-cell'}">
        <span>${row.label} <small>${row.hours}</small></span><b>${dayNightValue(row,metric)}</b></div>`).join('')}
    </div>`;
  }

  function consumptionCapacity(capacity,metric) {
    const levels=['高','中','低'];
    return `<div class="capacity-level-key">${levels.map((level,index)=>
      `<span style="--level-color:${chart.colors[index]}"><i></i>${level}</span>`).join('')}</div>
      <ul class="consumption-capacity-list">${Object.entries(capacity).map(([sector,rows])=>
        `<li><span>${sector}</span><div class="industry-capacity-track">${rows.map((row,index)=>{
          const share=chart.percent(row[metric]/10);
          return `<span style="--level-color:${chart.colors[index]};--level-width:${row[metric]/10}%" title="${row.label}档 ${share}">${share}</span>`;
        }).join('')}</div></li>`).join('')}</ul>`;
  }

  function consumptionPortrait(data,metric) {
    const ageColors=['#a5defc','#5e9bec','#717bcb','#44d0f0','#54e1c0','#278d91','#b5d8af'];
    const sexColors=['#227bad','#187d77'];
    const measure=consumption.measures[metric].label+'占比';
    const genders=data.sex.map((row,index)=>({label:row.label,value:row[metric]/10,color:sexColors[index],female:row.label==='女性'}));
    const ages=data.age.map((row,index)=>({...row,color:ageColors[index]}));
    const center=[110,120];
    const polar=(radius,fraction)=>[
      center[0]+radius*Math.sin(fraction*2*Math.PI),
      center[1]-radius*Math.cos(fraction*2*Math.PI)
    ];
    function slices(rows,radius,inside,caption) {
      let offset=0;
      return rows.map(row=>{
        const start=offset/100;
        offset+=row.value;
        if(row.value<=0) return '';
        const end=Math.min(offset/100,start+.999999);
        const large=end-start>.5?1:0;
        const outline=`M${polar(radius,start)} A${radius},${radius} 0 ${large} 1 ${polar(radius,end)}`;
        const segment=inside
          ? `${outline} L${polar(inside,end)} A${inside},${inside} 0 ${large} 0 ${polar(inside,start)} Z`
          : `${outline} L${center} Z`;
        const point=polar(34,(start+end)/2);
        const icon=row.female
          ? '<circle cy="-3" r="5"/><path d="M0 2V11M-4 7H4"/>'
          : '<circle cx="-2" cy="2" r="5"/><path d="m2-2 7-7m-5 0h5v5"/>';
        const label=`${row.label} · ${caption} ${chart.percent(row.value)}`;
        return `<g class="portrait-slice" tabindex="0" aria-label="${label}" data-portrait-label="${row.label}">
          <path class="portrait-sector" d="${segment}" fill="${row.color}"/>
          ${inside?'':`<g class="portrait-gender-icon" aria-hidden="true" transform="translate(${point})">${icon}</g>`}
          <g class="portrait-tooltip" aria-hidden="true"><rect x="21" y="2" width="178" height="23" rx="4"/>
            <text x="110" y="14" dominant-baseline="middle" text-anchor="middle">${label}</text></g>
        </g>`;
      }).join('');
    }
    return `<div class="consumption-portrait">
      <svg class="portrait-chart" viewBox="0 0 220 217" role="group" aria-label="游客画像双层图">
        <circle class="portrait-guide" cx="110" cy="120" r="72"/>
        ${slices(ages,90,77,'人数占比')}${slices(genders,57,0,measure)}
      </svg>
      <div class="portrait-legend">
        <div class="portrait-age-caption">年龄 · 人数占比</div>
        <ul class="consumption-age-list">${ages.map(row=>`<li><i style="--age-color:${row.color}"></i><span>${row.label}</span></li>`).join('')}</ul>
        <div class="portrait-sex-caption">性别 · ${measure}</div>
        <div class="portrait-sex-legend">${genders.map(row=>`<span style="--gender-color:${row.color}"><b aria-hidden="true">${row.female?'♀':'♂'}</b>${row.label}</span>`).join('')}</div>
      </div>
    </div>`;
  }

  function consumptionView() {
    const data=consumptionSample();
    const metric=state.consumptionMetric;
    const measure=consumption.measures[metric];
    const metricTabs=tabs('consumption-metric',Object.entries(consumption.measures).map(([key,item])=>[key,item.label]),metric,'消费图表指标');
    const values=(rows,ratio=false)=>rows.map(row=>({label:row.label.replace('_',' · '),value:ratio?row[metric]/10:row[metric]}));
    const breakdown=(label,body,key,ratio=false,cls='')=>panel(label,body,
      {action:`<div class="consumption-panel-actions"><span>${measure.label}${ratio?'占比':'（'+measure.unit+'）'}</span>
        <button data-consumption-detail="${key}" aria-label="查看${label}明细">明细 ↗</button></div>`,cls,stamp:data.updatedAt});
    const dayNight=consumptionDayNight(data.dayNight,metric);
    const trend=data.trend.length
      ? breakdown('消费趋势',dayNight+chart.trend(values(data.trend),measure.unit,{width:400,height:120,labels:5,tone:measure.color})+
        `<div class="consumption-trend-note"><span>${state.consumptionMode==='month'?'逐日':'逐月'} · ${measure.label}</span><button class="source-link" data-consumption-detail="hourly">时段分布 ↗</button></div>`,
        'trend',false,'consumption-hourly')
      : breakdown('时段分布',dayNight+chart.trend(values(data.hourly,true),'%',{width:400,height:120,labels:5,tone:measure.color}),
        'hourly',true,'consumption-hourly');
    const overview=metricRow([
      ['消费金额',format(data.overview.amount/10000),'万元','◈',tone.teal,'统计期内的消费金额'],
      ['交易笔数',format(data.overview.count),'笔','▥',tone.blue,'统计期内的交易笔数'],
      ['消费人数',format(data.overview.userCount),'人','◎',tone.gold,'统计期内的消费人数']
    ]);
    return `<section class="consumption-summary" aria-labelledby="consumption-overview">
      ${sectionHeading('consumption-overview','消费概况',`黔东南州 · ${data.period} · 更新 ${data.updatedAt} · 演示`,
        `<div class="consumption-metric-controls">${metricTabs}${source('字段与图表','consumption')}</div>`)}
      ${overview}
      </section><div class="consumption-grid">
      ${breakdown('行业分布',consumptionIndustry(data.industry,metric,measure),'industry',false,'consumption-industry')}
      ${trend}
      ${breakdown('游客画像',consumptionPortrait(data,metric),'portrait',true,'consumption-sex')}
      ${breakdown('消费能力',consumptionCapacity(data.capacity,metric),'capacity',true,'consumption-capacity')}
      ${breakdown('游客消费来源城市',consumptionRoutes(data.cities,metric,measure.color),'cities',true,'consumption-cities')}
      </div>`;
  }

  function consumptionSample() {
    return consumption.sample(state.consumptionMode,state.consumptionDay,state.consumptionHoliday,state.consumptionPeriod);
  }

  function consumptionRoutes(cities,metric,color) {
    const project=([lng,lat])=>[(lng-73)*8.9+20,(54-lat)*9.2+14];
    const [destinationX,destinationY]=project([107.98,26.58]);
    const ranked=[...cities].sort((a,b)=>b[metric]-a[metric]);
    const peak=ranked[0][metric];
    const boundaries=chinaProvinceRings.map(province=>`<path d="${province.map(ring=>
      ring.map((coord,index)=>`${index?'L':'M'}${project(coord).map(value=>value.toFixed(1)).join(',')}`).join('')+'Z').join('')}"/>`).join('');
    const routes=ranked.map((city,index)=>{
      const [originX,originY]=project(city.coord);
      const bend=Math.min(54,18+Math.hypot(destinationX-originX,destinationY-originY)*.27);
      const path=`M${originX},${originY} Q${(originX+destinationX)/2},${(originY+destinationY)/2-bend} ${destinationX},${destinationY}`;
      const nearHub=Math.abs(originX-destinationX)<15 && Math.abs(originY-destinationY)<12;
      return `<g class="consumption-route"><title>${city.label.replace('_',' · ')} → 黔东南州 · ${chart.percent(city[metric]/10)}</title>
        <path d="${path}" stroke-width="${1+city[metric]/peak*2.8}"/><path class="flight-dash" d="${path}" pathLength="100"/>
        <circle cx="${originX}" cy="${originY}" r="3.5"/><text x="${originX+(nearHub?-7:5)}" y="${originY-(nearHub?6:4)}" text-anchor="${nearHub?'end':'start'}">${index+1}</text></g>`;
    }).join('');
    return `<div class="consumption-flow" style="--route-color:${color}">
      <svg viewBox="0 0 595 370" class="flight-map" role="img" aria-label="游客消费来源城市飞线图，汇入黔东南州">
        <g class="flight-boundaries">${boundaries}</g><g>${routes}</g>
        <circle class="flight-hub-ring" cx="${destinationX}" cy="${destinationY}" r="12"/><circle class="flight-hub" cx="${destinationX}" cy="${destinationY}" r="5"/>
        <text class="flight-destination" x="${destinationX-14}" y="${destinationY+16}" text-anchor="end">黔东南州</text>
      </svg>
      <ol class="flight-city-list">${ranked.map((city,index)=>`<li><span>${index+1}</span><strong>${city.label.split('_')[1]}</strong><b>${chart.percent(city[metric]/10)}</b></li>`).join('')}</ol>
    </div>`;
  }

  function showConsumptionDetail(key) {
    const data=consumptionSample();
    const intro=`<p>黔东南州 · ${data.period} · 演示数据</p>`;
    if(key==='portrait') return showInfo('游客画像',intro+
      `<h3>性别</h3>${consumptionTable(data.sex,'性别',true)}<h3>年龄结构</h3>
       <ul class="portrait-detail-list">${data.age.map(row=>`<li>${row.label} <b>${chart.percent(row.value)}</b></li>`).join('')}</ul>
       <p>年龄为新增的演示维度，正式展示需取得年龄分段数据。</p>`);
    const specs={
      industry:['行业分布','行业',data.industry,false,'占比为各行业数值除以六行业对应指标的合计。各行业消费人数可能重复。'],
      hourly:['时段分布','时段',data.hourly,true,consumption.intervalText],
      trend:['消费趋势',state.consumptionMode==='month'?'日期':'月份',data.trend,false,'金额、笔数按时段汇总。消费人数使用各统计周期的独立演示值。'],
      capacity:['消费能力','行业 / 档位',Object.entries(data.capacity).flatMap(([sector,rows])=>rows.map(row=>({...row,label:`${sector} · ${row.label}`}))),true,'每个行业分别展示高、中、低档占比。'],
      cities:['游客消费来源城市','来源城市',data.cities,true,'来源城市名单按接口返回范围展示。']
    };
    const [title,dimension,rows,ratio,note]=specs[key];
    const dayNight=key==='hourly'?`<h3>昼夜消费</h3><div class="consumption-table-scroll"><table class="duty-table full day-night-table">
      <thead><tr><th>时段</th><th>金额（元）</th><th>笔数</th><th>消费人数</th><th>人均金额</th><th>人均笔数</th><th>人数占比</th></tr></thead>
      <tbody>${data.dayNight.map(row=>`<tr><th scope="row">${row.label} ${row.hours}</th><td>${format(row.amount)}</td>
        <td>${format(row.count)}</td><td>${format(row.userCount)}</td><td>${dayNightValue(row,'amount')}</td>
        <td>${dayNightValue(row,'count')}</td><td>${dayNightValue(row,'userCount')}</td></tr>`).join('')}</tbody></table></div>
      <p>人均值使用各时段的总量除以各自消费人数。人数占比以两段人数之和为分母，同一人可出现在两段。</p><h3>分时占比</h3>`:'';
    showInfo(title,intro+dayNight+consumptionTable(rows,dimension,ratio)+(note?`<p>${note}</p>`:''));
  }

  function showConsumptionMapping() {
    showInfo('消费接口字段与展示形式',`<p>《消费接口文档 V3.0》第 3.1–3.6 节。按日使用 <code>day</code>，节假日使用 <code>holiday</code>，适用区域由 <code>code</code> 指定。月、季、年为大屏统计口径，正式接入时将按已留存的交易金额和笔数汇总。周期消费人数及各类占比需使用相应范围的统计结果或分子、分母。</p>
      <div class="consumption-table-scroll"><table class="duty-table full"><thead><tr><th>模块</th><th>字段</th><th>展示</th><th>接口路径</th></tr></thead><tbody>
      ${consumption.mapping.map(([title,path,fields,visual])=>`<tr><th scope="row">${title}</th><td>${fields}</td><td>${visual}</td><td><code>/v3/day/txn/${path}</code><br><code>/v3/holiday/txn/${path}</code></td></tr>`).join('')}
      </tbody></table></div><p>${consumption.intervalText} 昼夜人均值正式接入时使用对应时段总量和人数。年龄结构暂用演示数据，六行业映射按实际交付核对。</p>`);
  }

  function controls() {
    reportIndex.hidden=true;
    if(state.page==='consumption') {
      $('#view-controls').innerHTML=consumptionControls();
      return;
    }
    if(state.page==='public') {
      $('#view-controls').innerHTML=`<label>区县 <select id="county"><option value="all">黔东南州 · 全州</option>${options}</select></label>
        <div class="freshness"><span class="cadence">公共数据</span><span>演示快照</span><time datetime="${qdn.snapshotDate}T${qdn.lastWindow}:00+08:00">${qdn.snapshotDate} ${qdn.snapshotTime}</time></div>`;
      $('#county').value=state.county;
      return;
    }
    if(state.page==='home') {
      $('#view-controls').innerHTML=`<span class="overview-scope">黔东南州 · 全市概览</span>
        <div class="freshness"><span class="cadence">全域 · 天级 ${dailyWindow}</span><span class="cadence batch">景区 · 15 分钟 ${qdn.snapshotTime}</span><span>演示快照</span></div>`;
      return;
    }
    if(state.page==='live') {
      $('#view-controls').innerHTML=`<span class="overview-scope">统计分析 · 黔东南州</span>
        ${tabs('period',calendarModes,state.period,'统计粒度')}
        ${calendarSelect('stats-date',state.period,state.end,qdn.historicalEnd)}
        <div class="freshness"><span class="cadence batch">地州天级 · 先机 T+2</span><span>演示快照</span><time datetime="${dailyWindow}T00:00:00+08:00">${dailyWindow} 日客流</time></div>`;
      return;
    }
    if(state.page==='scenic') {
      $('#view-controls').innerHTML=`<span class="overview-scope">景区视角 · 仅 AOI</span>
        <div class="freshness"><span class="cadence">景区实时 · 15 分钟</span><span class="cadence batch">${qdn.scoped('all').length} 个景区</span><span>演示快照</span><time datetime="${qdn.snapshotDate}T${qdn.lastWindow}:00+08:00">${liveUpdated}</time></div>`;
      return;
    }
  }

  function render() {
    if (map) {map.remove();map=undefined;}
    document.querySelectorAll('.primary-nav button').forEach(button=>{
      if(button.dataset.page===state.page) button.setAttribute('aria-current','page');
      else button.removeAttribute('aria-current');
    });
    content.dataset.page = state.page;
    controls();
    const records = state.page==='public'?scopeRecords():qdn.scoped('all');
    const views={home:homeView,live:liveView,scenic:scenicView,consumption:consumptionView,public:publicView};
    content.innerHTML = views[state.page](records);
    if (state.page==='home') mountHomeHeatMap();
    if (state.page==='scenic') mountScenicMap(qdn.scoped('all'));
    $('#source-caption').innerHTML = state.page==='home'
      ? '全市概览 · 地州视角：客流情况、客流趋势、客流来源、游客画像、人群结构、消费能力与州级热力示意 · 演示　'+source('全市概览口径','home')
      : state.page==='live'
      ? '统计分析 · 全域天级客流（最新日、历史趋势、同比）+ 先机 T+2 市州级画像 · 演示　'+source('统计分析口径','now')
      : state.page==='scenic'?'景区视角 · 15 分钟实时实况、实时画像与承载率（百度 LBS）· 演示　'+source('景区实时口径','search')
      : state.page==='consumption'?'非高德来源 · 消费接口 V3.0 · 州级演示数据': '非高德来源 · 公共数据 · 景区客流、票务、停车、天气、值守与监控　'+source('数据来源','public');
  }

  function setCounty(id) {
    state.county = id;
    render();
  }
  function setPage(page) {
    if (page==='stats') page='live';
    if (!['home','live','scenic','consumption','public'].includes(page)) return;
    state.page=page;
    history.replaceState(null,'','#'+page);
    render();
    window.scrollTo(0,0);
  }

  const detailTabs = [['live','景区实况'],['stats','景区统计']];
  const detailSection = (title, body) => `<section class="sd-section"><h3>${title}</h3>${body}</section>`;
  function scrollDetailBlock(key) {
    if (!key || !detail) return;
    const body=detail.querySelector('.sd-body');
    const target=detail.querySelector(`[data-detail-block="${key}"]`);
    if (!body || !target || typeof body.getBoundingClientRect!=='function' || typeof target.getBoundingClientRect!=='function') return;
    const top=body.scrollTop+target.getBoundingClientRect().top-body.getBoundingClientRect().top-6;
    body.scrollTop=Math.max(0,top);
  }
  // 滚动内容区时，按当前所在区块高亮对应的统计子 tab
  function syncDetailSubnav() {
    if (detailTab!=='stats' || !detail) return;
    const body=detail.querySelector('.sd-body');
    const blocks=[...detail.querySelectorAll('[data-detail-block]')];
    if (!body || !blocks.length || typeof body.getBoundingClientRect!=='function') return;
    const base=body.getBoundingClientRect().top;
    let active=blocks[0].dataset.detailBlock;
    if (body.scrollTop+body.clientHeight>=body.scrollHeight-4) active=blocks.at(-1).dataset.detailBlock;
    else for (const block of blocks) {
      if (block.getBoundingClientRect().top-base<=28) active=block.dataset.detailBlock;
      else break;
    }
    detailPanel=active;
    detail.querySelectorAll('[data-detail-panel]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.detailPanel===active)));
  }
  function spotThumb(spot) {
    const palettes={xijiang:['#0d4a7b','#1a87b8','#f0b65c'],xiasi:['#104968','#2d8fa5','#d7a866'],cunba:['#0c3a5e','#1d77a4','#e8884e'],cunchao:['#0e3d5f','#2383a1','#e9b253'],zhenyuan:['#103f66','#2c7ba8','#f1c269']};
    const [skyLow,skyHigh,sun]=palettes[spot.id]??['#0d446e','#1e7da8','#e7ae5c'];
    return `<div class="sd-thumb" role="img" aria-label="${spot.name}景区示意图">
      <svg viewBox="0 0 160 92" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="sdSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${skyLow}"/><stop offset="1" stop-color="${skyHigh}"/></linearGradient>
          <linearGradient id="sdHill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a2c4a"/><stop offset="1" stop-color="#155c7e"/></linearGradient>
        </defs>
        <rect width="160" height="92" fill="url(#sdSky)"/>
        <circle cx="118" cy="24" r="12" fill="${sun}" opacity=".85"/>
        <path d="M0 68 L28 40 L46 56 L66 30 L92 62 L114 44 L136 64 L160 46 L160 92 L0 92Z" fill="url(#sdHill)"/>
        <path d="M0 78 C34 70 62 86 92 76 C118 68 140 82 160 74 L160 92 L0 92Z" fill="#041c31" opacity=".78"/>
        <path d="M58 58 h16 l-3 -7 h-10 z M62 51 h8 l-2 -5 h-4 z" fill="#d7a15f" opacity=".9"/>
        <text x="9" y="15" font-size="7" fill="#c8f6ff" opacity=".85">${spot.name}</text>
      </svg>
      <span class="sd-thumb-tag">景区示意</span>
    </div>`;
  }
  function detailHeader(spot) {
    const [lng,lat]=spot.coord;
    return `<header class="sd-header sd-header-rich">
      <div class="sd-identity">${spotThumb(spot)}
        <div class="sd-identity-copy">
          <small>景区运行详情</small>
          <h2 id="scenic-heading">${spot.name}</h2>
          <dl class="sd-basic">
            <div><dt>所属区县</dt><dd>${qdn.countyName(spot.county)}</dd></div>
            <div><dt>地图点位</dt><dd>${lng.toFixed(3)}°E，${lat.toFixed(3)}°N · 示意</dd></div>
            <div><dt>运营信息</dt><dd>待接入景区资源台账</dd></div>
            <div><dt>高德任务</dt><dd>areaId、voi 待配置</dd></div>
          </dl>
        </div>
      </div>
      <button data-close="scenic" aria-label="关闭景区详情">×</button>
    </header>`;
  }
  function openDetail(spot, trigger) {
    focusTarget = trigger;
    openSpot=spot;
    publicDetail=state.page==='public';
    detailTab='live';
    detailPanel='';
    detailDate=qdn.historicalEnd;
    detailPeriod='month';
    renderDetail();
    if(!detail.open) detail.showModal();
  }
  function monitorView(spot, heat) {
    const cameras=spot.cameras.map((name,index)=>cameraTile(spot,index,true));
    return `<div class="scenic-monitor-layout">
      <section class="sd-section scenic-heat-section">
        <div class="scenic-monitor-heading"><h3>景区实时热力</h3>${source('热力口径','insight')}</div>
        ${updated(heat.updatedAt)}
        <div id="scenic-monitor-map" aria-label="${spot.name}景区热力地图"></div>
        <div class="monitor-heat-legend"><strong>客流密度</strong><span>低</span><i></i><span>高</span></div>
        <p class="panel-note">高德网格客流 · 100m×100m · 15 分钟窗口 ${heat.window} · 仅景区 · 离线示意底图</p>
      </section>
      <section class="sd-section scenic-monitor-channels">
        <div class="scenic-monitor-heading"><h3>监控列表</h3></div>
        ${updated(null)}
        ${cameras.length?`<div class="sd-monitors">${cameras.join('')}</div>`:chart.empty('暂无监控通道信息')}
      </section>
    </div>`;
  }
  function detailBody(spot, heat) {
    if (detailTab==='stats') {
      const range=qdn.calendarRange(detailPeriod,detailDate,qdn.historicalEnd);
      const daily=detailPeriod==='month';
      const block=(key,title,content)=>`<section class="sd-block" data-detail-block="${key}" id="sd-block-${key}"><h3 class="sd-block-title">${title}</h3>${content}</section>`;
      const record=qdn.dailyHistory(spot,'total',range.days,range.end);
      let historyContent;
      if (!record.count) historyContent=updated(null)+chart.empty('该景区在所选周期暂无历史客流');
      else {
        const rows=dailyRows(record,detailPeriod,spot,'total');
        historyContent=`<div class="sd-bottom-grid">
          ${detailSection(daily?'景区逐日客流指数':'景区逐月客流峰值',chart.trend(dailyPoints(rows,'peak'),qdn.flowUnit,{width:555,height:195,labels:5})+
            `<p>${dailyCoverage(record)} · 日客流指数</p>`+updated(record.last))}
          ${detailSection(daily?'逐日客流明细':'逐月客流明细',updated(record.last)+dailySummaries(rows,!daily,'detail-month'))}
        </div>`;
      }
      const historyBlock=block('history','客流历史',historyContent);
      const portraitFields=[['sex','性别分布','ring'],['age','年龄分布','pie'],['education','学历分布','columns'],['yt_occupation','职业分布','bars']];
      const portraitBlock=block('portrait','景区画像',
        `<p class="dp-context">${spot.name} · 天级画像 · 先机 T+2 · ${range.label} · ${dateRangeText(range)}</p>`+
        `<div class="detail-charts detail-charts-2col">${portraitFields.map(([field,title,style],index)=>{
          const batch=qdn.distribution(field,spot.id,range.start,range.end);
          return detailSection(title,displayChart(batch?.rows??[],style,index)+`<p class="panel-note">${batchCoverage(batch)}</p>`);
        }).join('')}</div>`);
      const groupBlocks=insightsData.batchGroups.map(([id,title,fields])=>block(id,title,
        `<div class="detail-charts">${fields.map(([field,name,style],index)=>{
          const batch=qdn.distribution(field,spot.id,range.start,range.end);
          return detailSection(name,displayChart(batch?.rows??[],style,index)+`<p class="panel-note">${batchCoverage(batch)}</p>`);
        }).join('')}</div>`)).join('');
      return historyBlock+portraitBlock+groupBlocks;
    }
    if (!publicDetail) {
      return `<div class="sd-top scenic-live">
        <section class="sd-traffic"><div class="sd-main-kpi"><div><span>${flowLabels.total}<small>${seriesWindow}</small></span><b>${format(spot.base)}<em>人</em></b></div></div>
        <div class="sd-daily-kpis"><div><span>${flowLabels.visitor}</span><b>${format(spot.visitor)}<em>人</em></b></div></div></section>
        <section class="sd-trend"><h3>景区实时客流（15 分钟）</h3>${chart.trend(qdn.trafficSeries(spot),'人',{width:510,height:197,timeLabel:' 起',labels:6})}</section>
        </div>`+monitorView(spot,heat);
    }
    const forecast = qdn.forecasts[spot.id];
    const peak = qdn.forecastPeak(spot);
    const publicFlow=qdn.publicFlow[spot.id];
    const observed = publicFlow==null?[]:qdn.trafficSeries({...spot,base:publicFlow});
    const predicted = forecast?.points.map(([label,value])=>({label,value,forecast:true}))??[];
    return `<div class="sd-top scenic-live">
      <section class="sd-traffic"><div class="sd-main-kpi"><div><span>景区时段客流<small>${seriesWindow}</small></span><b>${showNumber(publicFlow)}<em>${publicFlow==null?'':'人'}</em></b></div></div>
        <div class="sd-daily-kpis"><div><span>在园人数</span><b>${showNumber(qdn.onSite[spot.id])}<em>${qdn.onSite[spot.id]==null?'':'人'}</em></b></div>
        <div><span>预测客流峰值<small>${peak?peak.label+' 起':'暂无预测'}</small></span><b>${showNumber(peak?.value)}<em>${peak?'人':''}</em></b></div></div>
        <div class="sd-capacity"><div><span>瞬时承载量</span><b>${showNumber(spot.capacity)}<em>${spot.capacity==null?'':'人'}</em></b></div>
        <div><span>瞬时承载率</span><b style="color:${risk(spot)}">${rate(spot)==null?'—':chart.percent(rate(spot))}<em>演示</em></b></div></div>
      </section><section class="sd-trend"><h3>景区分时客流<span>人</span></h3>
        ${observed.length?chart.trend([...observed,...predicted],'人',{width:510,height:197,timeLabel:' 起',labels:6}):chart.empty('暂无百度 LBS 客流样例')}
        <div class="sd-chart-key"><i></i>已更新客流${forecast?`<i class="forecast-key"></i>预测客流 <span>${forecast.issued} 发布</span>`:''}</div>
      </section></div>`+monitorView(spot,heat);
  }
  function renderDetail() {
    const spot = openSpot;
    if (monitorMap) {monitorMap.remove();monitorMap=undefined;}
    const heat=detailTab==='live'?qdn.scenicHeat(spot):null;
    detail.dataset.activeTab=detailTab;
    const statsRange=detailTab==='stats'?qdn.calendarRange(detailPeriod,detailDate,qdn.historicalEnd):null;
    const statsNav=detailTab==='stats'
      ? `<div class="detail-subnav" role="navigation" aria-label="景区统计栏目">
          ${tabs('detail-panel',[['history','客流历史'],['portrait','景区画像'],...insightsData.batchGroups.map(([id,title])=>[id,title])],detailPanel||'history','景区统计导航')}
          <span class="detail-subnav-range">${statsRange.label} · ${dateRangeText(statsRange)} · ${detailPeriod==='month'?'逐日':'按月'}</span>
        </div>`
      : '';
    detail.innerHTML = `${detailHeader(spot)}
    <div class="sd-context"><span>黔东南州 / ${qdn.countyName(spot.county)}</span><span class="scenic-source">${detailTab==='stats'?(detailPanel && detailPanel!=='history'?'高德先机 T+2':'高德历史客流 · 天级'):(publicDetail?'数据来源 · '+scenicTrafficSource:'数据来源 · 高德实时 API')}</span>${detailTab==='stats'?
      `<div class="detail-date-controls">${tabs('detail-period',calendarModes,detailPeriod,'景区统计粒度')}
      ${calendarSelect('detail-date',detailPeriod,detailDate,qdn.historicalEnd)}</div>`:
      updated(!publicDetail||qdn.publicFlow[spot.id]!=null?liveUpdated:null)}<span class="sd-demo">演示数据</span></div>
    <nav class="sd-tabs" aria-label="景区详情栏目">${detailTabs.map(([key,name])=>`<button data-detail-tab="${key}" aria-pressed="${key===detailTab}">${name}</button>`).join('')}</nav>
    ${statsNav}
    <div class="sd-body">${detailBody(spot,heat)}</div>
    <footer class="sd-footer"><span>${detailTab==='live'?'实时客流 · 热力与监控同页 · 仅景区 AOI':''}</span><span>${spot.name}</span></footer>`;
    if (detailTab==='stats') detail.querySelector('.sd-body')?.addEventListener('scroll',syncDetailSubnav,{passive:true});
    if (heat) mountMonitorMap(spot,heat);
  }

  function showInfo(title, body) {
    info.innerHTML = `<div class="info-head"><h2 id="info-heading">${title}</h2><button data-close="info" aria-label="关闭">×</button></div><div class="info-body">${body}</div>`;
    if(!info.open) info.showModal();
  }
  const notes = {
    home:['全市概览口径（地州视角 + 天级画像 + 热力）',
      `<dl><dt>页面结构</dt><dd>三栏结构：左栏客流情况（含近 14 日客流趋势）、客流来源（区分省内 / 省外）；中间黔东南州客流热力图与景区点位；右栏人群结构、消费能力、游客画像。</dd>
      <dt>画像口径（天级）</dt><dd>客流来源、游客画像、人群结构、消费能力均改为<strong>天级</strong>数据：先机数据集市 T+2（市州级），取近 7 日（${homeBatchStart} 至 ${homeBatchEnd}）样本占比；覆盖常驻省份／城市／区县、年龄／性别、学历／职业大类／行业、资产等级／消费水平共 10 个客流洞察维度。</dd>
      <dt>热力图</dt><dd>参照 <code>/rest/rt/fence/heat</code>：15 分钟窗口、100m×100m 网格，取 <code>area_data</code> 网格中心与强度着色，热力度由低到高为蓝→绿→黄→红。接口网格覆盖限 0.01–80 km² 的小范围围栏；全市概览州级热力为演示示意，景区实时热力与监控同页，见景区弹窗「景区实况」。</dd>
      <dt>两套时钟</dt><dd>全域客流只有天级（最新 ${latestDay}），景区 15 分钟实时快照 ${liveUpdated}；左上客流情况同时标注两者，不混算。</dd>
      <dt>中栏指标带</dt><dd>A级景区数 65 家（5A 1、4A 23、3A 41，来源：黔东南州人民政府《黔东南州A级景区名录》2025-08）；监测景区数按已接入点位统计；景区实时客流与最高景区承载率取自 15 分钟实时快照，承载率下方滚动展示各景区承载率。</dd>
      <dt>客流情况</dt><dd>左上「客流情况」合并了近 14 日客流趋势，可在<strong>总客流 / 访客流</strong>间切换（指标与趋势联动）；景区客流为<strong>近 7 日累计</strong>（5 个景区按日客流指数累计）并标注同比。</dd>
      <dt>客流来源</dt><dd>按<strong>省内 / 省外</strong>区分：比例条给出省内、省外占比；省内按城市分布（贵阳市、凯里市等省内市州），省外按省份分布（湖南、广东、四川、重庆等，其余合并为其他省外）。</dd>
      <dt>指标</dt><dd>总客流含本地常住居民；访客流为非本地常住居民及短期到访者，两者独立返回，不支持相减推算。</dd></dl>`],
    now:['统计分析口径',
      `<dl><dt>范围与粒度</dt><dd>统计分析只承接黔东南州（市州级）天级数据：最新完整日 ${latestDay}，历史日客流指数可回溯 365 天。景区 15 分钟实时客流见景区弹窗「景区实况」，景区画像见「景区统计」（天级）。</dd>
      <dt>月 / 季 / 年</dt><dd><strong>月</strong>维度客流逐日展示；<strong>季</strong>、<strong>年</strong>维度均按月展示。点击逐月明细里的任一月，会跳到「月」维度并选中该月逐日展示。</dd>
      <dt>同比</dt><dd>按所选月／季／年维度：周期完整则完整周期比完整周期；周期未完整则取已发生天数，比去年同期到今天数一致的数据。逐月明细按「完整月比完整月，未完整月比去年同期至今」。</dd>
      <dt>先机画像</dt><dd>先机数据集市 130 个标签按 T+2 更新，市州级，按月／季／年统计期取数。</dd>
      <dt>指标</dt><dd>总客流含本地常住居民；访客流为非本地常住居民及短期到访者，两者独立返回，不支持相减推算。</dd></dl>`],
    search:['景区实时口径（仅景区 AOI）',
      `<dl><dt>范围</dt><dd>15 分钟实时客流仅支持景区等 AOI，不支持黔东南全域；实时类接口只存最近 96 小时。景区弹窗内不再展示搜索／导航指数。</dd>
      <dt>客流</dt><dd>15 分钟窗口的总客流、访客流；在园人数与瞬时承载率来自百度 LBS（非高德），承载率 = 在园人数 ÷ 核定瞬时承载量。</dd>
      <dt>景区画像</dt><dd>景区弹窗内不再提供 15 分钟实时画像；性别、年龄、学历、职业 4 个维度改为天级（先机 T+2），按所选周期取数，放在详情「景区统计 → 景区画像」。实时热力与监控合并进「景区实况」，基础信息与图片固定在最上方。</dd></dl>`],
    insight:['景区热力口径',
      '<p>按 <code>/rest/rt/fence/heat</code> 的网格中心及客流值绘制。<strong>仅景区有热力</strong>，固定 100m×100m 网格、15 分钟窗口，地图不提供更细缩放；景区范围须在 0.01–80 km²。</p>'],
    amap:['总客流 / 访客流与全域口径',
      `<dl><dt>总客流</dt><dd>特定时间段内聚集于某地理区域的所有人群数量，含本地常住居民，对应 <code>total_flow</code>。</dd>
      <dt>访客流</dt><dd>特定时间段内聚集于某地理区域的非本地常住居民或短期到访者，对应 <code>visit_flow</code>。</dd>
      <dt>口径说明</dt><dd>${flowDefinitions}本地常住居民判定以高德口径为准。</dd>
      <dt>数据粒度</dt><dd>黔东南全域仅天级输出，支持同比；景区级支持实时（15 分钟）。两指标分别请求。景区弹窗内的画像统一为天级（先机 T+2），放在「景区统计 → 景区画像」；全市概览的客流来源／游客画像／人群结构／消费能力也为天级（先机 T+2）。</dd></dl>`],
    batch:['统计汇总口径',
      '<dl><dt>历史客流</dt><dd>按查询日回溯 365 天，输出每日客流指数。月／季／年趋势由日指数另行加工，需确认可否加总或求均值及单位可比性。日累计到访与周期独立游客需独立数据。</dd><dt>同比口径</dt><dd>同比按所选月／季／年维度计算：周期完整则完整周期比完整周期；周期未完整则取已发生天数，比去年同期到今天数一致的数据。逐月明细按「完整月比完整月，未完整月比去年同期至今」。</dd><dt>先机 T+2</dt><dd>标签按 T+2 更新，周期筛选后标注实际覆盖、批次和样本。常驻地为推理型、活跃地为统计型，分别展示。<code>UV</code> 为人口指数。</dd></dl>'],
    public:['公共数据来源（非高德）',
      '<dl><dt>天气预警</dt><dd>对接气象预警，展示关联区县和景区、发布时间及有效期。当前为演练案例。</dd><dt>重点景区监控</dt><dd>频道位置为示意，视频待接入。</dd><dt>节假日值班表</dt><dd>州级值守安排以文旅主管部门班表为准。</dd><dt>景区客流</dt><dd>百度 LBS 演示数据，属景区级数据。瞬时承载率采用景区在园人数 ÷ 瞬时承载量。</dd><dt>票务和停车</dt><dd>接入范围由黔东南州文旅提供，实际数量和更新时间按接口回传展示。</dd></dl>'],
    capacity:['客流与瞬时承载口径（非高德）',
      '<p>景区客流来源为百度 LBS，原型的景区时段客流、预测和在园人数使用对应的演示值。瞬时承载率 = 景区在园人数 ÷ 景区核定瞬时承载量。80% 为演示高亮阈值，正式阈值由景区主管部门配置。</p>']
  };
  function showComparison() {
    const currentRange=statRange();
    const previousRange=qdn.calendarRange(state.period,qdn.day(1,currentRange.start),qdn.historicalEnd);
    const area=qdn.prefecture;
    const current=qdn.dailyHistory(area,state.historyFlow,currentRange.days,currentRange.end);
    const previous=qdn.dailyHistory(area,state.historyFlow,previousRange.days,previousRange.end);
    const usePeak=state.period==='month'||state.historyMetric==='peak';
    const metric=usePeak?'统计期客流峰值（逐日取日值）':'统计期日均值';
    const measure=entry=>usePeak?entry.peakDay?.value:entry.average;
    const currentValue=measure(current);
    const previousValue=measure(previous);
    const comparable=currentRange.end===currentRange.calendarEnd && current.count===current.expected && previous.count===previous.expected && previousValue>0;
    const delta=comparable?`变幅 ${chart.percent((currentValue-previousValue)/previousValue*100)}`:'两期需均完整覆盖且上期基准大于 0，方可计算变幅。';
    const yoy=qdn.periodYoy(area,state.historyFlow,currentRange);
    const yoyLabel={month:'月同比',quarter:'季同比',year:'年同比'}[state.period];
    const basis=yoy.complete?'完整周期对比':'同期至今对比';
    const yoyText=yoy.yoy==null?'—':(yoy.yoy>=0?'+':'')+chart.percent(yoy.yoy);
    showInfo('同比与上期对比',`<p>${area.name} · 全州 · ${flowLabels[state.historyFlow]} · ${metric} · 日客流指数 · 粒度 ${currentRange.label}</p>`+
      `<dl><dt>${yoyLabel}（${basis}）</dt><dd>本期 ${dateRangeText(currentRange)} 日均 ${showAverage(yoy.current)} ${qdn.flowUnit}；上年同期 ${yoy.previousSpan[0]??'—'} 至 ${yoy.previousSpan[1]??'—'} 日均 ${showAverage(yoy.previous)} ${qdn.flowUnit}；同比 ${yoyText}。</dd>
      <dt>同比口径</dt><dd>同比按当前所选月／季／年维度计算。所选周期完整时，完整周期比完整周期；周期未完整（数据截至日早于日历末日）时，只取已发生的天数，比去年同期到今天数一致的数据。逐月明细同样按「完整月比完整月，未完整月比去年同期至今」。</dd>
      <dt>本期 ${dateRangeText(currentRange)}</dt><dd>${showAverage(currentValue)} ${qdn.flowUnit} · ${dailyCoverage(current)}</dd>
      <dt>上期 ${dateRangeText(previousRange)}</dt><dd>${showAverage(previousValue)} ${qdn.flowUnit} · ${dailyCoverage(previous)}</dd>
      <dt>上期对比结果</dt><dd>${delta}</dd></dl>`);
  }
  function showDuty() {
    showInfo(state.holiday+' · 州级示例值班表',`<p>黔东南州文旅值守示例。正式班表由主管部门发布。</p>
      <table class="duty-table full"><thead><tr><th>日期</th><th>班次</th><th>岗位</th><th>值守单位</th></tr></thead><tbody>
      ${qdn.holidays[state.holiday].map((date,i)=>`<tr><td>${date}</td><td>${i===1?'18:00–次日 09:00':'09:00–18:00'}</td><td>${i===1?'应急联络岗':'文旅值守岗'}</td><td>州文旅主管部门</td></tr>`).join('')}</tbody></table>`);
  }
  function showCamera(key, full) {
    const [id,index]=key.split(':');
    const spot=qdn.lookup(id);
    const camera=qdn.camera(spot,Number(index));
    const online=camera.state==='online';
    const preview=online?
      '<video id="camera-preview" class="camera-video" src="legacy-assets/camera-demo.webm" controls autoplay muted loop playsinline aria-label="监控通道测试画面"></video>'+
      '<p>监控测试样片 · 演示</p>':
      `<div class="camera-view camera-${camera.state} large"><i class="camera-cross"></i><span class="camera-pending">${camera.label}</span></div>`;
    showInfo(spot.name+' · '+camera.name,preview);
    if (full && online) $('#camera-preview').requestFullscreen().catch(()=>{});
  }
  function click(event) {
    if ([detail,info,weatherImpact].includes(event.target)) {event.target.close();return;}
    const el=event.target.closest('button');
    if(!el) return;
    const d=el.dataset;
    if(d.close) return {info,scenic:detail,weather:weatherImpact}[d.close].close();
    if(d.page) return setPage(d.page);
    if(d.section) return document.getElementById(d.section)?.scrollIntoView({block:'start'});
    if(d.spot) return openDetail(qdn.lookup(d.spot),el);
    if(d.month) {
      const scroll=window.scrollY;
      state.period='month';
      state.end=d.month+'-01';
      render();
      document.querySelector('#stats-date')?.focus({preventScroll:true});
      if (window.scrollY!==scroll) window.scrollTo(0,scroll);
      return;
    }
    if(d.detailMonth) {
      const body=detail.querySelector('.sd-body');
      const scroll=body?body.scrollTop:0;
      detailPeriod='month';
      detailDate=d.detailMonth+'-01';
      renderDetail();
      if (body) body.scrollTop=scroll;
      return;
    }
    if(d.detailTab && detailTabs.some(([key])=>key===d.detailTab)) {
      detailTab=d.detailTab;
      renderDetail();
      if(detailTab==='stats') scrollDetailBlock(detailPanel||'history');
      [...detail.querySelectorAll('[data-detail-tab]')].find(button=>button.dataset.detailTab===detailTab)?.focus();
      return;
    }
    if(d.detailPanel) {
      detailPanel=d.detailPanel;
      detail.querySelectorAll('[data-detail-panel]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.detailPanel===detailPanel)));
      scrollDetailBlock(detailPanel);
      return;
    }
    if(d.detailPeriod) {
      detailPeriod=d.detailPeriod;
      renderDetail();
      scrollDetailBlock(detailPanel||'history');
      detail.querySelector(`[data-detail-period="${d.detailPeriod}"]`)?.focus({preventScroll:true});
      return;
    }
    if(d.camera || d.cameraFull) return showCamera(d.camera||d.cameraFull,Boolean(d.cameraFull));
    if(d.alert) {
      const item=qdn.alerts.find(alert=>alert.id===d.alert);
      return showWeatherImpact(item.level,item.id);
    }
    if('weatherImpact' in d || d.warningLevel) return showWeatherImpact(d.warningLevel);
    if(d.consumptionDetail) return showConsumptionDetail(d.consumptionDetail);
    if(d.info) {
      if(d.info==='duty') return showDuty();
      if(d.info==='compare') return showComparison();
      if(d.info==='catalogue') return showCatalogue();
      if(d.info==='consumption') return showConsumptionMapping();
      return showInfo(...notes[d.info]);
    }
    for(const [key,attribute] of Object.entries({period:'period',operation:'operation',trend:'trend',consumptionMode:'consumption-mode',consumptionMetric:'consumption-metric',
      alerts:'alerts',historyFlow:'history-flow',historyMetric:'history-metric',nowFlow:'now-flow',homeFlow:'home-flow',homeSource:'home-source',homeStructure:'home-structure',batchGroup:'batch-group'})) {
      if(d[key]) {
        const repeated=Array.from(document.querySelectorAll(`[data-${attribute}="${d[key]}"]`));
        const groupIndex=repeated.indexOf(el);
        const scroll=window.scrollY;
        state[key]=d[key];
        render();
        const buttons=document.querySelectorAll(`[data-${attribute}="${d[key]}"]`);
        buttons[Math.max(0,groupIndex)]?.focus({preventScroll:true});
        if (window.scrollY!==scroll) window.scrollTo(0,scroll);
        return;
      }
    }
  }
  function change(event) {
    const el=event.target;
    if(el.id==='county') return setCounty(el.value);
    if(el.id==='live-spot') {state.liveSpot=el.value;state.liveProfilesOpen=true;render();return;}
    const consumptionFields={'consumption-day':'consumptionDay','consumption-period':'consumptionPeriod','consumption-holiday':'consumptionHoliday'};
    if(consumptionFields[el.id]) {
      if(!el.value || !el.validity.valid) return;
      const scroll=window.scrollY;
      state[consumptionFields[el.id]]=el.value;
      render();
      document.getElementById(el.id)?.focus({preventScroll:true});
      window.scrollTo(0,scroll);
      return;
    }
    if(el.id==='catalogue-category') {
      info.querySelectorAll('[data-tag-category]').forEach(row=>{row.hidden=Boolean(el.value) && row.dataset.tagCategory!==el.value;});
      return;
    }
    if(el.id==='holiday') {state.holiday=el.value;render();}
    if(el.id==='stats-date') {
      if (el.value && el.validity.valid) state.end=el.value;
      render();
    }
    if(el.id==='detail-date') {
      if (el.value && el.validity.valid) detailDate=el.value;
      renderDetail();
    }
  }
  function clock() {
    const now = new Date();
    $('#clock').dateTime = now.toISOString();
    $('#clock').textContent = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(now);
  }
  detail.addEventListener('scroll',event=>{
    if (event.target && event.target.classList && event.target.classList.contains('sd-body')) syncDetailSubnav();
  },true);
  detail.addEventListener('close',()=>{
    if (detail.open) return;
    if (monitorMap) {monitorMap.remove();monitorMap=undefined;}
    focusTarget?.focus({preventScroll:true});
  });
  const dashboardTop = $('.panorama-top');
  new ResizeObserver(()=>{
    document.documentElement.style.setProperty('--dashboard-top-height',`${dashboardTop.offsetHeight}px`);
  }).observe(dashboardTop);
  document.addEventListener('click',click);
  document.addEventListener('change',change);
  $('#fullscreen').addEventListener('click',async()=>{
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      showInfo('全屏展示','<p>请使用浏览器的全屏功能。</p>');
    }
  });
  document.addEventListener('fullscreenchange',()=>{
    $('#fullscreen').textContent=document.fullscreenElement===document.documentElement?'⛶ 退出全屏':'⛶ 全屏';
  });
  setPage(location.hash.slice(1)||'home');
  if(!content.firstElementChild) setPage('home');
  clock();
  setInterval(clock,1000);
})();
