import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { SeasonPlant } from './SeasonStory.jsx';
import './CinematicSeason.css';

const CHAPTERS = [
  { name:'The beginning', title:<>Great seasons<br />start <em>beneath us.</em></>, text:'In a handful of soil, a whole season is waiting. Every root, every leaf, every harvest begins here.', detail:'01 / SOIL & SEED' },
  { name:'A little promise', title:<>Small roots.<br /><em>Extraordinary potential.</em></>, text:'The first roots find their way. The first leaves find the light. The right knowledge helps you care for what comes next.', detail:'02 / ROOTS & GROWTH' },
  { name:'Read the signs', title:<>Every leaf<br />has <em>something to say.</em></>, text:'A spot. A curled edge. A change in colour. Look closer, share what you see, and take the guesswork out of your next step.', detail:'03 / CROP OBSERVATION' },
  { name:'Knowledge meets care', title:<>A clearer answer.<br /><em>A better next step.</em></>, text:'From photo-based conversations to practical crop-care guidance, our agronomy team helps you understand your options.', detail:'04 / EXPERT GUIDANCE' },
  { name:'Growing, together', title:<>Healthy plants.<br /><em>Prosperous farmers.</em></>, text:'The season keeps moving. So do we. Expert guidance, genuine inputs, and a team you can come back to.', detail:'05 / THE HARVEST' },
];

