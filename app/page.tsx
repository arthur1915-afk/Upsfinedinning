"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import SiteLayout from "@/components/site-layout";
import {ArrowRight,ChevronLeft,ChevronRight} from "lucide-react";

const slides=[
 {type:"FOOD",title:"A feast worth sharing.",name:"Premium Feast Platter",image:"https://static.wixstatic.com/media/f00e61_cd72382661dd434cb7efe3ed608a18d5~mv2.jpg/v1/fill/w_862%2Ch_785%2Cal_c%2Cq_85%2Cenc_auto/f00e61_cd72382661dd434cb7efe3ed608a18d5~mv2.jpg"},
 {type:"FOOD",title:"Fresh from the sea.",name:"Seafood Boil",image:"https://britneybreaksbread.com/wp-content/uploads/2022/06/seafood-boil.jpg"},
 {type:"FOOD",title:"Flavours from the grill.",name:"BBQ Fish",image:"https://www.afrotribes.ca/public/images/8ca21085b5d0e0cbb173491efd87e5af.jpg"},
 {type:"DRINKS",title:"Raise a glass.",name:"V12 Orange Margarita",image:"https://www.kroger.com/content/v2/binary/recipe/images/5bbe35c79da07c6d5193a197-original.jpg"},
 {type:"DRINKS",title:"A little tropical refreshment.",name:"Strawberry Banana Smoothie",image:"https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=1200&q=85"},
 {type:"DRINKS",title:"Good company, great drinks.",name:"Smirnoff Ice",image:"https://res.cloudinary.com/promenade-prod/image/upload/b_rgb%3Affffff%2Cc_pad%2Cd_alcohol%3Avendor%3Aglobal%3Acatalog%3Aproduct%3Aimage-placeholder.png%2Cdpr_2.0%2Cf_auto%2Cfl_preserve_transparency%2Ch_450%2Cq_auto%2Cw_450/v1623282038/alcohol/vendor/100181/catalog/product/2/0/20210609044013_file_60c0eeed6438d_60c0ef03574aa.jpeg"}
];
export default function HomePage(){
 const [active,setActive]=useState(0);
 useEffect(()=>{const timer=window.setInterval(()=>setActive(i=>(i+1)%slides.length),5500);return()=>window.clearInterval(timer)},[]);
 const slide=slides[active];
 const move=(direction:number)=>setActive(i=>(i+direction+slides.length)%slides.length);
 return <SiteLayout><Link href="/admin/dashboard" aria-label="Staff administration" className="noir-admin-corner">STAFF</Link><section className="noir-hero"><div className="noir-hero-photo"/><div className="container relative z-10 grid min-h-[680px] items-center py-24 lg:grid-cols-[1fr_.8fr]"><div className="max-w-[700px]"><p className="noir-kicker">KADUNA’S TABLE FOR EVERY OCCASION</p><h1 className="noir-title">Bold flavours.<br/><em>Beautifully served.</em></h1><p className="mt-7 max-w-[450px] text-sm leading-7 text-white/65">From generous Nigerian favourites and sizzling grills to seafood boils and sharing platters — discover the taste of UP&apos;s Fine Dinning.</p><div className="mt-9 flex flex-wrap gap-3"><Link href="/menu" className="noir-gold-button">Explore the menu <ArrowRight size={15}/></Link><Link href="/reservations" className="noir-outline-button">Reserve a table</Link></div></div><div className="noir-hero-aside"><div className="home-slideshow"><div className="home-slide-image" style={{backgroundImage:"linear-gradient(0deg,rgba(8,8,7,.78),rgba(8,8,7,.04) 65%),url('"+slide.image+"')"}} key={slide.image}/><div className="home-slide-copy"><span>{slide.type}</span><h2>{slide.title}</h2><p>{slide.name}</p></div><div className="home-slide-controls"><button aria-label="Previous slide" onClick={()=>move(-1)}><ChevronLeft size={17}/></button><span>{String(active+1).padStart(2,"0")} / {String(slides.length).padStart(2,"0")}</span><button aria-label="Next slide" onClick={()=>move(1)}><ChevronRight size={17}/></button></div></div><div className="home-slide-dots">{slides.map((item,i)=><button key={item.name} aria-label={"Show "+item.name} onClick={()=>setActive(i)} className={i===active?"active":""}/>)}</div><p className="aside-caption">FOOD · DRINKS · GOOD COMPANY</p></div></div></section></SiteLayout>
}
