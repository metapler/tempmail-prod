import dns from "dns/promises";
import { MxRecord } from "dns";

export async function resolveTxt(hostname: string): Promise<string[][]> {
  try {
    return await dns.resolveTxt(hostname);
  } catch {
    return [];
  }
}

export async function resolveMx(hostname: string): Promise<MxRecord[]> {
  try {
    return await dns.resolveMx(hostname);
  } catch {
    return [];
  }
}
