import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkIngredients } from '../src/match.js';
import { OffClient } from '../src/off.js';
import type { AllergenId } from '../src/lexicon/index.js';
const status=(text:string,id:AllergenId)=>checkIngredients(text,[id]).status;
describe('a negative statement ends with its line',()=> {
  it.each([
    ['Free from milk\nwheat flour, water','wheat'],
    ['Free from milk\r\nwheat flour, water','wheat'],
    ['Contains no eggs\n\nwheat flour, milk','milk'],
    ['Sans gluten\nlait, sucre','milk'],
    ['不含牛奶\n小麦粉、砂糖','wheat'],
    ['小麦\n乳を含まない','wheat'],
    ['Ingredients: milk\nfree from peanuts','milk'],
  ] as const)('reports %j / %s',(text,id)=>expect(status(text,id)).toBe('contains'));
  it.each([
    ['Free from\nmilk','milk'],
    ['Free from milk,\nwheat and eggs','wheat'],
    ['Free from milk\nand wheat','wheat'],
    ['Free from milk and\nwheat','wheat'],
    ['Does not\ncontain milk','milk'],
    ['乳、\n小麦を含まない','milk'],
    ['乳\nを含まない','milk'],
    ['乳\n不使用','milk'],
    ['milk-\nfree','milk'],
  ] as const)('keeps a wrapped negative together: %j / %s',(text,id)=>expect(status(text,id)).toBe('not_found'));
  it('keeps a precaution across wrapped lines',()=>expect(status('May contain peanuts\nmilk','milk')).toBe('may_contain'));
});
describe('soy milk and infants are not dairy',()=> {
  it.each(['原材料: 豆乳','調製豆乳、砂糖','無調整豆乳','乳児用','乳幼児向け'])('%s',text=>expect(status(text,'milk')).toBe('not_found'));
  it.each(['豆乳、乳','豆乳、牛乳','豆乳クリーム','大豆乳成分を含む','小豆乳糖','乳成分','脱脂粉乳'])('still reports %s',text=>expect(status(text,'milk')).toBe('contains'));
});
describe('a very long Retry-After',()=> {
  afterEach(()=>vi.useRealTimers());
  it.each(['99999999','999999999999','3600'])('rejects later calls at once instead of hanging: %s',async seconds=> {
    vi.useFakeTimers(); vi.setSystemTime(new Date(Date.now()+40*86_400_000));
    vi.resetModules(); const { OffClient:Client }=await import('../src/off.js');
    const f=vi.fn<typeof fetch>().mockResolvedValue(new Response('',{status:429,headers:{'Retry-After':seconds}}));
    const client=new Client({fetch:f});
    const first=client.lookupBarcode('12345678').catch(e=>e); await vi.advanceTimersByTimeAsync(5_000);
    expect(await first).toMatchObject({status:429});
    let second:unknown; void client.lookupBarcode('12345678').catch(e=>{second=e;}); await vi.advanceTimersByTimeAsync(10_000);
    expect(second).toMatchObject({name:'OffError',status:429});
    expect((second as {retryAfterMs:number}).retryAfterMs).toBeGreaterThan(60_000);
    expect((second as {retryAfterMs:number}).retryAfterMs).toBeLessThanOrEqual(86_400_000);
    expect(f).toHaveBeenCalledTimes(1);
    void OffClient;
  });
});
