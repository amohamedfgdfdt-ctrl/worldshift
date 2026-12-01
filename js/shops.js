// Actual inventories for the farm -> factory -> shop -> customer chain.
// Internal transfers move goods, not treasury money. Only outside purchases,
// exports, customer sales, upkeep and wages affect the treasury.
import { TYPES } from './buildings.js';
import { clamp } from './utils.js';
export const SHOP = {
  range:66, cap:40, deliveryH:1.5, reorderAt:0.4,
  kinds:{
    shop_grocery:{item:'food',rate:0.30,base:3,wholesale:1.5,needsFarm:true},
    shop_cafe:{item:'drinks',rate:0.18,base:4,wholesale:1.6,needsFarm:true},
    shop_feed:{item:'feed',rate:0.10,base:5,wholesale:2.8,needsFarm:true},
    shop_spice:{item:'spice',rate:0.08,base:9,wholesale:5.5,needsFarm:false}
  }
};
export const shopState=b=>{
 const st=(b.state.shop ||= {});
 const defaults={stock:0,price:1,incoming:0,eta:0,sold:0,rev:0,cost:0,received:0,hourSold:0,wages:0,upkeep:0};
 for(const [k,v]of Object.entries(defaults))if(!Number.isFinite(st[k])||st[k]<0)st[k]=v;
 st.stock=Math.min(SHOP.cap,st.stock);st.incoming=Math.min(SHOP.cap,st.incoming);st.price=clamp(st.price,.6,1.6);st.source=['factory','import'].includes(st.source)?st.source:'none';
 return st;
};
export class ShopSim {
  constructor(world,economy){this.world=world;this.eco=economy;this.reset();}
  reset(){this.raw=0;this.goods={food:0,drinks:0,feed:0,spice:0};this.rate={rev:0,cost:0,profit:0,sold:0,shops:0,exports:0,produced:0};}
  serialize(){return {raw:this.raw,goods:{...this.goods}};}
  load(d={}){this.reset();this.raw=Number.isFinite(+d.raw)?clamp(+d.raw,0,400):0;for(const k of Object.keys(this.goods))this.goods[k]=Number.isFinite(+d.goods?.[k])?clamp(+d.goods[k],0,400):0;}
  shops(){return [...this.world.buildings.buildings.values()].filter(b=>TYPES[b.key]?.kind==='shop'&&(b.state.build??1)>=1);}
  step(gh,snap,staffFill=1){
    if(!(gh>0))return;
    const bs=this.world.buildings,shops=this.shops();
    const comp=b=>{const c=bs.accessCell(b);return c==null?-1:bs.net.label(c[0],c[1]);};
    const homes=[...bs.buildings.values()].filter(b=>TYPES[b.key]?.kind==='house'&&(b.state.build??1)>=1&&b.state.residents>0&&comp(b)>=0);
    const factory= [...bs.buildings.values()].filter(b=>TYPES[b.key]?.kind==='factory'&&(b.state.build??1)>=1&&comp(b)>=0);
    const farm= [...bs.buildings.values()].filter(b=>TYPES[b.key]?.kind==='farm'&&(b.state.build??1)>=1&&comp(b)>=0);
    const canSupply=factory.some(f=>farm.some(a=>comp(a)===comp(f)));
    this.raw=Math.min(400,this.raw+(canSupply?(snap.rawHarvest||0)*gh:0));
    const workers=snap.wf?.roles.factory.prod??0;
    const affordable=!this.eco.enforce||this.eco.funds>=0;
    const made=affordable?Math.min(this.raw,factory.length*24*workers*(snap.esat??1)*gh,Math.max(0,400-Object.values(this.goods).reduce((a,b)=>a+b,0))):0;
    this.raw-=made;for(const k of Object.keys(this.goods))this.goods[k]+=made/4;
    let rev=0,cost=0,sold=0,budget=Math.max(0,this.eco.funds),internal=0;
    const transport=snap.wf?.roles.transport;
    const logistics=transport?.slots?transport.prod:1;
    for(const b of shops){
      const K=SHOP.kinds[b.key],st=shopState(b),bc=comp(b);if(!K)continue;
      st.received ||= 0; st.wages ||= 0; st.upkeep ||= 0;
      st.wages += this.eco.enforce ? (snap.wf?.roles.shop.filled || 0) * (snap.wf?.wageRate || 0.35) * gh / Math.max(1,shops.length) : 0;
      st.upkeep += this.eco.enforce ? (b.key === 'shop_grocery' ? 4 : 3) * gh : 0;
      if(st.incoming>0&&bc>=0){st.eta-=gh*logistics;if(st.eta<=0){st.stock=Math.min(SHOP.cap,st.stock+st.incoming);st.received+=st.incoming;st.incoming=0;}}
      let customers=0;
      if(bc>=0)for(const h of homes){if(comp(h)!==bc||Math.hypot(h.x-b.x,h.z-b.z)>SHOP.range)continue;
        const rivals=shops.filter(q=>q.key===b.key&&comp(q)===bc&&Math.hypot(q.x-h.x,q.z-h.z)<=SHOP.range).length;
        customers+=h.state.residents/Math.max(1,rivals);
      }
      if(b.key==='shop_feed')customers=Math.min(customers,farm.filter(f=>comp(f)===bc).length*8);
      const demand=customers*K.rate*clamp(2-st.price,0.15,1.6)*gh;
      const units=affordable?Math.min(st.stock,demand*staffFill*(snap.esat??1)):0;
      const income=units*K.base*st.price;
      st.stock-=units;st.sold+=units;st.rev+=income;st.hourSold=units/gh;st.out=st.stock<0.5&&demand>0;
      rev+=income;sold+=units;
      if(bc>=0&&st.incoming<=0&&st.stock<SHOP.cap*SHOP.reorderAt&&logistics>0){
        const qty=Math.max(0,Math.floor(SHOP.cap-st.stock));
        const local=factory.some(f=>comp(f)===bc);
        const take=local?Math.min(qty,this.goods[K.item]):0;
        if(take>=1){this.goods[K.item]-=take;st.incoming=take;st.eta=SHOP.deliveryH;st.source='factory';internal+=take;}
        else if(!local){ // outside supplier is explicit, paid and never creates free inventory
          const price=qty*K.wholesale*1.5;
          if(!this.eco.enforce||budget>=price){budget-=price;st.cost+=price;cost+=price;st.incoming=qty;st.eta=SHOP.deliveryH*2;st.source='import';}
        }
      }
    }
    // Export only the share not retained for local shops. Internal transfers
    // never earn factory revenue a second time.
    let exports=0;
    for(const k of Object.keys(this.goods)){
      const reserve=shops.some(b=>SHOP.kinds[b.key]?.item===k)?SHOP.cap:0;
      const qty=Math.min(Math.max(0,this.goods[k]-reserve),made/4);
      this.goods[k]-=qty;exports+=qty*3.75;
    }
    this.rate={rev:rev/gh,cost:cost/gh,profit:(rev-cost)/gh,sold:sold/gh,shops:shops.length,exports:exports/gh,produced:made/gh,internal:internal/gh};
  }
}
