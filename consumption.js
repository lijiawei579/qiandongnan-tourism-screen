'use strict';

const consumption = (() => {
  const latestDay='2026-12-06';
  const firstDay='2026-01-01';
  const holidays={
    national:{name:'2026 年国庆',updatedAt:'2026-10-09 09:00',multiplier:7.6},
    midautumn:{name:'2026 年中秋',updatedAt:'2026-09-28 09:00',multiplier:3.4},
    dragon:{name:'2026 年端午',updatedAt:'2026-06-22 09:00',multiplier:3.1}
  };
  const measures={
    amount:{label:'金额',unit:'元',color:chart.colors[0]},
    count:{label:'笔数',unit:'笔',color:chart.colors[1]},
    userCount:{label:'人数',unit:'人',color:chart.colors[2]}
  };
  const sectors=['吃','住','行','游','购','娱'];
  const ageBands=['18岁以下','18–24岁','25–34岁','35–44岁','45–54岁','55–64岁','65岁以上'];
  const cities=['贵州省_贵阳市','重庆市_重庆市','湖南省_长沙市','广东省_广州市','四川省_成都市','广西壮族自治区_柳州市','浙江省_杭州市','湖北省_武汉市'];
  const cityCoordinates=[[106.63,26.65],[106.55,29.56],[112.94,28.23],[113.26,23.13],[104.07,30.57],[109.43,24.33],[120.16,30.27],[114.31,30.59]];
  const intervalText='时段示例按占比展示，正式接入时核对时段编码及返回单位。';
  const mapping=[
    ['消费概况','overview','金额、笔数、人数','三张数字卡'],
    ['行业分布','industry','吃、住、行、游、购、娱。各展示总量及其占六类行业合计的比例','横向条形图与明细表'],
    ['时段分布','hour','分时金额、笔数和人数。昼夜人均指标需要两段各自的总量和消费人数','昼夜对比、分时折线与明细表'],
    ['消费者性别','portrait/sex','男、女的金额／笔数／人数占比','环图与明细表'],
    ['消费能力','portrait/industry/capacity','六类行业的高、中、低档金额／笔数／人数占比','六行业 100% 堆叠条'],
    ['游客消费来源城市','tourist/city','按省份和城市返回金额／笔数／人数占比','来源城市飞线、占比排行和明细']
  ];

  function shares(weights,target) {
    const sum=weights.reduce((total,weight)=>total+weight,0);
    let remaining=target;
    return weights.map((weight,index)=>{
      const part=index===weights.length-1?remaining:Math.round(weight/sum*target);
      remaining-=part;
      return part;
    });
  }
  function rows(labels,weights,targets,seed) {
    const series=Object.keys(measures).map((metric,index)=>shares(
      weights.map((weight,rank)=>weight*(1+.17*Math.cos(seed+rank*.95+index*1.2))),targets[index]
    ));
    return labels.map((label,index)=>({label,amount:series[0][index],count:series[1][index],userCount:series[2][index]}));
  }
  function dailyOverview(date) {
    const [,month,day]=date.split('-').map(Number);
    const factor=.83+month*.027+.16*Math.sin(day*.61+month);
    return {label:date,amount:Math.round(5860000*factor),count:Math.round(42730*factor),userCount:Math.round(28860*factor)};
  }
  function aggregate(samples,label) {
    const amount=samples.reduce((sum,row)=>sum+row.amount,0);
    const count=samples.reduce((sum,row)=>sum+row.count,0);
    const userCount=Math.round(Math.max(...samples.map(row=>row.userCount))*samples.length**.73);
    return {label,amount,count,userCount};
  }
  function dayNightTotals(hourly,people) {
    const groups=[{label:'日间',hours:'06:00–18:00',userCount:people.day,amount:0,count:0},
      {label:'夜间',hours:'18:00–次日06:00',userCount:people.night,amount:0,count:0}];
    hourly.forEach((row,hour)=>{
      const group=groups[hour>=6 && hour<18?0:1];
      group.amount+=row.amount;
      group.count+=row.count;
    });
    return groups;
  }
  function withShares(rows) {
    const totals=Object.fromEntries(Object.keys(measures).map(key=>[key,rows.reduce((sum,row)=>sum+row[key],0)]));
    return rows.map(row=>({...row,shares:Object.fromEntries(Object.entries(totals)
      .map(([key,total])=>[key,total>0?row[key]/total*100:null]))}));
  }
  function sample(mode,day,holidayId,anchor) {
    const holiday=mode==='holiday'?holidays[holidayId]:null;
    const range=mode==='day'||holiday?null:qdn.calendarRange(mode,anchor,latestDay);
    const days=range?Array.from({length:range.days},(_,index)=>dailyOverview(qdn.day(range.days-index-1,range.end))):[];
    const groups=Object.groupBy(days,row=>row.label.slice(0,7));
    const trend=mode==='month'?days:Object.entries(groups).map(([month,items])=>aggregate(items,month));
    const seed=holiday?holiday.multiplier*8:range?Number(range.start.slice(5,7))+range.days:Number(day.slice(-2));
    const overview=range?aggregate(days,range.label):holiday?
      {amount:Math.round(5860000*holiday.multiplier),count:Math.round(42730*holiday.multiplier),userCount:Math.round(28860*holiday.multiplier)}
      :dailyOverview(day);
    const hours=Array.from({length:24},(_,hour)=>String(hour).padStart(2,'0')+':00');
    const hourlyWeights=hours.map((_,hour)=>4+36*Math.exp(-((hour-12)**2)/11)+49*Math.exp(-((hour-19)**2)/12));
    const hourly=rows(hours,hourlyWeights,[overview.amount,overview.count,Math.round(overview.userCount*1.36)],seed);
    const dayNight=dayNightTotals(hourly,{
      day:Math.round(overview.userCount*(.71+.035*Math.cos(seed))),
      night:Math.round(overview.userCount*(.48+.035*Math.sin(seed)))
    });
    const ages=shares([8,16,27,21,14,9,5].map((weight,index)=>weight*(1+.13*Math.cos(seed+index))),1000);
    return {
      period:holiday?.name??(range?`${range.label} · ${range.start} 至 ${range.end}`:day),
      updatedAt:holiday?.updatedAt??qdn.day(-1,range?.end??day)+' 09:00',
      trend,
      overview,
      industry:withShares(rows(sectors,[31,15,14,12,17,11],[overview.amount,overview.count,Math.round(overview.userCount*1.12)],seed)),
      hourly:withShares(hourly).map(row=>({
        label:row.label,...Object.fromEntries(Object.entries(row.shares).map(([key,share])=>[key,share*10]))
      })),
      dayNight:withShares(dayNight),
      sex:rows(['男性','女性'],[47,53],[1000,1000,1000],seed),
      age:ageBands.map((label,index)=>({label,value:ages[index]/10})),
      capacity:Object.fromEntries(sectors.map((sector,index)=>[sector,rows(['高','中','低'],[21,41,38],[1000,1000,1000],seed+index*2)])),
      cities:rows(cities,[28,17,13,11,10,8,7,6],[870,890,910],seed)
        .map((row,index)=>({...row,coord:cityCoordinates[index]}))
    };
  }

  return {firstDay,latestDay,holidays,measures,sectors,mapping,intervalText,sample};
})();