export default function CinematicSeason() {
  const sectionRef=useRef(null);
  const canvasRef=useRef(null);
  const lensRef=useRef(null);
  const rootLensRef=useRef(null);
  const [failed,setFailed]=useState(false);
  const [active,setActive]=useState(0);
  const [reduced,setReduced]=useState(false);

  useEffect(()=>{
    const section=sectionRef.current,canvas=canvasRef.current;
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    let mounted=true,renderer=null,frame=0,visible=true,current=0,target=0;
    let last=0,drawn=0,clock=0,slow=0,quality=1,idle=true;
    let pointer={x:0,y:0},look={x:0,y:0};
    const render=now=>{
      frame=0;
      if(!mounted||!visible||document.hidden){last=0;return;}
      const still=media.matches,gap=last?now-last:16,dt=Math.min(gap,60)/1000;
      last=now;
      const moving=Math.abs(target-current)>.0005||Math.abs(pointer.x-look.x)+Math.abs(pointer.y-look.y)>.004;
      // Slower phones first get a lighter picture, then movement only while scrolling.
      if(!still&&renderer){
        slow=gap>38&&gap<400?slow+1:Math.max(0,slow-1);
        if(slow>40){slow=0;if(quality>.6){quality-=.25;renderer.setQuality(quality);}else idle=false;}
      }
      // The idle breeze needs only about 30 frames a second.
      if(still||moving||now-drawn>30){
        const step=Math.min(now-drawn,60)/1000||dt;
        drawn=now;clock+=still?0:step;
        const ease=1-Math.exp(-step*8);
        current=still?1:moving?current+(target-current)*ease:target;
        look={x:look.x+(pointer.x-look.x)*ease,y:look.y+(pointer.y-look.y)*ease};
        try {
          const spots=renderer?.render(current,still?{x:0,y:0}:look,clock,still?{}:{leaf:lensRef.current,root:rootLensRef.current});
          if(spots){
            for(const name of ['leaf','root']){
              section.style.setProperty(`--${name}-x`,`${(spots[name].x*100).toFixed(2)}%`);
              section.style.setProperty(`--${name}-y`,`${(spots[name].y*100).toFixed(2)}%`);
            }
            section.dataset.roots=spots.rootOpen?'open':'';
          }
        } catch {setFailed(true);renderer?.dispose();renderer=null;}
        section.style.setProperty('--season-scroll',current.toFixed(4));
        section.style.setProperty('--season-gold',Math.max(0,(current-.76)/.24).toFixed(4));
        section.dataset.scene=String(Math.round(current*4));
      }
      if(!still&&(moving||(renderer&&idle)))frame=requestAnimationFrame(render);
      else last=0;
    };
    const schedule=()=>{if(!frame&&mounted)frame=requestAnimationFrame(render);};
    const update=()=>{
      const rect=section.getBoundingClientRect();
      document.body.classList.toggle('cinematic-story-visible',rect.bottom>80&&rect.top<window.innerHeight);
      const viewport=window.innerHeight-64;
      target=Math.max(0,Math.min(1,(64-rect.top)/Math.max(1,rect.height-viewport)));
      setActive(Math.round(target*4));
      setReduced(media.matches);
      if(media.matches)current=1;
      schedule();
    };
    const move=event=>{
      if(media.matches||event.pointerType==='touch')return;
      pointer={x:(event.clientX/window.innerWidth-.5)*2,y:(event.clientY/window.innerHeight-.5)*2};schedule();
    };
    const lost=event=>{event.preventDefault();setFailed(true);renderer?.dispose();renderer=null;};
    let initialise;
    const restored=()=>initialise?.();
    import('../lib/seasonWebGL.js').then(({createSeasonRenderer})=>{
      initialise=()=>{
        if(!mounted)return;
        try {renderer=createSeasonRenderer(canvas);renderer.setQuality(quality);setFailed(false);update();}catch {setFailed(true);}
      };
      initialise();
    }).catch(()=>{if(mounted)setFailed(true);});
    const observer=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)update();},{rootMargin:'100px'}):null;
    observer?.observe(section);
    const resizeObserver=typeof ResizeObserver!=='undefined'?new ResizeObserver(update):null;
    resizeObserver?.observe(section);
    window.addEventListener('scroll',update,{passive:true});
    window.addEventListener('resize',update);
    section.addEventListener('pointermove',move,{passive:true});
    media.addEventListener('change',update);
    document.addEventListener('visibilitychange',update);
    canvas.addEventListener('webglcontextlost',lost);
    canvas.addEventListener('webglcontextrestored',restored);
    update();
    return ()=>{
      mounted=false;cancelAnimationFrame(frame);observer?.disconnect();resizeObserver?.disconnect();renderer?.dispose();
      document.body.classList.remove('cinematic-story-visible');
      window.removeEventListener('scroll',update);window.removeEventListener('resize',update);
      section.removeEventListener('pointermove',move);media.removeEventListener('change',update);
      document.removeEventListener('visibilitychange',update);canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restored);
    };
  },[]);

  const jump=index=>{
    const chapter=sectionRef.current.querySelectorAll('.cinematic-chapter')[index];
    if(chapter)window.scrollTo({top:window.scrollY+chapter.getBoundingClientRect().top-64,behavior:reduced?'instant':'smooth'});
  };

  return <section className={`cinematic-season${failed?' is-fallback':''}${reduced?' is-reduced':''}`} ref={sectionRef} aria-label="One Crop, One Season: an interactive field journey">
    <div className="cinematic-stage">
      <div className="cinematic-visuals" aria-hidden="true">
      <div className="cinematic-landscape" />
      <div className="cinematic-mist" />
      <div className="cinematic-warmth" />
      <div className="cinematic-sun" />
      <canvas ref={canvasRef} className="cinematic-canvas" />
      {failed&&<div className="cinematic-fallback"><SeasonPlant progress={1} /></div>}
      <div className="cinematic-vignette" />
      <div className="cinematic-grain" />
      <div className="cinematic-lens is-root"><canvas ref={rootLensRef} /></div>
      <div className="cinematic-observation is-root"><span className="cinematic-card-eyebrow">LIFE AROUND THE ROOTS</span>
        <span className="cinematic-microbe is-good"><strong>Good microbes</strong><span>Feed and protect the roots</span></span>
        <span className="cinematic-microbe is-bad"><strong>Bad microbes</strong><span>Can cause root rot and wilt</span></span>
      </div>
      <div className="cinematic-lens"><canvas ref={lensRef} /><span /></div>
      <div className="cinematic-observation"><span className="cinematic-card-eyebrow">LOOK A LITTLE CLOSER</span><strong>Small signs.<br />Important questions.</strong><span>Share a clear crop photo.</span></div>
      <div className="cinematic-solution"><span className="cinematic-card-eyebrow">AV AGRO · EXPERT CARE</span><span className="cinematic-card-check">✓</span><strong>A conversation.<br />A clearer way forward.</strong><span>Crop details → expert guidance</span></div>
      <span className="cinematic-field-label">KARNATAKA · ROOTED IN KNOWLEDGE</span>
      </div>
    </div>
    <nav className="cinematic-nav" aria-label="Season chapters">
      {CHAPTERS.map((chapter,index)=><button key={chapter.detail} style={{'--step':index}} type="button" onClick={()=>jump(index)} aria-label={`Go to ${chapter.name}`} aria-current={active===index?'step':undefined}><span className="cinematic-nav-number">0{index+1}</span><span className="cinematic-nav-track" /><span className="cinematic-nav-label">{['Soil','Sprout','Observe','Care','Harvest'][index]}</span></button>)}
    </nav>
    <div className="cinematic-chapters">
      {CHAPTERS.map((chapter,index)=><article className={`cinematic-chapter${active===index?' is-active':''}`} key={chapter.detail} aria-labelledby={`season-chapter-${index}`}>
        <div className="cinematic-copy">
          <span className="cinematic-kicker"><span /> ONE CROP, ONE SEASON</span>
          <span className="cinematic-chapter-name">{chapter.name}</span>
          <h2 id={`season-chapter-${index}`}>{chapter.title}</h2>
          <p>{chapter.text}</p>
          {index===0&&<div className="cinematic-actions"><Link to="/farmers" className="cinematic-button">Farmer Support <span>↗</span></Link><a href="#home-content" className="cinematic-skip">Explore the clinic <span>↓</span></a></div>}
          {index===4&&<div className="cinematic-actions"><Link to="/farmers" className="cinematic-button">Let’s grow together <span>↗</span></Link><a href="#home-content" className="cinematic-skip">Meet AV Traders <span>↓</span></a></div>}
          <span className="cinematic-chapter-detail">{chapter.detail}</span>
        </div>
      </article>)}
    </div>

  </section>;
}
