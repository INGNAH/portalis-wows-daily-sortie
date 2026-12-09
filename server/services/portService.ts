import type { ApiPortResponse, PortShip, Region } from '../../shared/types.js';
import { getEncyclopediaMap, type EncyclopediaMap } from './encyclopediaCache.js';
import { wgRequest } from './wgClient.js';
export interface ShipStats {ship_id:number;in_garage?:boolean;battles?:number;last_battle_time?:number;pvp?:{battles?:number;wins?:number;damage_dealt?:number};}
export function mergePortData(portShipIds: number[] | null | undefined, statsList: ShipStats[], encyclopediaMap: EncyclopediaMap, nowSec:number):{ships:PortShip[];unmatchedShipIdsCount:number} {
 const stats=new Map(statsList.map(s=>[s.ship_id,s])), ids=[...new Set(portShipIds??statsList.filter(s=>s.in_garage!==false).map(s=>s.ship_id))];
 const ships:PortShip[]=[];let unmatchedShipIdsCount=0;
 for(const id of ids){const e=encyclopediaMap[id];if(!e){unmatchedShipIdsCount++;continue;}const s=stats.get(id),pvpBattles=s?.pvp?.battles??0,pvpWins=s?.pvp?.wins??0,battles=s?.battles??pvpBattles,lastBattleTime=battles>0&&(s?.last_battle_time??0)>0?s!.last_battle_time!:null;
 ships.push({shipId:id,name:e.name,originalName:e.originalName,tier:e.tier,type:e.type,nation:e.nation,category:e.is_premium?'premium':e.is_special?'special':'silver',isPremium:!!e.is_premium,isSpecial:!!e.is_special,battles,pvpBattles,pvpWins,pvpWinRate:pvpBattles?100*pvpWins/pvpBattles:null,avgDamage:pvpBattles?(s?.pvp?.damage_dealt??0)/pvpBattles:null,lastBattleTime,daysSinceLastBattle:lastBattleTime===null?null:Math.max(0,Math.floor((nowSec-lastBattleTime)/86400)),images:e.images});}
 return {ships,unmatchedShipIdsCount};
}
export async function fetchUserPort(region:Region,applicationId:string,accountId:string,accessToken:string,nickname:string):Promise<ApiPortResponse>{
 const params={account_id:accountId,access_token:accessToken};
 const [info,stats,encyclopedia]=await Promise.all([wgRequest<Record<string,{private?:{port?:number[]}}|null>>(region,applicationId,'/wows/account/info/',{...params,extra:'private.port'}),wgRequest<Record<string,ShipStats[]|null>>(region,applicationId,'/wows/ships/stats/',{...params,in_garage:'1'}),getEncyclopediaMap(region,applicationId)]);
 const merged=mergePortData(info.data[accountId]?.private?.port,stats.data[accountId]??[],encyclopedia,Date.now()/1000);
 return {source:'wargaming',region,accountId,nickname,fetchedAt:Date.now(),totalInPort:merged.ships.length+merged.unmatchedShipIdsCount,...merged};
}
