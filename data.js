'use strict';

const qdn = (() => {
  const snapshotDate = '2026-12-07';
  const batchDate = '2026-12-05';
  const lastWindow = '14:30';
  const snapshotTime = '14:45';
  const counties = qdnBoundaries.features.map(({properties}) => ({
    id: String(properties.adcode), name: properties.name, center: properties.center
  }));
  const regions = {
    all:{total:386420, visitor:78460},
    '522601':{total:76230,visitor:14810}, '522622':{total:22890,visitor:3960},
    '522623':{total:14710,visitor:4230},
    '522625':{total:30980,visitor:9420}, '522626':{total:12740,visitor:2030},
    '522627':{total:24120,visitor:2940}, '522628':{total:16530,visitor:3190},
    '522629':{total:19760,visitor:2780,delay:true}, '522630':{total:17260,visitor:3120},
    '522631':{total:36720,visitor:8600}, '522632':{total:22340,visitor:5240},
    '522633':{total:21100,visitor:3820}, '522634':{total:28450,visitor:10180},
    '522635':{total:0,visitor:0}, '522636':{total:12300,visitor:null}
  };
  const flowUnit = '人';
  // Independent demo totals. Production totals must come from interval-specific results.
  const demoTotals = {
    all:[102684300,742860,496280],
    '522601':[21568200,152430,95360], '522622':[5413700,46380,29240],
    '522623':[3578400,28590,18410], '522625':[8961200,68540,39820],
    '522626':[2875600,25760,16290], '522627':[5714300,49120,31150],
    '522628':[4215800,32590,21180], '522629':[5198600,38470,null],
    '522630':[4632900,34380,22310], '522631':[9817500,72950,47260],
    '522632':[6864700,44830,28670], '522633':[6342200,42380,26820],
    '522634':[7943600,60240,36910], '522635':[4278500,0,0],
    '522636':[3057100,24260,15410]
  };
  function regionTotals(id) {
    const [year,day,hour]=demoTotals[id]??[];
    return {year,day,hour};
  }
  const firstWindowDay = '2026-11-06';
  const historicalEnd = '2026-12-06';
  const monitorSamples = {
    xijiang:{
      profile:{
        sex_dist:[['女性',54],['男性',46]],
        age_dist:[['19–24岁',14],['25–34岁',35],['35–44岁',27],['45–54岁',15],['55岁及以上',9]],
        pmnt_province_dist:[['贵州省',45],['广东省',15],['湖南省',13],['重庆市',8],['四川省',7],['其他',12]],
        pmnt_city_dist:[['贵阳市',18],['凯里市',12],['广州市',9],['长沙市',8],['重庆市',7],['其他',46]]
      }
    },
    zhenyuan:{
      partialProfile:true,
      profile:{
        sex_dist:[['女性',52],['男性',48]],
        age_dist:[['19–24岁',12],['25–34岁',28],['35–44岁',29],['45–54岁',19],['55岁及以上',12]]
      }
    }
  };
  const spots = [
    {id:'xijiang', name:'西江千户苗寨', county:'522634', coord:[108.179,26.495], base:3960, capacity:5200, attention:837, navi:528, side:'right', cameras:['景区北门','观景台','游客中心']},
    {id:'zhenyuan', name:'镇远古城', county:'522625', coord:[108.426,27.057], base:2930, capacity:5500, attention:674, navi:407, side:'right', cameras:['古城入口','祝圣桥']},
    {id:'zhaoxing', name:'肇兴侗寨', county:'522631', coord:[109.168,25.917], base:1960, capacity:3600, attention:553, navi:328, side:'right', cameras:['寨门','鼓楼广场']},
    {id:'xiasi', name:'下司古镇', county:'522601', coord:[107.842,26.529], base:1310, capacity:2800, attention:391, navi:254, side:'left', cameras:['古镇入口','滨河步道']},
    {id:'langde', name:'郎德苗寨', county:'522634', coord:[108.055,26.401], base:740, capacity:1900, attention:262, navi:143, side:'left', cameras:['寨门']},
    {id:'yuntai', name:'施秉云台山', county:'522623', coord:[108.126,27.124], base:620, capacity:1600, attention:224, navi:123, side:'left', cameras:['登山入口']},
    {id:'danzhai', name:'丹寨万达小镇', county:'522636', coord:[107.799,26.201], base:1210, capacity:2700, attention:348, navi:211, side:'left', cameras:['小镇入口','中心广场']},
    {id:'jiabang', name:'加榜梯田', county:'522633', coord:[108.572,25.534], base:480, capacity:1150, attention:285, navi:128, side:'right', cameras:['观景平台']}
  ];
  const alerts = [
    {id:'fog',county:'522634',level:'yellow',signal:'大雾',issued:'13:20',expiry:'17:20',spots:['xijiang','langde'],guidance:'出入口及观景平台加强巡查，提示游客留意能见度。'},
    {id:'rain',county:'522625',level:'yellow',signal:'雷电',issued:'12:55',expiry:'18:55',spots:['zhenyuan'],guidance:'关注露天游览点及沿河区域，及时发布安全提示。'},
    {id:'wind',county:'522631',level:'blue',signal:'大风',issued:'11:45',expiry:'19:45',spots:['zhaoxing'],guidance:'检查临时设施及户外标牌，提醒游客远离风险点。'},
    {id:'wind-archive',county:'522601',level:'blue',signal:'大风',issued:'08:30',expiry:'11:30',spots:['xiasi'],guidance:'演练记录已到期。'}
  ];
  const onSite = {xijiang:4350,zhenyuan:3080,zhaoxing:2290,xiasi:1350,langde:816,yuntai:696,danzhai:1420,jiabang:540};
  const forecasts = {
    xijiang:{issued:'14:10',points:[['14:45',4110],['15:00',4380],['15:15',4720],['15:30',4845],['15:45',4710],['16:00',4510]]},
    zhenyuan:{issued:'14:15',points:[['14:45',3040],['15:00',3180],['15:15',3390],['15:30',3490],['15:45',3390],['16:00',3230]]},
    zhaoxing:{issued:'14:30',points:[['14:45',2070],['15:00',2180],['15:15',2330],['15:30',2440],['15:45',2480],['16:00',2375]]}
  };
  const cameraStates = {
    xijiang:['online','online','restricted'],zhenyuan:['online','disconnected'],zhaoxing:['missing','online'],
    xiasi:['disconnected','missing'],langde:['online'],yuntai:['restricted'],danzhai:['online','online'],jiabang:['missing']
  };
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
    yt_pmnt_adcode_list:{labels:['凯里市','雷山县','镇远县','黎平县','从江县','其他区县'],values:[24,18,11,8,6,33]},
    pmnt_province_list: {labels:['贵州省','湖南省','广东省','四川省','重庆市','广西壮族自治区','其他地区'], values:[34,16,12,9,7,5,17]},
    pmnt_city_list: {labels:['贵阳市','凯里市','长沙市','重庆市','成都市','广州市','其他城市'], values:[18,14,10,8,7,6,37]},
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
  const seed = value => Array.from(value).reduce((sum, char) => sum + char.codePointAt(0), 0);
  const mod = (index, key, unit) => (Math.sin((index + 1) * (unit + 1.9) + seed(key)) + 1) / 2;
  function clockLabel(minutes) {
    return [Math.floor(minutes/60),minutes%60].map(part=>String(part).padStart(2,'0')).join(':');
  }
  const fullDayTimes = Array.from({length:96},(_,index)=>clockLabel(index*15));
  const regionTimes = fullDayTimes.filter(label=>label<=lastWindow);
  function windowScale(id, date) {
    const timestamp = Date.parse(date+'T00:00:00Z');
    const dayNumber = timestamp/86400000;
    const weekend = [0,6].includes(new Date(timestamp).getUTCDay());
    return (weekend?1.14:1) * (.82 + .33*mod(dayNumber,id,7));
  }
  function regionSeries(id, field, date=snapshotDate) {
    const region = regions[id];
    if (region?.[field] == null) return [];
    if (date!==snapshotDate) {
      if (date<firstWindowDay || date>historicalEnd || id==='522633') return [];
      if (date==='2026-11-19' || (id==='522625' && date==='2026-12-01')) return [];
      const scale = windowScale(id,date);
      return fullDayTimes.map((label,index)=>{
        const morning = Math.exp(-((index-45)**2)/95)*.72;
        const afternoon = Math.exp(-((index-63)**2)/145)*.64;
        const baseline = field==='total'?.22:.11;
        const value = Math.round(region[field]*scale*(baseline+morning+afternoon));
        return {label,value:date==='2026-12-03' && index>=22 && index<33?null:value};
      });
    }
    return regionTimes.map((label,index) => {
      if ((region.delay && index === regionTimes.length-1) || (id==='522627' && [29,30].includes(index))) return {label,value:null};
      if (label===lastWindow) return {label,value:region[field]};
      const morning = Math.exp(-((index-39)**2)/83) * .56;
      const afternoon = Math.exp(-((index-66)**2)/470) * .58;
      const baseline = field==='total' ? .30 : .12;
      const variation = .96 + .08*mod(index,id,field.length);
      return {label,value:Math.round(region[field]*(baseline+morning+afternoon)*variation)};
    });
  }
  function regionPoint(id, field) {
    const series = regionSeries(id,field);
    const point = series.findLast(item=>item.value!=null);
    if (!point) return {status:'未接入'};
    return {...point,status:point.label===lastWindow?'有效':'延迟'};
  }
  const count = (spot, index, field = 'base') => {
    if (index === windows.length - 1) return spot[field];
    const curve = field === 'base' ? volumeCurve : interestCurve;
    return Math.round(spot[field] * curve[index] * (.92 + .16 * mod(index, spot.id, field.length)));
  };
  function scenicSeries(spot,date=snapshotDate) {
    if (date===snapshotDate) return windows.map((label,index)=>({label,value:count(spot,index,'base')}));
    if (date<firstWindowDay || date>historicalEnd || date==='2026-11-19' || spot.id==='jiabang') return [];
    const scale=windowScale(spot.id,date);
    return fullDayTimes.map((label,index)=>{
      const morning=Math.exp(-((index-45)**2)/51)*.82;
      const afternoon=Math.exp(-((index-62)**2)/105)*.80;
      const value=Math.round(spot.base*scale*(.08+morning+afternoon));
      return {label,value:date==='2026-12-03' && index>=22 && index<33?null:value};
    });
  }
  function interestSeries(spot,type) {
    return windows.map((label,index)=>({label,value:count(spot,index,type)}));
  }
  const forecastPeak = spot => forecasts[spot.id]?.points.reduce((peak,[label,value])=>!peak || value>peak.value?{label,value}:peak,null);
  const camera = (spot,index) => ({name:spot.cameras[index],state:cameraStates[spot.id][index],label:cameraLabels[cameraStates[spot.id][index]]});
  function windowHistory(scope, field, period, anchor) {
    const spot = lookup(scope);
    const days = Array.from({length:period},(_,index)=>{
      const date = day(period-index-1,anchor);
      const series = spot?scenicSeries(spot,date):regionSeries(scope,field,date);
      const valid = series.filter(point=>point.value!=null);
      const peak = valid.reduce((best,point)=>!best || point.value>best.value?point:best,null);
      const sum = valid.reduce((total,point)=>total+point.value,0);
      return {date,count:valid.length,sum,peak,average:valid.length?sum/valid.length:null};
    });
    const observed = days.filter(record=>record.count>0);
    const count = observed.reduce((total,record)=>total+record.count,0);
    const sum = observed.reduce((total,record)=>total+record.sum,0);
    const peakDay = observed.reduce((best,record)=>!best || record.peak.value>best.peak.value?record:best,null);
    return {days,observed,count,average:count?sum/count:null,peakDay,expected:period*fullDayTimes.length,
      completeDays:observed.filter(record=>record.count===fullDayTimes.length).length};
  }
  function scenicMonitor(spot) {
    return monitorSamples[spot.id]??{};
  }
  function distribution(field, id, start, end) {
    if (!statsFields[field] || (field==='property_level_custom' && id!=='all')) return null;
    const region = id==='all' || counties.some(county=>county.id===id);
    const limitedRegion = ['522625','522631','522634','522633'].includes(id);
    const unsupported = region && !['all','522601','522625','522631','522634','522633'].includes(id);
    const sparse = ['522633','jiabang','yuntai'].includes(id);
    if (unsupported || (sparse && !['age','sex','pmnt_province_list'].includes(field))) return null;
    const profileDates = ['2026-10-31','2026-11-21','2026-11-28',batchDate];
    const anchor = profileDates.findLast(date=>date>=start && date<=end);
    if (!anchor) return null;
    const span = Math.round((Date.parse(end)-Date.parse(start))/86400000)+1;
    const isRange = end===batchDate && ((id==='all' && [7,30,90].includes(span)) || (!region && span===7));
    const batchStart = isRange ? start : anchor;
    const batchEnd = isRange ? end : anchor;
    const sample = region ? (id==='all'? '全州到访样本':`${countyName(id)}到访样本`) : '景区到访样本';
    if ((limitedRegion || !region) && ['act_province_list','company_type'].includes(field)) return null;
    return {start:batchStart,end:batchEnd,batch:day(-2,batchEnd),sample,rows:distributionRows(field,id,batchStart,batchEnd)};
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
  return {snapshotDate,batchDate,lastWindow,snapshotTime,historicalEnd,firstWindowDay,flowUnit,counties,alerts,holidays,onSite,forecasts,
    lookup,countyName,scoped,day,scenicSeries,interestSeries,forecastPeak,camera,windowHistory,scenicMonitor,distribution,regionSeries,regionPoint,regionTotals};
})();
