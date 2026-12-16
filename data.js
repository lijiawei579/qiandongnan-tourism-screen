'use strict';

const qdn = (() => {
  const snapshotDate = '2026-12-07';
  const batchDate = '2026-12-05';
  const lastWindow = '14:30';
  const snapshotTime = '14:45';
  const counties = qdnBoundaries.features.map(({properties}) => ({
    id: String(properties.adcode), name: properties.name, center: properties.center
  }));
  const flowUnit = '人';
  const firstWindowDay = '2026-01-01';
  const historicalEnd = '2026-12-06';
  const prefecture = {id:'prefecture',name:'黔东南州',base:386420,visitor:78460};
  const spots = [
    {id:'xijiang',name:'西江千户苗寨',county:'522634',coord:[108.179,26.495],base:3960,visitor:1854,capacity:5200,search:837,navi:528,side:'right',cameras:['景区北门','观景台','游客中心']},
    {id:'xiasi',name:'下司古镇',county:'522601',coord:[107.842,26.529],base:1310,visitor:591,capacity:2800,search:391,navi:229,side:'left',cameras:['古镇入口','滨河步道']},
    {id:'cunba',name:'村BA',county:'522630',coord:[108.393,26.539],base:1680,visitor:742,capacity:2600,search:518,navi:356,side:'right',cameras:[]},
    {id:'cunchao',name:'村超',county:'522632',coord:[108.521,25.938],base:2370,visitor:1086,capacity:38000,search:742,navi:402,side:'right',cameras:[]},
    {id:'zhenyuan',name:'镇远古镇',county:'522625',coord:[108.426,27.057],base:2930,visitor:1340,capacity:5500,search:674,navi:458,side:'right',cameras:['古城入口','祝圣桥']}
  ];
  const operations = {
    tickets:[
      {name:'杉木河景区',county:'522623'}, {name:'云台山景区',county:'522623'},
      {name:'西江苗寨',county:'522634'}, {name:'肇兴侗寨',county:'522631'},
      {name:'野洞河景区',county:'522623'}, {name:'岜沙苗寨',county:'522633'}, {name:'加榜景区',county:'522633'}
    ],
    parking:[
      {name:'苗侗风情园',county:'522601'}, {name:'杉木河景区',county:'522623'},
      {name:'西江千户苗寨',county:'522634'}
    ]
  };
  const heatPeaks = {
    xijiang:[[-3,1,46],[1,0,96],[3,-2,61]],
    xiasi:[[-3,-1,62],[0,1,91],[3,2,47]],
    cunba:[[-2,-1,45],[0,0,100],[3,1,39]],
    cunchao:[[-3,0,53],[1,0,100],[2,3,58]],
    zhenyuan:[[-3,1,72],[0,0,96],[3,-2,49]]
  };
  function scenicHeat(spot) {
    const geoLength=100;
    const [lng,lat]=spot.coord;
    const latStep=geoLength/111320;
    const lngStep=latStep/Math.cos(lat*Math.PI/180);
    const area_data={};
    for(let row=-4;row<=4;row++) {
      for(let col=-6;col<=6;col++) {
        const value=Math.round(Math.max(...heatPeaks[spot.id].map(([east,north,peak])=>
          peak*Math.exp(-((col-east)**2+(row-north)**2)/4))));
        if (value>=3) area_data[`${(lng+col*lngStep).toFixed(6)}_${(lat+row*latStep).toFixed(6)}`]=value;
      }
    }
    return {geoLength,area_data,window:`${lastWindow}–${snapshotTime}`,updatedAt:snapshotDate+' '+snapshotTime};
  }
  const alerts = [
    {id:'fog',county:'522634',level:'yellow',signal:'大雾',issued:'13:20',expiry:'17:20',spots:['xijiang'],guidance:'出入口及观景平台加强巡查，提示游客留意能见度。'},
    {id:'rain',county:'522625',level:'yellow',signal:'雷电',issued:'12:55',expiry:'18:55',spots:['zhenyuan'],guidance:'关注露天游览点及沿河区域，及时发布安全提示。'},
    {id:'wind-archive',county:'522601',level:'blue',signal:'大风',issued:'08:30',expiry:'11:30',spots:['xiasi'],guidance:'演练记录已到期。'}
  ];
  const onSite = {xijiang:4350,zhenyuan:3080,xiasi:1350,cunba:2210,cunchao:12900};
  const publicFlow = {xijiang:3960,zhenyuan:2930,xiasi:1310};
  const forecasts = {
    xijiang:{issued:'14:10',points:[['14:45',4110],['15:00',4380],['15:15',4720],['15:30',4845],['15:45',4710],['16:00',4510]]},
    zhenyuan:{issued:'14:15',points:[['14:45',3040],['15:00',3180],['15:15',3390],['15:30',3490],['15:45',3390],['16:00',3230]]},
  };
  const cameraStates = {xijiang:['online','online','restricted'],zhenyuan:['online','disconnected'],xiasi:['disconnected','missing']};
  const cameraLabels = {online:'在线 · 演示',disconnected:'视频中断',missing:'未配置预览地址',restricted:'无查看权限'};
  const holidays = {
    元旦:[],
    端午:['2026-06-19','2026-06-20','2026-06-21'],
    国庆:['2026-10-01','2026-10-02','2026-10-03']
  };
  const statsFields = {
    age_10:{labels:['19–24岁','25–29岁','30–34岁','35–39岁','40–44岁','45–49岁','50–54岁','55–59岁','60–64岁','65岁及以上'],values:[13,17,17,14,12,9,8,4,3,3]},
    company_type:{labels:['餐饮服务','教育','商业贸易','网络科技','医疗卫生','其他'],values:[22,17,16,13,10,22]},
    property_level_new:{labels:['低','中','中高','高'],values:[23,44,26,7]},
    property_level_custom:{labels:['低','中低','中','中高','高'],values:[14,21,35,23,7]},
    dining_consum_level:{labels:['0–49 元','50–99 元','100–199 元','200–299 元','300–399 元','400–499 元','500 元及以上'],values:[10,27,32,17,8,3,3]},
    has_car:{labels:['有车','无车'],values:[49,51]},
    property_type:{labels:['普通住宅','独立别墅','商业公寓','其他'],values:[78,4,13,5]},
    housing_price_level:{labels:['0–4999','4999–9999','9999–19999','19999–39999','39999–59999','59999–79999','79999–99999','大于 99999'],values:[7,17,30,31,9,3,2,1]},
    energy_type:{labels:['新能源车','汽油车','柴油车'],values:[28,66,6]},
    yt_pmnt_adcode_list:{labels:['凯里市','雷山县','镇远县','黎平县','从江县','榕江县','台江县','剑河县','其他区县'],values:[24,17,11,10,9,8,7,5,9]},
    pmnt_province_list: {labels:['贵州省','浙江省','四川省','广东省','云南省','重庆市','湖南省','广西壮族自治区','河南省','福建省','江苏省','其他地区'], values:[36,9.5,8.5,8,6,5.5,5,4.5,3.5,3,2.5,8]},
    pmnt_city_list: {labels:['贵阳市','遵义市','毕节市','黔东南','黔南','铜仁市','安顺市','六盘水市','黔西南','重庆市','长沙市','成都市','广州市','杭州市','昆明市','南宁市','郑州市','武汉市','其他城市'], values:[9.5,5.8,4.8,6.2,3.2,2.4,1.6,1.3,1.2,6.5,6,5.5,5,4.5,4,3.5,3,3,20.5]},
    act_province_list: {labels:['贵州省','湖南省','四川省','广东省','广西壮族自治区','其他地区'],values:[49,12,10,8,6,15]},
    act_city_list: {labels:['凯里市','贵阳市','长沙市','桂林市','重庆市','其他城市'], values:[26,22,12,9,7,24]},
    sex: {labels:['女性','男性'], values:[55,45]},
    age: {labels:['19–24岁','25–34岁','35–44岁','45–54岁','55岁及以上'], values:[14,34,27,16,9]},
    stage_of_life: {labels:['上班族','大学生','退休'], values:[80,12,8]},
    marital_status: {labels:['已婚已育','未婚','已婚未育'], values:[47,39,14]},
    education: {labels:['初高中','专科','本科','硕士','博士'], values:[22,30,41,6,1]},
    yt_occupation: {labels:['公司职员','商业服务职员','自由职业','教职工','其他职业'], values:[38,22,14,10,16]},
    holiday_trip_r3m: {labels:['驾车','火车','步行','公交','打车','其他'], values:[54,19,11,6,5,5]},
    crosscity_trip_tool: {labels:['火车','汽车','飞机'], values:[48,37,15]},
    travel_type: {labels:['省内游','国内游','出国游'], values:[57,40,3]},
    consumption_level_new: {labels:['低','中','中高','高'], values:[17,45,30,8]},
    poi_m_food: {labels:['中餐厅','快餐厅','咖啡厅','茶艺馆','其他餐饮'], values:[51,18,12,7,12]},
    poi_m_shop: {labels:['综合市场','商场','超市','特色商业街','其他购物'], values:[35,24,16,11,14]},
    poi_m_scenic: {labels:['风景名胜','公园广场'], values:[79,21]},
    poi_m_hotel: {labels:['宾馆酒店','住宿服务相关'], values:[72,28]}
  };
  const windows = Array.from({length:27}, (_, index) => {
    const minutes = 8 * 60 + index * 15;
    return [Math.floor(minutes / 60), minutes % 60].map(value => String(value).padStart(2,'0')).join(':');
  });
  const volumeCurve = [.28,.31,.36,.41,.46,.52,.59,.66,.72,.80,.89,.99,1.04,1.03,.99,.93,.85,.80,.77,.79,.83,.88,.91,.95,.98,.99,1];
  const interestCurve = [.32,.37,.43,.47,.52,.63,.72,.82,.93,1.04,1.10,1.13,1.09,1.06,.99,.91,.87,.80,.82,.88,.97,1.01,1.02,.98,1.01,1.03,1];
  const lookup = id => spots.find(spot => spot.id === id);
  const countyName = id => counties.find(county => county.id === id)?.name ?? '全州';
  const scoped = id => id === 'all' ? spots : spots.filter(spot => spot.county === id);
  const day = (before, anchor = batchDate) => new Date(Date.parse(anchor + 'T00:00:00Z') - before * 86400000).toISOString().slice(0,10);
  function calendarRange(mode,anchor,latest) {
    const [year,month]=anchor.split('-').map(Number);
    const width=mode==='year'?12:mode==='quarter'?3:1;
    const first=Math.floor((month-1)/width)*width;
    const date=(month,day)=>new Date(Date.UTC(year,month,day)).toISOString().slice(0,10);
    const start=date(first,1);
    const calendarEnd=date(first+width,0);
    const end=latest<calendarEnd?latest:calendarEnd;
    const days=Math.max(0,Math.round((Date.parse(end)-Date.parse(start))/86400000)+1);
    const label=mode==='year'?`${year} 年`:mode==='quarter'?`${year} 年第 ${first/3+1} 季度`:`${year} 年 ${month} 月`;
    return {start,end,calendarEnd,days,label};
  }
  const seed = value => Array.from(value).reduce((sum, char) => sum + char.codePointAt(0), 0);
  const mod = (index, key, unit) => (Math.sin((index + 1) * (unit + 1.9) + seed(key)) + 1) / 2;
  function clockLabel(minutes) {
    return [Math.floor(minutes/60),minutes%60].map(part=>String(part).padStart(2,'0')).join(':');
  }
  const fullDayTimes = Array.from({length:96},(_,index)=>clockLabel(index*15));
  function windowScale(id, date) {
    const timestamp = Date.parse(date+'T00:00:00Z');
    const weekend = [0,6].includes(new Date(timestamp).getUTCDay());
    return (weekend?1.14:1) * (.82 + .33*mod(timestamp/86400000,id,7));
  }
  const count = (spot, index, field = 'base') => {
    if (index === windows.length - 1) return spot[field];
    const curve = ['base','visitor'].includes(field) ? volumeCurve : interestCurve;
    return Math.round(spot[field] * curve[index] * (.92 + .16 * mod(index, spot.id, field.length)));
  };
  function trafficSeries(area,date=snapshotDate,flow='total') {
    const field=flow==='visitor'?'visitor':'base';
    if (date===snapshotDate) return windows.map((label,index)=>({label,value:count(area,index,field)}));
    if (date<firstWindowDay || date>historicalEnd || date==='2026-11-19') return [];
    const scale=windowScale(area.id,date);
    return fullDayTimes.map((label,index)=>{
      const morning=Math.exp(-((index-45)**2)/51)*.82;
      const afternoon=Math.exp(-((index-62)**2)/105)*.80;
      const value=Math.round(area[field]*scale*(.08+morning+afternoon));
      return {label,value:date==='2026-12-03' && index>=22 && index<33?null:value};
    });
  }
  function interestSeries(spot,type) {
    return windows.map((label,index)=>({label,value:count(spot,index,type)}));
  }
  const forecastPeak = spot => forecasts[spot.id]?.points.reduce((peak,[label,value])=>!peak || value>peak.value?{label,value}:peak,null);
  const camera = (spot,index) => ({name:spot.cameras[index],state:cameraStates[spot.id][index],label:cameraLabels[cameraStates[spot.id][index]]});
  function distribution(field, id, start, end) {
    const area=id===prefecture.id?prefecture:lookup(id);
    if (!statsFields[field] || !area || (field==='property_level_custom' && area!==prefecture)) return null;
    const coveredEnd=end<batchDate?end:batchDate;
    if (coveredEnd<start || start<firstWindowDay) return null;
    return {start,end:coveredEnd,batch:day(-2,coveredEnd),sample:area.name+(area===prefecture?'全州到访样本':'到访样本'),
      rows:distributionRows(field,id,start,coveredEnd)};
  }
  function distributionRows(field, id, start, end) {
    const {labels, values} = statsFields[field];
    const key = id + start + end;
    const weights = values.map((weight, index) => weight * (.78 + mod(index, key, field.length) * .44));
    const sum = weights.reduce((total, weight) => total + weight, 0);
    let remainder = 1000;
    return labels.map((label, index) => {
      const rounded = index === labels.length - 1 ? remainder : Math.round(weights[index] / sum * 1000);
      remainder -= rounded;
      return {label, value: rounded / 10};
    });
  }
  // WB1.0：全域天级日客流指数 + 同比；景区仍保留 15 分钟实时客流曲线
  // 演示基线：上年同期略低于本年，使同比变幅具备可读性（仅影响演示数据）
  const yearFactor = date => Number(date.slice(0,4))<=2025?.92:1;
  function dailyIndex(area, date, flow='total') {
    if (date>historicalEnd) return null;
    const field=flow==='visitor'?'visitor':'base';
    const scale=windowScale(area.id,date);
    return Math.round(area[field]*scale*(.86+.28*mod(Date.parse(date+'T00:00:00Z')/86400000,area.id,field.length+3))*yearFactor(date));
  }
  function dailyHistory(area,flow='total',period=30,anchor=historicalEnd) {
    const days=Array.from({length:period},(_,index)=>{
      const date=day(period-index-1,anchor);
      const value=dailyIndex(area,date,flow);
      const previous=dailyIndex(area,lastYear(date),flow);
      return {date,value,previous,yoy:value!=null&&previous>0?(value-previous)/previous*100:null};
    });
    const observed=days.filter(record=>record.value!=null);
    const peakDay=observed.reduce((best,record)=>!best||record.value>best.value?record:best,null);
    const average=observed.length?observed.reduce((total,record)=>total+record.value,0)/observed.length:null;
    return {days,observed,peakDay,average,count:observed.length,expected:period,
      first:observed[0]?.date,last:observed.at(-1)?.date};
  }
  function yoySummary(area,date=historicalEnd) {
    return [['total','总客流'],['visitor','访客流']].map(([flow,label])=>{
      const current=dailyIndex(area,date,flow);
      const previous=dailyIndex(area,lastYear(date),flow);
      return {flow,label,current,previous,yoy:current!=null&&previous>0?(current-previous)/previous*100:null};
    });
  }
  // 去年同期：按自然年对齐（2 月 29 日回落到 2 月 28 日）
  function lastYear(date) {
    const previous=String(Number(date.slice(0,4))-1)+date.slice(4);
    return date.slice(5)==='02-29'?previous.slice(0,4)+'-02-28':previous;
  }
  function periodMean(area,flow,dates) {
    const values=dates.map(date=>dailyIndex(area,date,flow)).filter(value=>value!=null);
    return {mean:values.length?values.reduce((total,value)=>total+value,0)/values.length:null,count:values.length};
  }
  // WB1.0：同比按所选月／季／年维度计算。
  // 完整周期（range.end 达到日历末日）→ 完整周期比完整周期；
  // 未完整周期（数据截至日早于日历末日）→ 只取已发生的天数，比去年同期到今天数一致的数据。
  function periodYoy(area,flow='total',range) {
    const dates=Array.from({length:range.days},(_,index)=>day(range.days-index-1,range.end));
    const previousDates=dates.map(lastYear);
    const current=periodMean(area,flow,dates);
    const previous=periodMean(area,flow,previousDates);
    return {complete:range.end>=range.calendarEnd,
      current:current.mean,previous:previous.mean,
      yoy:current.mean!=null&&previous.mean>0?(current.mean-previous.mean)/previous.mean*100:null,
      currentSpan:[range.start,range.end],
      previousSpan:[previousDates[0]??null,previousDates.at(-1)??null],
      currentDays:current.count,previousDays:previous.count,expected:range.days};
  }
  // 逐月明细用：完整月比完整月，未完整月比去年同期至今
  function monthYoy(area,flow,month,latest=historicalEnd) {
    const [year,index]=month.split('-').map(Number);
    const calendarEnd=new Date(Date.UTC(year,index,0)).toISOString().slice(0,10);
    const start=month+'-01';
    const end=latest<calendarEnd?latest:calendarEnd;
    if (end<start) return null;
    return periodYoy(area,flow,{start,end,calendarEnd,
      days:Math.round((Date.parse(end)-Date.parse(start))/86400000)+1});
  }
  return {snapshotDate,batchDate,lastWindow,snapshotTime,historicalEnd,firstWindowDay,flowUnit,counties,alerts,holidays,onSite,publicFlow,forecasts,operations,prefecture,
    lookup,countyName,scoped,day,calendarRange,trafficSeries,scenicHeat,interestSeries,forecastPeak,camera,distribution,dailyIndex,dailyHistory,yoySummary,lastYear,periodYoy,monthYoy};
})();
