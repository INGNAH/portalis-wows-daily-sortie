import type { Region } from '../../shared/types.js';
import { REGION_CONFIG } from '../config.js';
export interface WgResponse<T> { status: string; data: T; meta?: { page_total?: number }; error?: { message?: string; code?: number }; }
export async function wgRequest<T>(region: Region, applicationId: string, path: string, params: Record<string,string> = {}, auth=false): Promise<WgResponse<T>> {
 const body=new URLSearchParams({application_id:applicationId,...params});
 const base=auth?REGION_CONFIG[region].auth:REGION_CONFIG[region].api;
 // Tokens always travel in the POST body, never in URLs or application logs.
 const response=await fetch(`${base}${path}`,{method:'POST',body,signal:AbortSignal.timeout(20000)});
 if (!response.ok) throw new Error(`WG HTTP ${response.status}`);
 const json=await response.json() as WgResponse<T>;
 if(json.status!=='ok') throw new Error(`WG 请求失败 (${json.error?.code ?? 'unknown'})`);
 return json;
}
