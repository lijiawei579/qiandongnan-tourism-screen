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
    page:'live',county:'all',operation:'tickets',period:'month',end:qdn.batchDate,trend:'total',
    historyFlow:'total',historyMetric:'peak',profileSource:'search',searchMode:'search',fenceMode:'total',holiday:'国庆',alerts:'active',
    consumptionMode:'day',consumptionDay:consumption.latestDay,consumptionPeriod:consumption.latestDay,consumptionHoliday:'national',
    consumptionMetric:'amount'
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
  const flowLabels = {total:'含常驻人口客流',visitor:'去常驻人口客流'};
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
  let detailSearchMode = 'search';
  let detailFenceMode = 'total';
  let detailDate = qdn.historicalEnd;
  let detailPeriod = 'month';
  let focusTarget;

  const searchModes = [['search','搜索'],['navi','导航']];
  const sectionHeading = (id,title,context,actions='') =>
    `<header class="report-heading"><div><h2 id="${id}">${title}</h2><p>${context}</p></div>${actions}</header>`;
  const sectionLinks = entries => `<nav class="section-links" aria-label="页内导航">${entries.map(([id,title])=>
    `<button data-section="${id}">${title} <span aria-hidden="true">↓</span></button>`).join('')}</nav>`;
  const searchModeLabel = () => state.searchMode==='navi'?'导航':'搜索';
  const overviewFields = {search:['age_dist','local_other_dist'],fence:['pmnt_city_dist']};
  function liveProfile(area,type,key,title,style,cls,action='',extra='') {
    const search=type==='search';
    const mode=search?state.searchMode:state.fenceMode;
    const label=search?`${searchModeLabel()}人群`:`${flowLabels[mode]}样本`;
    const rows=insightsData.profile(type,area,mode,key);
    return panel(title,`<p class="chart-context">${area.name} · ${label}</p>${displayChart(rows,style,1)}${extra}`,
      {cls,action,stamp:liveUpdated});
  }
  function realTimeReport(area,type,inDetail=false) {
    const search=type==='search';
    const fields=search?insightsData.travel:insightsData.fence;
    const mode=inDetail?(search?detailSearchMode:detailFenceMode):(search?state.searchMode:state.fenceMode);
    const modeLabel=search?searchModes.find(([key])=>key===mode)[1]:flowLabels[mode];
    const context=`${area.name} · ${modeLabel}${search?'人群':'样本'} · ${seriesWindow} · 演示`;
    const channel=search?'search':'fence';
    const id=inDetail?`detail-${channel}`:'live-profiles';
    const modeTabs=tabs(`${inDetail?'detail-':''}${channel}-mode`,search?searchModes:Object.entries(flowLabels),mode,
      search?'搜导样本人群':'围栏画像客流类型');
    const sourceTabs=inDetail?'':tabs('profile-source',[['search','实时搜导洞察'],['fence','围栏到访画像']],type,'画像统计口径');
    const heading=sectionHeading(id,inDetail?(search?'实时搜导洞察':'围栏到访画像'):'实时人群画像',
      context+' · 更新时间 '+liveUpdated,
      inDetail?modeTabs:`<div class="live-profile-controls">${sourceTabs}${modeTabs}</div>`);
    const cards=fields.map(([key,name,style],index)=>{
      if (!inDetail&&overviewFields[type].includes(key)) return '';
      const rows=insightsData.profile(type,area,mode,key);
      return panel(name,displayChart(rows,style,index)+`<p class="panel-note chart-field">${key}</p>`,
        {tag:modeLabel,cls:`report-card chart-${style}`,stamp:liveUpdated});
    });
    return `<section class="report-section" aria-labelledby="${id}">${heading}
      <div class="report-grid">${cards.join('')}</div></section>`;
  }
  function searchHeat(spot,onOverview=false) {
    if (!spot) return panel('实时搜导热度',chart.empty('当前区县暂无示例搜导点位'),{cls:'search-heat-panel'});
    const indexes=[['attention','关注热度',tone.teal],['navi','导航热度',tone.blue]];
    return panel('实时搜导热度',`<p class="chart-context">${spot.name} · 高德演示</p><div class="interest-kpis">${indexes.map(([key,label,color])=>
      `<div style="--index-color:${color}"><span>${label}</span><b>${format(spot[key])}<small>指数</small></b>
        ${chart.trend(qdn.interestSeries(spot,key),'指数',
          {width:onOverview?380:186,height:79,labels:onOverview?4:2,tickSteps:onOverview?2:4,tone:color,stretch:onOverview})}</div>`).join('')}</div>`,
      {action:source('指数口径','search'),cls:'search-heat-panel',stamp:liveUpdated});
  }
  function liveView(records) {
    const area=qdn.prefecture;
    const series=qdn.trafficSeries(area,qdn.snapshotDate,state.trend);
    const top=qdn.trafficSeries(area).reduce((best,point)=>!best||point.value>best.value?point:best,null);
    const kpis=metricRow([
      [flowLabels.total,format(area.base),qdn.flowUnit,'◈',tone.teal,seriesWindow],
      [flowLabels.visitor,format(area.visitor),qdn.flowUnit,'▥',tone.cyan,seriesWindow],
      ['今日峰值客流',format(top.value),qdn.flowUnit,'↗',tone.gold,periodLabel(top.label)+' · 15 分钟峰值']
    ]);
    const trend=panel('全州分时客流',tabs('trend',Object.entries(flowLabels),state.trend,'客流类型')+
      `<p class="chart-context">${area.name} · ${flowLabels[state.trend]}</p>`+
      chart.trend(series,qdn.flowUnit,{width:580,height:185,labels:7,tone:state.trend==='total'?tone.teal:tone.blue,timeLabel:' 起'}),
      {tag:'15 分钟 · 演示',cls:'live-trend',stamp:liveUpdated});
    const [ageField,locationField]=overviewFields.search;
    const [cityField]=overviewFields.fence;
    const locationRows=insightsData.profile('search',area,state.searchMode,locationField);
    const location=`<div class="live-location" aria-label="本外市搜导占比">
      <span>本外市搜导占比</span>${chart.stack(locationRows)}</div>`;
    const age=liveProfile(area,'search',ageField,'搜导年龄分布','pie','hero-age',
      tabs('search-mode',searchModes,state.searchMode,'搜导样本人群'),location);
    const cities=liveProfile(area,'fence',cityField,'到访人群常驻城市','bars','live-origin');
    return `<div class="scenic-live-context"><span>${area.name} · 全州总览</span>${updated(liveUpdated)}</div>`+kpis+
      `<div class="live-primary-grid">${trend}${capacityMapPanel(records)}${searchHeat(area,true)}${age}${cities}</div>
      <details class="live-profile-details" ${state.liveProfilesOpen?'open':''}>
        <summary>实时人群画像明细</summary>
        ${realTimeReport(area,state.profileSource)}
      </details>`;
  }
  function scenicDrillLinks(records) {
    return records.map(spot=>`<button type="button" class="scenic-choice" data-spot="${spot.id}" aria-label="查看${spot.name}详情"><span>${spot.name}</span><span aria-hidden="true">↗</span></button>`).join('');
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
    monitorMap=L.map(container,{attributionControl:false,scrollWheelZoom:false,zoomAnimation:false,maxZoom:18});
    const county=qdnBoundaries.features.find(feature=>String(feature.properties.adcode)===spot.county);
    if(county) L.geoJSON(county,{interactive:false,style:{color:'#9eaeb7',weight:1.2,fillColor:'#f0eee3',fillOpacity:.5}}).addTo(monitorMap);
    const bounds=L.latLngBounds(points.map(point=>[point.lat,point.lng]));
    const reset=()=>monitorMap.fitBounds(bounds,{padding:[58,46],maxZoom:16,animate:false});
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
  function displayChart(rows,style,index) {
    if (!rows.length) return chart.empty('当前范围暂无可用样本');
    const color=chart.colors[index%chart.colors.length];
    if (style==='pie') return chart.pie(rows);
    if (style==='ring') return chart.donut(rows,'','样本占比');
    if (style==='columns') return chart.columns(rows,color);
    if (style==='stack') return chart.stack(rows);
    const sorted=[...rows].sort((a,b)=>Number(a.label.startsWith('其他'))-Number(b.label.startsWith('其他'))||b.value-a.value);
    return style==='county'?countyDistribution(sorted,index):chart.bars(sorted,{tone:color});
  }
  function batchCoverage(batch) {
    if (!batch) return '当前范围及周期暂无此标签的数据 · 更新时间暂无';
    const covered = batch.start===batch.end?batch.end:`${batch.start} 至 ${batch.end}`;
    return `${batch.start===batch.end?'单日快照':'实际覆盖'} ${covered} · 更新时间 ${batch.batch} · ${batch.sample}`;
  }
  function historyCoverage(record) {
    if (!record.count) return '所选范围及周期暂无历史客流';
    const first=record.observed[0].date;
    const last=record.observed.at(-1).date;
    return `实际覆盖 ${first===last?first:first+' 至 '+last} · 有效时段 ${format(record.count)} / ${format(record.expected)}`;
  }
  function historyRows(record,period) {
    if (period==='month') return record.days.map(day=>({...day,label:day.date,expected:96}));
    const grouped=Object.groupBy(record.days,day=>day.date.slice(0,7));
    return Object.entries(grouped).map(([label,days])=>{
      const peakDay=days.reduce((best,day)=>day.peak&&(!best||day.peak.value>best.peak.value)?day:best,null);
      const count=days.reduce((sum,day)=>sum+day.count,0);
      const sum=days.reduce((total,day)=>total+day.sum,0);
      return {label,count,expected:days.length*96,average:count?sum/count:null,
        peak:peakDay?{value:peakDay.peak.value,label:peakDay.date.slice(5)+' '+peakDay.peak.label}:null};
    });
  }
  function historyPoints(rows,metric) {
    return rows.map(row=>({label:row.label,value:metric==='peak'?row.peak?.value??null:row.average==null?null:Math.round(row.average)}));
  }
  function windowSummaries(groups) {
    const rows = groups.filter(row=>row.count).reverse();
    if (!rows.length) return chart.empty('暂无有效时段');
    return `<table class="duty-table history-table"><thead><tr><th>日期</th><th>峰值 / 时间</th><th>均值</th><th>已更新时段</th></tr></thead>
      <tbody>${rows.map(row=>`<tr><td>${row.label.length===10?row.label.slice(5):row.label}</td><td>${format(row.peak.value)} <small>${row.peak.label}</small></td>
      <td>${showAverage(row.average)}</td><td class="${row.count<row.expected?'history-incomplete':''}">${row.count}/${row.expected}</td></tr>`).join('')}</tbody></table>`;
  }
  function statsView(records) {
    const area=qdn.prefecture;
    const range=statRange();
    const daily=state.period==='month';
    const sections=insightsData.batchGroups.map(([id,title,fields])=>{
      const cards=fields.map(([key,name,style],index)=>{
        const field=key==='property_level_new'?'property_level_custom':key;
        const batch=qdn.distribution(field,area.id,range.start,range.end);
        return panel(name,displayChart(batch?.rows??[],style,index)+
          `<p class="panel-note chart-field">${field} · ${batchCoverage(batch)}</p>`,{tag:'先机 T+2 · 演示',cls:`report-card chart-${style}`});
      });
      return `<section class="report-section" aria-labelledby="stats-${id}">${sectionHeading('stats-'+id,title,`${area.name} · 全州 · ${range.label} · 先机 T+2`)}
        <div class="report-grid report-grid-stats">${cards.join('')}</div></section>`;
    });
    const record = qdn.windowHistory(area,state.historyFlow,range.days,range.end);
    const history=historyRows(record,state.period);
    const peakDay = record?.peakDay;
    const historyUpdated=record.observed.at(-1)?.date;
    const unit = qdn.flowUnit;
    const kpis = record?.count ? metricRow([
      ['统计期内客流峰值',format(peakDay.peak.value),unit,'↗',tone.teal,`${peakDay.date} ${peakDay.peak.label} 起${record.count<record.expected?' · 已观测':''}`],
      ['有效时段均值',showAverage(record.average),unit,'▤',tone.cyan,'按已更新的 15 分钟时段计算'],
      ['有效时段数',format(record.count),`/ ${format(record.expected)}`,'◈',tone.gold,'每 15 分钟更新一次'],
      ['全天完整日期',record.completeDays,`/ ${range.days} 天`,'◇',tone.blue,'全天 96 个 15 分钟时段']
    ]) : '';
    const historyPanels = panel('历史客流趋势',
      `<div class="history-chart-tools">${tabs('history-flow',Object.entries(flowLabels),state.historyFlow,'历史客流类型')}
      ${tabs('history-metric',[['peak',daily?'日内峰值':'月内峰值'],['average','时段均值']],state.historyMetric,'历史趋势指标')}</div>`+
      (record.count?chart.trend(historyPoints(history,state.historyMetric),unit,{width:670,height:164,labels:7}):chart.empty('暂无可用历史曲线'))+
      `<p class="panel-note">${historyCoverage(record)}${record.count && record.count<record.expected?' · 有缺口':''}</p>`,{tag:daily?'逐日 · 演示':'逐月 · 演示',cls:'batch-trend',stamp:historyUpdated||null})+
      panel(daily?'逐日客流明细':'逐月客流明细',`<div class="history-table-scroll">${windowSummaries(history)}</div>`,{action:source('上期对比','compare'),cls:'batch-rank',stamp:historyUpdated||null});
    return `<section class="report-section" aria-labelledby="stats-history">
      ${sectionHeading('stats-history','历史客流',`${area.name} · 全州 · ${range.label} · ${dateRangeText(range)}`,source('历史客流口径','batch'))}
      ${kpis}<div class="stats-layout stats-overview history-panels">${historyPanels}</div></section>`+
      panel('重点景区下钻',`<div class="scenic-drill-links">${scenicDrillLinks(records)}</div>`,{cls:'stats-drill'})+
      sections.join('');
  }

  function showCatalogue() {
    const categories=[...new Set(amapCatalogue.map(row=>row[0]))];
    showInfo('先机标签目录',`<label class="catalogue-filter">标签分类 <select id="catalogue-category">
      <option value="">全部</option>${categories.map(name=>`<option>${name}</option>`).join('')}</select></label>
      <div class="catalogue-scroll"><table class="duty-table full catalogue-table">
      <thead><tr><th>分类</th><th>字段</th><th>查询周期</th><th>类型</th><th>图表</th></tr></thead><tbody>
      ${amapCatalogue.map(([category,name,key,period,kind,visual])=>`<tr data-tag-category="${category}">
      <td>${category}</td><td><strong>${name}</strong><br><code>${key}</code></td><td>${period}</td><td>${kind}</td><td>${visual}</td></tr>`).join('')}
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
    if(state.page==='consumption') {
      $('#view-controls').innerHTML=consumptionControls();
      reportIndex.hidden=true;
      return;
    }
    const freshness = state.page==='stats'
      ? '<span class="cadence batch">T+2 画像</span>'
      : `<span class="cadence">${state.page==='live'?'15 分钟':'公共数据'}</span><span>演示快照</span><time datetime="${qdn.snapshotDate}T${qdn.lastWindow}:00+08:00">${qdn.snapshotDate} ${state.page==='live'?seriesWindow:qdn.snapshotTime}</time>`;
    const picker=state.page==='public'
      ? `<label>区县 <select id="county"><option value="all">黔东南州 · 全州</option>${options}</select></label>`
      : '<span class="overview-scope">全州总览</span>';
    $('#view-controls').innerHTML = `${picker}
    ${state.page==='stats'?tabs('period',calendarModes,state.period,'统计粒度')+
      calendarSelect('stats-date',state.period,state.end,qdn.historicalEnd):''}
    <div class="freshness">${freshness}</div>`;
    if (state.page==='public') $('#county').value = state.county;
    reportIndex.hidden = state.page !== 'stats';
    if (!reportIndex.hidden && !reportIndex.firstElementChild) {
      reportIndex.innerHTML = sectionLinks([['stats-history','历史客流'],...insightsData.batchGroups.map(([id,title])=>['stats-'+id,title])])+
        source('先机标签目录（130 项）','catalogue');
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
    const views={live:liveView,stats:statsView,consumption:consumptionView,public:publicView};
    content.innerHTML = views[state.page](records);
    const profiles=content.querySelector('.live-profile-details');
    profiles?.addEventListener('toggle',()=>{ state.liveProfilesOpen=profiles.open; });
    $('#source-caption').innerHTML = state.page==='live'
      ? '高德州级客流与画像 · 百度 LBS 景区承载率 · 演示　'+source('指标口径','amap')
      : state.page==='stats'?'高德历史客流与先机 T+2 · 演示　'+source('指标口径','batch')
      : state.page==='consumption'?'消费接口 V3.0 · 州级演示数据': '公共数据 · 景区客流、票务、停车、天气、值守与监控　'+source('数据来源','public');
    if (state.page==='live') mountCapacityMap(records);
  }

  function setCounty(id) {
    state.county = id;
    render();
  }
  function setPage(page) {
    if (!['live','stats','consumption','public'].includes(page)) return;
    state.page=page;
    history.replaceState(null,'','#'+page);
    render();
    window.scrollTo(0,0);
  }

  const detailTabs = [['live','今日实况'],['profiles','实时画像'],['stats','统计分析'],['monitor','景区监测'],['info','基础信息']];
  const detailSection = (title, body) => `<section class="sd-section"><h3>${title}</h3>${body}</section>`;
  function openDetail(spot, trigger) {
    focusTarget = trigger;
    openSpot=spot;
    publicDetail=state.page==='public';
    detailTab=state.page==='stats'?'stats':'live';
    detailPanel='';
    detailSearchMode='search';
    detailFenceMode='total';
    detailDate=state.page==='stats'?state.end:qdn.historicalEnd;
    detailPeriod=state.page==='stats'?state.period:'month';
    renderDetail();
    if(!detail.open) detail.showModal();
  }
  function monitorView(spot, heat) {
    const cameras=spot.cameras.map((name,index)=>cameraTile(spot,index,true));
    return `<div class="scenic-monitor-layout">
      <section class="sd-section scenic-heat-section">
        <div class="scenic-monitor-heading"><h3>实时热力</h3>${source('热力口径','insight')}</div>
        ${updated(heat.updatedAt)}
        <div id="scenic-monitor-map" aria-label="${spot.name}景区热力地图"></div>
        <div class="monitor-heat-legend"><strong>客流密度</strong><span>低</span><i></i><span>高</span></div>
        <p class="panel-note">高德网格客流格式 · ${heat.geoLength} 米 · 离线示意底图</p>
      </section>
      <section class="sd-section scenic-monitor-channels">
        <div class="scenic-monitor-heading"><h3>监控列表</h3></div>
        ${updated(null)}
        ${cameras.length?`<div class="sd-monitors">${cameras.join('')}</div>`:chart.empty('暂无监控通道信息')}
      </section>
    </div>`;
  }
  function detailBody(spot, heat) {
    if (heat) return monitorView(spot,heat);
    if (detailTab==='profiles') return realTimeReport(spot,'search',true)+realTimeReport(spot,'fence',true);
    if (detailTab==='info') {
      const [lng,lat] = spot.coord;
      const rows = [['景区名称',spot.name],['所属区县',qdn.countyName(spot.county)],['地图点位',`${lng.toFixed(3)}°E，${lat.toFixed(3)}°N · 示意`],['运营信息','待接入景区资源台账'],['高德任务','areaId、voi 待配置']];
      return detailSection('景区基础信息',`<dl class="sd-information">${rows.map(([key,value])=>`<div><dt>${key}</dt><dd>${value}</dd></div>`).join('')}</dl>`);
    }
    if (detailTab==='stats') {
      const choices = tabs('detail-panel',[['history','客流历史'],...insightsData.batchGroups.map(([id,title])=>[id,title])],detailPanel||'history','景区统计分析');
      const range=qdn.calendarRange(detailPeriod,detailDate,qdn.historicalEnd);
      const daily=detailPeriod==='month';
      const context = `<div class="detail-stats-tools">${choices}<span>${range.label} · ${dateRangeText(range)}</span></div>`;
      const group=insightsData.batchGroups.find(([id])=>id===detailPanel);
      if (group) {
        return context+`<div class="detail-charts">${group[2].map(([field,title,style],index)=>{
          const batch=qdn.distribution(field,spot.id,range.start,range.end);
          return detailSection(title,displayChart(batch?.rows??[],style,index)+`<p class="panel-note">${batchCoverage(batch)}</p>`);
        }).join('')}</div>`;
      }
      const record=qdn.windowHistory(spot,'total',range.days,range.end);
      if (!record.count) return context+updated(null)+chart.empty('该景区在所选周期暂无历史客流');
      const history=historyRows(record,detailPeriod);
      return context+`<div class="sd-bottom-grid">
        ${detailSection(daily?'景区逐日客流峰值':'景区逐月客流峰值',chart.trend(historyPoints(history,'peak'),qdn.flowUnit,{width:555,height:195,labels:5})+
          `<p>${historyCoverage(record)}</p>`+updated(record.observed.at(-1).date))}
        ${detailSection(daily?'逐日客流明细':'逐月客流明细',updated(record.observed.at(-1).date)+windowSummaries(history))}
      </div>`;
    }
    if (!publicDetail) {
      return `<div class="sd-top scenic-live">
        <section class="sd-traffic"><div class="sd-main-kpi"><div><span>${flowLabels.total}<small>${seriesWindow}</small></span><b>${format(spot.base)}<em>人</em></b></div></div>
        <div class="sd-daily-kpis"><div><span>${flowLabels.visitor}</span><b>${format(spot.visitor)}<em>人</em></b></div></div></section>
        <section class="sd-trend"><h3>景区分时客流</h3>${chart.trend(qdn.trafficSeries(spot),'人',{width:510,height:197,timeLabel:' 起',labels:6})}</section>
        <section class="sd-image">${searchHeat(spot)}</section></div>`;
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
      </section><section class="sd-image">
        <div class="scenic-heat-metrics"><div><span>关注热度</span><b>${format(spot.attention)}</b><small>指数 · 演示</small></div>
        <div><span>导航热度</span><b>${format(spot.navi)}</b><small>指数 · 演示</small></div></div>
        <button class="jump-link" data-detail-tab="monitor">查看监控点位 <span>↗</span></button>
      </section></div>`;
  }
  function renderDetail() {
    const spot = openSpot;
    if (monitorMap) {monitorMap.remove();monitorMap=undefined;}
    const heat=detailTab==='monitor'?qdn.scenicHeat(spot):null;
    detail.dataset.activeTab=detailTab;
    detail.innerHTML = `<header class="sd-header"><div><small>景区运行详情</small><h2 id="scenic-heading">${spot.name}</h2></div><button data-close="scenic" aria-label="关闭景区详情">×</button></header>
    <div class="sd-context"><span>黔东南州 / ${qdn.countyName(spot.county)}</span><span class="scenic-source">${detailTab==='stats'?(detailPanel && detailPanel!=='history'?'高德先机 T+2':'高德实时客流留存'):detailTab==='profiles'?'数据来源 · 高德实时 API':detailTab==='live'?(publicDetail?'数据来源 · '+scenicTrafficSource:'数据来源 · 高德实时 API'):''}</span>${detailTab==='stats'?
      `<div class="detail-date-controls">${tabs('detail-period',calendarModes,detailPeriod,'景区统计粒度')}
      ${calendarSelect('detail-date',detailPeriod,detailDate,qdn.historicalEnd)}</div>`:
      (detailTab==='live'?updated(!publicDetail||qdn.publicFlow[spot.id]!=null?liveUpdated:null):'')}<span class="sd-demo">演示数据</span></div>
    <nav class="sd-tabs" aria-label="景区详情栏目">${detailTabs.map(([key,name])=>`<button data-detail-tab="${key}" aria-pressed="${key===detailTab}">${name}</button>`).join('')}</nav>
    <div class="sd-body">${detailBody(spot,heat)}</div>
    <footer class="sd-footer"><span>${detailTab==='live'&&publicDetail?'关注与导航指数 · 高德演示 · 更新于 '+liveUpdated:''}</span><span>${spot.name}</span></footer>`;
    if (heat) mountMonitorMap(spot,heat);
  }

  function showInfo(title, body) {
    info.innerHTML = `<div class="info-head"><h2 id="info-heading">${title}</h2><button data-close="info" aria-label="关闭">×</button></div><div class="info-body">${body}</div>`;
    if(!info.open) info.showModal();
  }
  const notes = {
    search:['高德实时搜导口径',
      '<dl><dt>热度指数</dt><dd><code>/rest/rt/voi/index</code> 按 <code>voi</code> 和统计时段分别查询关注、导航指数。</dd><dt>搜导洞察</dt><dd><code>/rest/rt/voi/profile</code> 的入参表按 <code>search</code>、<code>navi</code> 分人群，文档调用示例另用了 <code>attention</code>，联调以正式口径为准。</dd><dt>年龄</dt><dd>演示按文档示例的年龄组展示。实际年龄分组、分母和缺失项按接口结果。</dd></dl>'],
    insight:['景区热力口径',
      '<p>按高德实时网格客流接口 <code>/rest/rt/fence/heat</code> 的网格中心及客流值绘制。当前使用景区独立的 100 米演示网格，颜色表示该景区范围内的相对热度。</p>'],
    amap:['高德实时数据口径',
      '<dl><dt>全州总览</dt><dd>客流、搜导及到访画像使用独立州级演示数据。今日峰值取全州当天已取得的 15 分钟含常驻人口客流最高值。</dd><dt>客流类型</dt><dd>含常驻人口客流使用 <code>total_flow</code>，去常驻人口客流使用 <code>visit_flow</code>。通过 <code>/rest/rt/fence/flow</code> 分别查询客流，画像通过 <code>/rest/rt/fence/profile</code> 查询。常驻人口判定和正式单位以高德交付口径为准。</dd></dl>'],
    batch:['统计汇总口径',
      '<dl><dt>历史客流</dt><dd>日内峰值取该日有效时段最大值。时段均值按已更新的时段数计算，返回 0 的时段也参与，缺失时段留空。全天共 96 个 15 分钟时段。日累计到访与周期独立游客需独立数据。</dd><dt>先机 T+2</dt><dd>周期筛选后按交付结果标注实际覆盖、批次和样本。有单日快照时显示快照日期。常驻地与活跃地分别展示。消费与出行图表展示标签分布。<code>UV</code> 为人口指数。</dd></dl>'],
    public:['公共数据来源',
      '<dl><dt>天气预警</dt><dd>对接气象预警，展示关联区县和景区、发布时间及有效期。当前为演练案例。</dd><dt>重点景区监控</dt><dd>频道位置为示意，视频待接入。</dd><dt>节假日值班表</dt><dd>州级值守安排以文旅主管部门班表为准。</dd><dt>景区客流</dt><dd>百度 LBS 演示数据。瞬时承载率采用景区在园人数 ÷ 瞬时承载量。</dd><dt>票务和停车</dt><dd>接入范围由黔东南州文旅提供，实际数量和更新时间按接口回传展示。</dd></dl>'],
    capacity:['客流与瞬时承载口径',
      '<p>景区客流来源为百度 LBS，原型的景区时段客流、预测和在园人数使用对应的演示值。瞬时承载率 = 景区在园人数 ÷ 景区核定瞬时承载量。80% 为演示高亮阈值，正式阈值由景区主管部门配置。</p>']
  };
  function showComparison() {
    const currentRange=statRange();
    const previousRange=qdn.calendarRange(state.period,qdn.day(1,currentRange.start),qdn.historicalEnd);
    const area=qdn.prefecture;
    const current=qdn.windowHistory(area,state.historyFlow,currentRange.days,currentRange.end);
    const previous=qdn.windowHistory(area,state.historyFlow,previousRange.days,previousRange.end);
    const metric=state.historyMetric==='peak'?'统计期内客流峰值':'有效时段均值';
    const measure=entry=>state.historyMetric==='peak'?entry.peakDay?.peak.value:entry.average;
    const currentValue=measure(current);
    const previousValue=measure(previous);
    const comparable=currentRange.end===currentRange.calendarEnd && current.count===current.expected && previous.count===previous.expected && previousValue>0;
    const delta=comparable?`变幅 ${chart.percent((currentValue-previousValue)/previousValue*100)}`:'两期需均完整覆盖且上期基准大于 0，方可计算变幅。';
    showInfo('同口径上期对比',`<p>${area.name} · 全州 · ${flowLabels[state.historyFlow]} · ${metric}</p>
      <dl><dt>本期 ${dateRangeText(currentRange)}</dt><dd>${showAverage(currentValue)} ${qdn.flowUnit} · ${historyCoverage(current)}</dd>
      <dt>上期 ${dateRangeText(previousRange)}</dt><dd>${showAverage(previousValue)} ${qdn.flowUnit} · ${historyCoverage(previous)}</dd>
      <dt>对比结果</dt><dd>${delta}</dd></dl>`);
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
    if(d.detailSearchMode || d.detailFenceMode) {
      const scroll=detail.querySelector('.sd-body').scrollTop;
      if(d.detailSearchMode) detailSearchMode=d.detailSearchMode;
      else detailFenceMode=d.detailFenceMode;
      renderDetail();
      detail.querySelector('.sd-body').scrollTop=scroll;
      detail.querySelector(d.detailSearchMode?`[data-detail-search-mode="${detailSearchMode}"]`:`[data-detail-fence-mode="${detailFenceMode}"]`).focus({preventScroll:true});
      return;
    }
    if(d.detailTab) {
      detailTab=d.detailTab;
      renderDetail();
      [...detail.querySelectorAll('[data-detail-tab]')].find(button=>button.dataset.detailTab===detailTab)?.focus();
      return;
    }
    if(d.detailPanel || d.detailPeriod) {
      if(d.detailPanel) detailPanel=d.detailPanel;
      if(d.detailPeriod) detailPeriod=d.detailPeriod;
      renderDetail();
      const selector=d.detailPanel?`[data-detail-panel="${d.detailPanel}"]`:`[data-detail-period="${d.detailPeriod}"]`;
      detail.querySelector(selector)?.focus({preventScroll:true});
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
      alerts:'alerts',profileSource:'profile-source',searchMode:'search-mode',fenceMode:'fence-mode',historyFlow:'history-flow',historyMetric:'history-metric'})) {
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
  setPage(location.hash.slice(1)||'live');
  if(!content.firstElementChild) setPage('live');
  clock();
  setInterval(clock,1000);
})();
