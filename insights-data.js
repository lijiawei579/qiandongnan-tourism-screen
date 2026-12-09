'use strict';

const insightsData = (() => {
  const common = [
    ['sex_dist','性别分布','ring','女性|男性',[54,46]],
    ['age_dist','年龄分布','pie','19–24岁|25–34岁|35–44岁|45–54岁|55岁及以上',[16,36,25,15,8]],
    ['occupation_dist','职业分布','bars','公司职员|商业服务职员|自由职业|教职工|医护人员|其他',[39,22,12,9,7,11]],
    ['company_type_dist','行业分布','bars','餐饮服务|教育|商业贸易|网络科技|医疗卫生|公共事业服务|其他',[23,17,16,14,12,8,10]],
    ['education_dist','学历分布','columns','初高中|专科|本科|硕士|博士',[23,29,38,8,2]],
    ['property_level_dist','资产等级','columns','工薪|小康|中产|富人',[31,39,23,7]],
    ['consumption_level_dist','消费水平','columns','低|中|高|超高',[21,46,27,6]],
    ['pmnt_adcode_dist','常驻区县分布','county','凯里市|雷山县|镇远县|黎平县|从江县|其他区县',[24,18,11,8,6,33]],
    ['pmnt_city_dist','常驻城市分布','bars','贵阳市|凯里市|长沙市|重庆市|广州市|其他城市',[22,18,11,9,8,32]]
  ];
  const travel = [
    ...common,
    ['local_other_dist','搜索／导航时本外市分布','stack','本市|外市',[61,39]],
    ['local_adcode_dist','本市行为行政区','county','凯里市|雷山县|台江县|丹寨县|麻江县|其他县市',[36,19,12,10,8,15]],
    ['other_adcode_dist','外市行为行政区','bars','南明区|观山湖区|花溪区|开福区|天河区|其他区县',[24,19,14,11,7,25]],
    ['local_distance_dist','本市行为距离','columns','0–1 km|1–3 km|3–5 km|5–8 km|8–10 km|10 km以上',[15,29,24,16,9,7]]
  ];
  const fence = [...common,
    ['pmnt_province_dist','常驻省份分布','bars','贵州省|湖南省|广东省|四川省|重庆市|其他省份',[45,15,13,8,7,12]]
  ];
  const batchGroups = [
    ['basis','基础属性',[
      ['age','年龄分布','pie'],['sex','性别分布','ring'],['education','学历分布','columns'],
      ['stage_of_life','人生阶段','ring'],['marital_status','婚育状态','ring'],['yt_occupation','职业大类','bars'],
      ['company_type','行业分布','bars'],['age_10','年龄分布 · 10 段','columns']
    ]],
    ['assets','资产消费',[
      ['property_level_new','资产等级','columns'],['consumption_level_new','消费水平','columns'],
      ['dining_consum_level','餐饮消费水平','columns'],['has_car','车辆拥有情况','ring'],
      ['property_type','住宅类型','ring'],['housing_price_level','房价等级','columns'],['energy_type','车辆能源类型','bars']
    ]],
    ['geo','地理分布',[
      ['pmnt_province_list','常驻省份','bars'],['pmnt_city_list','常驻城市','bars'],
      ['yt_pmnt_adcode_list','常驻区县','county'],['act_province_list','活跃省份','bars'],['act_city_list','活跃城市','bars']
    ]],
    ['preferences','出行与文旅偏好',[
      ['holiday_trip_r3m','节假日出行偏好','bars'],['crosscity_trip_tool','长途交通偏好','bars'],
      ['travel_type','旅游偏好','ring'],['poi_m_scenic','风景名胜类型偏好','bars'],['poi_m_food','餐饮业态偏好','bars'],
      ['poi_m_hotel','住宿业态偏好','bars'],['poi_m_shop','购物业态偏好','bars']
    ]]
  ];

  function demoShares(labels, weights, key) {
    const seed=Array.from(key).reduce((sum,char)=>((sum*31)+char.codePointAt(0))>>>0,0);
    const varied=weights.map((weight,index)=>weight*(1+.21*Math.sin(seed+index*2.1)));
    const total=varied.reduce((sum,weight)=>sum+weight,0);
    let remaining=1000;
    return labels.map((label,index)=>{
      const value=index===labels.length-1?remaining:Math.round(varied[index]*1000/total);
      remaining-=value;
      return {label,value:value/10};
    });
  }
  function profile(type, spot, mode, key) {
    if (!spot) return [];
    const record=(type==='search'?travel:fence).find(field=>field[0]===key);
    if (!record) return [];
    const [, , , labels, weights]=record;
    return demoShares(labels.split('|'),weights,`${spot.id}/${type}/${mode}/${key}`);
  }
  return {travel,fence,batchGroups,profile};
})();
