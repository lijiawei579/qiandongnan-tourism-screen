'use strict';

const chart = (() => {
  const number = new Intl.NumberFormat('zh-CN');
  const pct = new Intl.NumberFormat('zh-CN', {maximumFractionDigits:1});
  const format = value => number.format(value);
  const percent = value => pct.format(value) + '%';
  const colors = ['#46e5bc','#559dff','#edc575','#a990ec','#69d9ec','#eca17f','#5280b3'];
  const empty = message => '<div class="empty-data">'+ (message || '当前范围暂无演示数据') +'</div>';
  let nextId = 0;

  // compare：与 points 等长的上年同期序列，画为虚线；bare：迷你走势，不画坐标与刻度
  function trend(points, unit, {width=380, height=180, tone=colors[0], labels=5, tickSteps=4, timeLabel='', stretch=false, compare=null, bare=false} = {}) {
    const usable = points.filter(point=>point.value!=null);
    if (!usable.length) return empty();
    const startX = bare?2:42;
    const endX = width - (bare?2:16);
    const firstY = bare?6:20;
    const lastY = height - (bare?6:29);
    const peak = Math.max(...usable.map(point => point.value), ...(compare??[]).map(point => point.value??0));
    const scale = Math.pow(10, Math.floor(Math.log10(Math.max(peak, 1))));
    const roof = Math.ceil(peak / (scale / 2)) * (scale / 2) || 1;
    const x = index => startX + index * (endX-startX)/Math.max(1,points.length-1);
    const y = value => lastY - value/roof*(lastY-firstY);
    const shortNumber = value => value >= 10000 ? pct.format(value/10000)+'万' : pct.format(value);
    const coords = points.map((point,index) => point.value==null?null:[x(index), y(point.value)]);
    const segments = [];
    points.forEach((point,index)=>{
      if (!coords[index]) return;
      const previous = points[index-1];
      const forecast = Boolean(point.forecast);
      if (previous?.value==null || Boolean(previous?.forecast)!==forecast) {
        segments.push({forecast,coords:forecast && coords[index-1]?[coords[index-1]]:[]});
      }
      segments.at(-1).coords.push(coords[index]);
    });
    const gid = 'fill-' + nextId++;
    const marked = new Set(Array.from({length:Math.min(points.length,labels)}, (_, index) =>
      Math.round(index*(points.length-1)/Math.max(1, Math.min(points.length,labels)-1))));
    const ticks = Array.from({length:tickSteps+1},(_,index)=>1-index/tickSteps).map(fraction => {
      const py = y(roof*fraction);
      return `<line x1="${startX}" x2="${endX}" y1="${py}" y2="${py}"/><text x="${startX-5}" y="${py+3.5}" text-anchor="end">${shortNumber(roof*fraction)}</text>`;
    }).join('');
    const dates = [...marked].map((index, i) => {
      const label = points[index].label;
      const anchor = i === 0 ? 'start' : i === marked.size - 1 ? 'end' : 'middle';
      return `<text x="${x(index)}" y="${lastY+18}" text-anchor="${anchor}">${label.length===10?label.slice(5):label}</text>`;
    }).join('');
    const compareCoords = compare?.map((point,index)=>point.value==null?null:[x(index), y(point.value)])??[];
    const compareRuns = [];
    compareCoords.forEach((coord,index)=>{
      if (!coord) return;
      if (!compareCoords[index-1]) compareRuns.push([]);
      compareRuns.at(-1).push(coord);
    });
    return `${compare&&!bare?'<p class="chart-legend" aria-hidden="true"><span><i style="--tone:'+tone+'"></i>本期</span><span><i style="--tone:'+colors[1]+'"></i>上年同期</span></p>':''}<svg class="trend-chart${bare?' sparkline':''}" viewBox="0 0 ${width} ${height}" ${stretch?'preserveAspectRatio="none"':''} role="img" aria-label="${unit}趋势，最近观测值 ${format((usable.findLast(point=>!point.forecast)??usable.at(-1)).value)}${unit}${compare?'，含上年同期虚线':''}">
      <defs><linearGradient id="${gid}" x2="0" y2="1"><stop stop-color="${tone}" stop-opacity=".28"/><stop offset="1" stop-color="${tone}" stop-opacity=".015"/></linearGradient></defs>
      ${bare?'':`<g class="chart-grid">${ticks}</g><g class="chart-ticks">${dates}</g>`}
      ${segments.map(segment=>{
        const path=segment.coords.map(position=>position.join(',')).join(' ');
        return `${segment.forecast||bare?'':`<polygon points="${segment.coords[0][0]},${lastY} ${path} ${segment.coords.at(-1)[0]},${lastY}" fill="url(#${gid})"/>`}
          <polyline points="${path}" fill="none" stroke="${segment.forecast?colors[2]:tone}" ${segment.forecast?'stroke-dasharray="5 4"':''} stroke-width="${bare?1.6:2}" stroke-linejoin="round"/>`;
      }).join('')}
      ${compareRuns.map(run=>`<polyline points="${run.map(position=>position.join(',')).join(' ')}" fill="none" stroke="${colors[1]}" stroke-dasharray="5 4" stroke-width="1.6" stroke-linejoin="round"/>`).join('')}
      ${coords.map((coord, index) => {
        if (!coord) return '';
        const [px,py] = coord;
        const point = points[index];
        const marker = marked.has(index) ? `<circle cx="${px}" cy="${py}" r="2.5" fill="${tone}" stroke="#123349" pointer-events="none"/>` : '';
        return `${marker}<circle class="chart-hit" cx="${px}" cy="${py}" r="7" fill="transparent"><title>${point.label}${timeLabel}  ${format(point.value)} ${unit}${point.forecast?' · 预测':''}</title></circle>`;
      }).join('')}
    </svg>`;
  }

  function bars(rows, {suffix='%', tone=colors[0], action='', actionLabel='查看景区详情', selected='', limit=8} = {}) {
    if (!rows.length) return empty();
    const shown = rows.slice(0,limit);
    const max = Math.max(...shown.map(row => row.value),1);
    return `<div class="bars">${shown.map((row,index) => {
      const text = suffix==='%' ? percent(row.value) : format(row.value)+(suffix ? ' '+suffix : '');
      const style = `--fill:${row.value/max*100}%;--tone:${tone}`;
      const body = `<span class="rank-index">${String(index+1).padStart(2,'0')}</span><span class="rank-label">${row.label}</span><b>${text}</b><i aria-hidden="true"></i>`;
      return action ? `<button class="bar-row" ${action}="${row.id}" style="${style}" ${selected===row.id?'aria-current="true"':''} aria-label="${row.label} ${text}，${actionLabel}">${body}</button>` :
        `<div class="bar-row" style="${style}">${body}</div>`;
    }).join('')}</div>`;
  }

  function donut(rows, center, note='') {
    if (!rows.length) return empty();
    let offset = 0;
    const trim = rows.map(({value}, index) => {
      const from = offset;
      offset += value;
      return `${colors[index%colors.length]} ${from}% ${offset}%`;
    });
    return `<div class="donut-layout">
      <div class="donut" aria-hidden="true" style="background:conic-gradient(${trim.join(',')})"><div><b>${center}</b><small>${note}</small></div></div>
      <ul class="donut-legend">${rows.map(({label,value},index) =>
        `<li><i style="background:${colors[index%colors.length]}"></i><span>${label}</span><b>${percent(value)}</b></li>`).join('')}</ul>
    </div>`;
  }
  function pie(rows) {
    return donut(rows,'','').replace('class="donut-layout"','class="donut-layout pie-layout"');
  }
  function columns(rows, tone=colors[0]) {
    if (!rows.length) return empty();
    const max=Math.max(10,Math.ceil(Math.max(...rows.map(row=>row.value))/10)*10);
    return `<div class="column-chart" role="img" aria-label="${rows.map(row=>row.label+' '+percent(row.value)).join('，')}">
      <div class="column-scale"><span>${max}%</span><span>${max/2}%</span><span>0</span></div>
      <div class="column-plot" style="--tone:${tone}">
        ${rows.map(row=>`<div class="column-slot"><div class="column-track"><div class="column-value" style="--column:${row.value/max*100}%" title="${row.label} ${percent(row.value)}"><b>${percent(row.value)}</b></div></div><span title="${row.label}">${row.label}</span></div>`).join('')}
      </div></div>`;
  }
  function stack(rows) {
    if (!rows.length) return empty();
    return `<div class="share-chart"><div class="share-track">${rows.map((row,i)=>`<span style="--share:${row.value}%;--tone:${colors[i%colors.length]}"></span>`).join('')}</div>
      <div class="share-values">${rows.map((row,i)=>`<span style="--tone:${colors[i%colors.length]}"><i></i>${row.label} <b>${percent(row.value)}</b></span>`).join('')}</div></div>`;
  }
  return {trend,bars,donut,pie,columns,stack,empty,format,percent,colors};
})();
