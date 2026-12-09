import type { PortShip, ShipClass } from '@shared/types';
import { mulberry32 } from '../core/randomizer';

// Demonstration roster: real named flagships followed by clearly marked fictional refits.
const roster: Array<[string, ShipClass, number, string]> = [
 ['japan','Battleship',10,'大和|敷岛|萨摩|武藏|天城|出云'],
 ['japan','Destroyer',10,'岛风|春云|疾风|秋月|北风|阳炎|吹雪|睦月'],
 ['japan','Cruiser',10,'藏王|吉野|吾妻|最上|妙高|青叶|古鹰|球磨|天龙'],
 ['japan','AirCarrier',10,'白龙|信浓|翔鹤|龙骧|凤翔'],['japan','Submarine',8,'伊-56'],
 ['usa','Battleship',10,'蒙大拿|俄亥俄|佛蒙特|缅因|衣阿华|密苏里|麻萨诸塞|北卡罗来纳|科罗拉多|新墨西哥|纽约|怀俄明|南卡罗来纳'],
 ['usa','Cruiser',10,'得梅因|塞勒姆|安纳波利斯|伍斯特|阿拉斯加|波多黎各|巴尔的摩|克利夫兰|海伦娜|奥马哈|圣路易斯'],
 ['usa','Destroyer',10,'基林|萨默斯|谢尔曼|弗莱彻|本森|马汉|法拉格特|克莱姆森'],
 ['usa','AirCarrier',10,'中途岛|罗斯福|埃塞克斯|列克星敦|突击者|兰利'],['usa','Submarine',10,'巴劳鱵|猫鲨|鲑鱼|抹香鲸'],
 ['germany','Battleship',10,'大选帝侯|普鲁士|施里芬|汉诺威|梅克伦堡|提尔皮茨|俾斯麦|沙恩霍斯特|格奈森瑙|巴伐利亚|国王|皇帝|拿骚'],
 ['germany','Cruiser',10,'兴登堡|克劳塞维茨|埃吉尔|美因茨|罗恩|希佩尔海军上将|欧根亲王|约克|纽伦堡|柯尼斯堡|科尔贝格|德累斯顿'],
 ['germany','Destroyer',10,'埃尔宾|Z-52|Z-46|Z-23|Z-31|马斯|恩斯特·盖德'],['germany','AirCarrier',10,'里希特霍芬|齐柏林伯爵|奥古斯特·冯·帕塞瓦尔|威悉'],['germany','Submarine',10,'U-4501|U-2501|U-190|U-69'],
 ['ussr','Battleship',10,'克里姆林|乌沙科夫|光荣|苏联|符拉迪沃斯托克|锡诺普|伊兹梅尔|彼得大帝|甘古特'],
 ['ussr','Cruiser',10,'彼得罗巴甫洛夫斯克|斯大林格勒|莫斯科|亚历山大·涅夫斯基|斯摩棱斯克|里加|塔林|恰巴耶夫|肖尔斯|布琼尼|基洛夫|奥兰'],
 ['ussr','Destroyer',10,'雷暴|哈巴罗夫斯克|德尔尼|塔什干|乌达洛伊|基辅|明斯克|愤怒'],['ussr','AirCarrier',10,'纳希莫夫海军上将|波贝达|谢罗夫|共青团员'],
 ['uk','Battleship',10,'征服者|圣文森特|蹂躏|雷神|无敌|狮|君主|乔治五世|纳尔逊|胡德|伊丽莎白女王|厌战|铁公爵'],
 ['uk','Cruiser',10,'米诺陶|歌利亚|普利茅斯|贝法斯特|海王星|德雷克|爱丁堡|斐济|利安德|翡翠|黑天鹅'],
 ['uk','Destroyer',10,'大胆|勇敢|日德兰|闪电|雅维斯|伊卡洛斯|阿卡司塔'],['uk','AirCarrier',10,'马耳他|无畏|怨仇|皇家方舟|暴怒|竞技神'],['uk','Submarine',10,'长尾鲨|不倦|鲟鱼'],
 ['france','Battleship',10,'共和国|勃艮第|帕特里|让·巴尔|阿尔萨斯|黎塞留|里昂|诺曼底|布列塔尼|孤拔'],
 ['france','Cruiser',10,'亨利四世|孔代|马赛|瑟堡|布雷斯特|圣路易|查理·马特|阿尔及利亚|拉加利索尼埃|埃米尔·贝尔汀'],
 ['france','Destroyer',10,'克莱贝尔|玛索|莫加多尔|空想|沃克兰|猎豹|美洲豹'],['france','AirCarrier',6,'贝阿恩'],
 ['italy','Battleship',10,'克里斯托弗·哥伦布|西西里|朱塞佩·威尔第|马可·波罗|勒班陀|维托里奥·维内托|罗马|卡拉乔洛|安德烈亚·多里亚|加富尔伯爵'],
 ['italy','Cruiser',10,'威尼斯|那不勒斯|布林迪西|阿马尔菲|扎拉|特伦托|蒙特库科利'],['italy','Destroyer',10,'保罗·埃米利奥|阿蒂利奥·雷戈洛|亚得里亚|库尼贝尔蒂|塔里戈'],
 ['pan_asia','Cruiser',8,'哈尔滨|济南|大连|兴安|黄河|重庆|宁海'],['pan_asia','Destroyer',10,'岳阳|吕顺|洛阳|忠武|咸阳|建威|鞍山|阜顺'],
 ['europe','Destroyer',10,'哈兰|斯莫兰|格但斯克|拉格纳|厄斯特约特兰|厄兰|斯科讷|维斯比|布莱斯卡维卡'],
 ['spain','Cruiser',10,'卡斯蒂利亚|安达卢西亚|加泰罗尼亚|阿斯图里亚斯|加那利|巴利阿里|塞韦拉海军上将'],
 ['netherlands','Cruiser',10,'金狮|七省|约翰·德·维特|哈勒姆|埃因霍温|基克敦|德鲁伊特'],['netherlands','Destroyer',9,'乌得勒支|特罗姆普'],
 ['commonwealth','Cruiser',10,'布里斯班|刻耳柏洛斯|珀斯|霍巴特|奥克兰|德里'],['commonwealth','Destroyer',10,'吸血鬼 II|吸血鬼|海达人|休伦'],
 ['pan_america','Battleship',10,'自由|泛美洛斯安第斯|伊皮兰加|米纳斯吉拉斯|里约热内卢'],['pan_america','Cruiser',10,'圣马丁|桑坦德|伊格纳西奥·阿连德|科罗内尔·博洛涅西|拉阿根廷|阿尔米兰特·巴罗佐']
];
const superShips = new Set('萨摩|缅因|安纳波利斯|汉诺威|克劳塞维茨|乌沙科夫|蹂躏|帕特里|孔代|西西里'.split('|'));
const tierOverrides: Record<string,number> = { 武藏:9,天城:8,出云:9,衣阿华:9,密苏里:9,麻萨诸塞:8,阿拉斯加:9,提尔皮茨:8,俾斯麦:8,沙恩霍斯特:7,美因茨:8,埃吉尔:9,贝法斯特:7,哈尔滨:8,济南:10,大连:9,兴安:6,洛阳:8,乌得勒支:9,特罗姆普:10,七省:8,金狮:10,珀斯:6,吸血鬼:3,奥兰:1,黑天鹅:1,贝阿恩:6 };
const historicalTiers: Record<number,string> = {
 1:'奥兰|黑天鹅',
 2:'天龙|德累斯顿|吸血鬼',
 3:'圣路易斯|南卡罗来纳|拿骚|科尔贝格|宁海|德鲁伊特',
 4:'球磨|怀俄明|克莱姆森|兰利|凤翔|皇帝|甘古特|竞技神|孤拔|共青团员',
 5:'古鹰|睦月|纽约|奥马哈|柯尼斯堡|国王|基洛夫|愤怒|彼得大帝|铁公爵|翡翠|阿卡司塔|布列塔尼|埃米尔·贝尔汀|美洲豹|加富尔伯爵|蒙特库科利|建威|重庆|维斯比|里约热内卢',
 6:'青叶|吹雪|龙骧|新墨西哥|法拉格特|纽伦堡|巴伐利亚|恩斯特·盖德|威悉|U-69|布琼尼|伊兹梅尔|谢罗夫|伊丽莎白女王|厌战|利安德|伊卡洛斯|暴怒|皇家方舟|鲟鱼|诺曼底|拉加利索尼埃|猎豹|安德烈亚·多里亚|特伦托|黄河|鞍山|阜顺|斯科讷|珀斯|加那利|拉阿根廷|抹香鲸',
 7:'妙高|科罗拉多|海伦娜|马汉|格奈森瑙|约克|马斯|Z-31|肖尔斯|锡诺普|明斯克|乔治五世|纳尔逊|胡德|斐济|雅维斯|里昂|阿尔及利亚|沃克兰|卡拉乔洛|扎拉|塔里戈|海达人|休伦|埃因霍温|阿斯图里亚斯',
 8:'秋月|阳炎|最上|翔鹤|北卡罗来纳|巴尔的摩|克利夫兰|本森|列克星敦|希佩尔海军上将|欧根亲王|Z-23|齐柏林伯爵|奥古斯特·冯·帕塞瓦尔|符拉迪沃斯托克|塔林|恰巴耶夫|基辅|波贝达|君主|爱丁堡|闪电|怨仇|不倦|黎塞留|查理·马特|瑟堡|空想|维托里奥·维内托|罗马|阿马尔菲|库尼贝尔蒂|咸阳|厄兰|哈勒姆|加泰罗尼亚|伊格纳西奥·阿连德|伊皮兰加|鲑鱼',
 9:'北风|吾妻|弗莱彻|罗恩|Z-46|U-190|苏联|里加|塔什干|乌达洛伊|狮|海王星|德雷克|日德兰|让·巴尔|阿尔萨斯|圣路易|布雷斯特|莫加多尔|朱塞佩·威尔第|马可·波罗|勒班陀|布林迪西|保罗·埃米利奥|亚得里亚|忠武|厄斯特约特兰|约翰·德·维特|安达卢西亚|桑坦德|泛美洛斯安第斯',
};
for(const [tier,names] of Object.entries(historicalTiers))for(const name of names.split('|'))tierOverrides[name]=Number(tier);
const premiumNames=new Set('武藏|密苏里|麻萨诸塞|阿拉斯加|提尔皮茨|沙恩霍斯特|埃吉尔|美因茨|欧根亲王|贝法斯特|厌战|胡德|纳尔逊|皇家方舟|让·巴尔|罗马|大连|洛阳|鞍山|黄河|珀斯|海达人|乌得勒支|七省|朱塞佩·威尔第|伊-56'.split('|'));
const specialNames=new Set('敷岛|吉野|吾妻|疾风|俄亥俄|塞勒姆|波多黎各|萨默斯|谢尔曼|罗斯福|猫鲨|大选帝侯|梅克伦堡|U-4501|光荣|斯大林格勒|莫斯科|斯摩棱斯克|哈巴罗夫斯克|雷神|普利茅斯|马耳他|勃艮第|玛索|那不勒斯|保罗·埃米利奥|吕顺|斯莫兰|拉格纳|特罗姆普|布里斯班|吸血鬼 II'.split('|'));
export function createDemoPortShips(): PortShip[] {
 const random = mulberry32(20261209);
 const bases = roster.flatMap(([nation,type,tier,names]) => names.split('|').map(name => ({ name,nation,type,tier: superShips.has(name) ? 11 : tierOverrides[name] ?? tier })));
 const entries = [...bases];
 // Refit labels are intentionally visible: these are demo ships, not a live encyclopedia.
 for (let i=0;entries.length<700;i++) { const base=bases[i%bases.length]; entries.push({...base,name:`${base.name} · ${['早期型','改装型','试验型'][Math.floor(i/bases.length)]}`,tier:1+(i%11)}); }
 const epoch = Math.floor(new Date().setHours(0,0,0,0)/1000);
 return entries.map((s,i):PortShip => {
   const slot=(i*137)%700, battles=slot<120?0:1+Math.floor(random()*900);
   const days=battles===0?null:slot<340?30+Math.floor(random()*700):Math.floor(random()*30);
   const pvpBattles=battles===0?0:Math.floor(battles*(0.65+random()*0.35)), pvpWins=Math.floor(pvpBattles*(0.4+random()*0.25));
   const category=s.tier===11||specialNames.has(s.name)?'special':premiumNames.has(s.name)?'premium':i>=bases.length?(i%7===0?'special':i%4===0?'premium':'silver'):'silver';
   return {...s,shipId:900000001+i,category,isPremium:category==='premium',isSpecial:category==='special',battles,pvpBattles,pvpWins,pvpWinRate:pvpBattles?100*pvpWins/pvpBattles:null,avgDamage:pvpBattles?Math.floor(8000+s.tier*3500+random()*45000):null,lastBattleTime:days===null?null:epoch-days*86400,daysSinceLastBattle:days};
 });
}

