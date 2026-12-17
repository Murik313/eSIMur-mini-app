/* Mock-режим ?mock=1: без Telegram и backend. Подменяет api() готовыми ответами, все статусы заказа.
   ?mock=1&start=order_mock-issued открывает экран заказа (имитация startapp). */
(function(){
// Mock только на localhost/127.0.0.1: на боевом домене ?mock игнорируется.
if(!['localhost','127.0.0.1'].includes(location.hostname)||!new URLSearchParams(location.search).has('mock')) return;
const QR='iVBORw0KGgoAAAANSUhEUgAAAMYAAADGAQAAAACh4MLwAAABnElEQVR4nO2YMW4cMQxFn5YDbMm5gY/CuUGOZPhmmqPMDThlAA1+Cu0mQWADQQqHhdmoYPMgfn5KbOL9uG4fJOArAygBLFGGSZYBQIwSbCHJpOGSNFwmKSuw3YDWNtjvR7vW3Y6Nsy2fTPB+LI/z3MzVnOa5fC7B32SudQcs/x/Bn7EAggXGstnx7fuauDgrsN1gb61B3DOA+7FdrbW1BttsTxgA+7UiSeoF2FCGMiCkbhnT7mp4CMoAJEEM76YOjCreC4Tl7NCwfHLWYDN1qZu6EryXmQsoGS68jykzZi+oBlvMxpQ6LpMAK8I2kTIghkvqVOnTG+fr09xYztbaq2VcawXvZV6UJcMf/ib1MnoD7w/9e7cMy8BrsElKcFmCSxnDi3jIDcClY7tWBvsCC3sVvSUQJpn68A5AVJlZM+bM8g6hLOJvN87WWlvmXZ0b87l5bjVq+uuf9fPeqtQ0A8IyTN0ypgmPEh7yzPjbOLcxPw4uOyrU9Ld/1ktvL2+DsKzjIU+9zbdcgvcyeoO5D9Fz21BFb+1rx/VPmR9Rn0XM5CjzzwAAAABJRU5ErkJggg==';
const tariffs=[
 {id:'t-tr-5',country_code:'TR',country:'Турция',data:'5 GB',days:15,price:790},
 {id:'t-tr-5-premium',country_code:'TR',country:'Турция',data:'5 GB',days:15,price:790,variant:'Premium'},
 {id:'t-tr-10',country_code:'TR',country:'Турция',data:'10 GB',days:30,price:1290},
 {id:'t-th-unl',country_code:'TH',country:'Таиланд',data:'unlimited',days:7,price:1590},
 {id:'t-eu-3',country_code:'EU',country:'Европа',data:'3 GB',days:7,price:590}];
const T=id=>tariffs.find(t=>t.id===id);
const tar=t=>({id:t.id,name:t.country+' '+t.data,country:t.country,country_code:t.country_code,data:t.data,days:t.days});
const esim={iccid:'8901260000000000001',qr_png_base64:QR,lpa:'LPA:1$smdp.example.com$MOCK-ACT-1234',smdp_address:'smdp.example.com',activation_code:'MOCK-ACT-1234',install_url:'https://esimsetup.apple.com/esim_qrcode_provisioning?carddata=LPA:1$smdp.example.com$MOCK-ACT-1234'};
const STAT=['pending_payment','paid','issuing','issued','issue_failed','canceled','refunded'];
const flow={}; // id -> счётчик опросов для сценария mock-flow
function order(id){
  const m=/^mock-(.+)$/.exec(id); if(!m) return null;
  let st=m[1]; let t=tariffs[0];
  if(st==='flow'){ flow[id]=(flow[id]||0)+1; st=['pending_payment','pending_payment','paid','issuing','issued'][Math.min(flow[id]-1,4)]; t=tariffs[1]; }
  else if(!STAT.includes(st)) return null;
  return {order_id:id,status:st,tariff:tar(t),amount:t.price*100,created_at:new Date().toISOString(),esim:st==='issued'?esim:null};
}
window.__mockApi=async function(path,method,body){
  await new Promise(r=>setTimeout(r,250));
  if(path==='/catalog') return {tariffs};
  if(path==='/country-prices') return {prices:{TR:790,TH:1590,EU:590},tariffs};
  if(path==='/me') return {first_name:'Тест'};
  if(path==='/checkout'&&method==='POST'){
    if(body.email==='limit@x.ru'){ const e=new Error('429'); e.status=429; throw e; }
    if(body.email==='fail@x.ru'){ const e=new Error('Ошибка сервера: 502'); e.status=502; throw e; }
    const t=T(body.tariff_id); if(!t){ const e=new Error('x'); e.status=404; e.detail='Тариф не найден'; throw e; }
    return {order_id:'mock-flow',access_token:null,payment_url:'https://example.com/pay',amount:body.email==='price@x.ru'?t.price*100+10000:t.price*100,currency:'RUB'};
  }
  if(path.startsWith('/checkout/')){ const o=order(decodeURIComponent(path.slice(10))); if(!o){ const e=new Error('404'); e.status=404; throw e;} return o; }
  if(path==='/my-esims'){
    if(new URLSearchParams(location.search).get('empty')) return {items:[]};
    return {items:[...STAT].reverse().map((s,i)=>{ const o=order('mock-'+s); return {order_id:o.order_id,status:s,tariff:tar(tariffs[i%4]),created_at:new Date(Date.now()-i*86400000).toISOString(),esim:o.esim}; })};
  }
  if(path==='/orders') return {orders:[]};
  const e=new Error('Ошибка сервера: 404'); e.status=404; throw e;
};
})();
