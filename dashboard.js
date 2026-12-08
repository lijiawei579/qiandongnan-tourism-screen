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
    page:'live',county:'all',period:7,end:qdn.batchDate,mapMode:'county',trend:'total',
    historyFlow:'total',historyMetric:'peak',mapRendering:'heat',scenic:'xijiang',searchMode:'search',fenceMode:'total',holiday:'国庆',alerts:'active'
  };
  const scope = () => state.county === 'all' ? '黔东南州 · 全州' : qdn.countyName(state.county);
  const options = qdn.counties.map(county => `<option value="${county.id}">${county.name}</option>`).join('');
  const scopeRecords = () => qdn.scoped(state.county);
  const tone = {teal:'#46e5bc', cyan:'#52dcef', blue:'#559dff', gold:'#f0c56d'};
  const tabs = (field, entries, active, label) => `<div class="segments" role="group" aria-label="${label}">
    ${entries.map(([key, name]) => `<button data-${field}="${key}" aria-pressed="${String(key)===String(active)}">${name}</button>`).join('')}
  </div>`;
  const source = (label, detail) => `<button class="source-link" data-info="${detail}" title="查看数据口径">${label} ⓘ</button>`;
  const panel = (name, body, {tag='',cls='',action=''}={}) => `<section class="p-panel ${cls}">
    <header class="p-panel-head"><h3>${name}</h3>${action || (tag && `<span class="panel-tag">${tag}</span>`)}</header>
    <div class="panel-body">${body}</div></section>`;
  const metric = (label, value, unit, icon, accent, note) => `<div class="headline-card" style="--accent:${accent}"><div class="headline-icon" aria-hidden="true"><span>${icon}</span></div>
    <div class="headline-copy"><p>${label}</p><div class="headline-value">${value}<small>${unit}</small></div><div class="metric-note">${note}</div></div></div>`;
  const metricRow = items => `<section class="headline-metrics" aria-label="核心指标">${items.map(item=>metric(...item)).join('')}</section>`;
  const flowLabels = {total:'总客流',visitor:'访客流'};
  const scenicTrafficSource = '百度 LBS';
  const warningLevels = {
    red:{label:'红色预警',tone:'#fb6770'},
    orange:{label:'橙色预警',tone:'#ffac54'},
    yellow:{label:'黄色预警',tone:'#f5d567'},
    blue:{label:'蓝色预警',tone:'#5ad8f3'}
  };
  const flowLevels = ['#12446f','#135984','#147497','#148a9f','#18b6be'];
  const unavailableColor = '#303b52';
  const ranking = records => [...records].sort((a,b)=>b.base-a.base);
  const scenicHeatMax = Math.max(1,...qdn.scoped('all').map(spot=>spot.base));
  const seriesWindow = `${qdn.lastWindow}–${qdn.snapshotTime}`;
  function periodLabel(start) {
    const [hour,minute]=start.split(':').map(Number);
    const end=hour*60+minute+15;
    const clock=[Math.floor(end/60),end%60].map(value=>String(value).padStart(2,'0')).join(':');
    return `${start}–${clock}`;
  }
  const showNumber = value => value == null ? '—' : format(value);
  const showAverage = value => showNumber(value==null?null:Math.round(value));
  const statStart = () => qdn.day(state.period-1,state.end);
  const statDates = () => `${statStart()} 至 ${state.end}`;
  const rate = spot => qdn.onSite[spot.id] / spot.capacity * 100;
  const capacityLevels = [
    {label:'低于 80%',color:tone.teal},
    {label:'80% 至低于 100%',color:tone.gold},
    {label:'100% 及以上',color:'#fd686b'}
  ];
  const risk = spot => capacityLevels[rate(spot)>=100?2:rate(spot)>=80?1:0].color;
  let map;
  let openSpot;
  let detailTab = 'live';
  let detailPanel = '';
  let detailDate = qdn.historicalEnd;
  let detailPeriod = 7;
  let focusTarget;

  function countyRows() {
    return qdn.counties.map(county=>({...county,...qdn.regionPoint(county.id,state.trend)}));
  }
  const selectedScenic = records => records.find(spot=>spot.id===state.scenic) ?? records[0];
  const searchModes = [['search','搜索'],['navi','导航']];
  const sectionHeading = (id,title,context,actions='') =>
    `<header class="report-heading"><div><h2 id="${id}">${title}</h2><p>${context}</p></div>${actions}</header>`;
  const sectionLinks = entries => `<nav class="section-links" aria-label="页内导航">${entries.map(([id,title])=>
    `<button data-section="${id}">${title} <span aria-hidden="true">↓</span></button>`).join('')}</nav>`;
  const searchModeLabel = () => state.searchMode==='navi'?'导航':'搜索';
  function searchAge(spot) {
    const rows=insightsData.profile('search',spot,state.searchMode,'age_dist');
    const body=spot?
      `<p class="chart-context">${spot.name} · ${searchModeLabel()}人群 · ${seriesWindow}</p>
      ${chart.pie(rows)}<p class="panel-note">按接口示例的 19 岁及以上分组展示</p>`:chart.empty('当前区县暂无示例搜导点位');
    return panel('搜导年龄分布',body,{action:tabs('search-mode',searchModes,state.searchMode,'搜导年龄样本人群'),cls:'hero-age'});
  }
  function realTimeReport(spot,sample,type) {
    const search=type==='search';
    const fields=search?insightsData.travel:insightsData.fence;
    const mode=search?state.searchMode:state.fenceMode;
    const modeLabel=search?searchModeLabel():flowLabels[mode];
    const available=spot&&(search||Boolean(sample.profile));
    const context=spot?`${spot.name} · ${modeLabel}${search?'人群':'样本'} · ${seriesWindow} · 演示`:'当前区县暂无示例景区';
    const heading=sectionHeading(search?'live-search':'live-fence',search?'实时搜导洞察':'围栏到访画像',context,
      tabs(search?'search-mode':'fence-mode',search?searchModes:Object.entries(flowLabels),mode,search?'搜导样本人群':'围栏画像客流类型'));
    const cards=fields.map(([key,name,style],index)=>{
      let rows=available?insightsData.profile(type,spot,mode,key):[];
      if (!search && mode==='total' && sample.profile?.[key]) {
        rows=sample.profile[key].map(([label,value])=>({label,value}));
      } else if (!search && sample.partialProfile && !sample.profile[key]) {
        rows=[];
      }
      return panel(name,displayChart(rows,style,index)+`<p class="panel-note chart-field">${key}</p>`,
        {tag:modeLabel,cls:`report-card chart-${style}`});
    });
    return `<section class="report-section" aria-labelledby="${search?'live-search':'live-fence'}">${heading}
      <div class="report-grid">${cards.join('')}</div></section>`;
  }
  function searchHeat(spot) {
    if (!spot) return panel('实时搜导热度',chart.empty('当前区县暂无示例搜导点位'),{cls:'search-heat-panel'});
    const indexes=[['attention','关注热度',tone.teal],['navi','导航热度',tone.blue]];
    return panel('实时搜导热度',`<div class="interest-kpis">${indexes.map(([key,label,color])=>
      `<div style="--index-color:${color}"><span>${label}</span><b>${format(spot[key])}<small>指数</small></b>
        ${chart.trend(qdn.interestSeries(spot,key),'指数',{width:186,height:79,labels:2,tone:color})}</div>`).join('')}</div>`,
      {action:source('指数口径','search'),cls:'search-heat-panel'});
  }
  function liveView(records, counties) {
    const spot=selectedScenic(records);
    const sample=spot?qdn.scenicMonitor(spot):{};
    const series = qdn.regionSeries(state.county,state.trend);
    const latest = qdn.regionPoint(state.county,state.trend);
    const totalSeries=state.trend==='total'?series:qdn.regionSeries(state.county,'total');
    const top = totalSeries.reduce((best,point)=>point.value!=null && (!best || point.value>best.value)?point:best,null);
    const totals=qdn.regionTotals(state.county);
    const current = counties.filter(county=>county.status==='有效');
    const ranked = [...current].sort((a,b)=>b.value-a.value).map(county=>({...county,label:county.name}));
    const incomplete = series.some(point=>point.value==null);
    const unit = qdn.flowUnit;
    const scopeLabel = state.county==='all'?'全州':qdn.countyName(state.county);
    const asOf=`${qdn.snapshotDate} ${qdn.snapshotTime}`;
    const hourStart=qdn.lastWindow.slice(0,2)+':00';
    const headline=(label,value,icon,color,period)=>
      [label,showNumber(value),value==null?'':unit,icon,color,`${scopeLabel} · ${period} · ${value==null?'暂无数据':'演示'}`];
    const kpis = metricRow([
      headline('年总客流',totals.year,'◈',tone.teal,`${qdn.snapshotDate.slice(0,4)} 年累计至 ${asOf.slice(5)}`),
      headline('今日总客流',totals.day,'▥',tone.cyan,`截至 ${qdn.snapshotTime}`),
      headline('本小时客流',totals.hour,'◎',tone.blue,`${hourStart}–${qdn.snapshotTime}`),
      headline('今日峰值客流',top?.value,'↗',tone.gold,top?`${periodLabel(top.label)} · 15 分钟峰值`:'截至 '+qdn.snapshotTime)
    ]);
    const leaders = panel('县市客流排行',`<div class="rank-scroll" aria-label="县市客流排行">${chart.bars(ranked,{suffix:unit,action:'data-county',actionLabel:'查看县市趋势',selected:state.county,limit:16})}</div>`+
      `<p class="panel-note">${seriesWindow} · ${flowLabels[state.trend]} · ${ranked.length} 个县市</p>`,{action:source('排行口径','county'),cls:'traffic-rank'});
    const briefing = panel('景区运行提示',`<div class="brief-values"><div><b>${records.length}</b><span>示例景区</span></div><div><b>${records.filter(spot=>rate(spot)>=80).length}</b><span>高承载演示</span></div></div>
      <button class="jump-link" data-page="public">查看天气、监控与值班表 <span>↗</span></button>`,{cls:'live-brief'});
    const trend = panel('今日分时客流',tabs('trend',Object.entries(flowLabels),state.trend,'趋势口径')+
      `<div class="trend-meta"><span>${scopeLabel} · ${flowLabels[state.trend]} / ${unit}</span><b>${showNumber(latest.value)}</b></div>`+
      (series.length?chart.trend(series,unit,{height:183,tone:state.trend==='total'?tone.teal:tone.blue,timeLabel:' 起'}):chart.empty('该范围的'+flowLabels[state.trend]+'未接入'))+
      `<p class="panel-note">${latest.status==='延迟'?'最近更新 '+periodLabel(latest.label)+' · 数据延迟':incomplete?'部分时段暂无数据，趋势图断线显示':'每个点表示从标注时间起的 15 分钟客流'}</p>`,{tag:'15 分钟',cls:'live-trend'});
    const stale = counties.filter(county=>county.status==='延迟');
    const unconfigured = counties.filter(county=>county.status==='未接入');
    const arrivals = `<div class="arrival-summary"><span>延迟 <b>${stale.map(county=>county.name+' '+county.label).join('、')||'无'}</b></span>
      <span>未接入 <b>${unconfigured.map(county=>county.name).join('、')||'无'}</b></span></div>`;
    return kpis+`<div class="live-layout analytics-hero"><div class="live-side live-left">${leaders}${arrivals}${briefing}</div>
      ${mapPanel(spot,records)}
      <div class="live-side live-right">${trend}${searchHeat(spot)}${searchAge(spot)}</div></div>
      ${sectionLinks([['live-search','实时搜导洞察'],['live-fence','围栏到访画像']])}
      ${realTimeReport(spot,sample,'search')}${realTimeReport(spot,sample,'fence')}`;
  }

  function mapPanel(spot,records) {
    const showHeat=state.mapRendering==='heat';
    const select = `<label class="scenic-selector"><span>重点景区</span><select id="live-scenic" ${records.length?'':'disabled'} aria-label="选择搜导与画像景区">
      ${records.map(record=>`<option value="${record.id}" ${record.id===spot?.id?'selected':''}>${record.name}</option>`).join('')||'<option>当前区县无景区点位</option>'}</select></label>`;
    const legend=showHeat
      ? (records.length?`<div class="map-legend" aria-label="景区热力色阶"><span>低</span><span class="heat-gradient" aria-hidden="true"></span><span>高</span></div>
        <span>${records.length} 处景区 · ${seriesWindow} · 客流演示</span>`:'<span>当前区县暂无示例景区</span>')
      : `<div class="map-legend" aria-label="县市客流分级"><span>${flowLabels[state.trend]}低</span><span class="map-swatches">${flowLevels.map(color=>`<i style="--swatch:${color}"></i>`).join('')}</span><span>高</span><span><i style="--swatch:${unavailableColor}"></i>未到数</span></div><span>${seriesWindow}</span>`;
    return `<section class="p-panel map-panel">
      <header class="p-panel-head"><h3>全州客流一张图</h3><button data-reset-map>返回全州</button></header>
      <div class="map-toolbar">${tabs('map-mode',[['county','县市客流'],['spot','景区点位']],state.mapMode,'地图图层')}${select}</div>
      <div id="scenic-map" class="terrain-map" aria-label="${scope()}${showHeat?'景区热力图':'县市客流分级地图'}"></div>
      <div class="map-status" role="status">${legend}</div>
      <div class="map-render-controls">
        ${tabs('map-rendering',[['flow','客流分级'],['heat','热力总览']],state.mapRendering,'地图渲染')}
        ${state.mapMode==='spot'?'<span>点击景区点位查看详情</span>':''}
        ${showHeat?source('热力口径','insight'):source('客流口径','county')}
      </div>
    </section>`;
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

  function mountMap(records, counties, view) {
    const wrapper = $('#scenic-map');
    if (!wrapper || !window.L) return;
    map = createTerrainMap(wrapper);
    const features = qdnBoundaries.features;
    const showHeat=state.mapRendering==='heat';
    const max = Math.max(1,...counties.filter(county=>county.status==='有效').map(county=>county.value));
    const byId = new Map(counties.map(county=>[county.id,county]));
    const shapes = L.geoJSON(qdnBoundaries,{
      style(feature) {
        const id = String(feature.properties.adcode);
        const selected = state.county === id;
        const county = byId.get(id);
        const level = Math.min(flowLevels.length-1,Math.floor((county.value??0)/max*flowLevels.length));
        const fillColor = showHeat?'#155977':county.status==='有效'?flowLevels[level]:unavailableColor;
        return {
          color:selected?'#b4fff1':'#90e5ec', weight:selected?2.6:1.35, opacity:selected?1:.84,
          fillColor, fillOpacity:1
        };
      },
      onEachFeature(feature, layer) {
        const id = String(feature.properties.adcode);
        const county = byId.get(id);
        const text = county.status==='有效'?format(county.value)+' '+qdn.flowUnit:county.status;
        layer.bindTooltip(`${feature.properties.name} · ${text}`,{className:'county-tooltip',sticky:true});
        layer.on('click',()=>setCounty(id));
      }
    }).addTo(map);
    function fit() {
      const selected = shapes.getLayers().find(layer=>String(layer.feature.properties.adcode)===state.county);
      const side=state.mapMode==='spot'?Math.min(59,wrapper.clientWidth*.13):20;
      map.fitBounds(selected?.getBounds() ?? shapes.getBounds(),{
        paddingTopLeft:[side,22],paddingBottomRight:[side,44],animate:false,maxZoom:selected?11:9.4
      });
    }
    map.on('resize',fit);
    if (view) map.setView(view.center,view.zoom,{animate:false});
    else fit();
    if (state.mapMode === 'county') {
      features.forEach(({properties:county}) => {
        const [lng,lat] = county.center;
        const item = byId.get(String(county.adcode));
        const marker = L.marker([lat,lng],{title:county.name,autoPanOnFocus:false,
          icon:L.divIcon({className:`county-name${item.id===state.county?' selected':''}`,iconSize:[72,32],iconAnchor:[36,16],
            html:`<b>${county.name}</b><small>${item.status==='有效'?format(item.value):item.status}</small>`})}).addTo(map);
        marker.getElement().setAttribute('aria-label',county.name+'，查看县市客流');
        marker.on('click',()=>setCounty(item.id));
      });
    } else {
      records.forEach(spot => {
        const r = Math.round(13 + Math.sqrt(spot.base)*.19);
        const [lng,lat] = spot.coord;
        const color = spot.base >= 2800 ? '#efd482' : spot.base >= 1200 ? '#62e7bd' : '#52b6ec';
        L.circleMarker([lat,lng],{radius:r,stroke:false,fillColor:color,fillOpacity:.12,interactive:false}).addTo(map);
        const marker = L.marker([lat,lng],{icon:L.divIcon({className:`spot-marker ${spot.side}`,iconSize:[14,14],iconAnchor:[7,7],
          html:`<i style="--dot:${color}"></i><span><b>${spot.name}</b><em>${format(spot.base)}</em></span>`}),
          title:spot.name+' · 查看景区详情',autoPanOnFocus:false}).addTo(map);
        marker.getElement().setAttribute('aria-label',spot.name+'，查看景区详情');
        marker.on('click',()=>openDetail(spot,marker.getElement()));
      });
    }
    if (showHeat) {
      const heatFeatures=features.filter(({properties})=>state.county==='all'||String(properties.adcode)===state.county);
      const points=records.filter(record=>record.base>0).map(({coord:[lng,lat],base})=>({lat,lng,value:base}));
      mountHeatOverlay(map,points,heatFeatures);
    }
  }
  function mountHeatOverlay(baseMap,points,features) {
    if (!points.length) return;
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
    colors.addColorStop(0,'#13d66b00');
    colors.addColorStop(.16,'#26d76a56');
    colors.addColorStop(.37,'#a4e739ad');
    colors.addColorStop(.58,'#f4e935db');
    colors.addColorStop(.78,'#ffac2be8');
    colors.addColorStop(1,'#ff3824f5');
    paletteContext.fillStyle=colors;
    paletteContext.fillRect(0,0,256,1);
    const palette=paletteContext.getImageData(0,0,256,1).data;
    const polygons=features.flatMap(({geometry})=>
      geometry.type==='MultiPolygon'?geometry.coordinates:[geometry.coordinates]);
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
      const overviewRadius=Math.max(62,Math.min(size.x,size.y)*.24);
      field.width=Math.ceil(size.x*fieldScale);
      field.height=Math.ceil(size.y*fieldScale);
      fieldContext.scale(fieldScale,fieldScale);
      fieldContext.globalCompositeOperation='lighten';
      for (const point of points) {
        const {x,y}=baseMap.latLngToContainerPoint([point.lat,point.lng]);
        const strength=Math.min(1,point.value/scenicHeatMax);
        const radius=overviewRadius*(.9+strength*.23);
        if (x+radius<0 || x-radius>size.x || y+radius<0 || y-radius>size.y) continue;
        const intensity=Math.round(255*Math.sqrt(strength));
        const shoulder=Math.round(intensity*.78);
        const spread=fieldContext.createRadialGradient(x,y,0,x,y,radius);
        spread.addColorStop(0,`rgb(${intensity} ${intensity} ${intensity})`);
        spread.addColorStop(.35,`rgb(${shoulder} ${shoulder} ${shoulder})`);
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
      const mask=new Path2D();
      for (const rings of polygons) {
        for (const ring of rings) {
          ring.forEach(([lng,lat],index)=>{
            const {x,y}=baseMap.latLngToContainerPoint([lat,lng]);
            if (index===0) mask.moveTo(x,y);
            else mask.lineTo(x,y);
          });
          mask.closePath();
        }
      }
      context.clip(mask,'evenodd');
      context.fillStyle='#1ad87536';
      context.fillRect(0,0,size.x,size.y);
      context.drawImage(field,0,0,size.x,size.y);
    }
    const redraw=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(draw);};
    baseMap.on('move zoom resize',redraw);
    baseMap.once('unload',()=>{cancelAnimationFrame(frame);baseMap.off('move zoom resize',redraw);});
    draw();
  }

  const groups = {
    overview: ['客流与来源',[]],
    profile: ['客群画像',[['性别分布','sex','性别'],['年龄分布','age','年龄'],['人生阶段','stage_of_life','阶段'],['婚育状态','marital_status','婚育'],['职业分布','yt_occupation','职业'],['学历分布','education','学历']]],
    interest: ['出行与偏好',[['节假日出行交通','holiday_trip_r3m','交通'],['长途出行交通','crosscity_trip_tool','跨城'],['旅游偏好','travel_type','旅游'],['消费水平','consumption_level_new','消费'],['餐饮场所偏好','poi_m_food','餐饮'],['购物场所偏好','poi_m_shop','购物'],['风景名胜类型偏好','poi_m_scenic','景点'],['住宿场所偏好','poi_m_hotel','住宿']]]
  };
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
    if (!batch) return '当前范围及周期暂无此标签的数据';
    const covered = batch.start===batch.end?batch.end:`${batch.start} 至 ${batch.end}`;
    return `${batch.start===batch.end?'单日快照':'实际覆盖'} ${covered} · 批次 ${batch.batch} · ${batch.sample}`;
  }
  function distributionChart(batch, field, center, index) {
    if (!batch) return chart.empty('该标签暂无可用批次');
    const rows = batch.rows;
    const compact = ['sex','stage_of_life','marital_status','crosscity_trip_tool','travel_type','poi_m_scenic','poi_m_hotel'].includes(field);
    const ordered = ['age','consumption_level_new'].includes(field)?rows:[...rows].sort((left,right)=>
      Number(left.label.startsWith('其他')) - Number(right.label.startsWith('其他')) || right.value-left.value);
    return compact?chart.donut(ordered,center,'样本占比'):chart.bars(ordered,{tone:chart.colors[index%chart.colors.length]});
  }
  function historyCoverage(record) {
    if (!record.count) return '所选范围及周期暂无历史客流';
    const first=record.observed[0].date;
    const last=record.observed.at(-1).date;
    return `实际覆盖 ${first===last?first:first+' 至 '+last} · 有效时段 ${format(record.count)} / ${format(record.expected)}`;
  }
  function historyPoints(record,metric) {
    return record.days.map(day=>({label:day.date,value:metric==='peak'?day.peak?.value??null:day.average==null?null:Math.round(day.average)}));
  }
  function windowSummaries(record) {
    const rows = [...record.observed].reverse().slice(0,6);
    if (!rows.length) return chart.empty('暂无有效时段');
    return `<table class="duty-table history-table"><thead><tr><th>日期</th><th>峰值 / 时间</th><th>均值</th><th>已更新时段</th></tr></thead>
      <tbody>${rows.map(day=>`<tr><td>${day.date.slice(5)}</td><td>${format(day.peak.value)} <small>${day.peak.label}</small></td>
      <td>${showAverage(day.average)}</td><td class="${day.count<96?'history-incomplete':''}">${day.count}/96</td></tr>`).join('')}</tbody></table>`;
  }
  function statsView() {
    const sections=insightsData.batchGroups.map(([id,title,fields])=>{
      const cards=fields.map(([field,name,style],index)=>{
        const key=field==='asset_level'?(state.county==='all'?'property_level_custom':'property_level_new'):field;
        const batch=qdn.distribution(key,state.county,statStart(),state.end);
        return panel(name,displayChart(batch?.rows??[],style,index)+
          `<p class="panel-note chart-field">${key} · ${batchCoverage(batch)}</p>`,{tag:'先机 T+2 · 演示',cls:`report-card chart-${style}`});
      });
      return `<section class="report-section" aria-labelledby="stats-${id}">${sectionHeading('stats-'+id,title,`${scope()} · 所选周期 ${statDates()}`)}
        <div class="report-grid report-grid-stats">${cards.join('')}</div></section>`;
    });
    const record = qdn.windowHistory(state.county,state.historyFlow,state.period,state.end);
    const peakDay = record?.peakDay;
    const unit = qdn.flowUnit;
    const kpis = record?.count ? metricRow([
      ['统计期内客流峰值',format(peakDay.peak.value),unit,'↗',tone.teal,`${peakDay.date} ${peakDay.peak.label} 起${record.count<record.expected?' · 已观测':''}`],
      ['有效时段均值',showAverage(record.average),unit,'▤',tone.cyan,'按已更新的 15 分钟时段计算'],
      ['有效时段数',format(record.count),`/ ${format(record.expected)}`,'◈',tone.gold,'每 15 分钟更新一次'],
      ['全天完整日期',record.completeDays,`/ ${state.period} 天`,'◇',tone.blue,'全天 96 个 15 分钟时段']
    ]) : '';
    const historyPanels = panel('历史客流趋势',
      `<div class="history-chart-tools">${tabs('history-flow',Object.entries(flowLabels),state.historyFlow,'历史客流类型')}
      ${tabs('history-metric',[['peak','日内峰值'],['average','时段均值']],state.historyMetric,'历史趋势指标')}</div>`+
      (record.count?chart.trend(historyPoints(record,state.historyMetric),unit,{width:670,height:164,labels:7}):chart.empty('暂无可用历史曲线'))+
      `<p class="panel-note">${historyCoverage(record)}${record.count && record.count<record.expected?' · 有缺口':''}</p>`,{tag:'15 分钟历史数据 · 演示',cls:'batch-trend'})+
      panel('每日客流明细',windowSummaries(record),{action:source('上期对比','compare'),cls:'batch-rank'});
    return `<section class="report-section" aria-labelledby="stats-history">
      ${sectionHeading('stats-history','历史客流',`${scope()} · ${statDates()} · 15 分钟历史数据演示`,source('历史客流口径','batch'))}
      ${kpis}<div class="stats-layout stats-overview history-panels">${historyPanels}</div></section>`+sections.join('');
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
    return `<div class="camera-tile"><button class="camera-button" data-camera="${key}" aria-label="${camera.name} · ${camera.label}">
      <span class="camera-view camera-${camera.state}"><span class="camera-id">CAM ${String(index+1).padStart(2,'0')}</span><i class="camera-cross"></i><span class="camera-pending">${camera.label}</span></span></button>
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
      {action:`<button data-weather-impact title="${activeCount} 条生效预警">影响景区 ↗</button>`,cls:'public-weather'});
    const shiftDates = qdn.holidays[state.holiday];
    const duty = panel('节假日值班表',`<label class="select-line">节假日 <select id="holiday">
      ${Object.keys(qdn.holidays).map(name=>`<option ${name===state.holiday?'selected':''}>${name}</option>`).join('')}</select></label>
      ${shiftDates.length?`<table class="duty-table"><thead><tr><th>日期</th><th>班次</th><th>安排</th></tr></thead><tbody>${shiftDates.map((date,i)=>
      `<tr><td>${date.slice(5)}</td><td>${i===1?'夜班':'白班'}</td><td>${i===1?'应急联络岗':'文旅值守岗'}</td></tr>`).join('')}</tbody></table>
      <button class="jump-link" data-info="duty">查看州级示例班表 <span>↗</span></button>`:chart.empty('暂无已发布班表')}`,{tag:'州级 · 示例',cls:'public-duty'});
    const cameras = records.map(spot=>cameraTile(spot,0));
    const monitors = panel('重点景区监控',`<div class="camera-grid">${cameras.join('')||chart.empty('当前范围暂无示例监控点')}</div>`,{tag:'通道状态演示',cls:'monitors'});
    const crowd = panel('景区客流',`<div class="crowd-heading"><span>景区 / 预测峰值</span><span>时段客流</span><span>承载率</span></div><div class="crowd-list">${ranking(records).map(spot=>{
      const peak=qdn.forecastPeak(spot);
      return `<button data-spot="${spot.id}" class="crowd-row" style="--warn-tone:${risk(spot)};--fill:${Math.min(rate(spot),100)}%">
        <span>${spot.name}<small>${qdn.countyName(spot.county)}${peak?` · ${peak.label} / ${format(peak.value)} 人`:''}</small></span><b>${format(spot.base)}</b><strong>${chart.percent(rate(spot))}</strong><i></i>
      </button>`;
      }).join('')||chart.empty()}</div><p class="panel-note">数据来源 · ${scenicTrafficSource} · 演示 · ${seriesWindow}。预测峰值、时段客流与在园承载分别统计。</p>`,
      {action:source('查看口径','capacity'),cls:'crowd-panel'});
    const indicators = `<div class="public-map-metrics" aria-label="景区运行指标">
      ${[['生效天气预警',activeCount,'条'],['客流监测景区',records.length,'处'],['承载率达 80%',records.filter(spot=>rate(spot)>=80).length,'处']].map(([label,value,unit])=>
      `<div><span>${label}</span><b>${value}<small>${unit}</small></b></div>`).join('')}</div>`;
    const legend = capacityLevels.map(({color,label})=>`<span><i style="--capacity-tone:${color}"></i>${label}</span>`).join('');
    const publicMap = `<section class="p-panel map-panel public-map-panel">
      <header class="p-panel-head"><h3>景区承载率地图</h3><button data-reset-map>返回全州</button></header>
      <div class="public-map-context"><span>${scope()}</span><span>${scenicTrafficSource} · ${qdn.snapshotTime} 演示快照</span></div>
      <div id="public-scenic-map" class="terrain-map" aria-label="黔东南州景区点位与承载率地图"></div>
      ${records.length?'':`<p class="map-empty-note">当前区县暂无示例景区点位</p>`}
      <div class="capacity-legend" aria-label="演示承载率图例"><strong>承载率</strong>${legend}${source('口径','capacity')}</div>
    </section>`;
    return `<div class="public-layout">
      <div class="public-side public-left">${weather}${crowd}</div>
      <div class="public-center">${indicators}${publicMap}</div>
      <div class="public-side public-right">${duty}${monitors}</div></div>`;
  }

  function mountPublicMap(records) {
    const wrapper=$('#public-scenic-map');
    if (!wrapper || !window.L) return;
    const publicMap=createTerrainMap(wrapper);
    map=publicMap;
    const boundaries=L.geoJSON(qdnBoundaries,{
      style(feature) {
        const selected=String(feature.properties.adcode)===state.county;
        return {color:selected?'#b4fff1':'#90e5ec',weight:selected?2.4:1.4,opacity:selected?1:.84,
          fillColor:selected?'#1b708f':'#155977',fillOpacity:1};
      },
      interactive:false
    }).addTo(publicMap);
    for (const county of qdn.counties) {
      if (state.county!=='all' && state.county!==county.id) continue;
      const [lng,lat]=county.center;
      L.marker([lat,lng],{interactive:false,keyboard:false,zIndexOffset:-200,icon:L.divIcon({
        className:'public-county-label',iconSize:[64,16],iconAnchor:[32,8],html:county.name
      })}).addTo(publicMap);
    }
    function fit() {
      const selected=boundaries.getLayers().find(layer=>String(layer.feature.properties.adcode)===state.county);
      const bounds=selected?.getBounds()??boundaries.getBounds();
      for (const spot of records) bounds.extend([spot.coord[1],spot.coord[0]]);
      const side=Math.min(58,publicMap.getSize().x*.12);
      publicMap.fitBounds(bounds,{paddingTopLeft:[side,26],paddingBottomRight:[side,46],animate:false,maxZoom:selected?10.6:9.4});
    }
    fit();
    publicMap.on('resize',fit);
    for (const spot of records) {
      const value=rate(spot);
      const percentage=chart.percent(value);
      const color=risk(spot);
      const [lng,lat]=spot.coord;
      const html=`<button type="button" class="capacity-pin" aria-label="${spot.name}，承载率 ${percentage}，查看景区详情"
        style="--capacity-tone:${color};--capacity-fill:${Math.min(value,100)}%">
        <span class="capacity-point" aria-hidden="true"></span><span class="capacity-callout">
        <span class="capacity-summary"><i class="capacity-bar" aria-hidden="true"></i><strong>${spot.name}</strong></span>
        <span class="capacity-detail" aria-hidden="true"><span>承载率 <b>${percentage}</b></span>
        <span>在园人数 <b>${format(qdn.onSite[spot.id])} 人</b></span></span>
        </span></button>`;
      const marker=L.marker([lat,lng],{
        keyboard:false,icon:L.divIcon({className:`capacity-marker ${spot.side}`,iconSize:[20,28],iconAnchor:[10,14],html})
      }).addTo(publicMap);
      const button=marker.getElement().querySelector('button');
      L.DomEvent.disableClickPropagation(button);
      button.addEventListener('click',()=>openDetail(spot,button));
    }
  }

  function controls() {
    const freshness = state.page==='stats'
      ? `<span class="cadence batch">T+2</span><span>统计周期</span><span class="stat-range">${statDates()}</span>`
      : `<span class="cadence">${state.page==='live'?'15 分钟':'公共数据'}</span><span>演示快照</span><time datetime="${qdn.snapshotDate}T${qdn.lastWindow}:00+08:00">${qdn.snapshotDate} ${state.page==='live'?seriesWindow:qdn.snapshotTime}</time>`;
    $('#view-controls').innerHTML = `<label>区县 <select id="county"><option value="all">黔东南州 · 全州</option>${options}</select></label>
    ${state.page==='stats'?tabs('period',[[7,'近 7 天'],[30,'近 30 天'],[90,'近 90 天']],state.period,'汇总天数')+
      `<label class="date-control">截至 <input id="stats-date" type="date" min="2026-09-01" max="${qdn.historicalEnd}" value="${state.end}"></label>`:''}
    <div class="freshness">${freshness}</div>`;
    $('#county').value = state.county;
    reportIndex.hidden = state.page !== 'stats';
    if (!reportIndex.hidden && !reportIndex.firstElementChild) {
      reportIndex.innerHTML = sectionLinks([['stats-history','历史客流'],...insightsData.batchGroups.map(([id,title])=>['stats-'+id,title])])+
        source('先机标签目录（130 项）','catalogue');
    }
  }

  function render(liveMapView) {
    if (map) {map.remove();map=undefined;}
    document.querySelectorAll('.primary-nav button').forEach(button=>{
      if(button.dataset.page===state.page) button.setAttribute('aria-current','page');
      else button.removeAttribute('aria-current');
    });
    content.dataset.page = state.page;
    controls();
    const records = scopeRecords();
    const counties = state.page==='live'?countyRows():[];
    content.innerHTML = state.page==='live'?liveView(records,counties):state.page==='stats'?statsView():publicView(records);
    $('#source-caption').innerHTML = state.page==='live'
      ? '高德实时搜导、行政区客流及围栏洞察 · 演示快照　'+source('指标口径','amap')
      : state.page==='stats'?'高德历史客流与先机 T+2 · 演示　'+source('指标口径','batch')
      : '天气、视频与值守对接演示　'+source('数据来源','public');
    if (state.page==='live') mountMap(records,counties,liveMapView);
    if (state.page==='public') mountPublicMap(records);
  }

  function setCounty(id) {
    state.county = id;
    render();
  }
  function setPage(page) {
    if (!['live','stats','public'].includes(page)) return;
    state.page=page;
    history.replaceState(null,'','#'+page);
    render();
    window.scrollTo(0,0);
  }

  const detailTabs = [['live','今日实况'],['stats','统计分析'],['monitor','景区监测'],['info','基础信息']];
  const detailSection = (title, body) => `<section class="sd-section"><h3>${title}</h3>${body}</section>`;
  function openDetail(spot, trigger) {
    focusTarget = trigger;
    openSpot=spot;
    detailTab=state.page==='stats'?'stats':'live';
    detailPanel='';
    detailDate=state.page==='stats'?state.end:qdn.historicalEnd;
    detailPeriod=state.page==='stats'?state.period:7;
    renderDetail();
    if(!detail.open) detail.showModal();
  }
  function detailBody(spot) {
    if (detailTab==='monitor') return detailSection('重点景区监控',`<div class="sd-monitors">${spot.cameras.map((name,index)=>cameraTile(spot,index,true)).join('')}</div>`);
    if (detailTab==='info') {
      const [lng,lat] = spot.coord;
      const rows = [['景区名称',spot.name],['所属区县',qdn.countyName(spot.county)],['地图点位',`${lng.toFixed(3)}°E，${lat.toFixed(3)}°N · 示意`],['运营信息','待接入景区资源台账'],['高德任务','areaId、voi 待配置']];
      return detailSection('景区基础信息',`<dl class="sd-information">${rows.map(([key,value])=>`<div><dt>${key}</dt><dd>${value}</dd></div>`).join('')}</dl>`);
    }
    if (detailTab==='stats') {
      const choices = tabs('detail-panel',[['history','客流历史'],['profile','完整游客画像'],['interest','兴趣偏好']],detailPanel||'history','景区统计分析');
      const start = qdn.day(detailPeriod-1,detailDate);
      const context = `<div class="detail-stats-tools">${choices}<span>所选周期 ${start} 至 ${detailDate}</span></div>`;
      if (detailPanel==='profile' || detailPanel==='interest') {
        const fields = detailPanel==='profile'?[...groups.profile[1],['常驻省份','pmnt_province_list','省份']]:groups.interest[1];
        return context+`<div class="detail-charts">${fields.map(([title,field,center],index)=>{
          const batch=qdn.distribution(field,spot.id,start,detailDate);
          return detailSection(title,distributionChart(batch,field,center,index)+`<p class="panel-note">${batchCoverage(batch)}</p>`);
        }).join('')}</div>`;
      }
      const record=qdn.windowHistory(spot.id,'total',detailPeriod,detailDate);
      if (!record.count) return context+chart.empty('该景区在所选周期暂无历史客流');
      return context+`<div class="sd-bottom-grid">
        ${detailSection('景区每日客流峰值',chart.trend(historyPoints(record,'peak'),qdn.flowUnit,{width:555,height:195,labels:5})+
          `<p>${historyCoverage(record)}</p>`)}
        ${detailSection('每日客流明细',windowSummaries(record))}
      </div>`;
    }
    const forecast = qdn.forecasts[spot.id];
    const peak = qdn.forecastPeak(spot);
    const observed = qdn.scenicSeries(spot);
    const predicted = forecast?.points.map(([label,value])=>({label,value,forecast:true}))??[];
    return `<div class="sd-top scenic-live">
      <section class="sd-traffic"><div class="sd-main-kpi"><div><span>景区时段客流<small>${seriesWindow}</small></span><b>${format(spot.base)}<em>人</em></b></div></div>
        <div class="sd-daily-kpis"><div><span>在园人数</span><b>${format(qdn.onSite[spot.id])}<em>人</em></b></div>
        <div><span>预测客流峰值<small>${peak?peak.label+' 起':'暂无预测'}</small></span><b>${showNumber(peak?.value)}<em>${peak?'人':''}</em></b></div></div>
        <div class="sd-capacity"><div><span>瞬时承载量</span><b>${format(spot.capacity)}<em>人</em></b></div>
        <div><span>瞬时承载率</span><b style="color:${risk(spot)}">${chart.percent(rate(spot))}<em>演示</em></b></div></div>
      </section><section class="sd-trend"><h3>景区分时客流<span>人</span></h3>
        ${chart.trend([...observed,...predicted],'人',{width:510,height:197,timeLabel:' 起',labels:6})}
        <div class="sd-chart-key"><i></i>已更新客流${forecast?`<i class="forecast-key"></i>预测客流 <span>${forecast.issued} 发布</span>`:''}</div>
      </section><section class="sd-image">
        <div class="scenic-heat-metrics"><div><span>关注热度</span><b>${format(spot.attention)}</b><small>指数 · 演示</small></div>
        <div><span>导航热度</span><b>${format(spot.navi)}</b><small>指数 · 演示</small></div></div>
        <button class="jump-link" data-detail-tab="monitor">查看监控点位 <span>↗</span></button>
        <button class="jump-link" data-spot-map="${spot.id}">在大屏地图查看 <span>↗</span></button>
      </section></div>`;
  }
  function renderDetail() {
    const spot = openSpot;
    detail.dataset.activeTab=detailTab;
    detail.innerHTML = `<header class="sd-header"><div><small>景区运行详情</small><h2 id="scenic-heading">${spot.name}</h2></div><button data-close="scenic" aria-label="关闭景区详情">×</button></header>
    <div class="sd-context"><span>黔东南州 / ${qdn.countyName(spot.county)}</span><span class="scenic-source">数据来源 · ${scenicTrafficSource}</span>${detailTab==='stats'?
      `<div class="detail-date-controls"><label>截至 <input data-detail-date type="date" min="2026-09-01" max="${qdn.historicalEnd}" value="${detailDate}"></label>
      ${tabs('detail-period',[[1,'单日'],[7,'近 7 天'],[30,'近 30 天'],[90,'近 90 天']],detailPeriod,'景区统计周期')}</div>`:
      `<span class="sd-available">${qdn.snapshotDate} ${seriesWindow} · 景区监测样例</span>`}<span class="sd-demo">演示数据</span></div>
    <nav class="sd-tabs" aria-label="景区详情栏目">${detailTabs.map(([key,name])=>`<button data-detail-tab="${key}" aria-pressed="${key===detailTab}">${name}</button>`).join('')}</nav>
    <div class="sd-body">${detailBody(spot)}</div>
    <footer class="sd-footer"><span>${detailTab==='stats'&&['profile','interest'].includes(detailPanel)?'当前图表 · 高德先机 T+2 演示':detailTab==='live'?'客流与预测 · 百度 LBS 演示　|　关注与导航指数 · 高德演示':detailTab==='stats'?'景区客流历史 · 百度 LBS 演示':detailTab==='monitor'?'景区监控样例':'景区资源台账样例'}</span><span>${spot.name}</span></footer>`;
  }

  function showInfo(title, body) {
    info.innerHTML = `<div class="info-head"><h2 id="info-heading">${title}</h2><button data-close="info" aria-label="关闭">×</button></div><div class="info-body">${body}</div>`;
    if(!info.open) info.showModal();
  }
  const notes = {
    search:['高德实时搜导口径',
      '<dl><dt>热度指数</dt><dd><code>/rest/rt/voi/index</code> 按 <code>voi</code> 和统计时段分别查询关注、导航指数。</dd><dt>搜导洞察</dt><dd><code>/rest/rt/voi/profile</code> 的入参表按 <code>search</code>、<code>navi</code> 分人群，文档调用示例另用了 <code>attention</code>，联调以正式口径为准。</dd><dt>年龄</dt><dd>演示按文档示例的年龄组展示。实际年龄分组、分母和缺失项按接口结果。</dd></dl>'],
    county:['县市客流排行口径',
      '<p>高德 <code>/rest/rt/fence/flow</code> 每个开通的县市围栏提供指定时段的客流值。大屏对同一个 <code>ds</code>、<code>flowType</code>、粒度和单位的有效值排序。有效 0 纳入排行。延迟、缺数和未接入单独标记。全州采用独立州级任务。</p>'],
    insight:['景区热力总览口径',
      '<p>热力使用百度 LBS 景区时段客流演示值，在当前区县范围内按景区坐标绘制连续热区。总览使用全州样例的统一色阶，扩散范围和绿色底色用于示意。</p>'],
    amap:['高德实时数据口径',
      '<dl><dt>总客流与访客流</dt><dd>高德 API 2.0 将两种查询分别命名为 <code>total_flow</code>（总客流）及 <code>visit_flow</code>（访客流）。文档仅列类型，访客识别条件、是否去重及正式单位需与高德确认。</dd><dt>数值怎么取</dt><dd>正式接入时，在 <code>/rest/rt/fence/flow</code> 用同一 <code>areaId</code>、<code>ds</code> 和 <code>timeType=15m</code> 分别查询两种类型，各取自己的 <code>data.index_data.query[0].index</code>。页面当前为分别设置的演示值。</dd><dt>全州与县市</dt><dd>全州值来自独立州级任务。县市对比仅纳入同一时段、同一客流类型的有效结果。首页年、日及本小时客流采用独立演示值，正式接入需获取相应统计区间的汇总结果。今日峰值取当天已取得的 15 分钟总客流最大值。</dd><dt>景区围栏画像</dt><dd>通过 <code>/rest/rt/fence/profile</code> 按已开通的围栏、客流类型和统计时段查询。</dd></dl>'],
    batch:['统计汇总口径',
      '<dl><dt>历史客流</dt><dd>日内峰值取该日有效时段最大值。时段均值按已更新的时段数计算，返回 0 的时段也参与，缺失时段留空。全天共 96 个 15 分钟时段。日累计到访与周期独立游客需独立数据。</dd><dt>先机 T+2</dt><dd>周期筛选后按交付结果标注实际覆盖、批次和样本。有单日快照时显示快照日期。常驻地与活跃地分别展示。消费与出行图表展示标签分布。<code>UV</code> 为人口指数。</dd></dl>'],
    public:['公共数据来源',
      '<dl><dt>天气预警</dt><dd>对接气象预警，展示关联区县和景区、发布时间及有效期。当前为演练案例。</dd><dt>重点景区监控</dt><dd>对接景区视频平台。频道位置为示意，视频待接入。</dd><dt>节假日值班表</dt><dd>州级值守安排以文旅主管部门班表为准。原型使用岗位示例。</dd><dt>景区客流</dt><dd>数据来源为百度 LBS，原型使用演示值。瞬时承载率采用景区在园人数 ÷ 瞬时承载量。</dd></dl>'],
    capacity:['客流与瞬时承载口径',
      '<p>景区客流来源为百度 LBS，原型的景区时段客流、预测和在园人数使用对应的演示值。瞬时承载率 = 景区在园人数 ÷ 景区核定瞬时承载量。80% 为演示高亮阈值，正式阈值由景区主管部门配置。</p>']
  };
  function showComparison() {
    const previousEnd=qdn.day(state.period,state.end);
    const current=qdn.windowHistory(state.county,state.historyFlow,state.period,state.end);
    const previous=qdn.windowHistory(state.county,state.historyFlow,state.period,previousEnd);
    const metric=state.historyMetric==='peak'?'统计期内客流峰值':'有效时段均值';
    const measure=entry=>state.historyMetric==='peak'?entry.peakDay?.peak.value:entry.average;
    const currentValue=measure(current);
    const previousValue=measure(previous);
    const comparable=current.count===current.expected && previous.count===previous.expected && previousValue>0;
    const delta=comparable?`变幅 ${chart.percent((currentValue-previousValue)/previousValue*100)}`:'两期需均完整覆盖且上期基准大于 0，方可计算变幅。';
    showInfo('同口径上期对比',`<p>${scope()} · ${flowLabels[state.historyFlow]} · ${metric}</p>
      <dl><dt>本期 ${statDates()}</dt><dd>${showAverage(currentValue)} ${qdn.flowUnit} · ${historyCoverage(current)}</dd>
      <dt>上期 ${qdn.day(state.period-1,previousEnd)} 至 ${previousEnd}</dt><dd>${showAverage(previousValue)} ${qdn.flowUnit} · ${historyCoverage(previous)}</dd>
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
    if(d.county) {
      const rankPosition = $('.rank-scroll').scrollTop;
      setCounty(d.county);
      $('.rank-scroll').scrollTop=rankPosition;
      document.querySelector(`[data-county="${d.county}"]`)?.focus({preventScroll:true});
      return;
    }
    if(d.spot) return openDetail(qdn.lookup(d.spot),el);
    if(d.detailTab) {
      detailTab=d.detailTab;
      renderDetail();
      [...detail.querySelectorAll('[data-detail-tab]')].find(button=>button.dataset.detailTab===detailTab)?.focus();
      return;
    }
    if(d.detailPanel || d.detailPeriod) {
      if(d.detailPanel) detailPanel=d.detailPanel;
      if(d.detailPeriod) detailPeriod=Number(d.detailPeriod);
      renderDetail();
      const selector=d.detailPanel?`[data-detail-panel="${d.detailPanel}"]`:`[data-detail-period="${d.detailPeriod}"]`;
      detail.querySelector(selector)?.focus({preventScroll:true});
      return;
    }
    if(d.spotMap) {
      detail.close();
      if (weatherImpact.open) weatherImpact.close();
      state.county=qdn.lookup(d.spotMap).county;state.mapMode='spot';return setPage('live');
    }
    if(d.camera || d.cameraFull) return showCamera(d.camera||d.cameraFull,Boolean(d.cameraFull));
    if(d.alert) {
      const item=qdn.alerts.find(alert=>alert.id===d.alert);
      return showWeatherImpact(item.level,item.id);
    }
    if('weatherImpact' in d || d.warningLevel) return showWeatherImpact(d.warningLevel);
    if(d.info) {
      if(d.info==='duty') return showDuty();
      if(d.info==='compare') return showComparison();
      if(d.info==='catalogue') return showCatalogue();
      return showInfo(...notes[d.info]);
    }
    if('resetMap' in d) return setCounty('all');
    for(const [key,attribute] of Object.entries({period:'period',mapMode:'map-mode',mapRendering:'map-rendering',trend:'trend',
      alerts:'alerts',searchMode:'search-mode',fenceMode:'fence-mode',historyFlow:'history-flow',historyMetric:'history-metric'})) {
      if(d[key]) {
        const repeated=Array.from(document.querySelectorAll(`[data-${attribute}="${d[key]}"]`));
        const groupIndex=repeated.indexOf(el);
        const scroll=window.scrollY;
        const view=key==='mapRendering' && map ? {center:map.getCenter(),zoom:map.getZoom()} : undefined;
        state[key]=key==='period'?Number(d[key]):d[key];
        render(view);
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
    if(el.id==='catalogue-category') {
      info.querySelectorAll('[data-tag-category]').forEach(row=>{row.hidden=Boolean(el.value) && row.dataset.tagCategory!==el.value;});
      return;
    }
    if(el.id==='live-scenic') {
      state.scenic=el.value;
      render();
      $('#live-scenic')?.focus({preventScroll:true});
    }
    if(el.id==='holiday') {state.holiday=el.value;render();}
    if(el.id==='stats-date') {
      if (el.value && el.validity.valid) state.end=el.value;
      render();
    }
    if(el.hasAttribute('data-detail-date')) {
      if (el.value && el.validity.valid) detailDate=el.value;
      renderDetail();
    }
  }
  function clock() {
    const now = new Date();
    $('#clock').dateTime = now.toISOString();
    $('#clock').textContent = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(now);
  }
  detail.addEventListener('close',()=>focusTarget?.focus({preventScroll:true}));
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
