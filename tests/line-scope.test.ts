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
describe('a longer precaution match does not weaken a contained one',()=> {
  it.each([
    ['May contain nuts (without milk)\nCereals containing gluten','gluten'],
    ['Puede contener frutos secos (sin huevo)\nCereales que contienen gluten','gluten'],
    ['Puede contener frutos secos (sin huevo)\nIngredientes de leche','milk'],
    ['Può contenere frutta a guscio (senza uova)\ningredienti del latte','milk'],
    ['同一ラインで製造（未使用 卵） Cereals containing gluten','gluten'],
  ] as const)('%j / %s',(text,id)=>expect(status(text,id)).toBe('contains'));
});
describe('soy milk and infants are not dairy',()=> {
  it.each(['原材料: 豆乳','調製豆乳、砂糖','無調整豆乳','乳児用','乳幼児向け'])('%s',text=>expect(status(text,'milk')).toBe('not_found'));
  it.each(['豆乳、乳','豆乳、牛乳','豆乳クリーム','大豆乳成分を含む','小豆乳糖','乳成分','脱脂粉乳'])('still reports %s',text=>expect(status(text,'milk')).toBe('contains'));
});
describe('a lost separator does not hide milk',()=> {
  it.each([
    'えんどう豆乳成分','いんげん豆乳糖','枝豆乳糖','大豆乳成分','小豆乳糖',
    'えんどう豆乳たんぱく','えんどう豆乳粉','えんどう豆乳清','えんどう豆乳脂肪','えんどう豆乳製品',
    'えんどう豆乳、砂糖','枝豆乳、砂糖','そら豆乳','大豆乳、砂糖','小豆乳',
    '豆乳成分','豆乳糖','豆乳製品','豆乳たんぱく','豆乳脂肪','有機豆乳','黒豆乳',
    'えんどう 豆乳','えんどう\n豆乳','豆乳\n成分',
  ])('after a bean: %s',text=>expect(status(text,'milk')).toBe('contains'));
  it.each(['小麦粉、乳酸化防止剤','乳酸味料','乳化学調味料','砂糖、乳酸性リン酸塩','乳酸菌飲料','乳酸\n化防止剤','乳酸　化防止剤','乳酸\u200b化防止剤','乳化\n学調味料','乳酸菌\n飲料','乳酸菌末飲料'])('before an additive: %s',text=>expect(status(text,'milk')).toBe('contains'));
  it.each([
    '豆乳','豆乳、砂糖','豆乳（大豆）','成分無調整豆乳','砂糖・豆乳・食塩','豆乳飲料','豆乳を使用','豆乳入り','豆乳 50%','豆乳 、砂糖','原材料名 : 豆乳',
    '乳化剤（大豆由来）','乳化安定剤','乳化油脂','乳酸','乳酸、食塩','乳酸Ca','乳酸ナトリウム','乳酸カルシウム','乳酸菌','乳酸発酵','乳酸钙','乳酸菌（殺菌）',
  ])('still not milk: %s',text=>expect(status(text,'milk')).toBe('not_found'));
  it.each(['保存料未使用\n乳成分','保存料未使用、乳成分','保存料未使用 牛乳'])('after a note about something else: %s',text=>expect(status(text,'milk')).toBe('contains'));
  it.each(['未使用: 乳、卵','未使用：乳','乳未使用','乳・卵未使用'])('still negative: %s',text=>expect(status(text,'milk')).toBe('not_found'));
  it.each(['（一部に乳幼児の手の届かない所に保管）','（一部に乳児の手の届かない所に保管）','砂糖、乳\n幼児の手の届かない所に保管'])('before a storage note: %s',text=>expect(status(text,'milk')).toBe('contains'));
  it.each([['메밀','not_found'],['메밀밀','contains'],['메밀, 밀','contains']] as const)('buckwheat next to wheat: %s',(text,expected)=>expect(status(text,'wheat')).toBe(expected));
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
