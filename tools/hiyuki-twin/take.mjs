export const kit=process.argv[2]
if(!['unity','jade','violet','moon','star'].includes(kit)) throw Error('choose unity or jade')
export const dir='work/hiyuki-twin/'+kit+'/'
export const take=await import('./'+kit+'.mjs')
