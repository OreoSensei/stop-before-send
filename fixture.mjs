export function event(type, id, at, extra = {}) {
  return {tenant:'sample', contact:'rider', campaign:'A', type, id, at, lo:at, hi:at,
    ...(type === 'dispatch' ? {step:id} : {}), ...extra}
}

export const incident = [
  event('read','read1',1),
  event('dispatch','a1',4),
  event('dispatch','b1',6,{campaign:'B'}),
  event('reply','reply1',7,{lo:3,hi:3}),
  event('reply','reply1',8,{lo:3,hi:3}),
  event('dispatch','a2',9),
  event('dispatch','b2',10,{campaign:'B'}),
  event('optout','stop1',11,{lo:5,hi:8}),
  event('dispatch','b3',12,{campaign:'B'}),
  event('mirror','mirror1',13),
  event('dispatch','c1',14,{contact:'pilot'}),
  event('dispatch','retry',15,{contact:'pilot',step:'c1'})
]
