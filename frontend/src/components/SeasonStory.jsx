import React, { useId } from 'react';

const clamp = value => Math.max(0, Math.min(1, value));
const phase = (value, start, end) => clamp((value - start) / (end - start));

export function SeasonPlant({ progress = 1 }) {
  const id = useId().replace(/:/g, '');
  const p = clamp(progress);
  const soil = phase(p, 0, .18);
  const roots = phase(p, .18, .38);
  const growth = phase(p, .22, .8);
  const trouble = phase(p, .4, .49) * (1 - phase(p, .57, .68));
  const recovery = phase(p, .58, .73);
  const harvest = phase(p, .86, 1);
  const leafColor = harvest > .05 ? `rgb(${Math.round(86 + 101 * harvest)},${Math.round(128 + 20 * harvest)},${Math.round(64 - 5 * harvest)})` : '#568040';
  return (
    <svg className="season-plant" viewBox="0 0 240 440" role="img" aria-label="One plant growing from seed to harvest">
      <defs>
        <linearGradient id={`${id}-earth`} x2="0" y2="1"><stop stopColor="#a48a64" /><stop offset="1" stopColor="#d6c5a4" /></linearGradient>
        <linearGradient id={`${id}-sky`} x2="0" y2="1"><stop stopColor="#eaf3de" /><stop offset="1" stopColor="#faf8ef" /></linearGradient>
      </defs>
      <rect x="8" y="10" width="224" height="420" rx="100" fill={`url(#${id}-sky)`} />
      <circle cx="171" cy="65" r="23" fill="#efc779" opacity={.35 + .5 * harvest} />
      <circle cx="171" cy="65" r="32" fill="none" stroke="#efc779" opacity=".25" />
      <path d="M8 301Q66 279 120 300T232 300v30H8Z" fill="#c0d39f" />
      <path d="M8 315Q83 290 232 315v15H8Z" fill="#d4b970" opacity={harvest} />
      <path d="M8 320h224v20c0 62-48 90-112 90S8 402 8 340Z" fill={`url(#${id}-earth)`} />
      <path d="M8 320h224v20c0 62-48 90-112 90S8 402 8 340Z" fill="#725b3d" opacity={soil * .6} />
      <g stroke="#e8d4a6" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity={roots}>
        {['M120 330v60m0-42-24 20-10 18m34-22 24 12 12 20', 'M120 338l29 15 18 21m-47-8-31 4-12 18', 'M120 376l-16 22m16-9 13 17', 'M120 344l-30 4-14 13'].map((d, index) => <path key={d} d={d} pathLength="1" strokeDasharray="1" strokeDashoffset={1 - phase(roots, index * .12, .6 + index * .12)} />)}
      </g>
      <ellipse cx="120" cy="314" rx="5" ry="8" fill="#b78647" opacity={1 - phase(p, .22, .32)} transform={`translate(0 ${-95 * (1 - phase(p, .02, .17))}) rotate(-20 120 314)`} />
      <g style={{ transform: `translateY(${(1 - growth) * 100}px) scaleY(${.1 + .9 * growth})`, transformOrigin: '120px 320px' }} opacity={phase(p, .2, .27)}>
        <path d="M120 319c-6-59 6-132 1-202" fill="none" stroke="#52713c" strokeWidth="5" strokeLinecap="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - growth} />
        {[{x:120,y:276,left:true,start:.25},{x:120,y:247,left:false,start:.32},{x:122,y:214,left:true,start:.39},{x:122,y:181,left:false,start:.52},{x:122,y:150,left:true,start:.64}].map((leaf, i) => {
          const size = phase(p, leaf.start, leaf.start + .13);
          return <g key={i} transform={`translate(${leaf.x} ${leaf.y}) scale(${size})`}>
            <path d={leaf.left ? 'M0 0C-39 3-60-23-62-45-27-47-4-24 0 0Z' : 'M0 0C36 1 58-22 60-42 27-45 3-24 0 0Z'} fill={leafColor} />
            <path d={leaf.left ? 'M-3-3-48-34' : 'M3-3 47-32'} stroke="#d3dfb1" strokeWidth="1.2" opacity=".6" />
            {i < 3 && <g opacity={trouble} fill="#9b6b37"><circle cx={leaf.left ? -24 : 24} cy="-15" r="4" /><circle cx={leaf.left ? -37 : 37} cy="-27" r="3" /></g>}
          </g>;
        })}
        <g opacity={harvest} fill="#d2a04c">
          <path d="M122 124V77" stroke="#9e8c46" strokeWidth="2" />
          {[0,1,2,3].map(i => <g key={i}><ellipse cx="116" cy={85+i*10} rx="4" ry="7" transform={`rotate(-35 116 ${85+i*10})`} /><ellipse cx="128" cy={90+i*10} rx="4" ry="7" transform={`rotate(35 128 ${90+i*10})`} /></g>)}
        </g>
      </g>
      <g opacity={trouble}>
        <g transform={`translate(${phase(p,.42,.56)*13} ${-phase(p,.42,.56)*22})`}>
          <circle cx="160" cy="208" r="23" fill="#fffdf8" fillOpacity=".35" stroke="#7891a0" strokeWidth="2" /><path d="m176 225 18 20" stroke="#527084" strokeWidth="5" strokeLinecap="round" />
          <path d="m149 207 22 0" stroke="#8fa8b7" strokeWidth="1.5" />
        </g>
        <g fill="#7e6744"><ellipse cx="72" cy="178" rx="3" ry="5" /><path d="m69 174-4-3m10 4 4-3m-10 9-4 3m10-2 4 3" stroke="#7e6744" /></g>
        <rect x="23" y="96" width="119" height="42" rx="8" fill="#fffdf8" stroke="#d8d7c3" /><text x="33" y="112" fontSize="8" fill="#58713f">CROP OBSERVATION</text><text x="33" y="127" fontSize="9" fill="#695c43">Leaf stress detected</text>
      </g>
      <g opacity={recovery * (1 - harvest)} transform={`translate(${(1-recovery)*16} 0)`}>
        <path d="M141 63h69v37h-45l-12 9v-9h-12Z" fill="#fffdf8" stroke="#c4d7b0" /><path d="m153 81 5 5 10-12" fill="none" stroke="#6d934b" strokeWidth="2" /><path d="M179 77h20m-20 8h14" stroke="#9aaf84" strokeWidth="2" />
        <path d="M20 232h75v35H67l-10 9v-9H20Z" fill="#eaf3de" stroke="#c4d7b0" /><path d="M31 244h52m-52 10h36" stroke="#8fa77a" strokeWidth="2" />
      </g>
      <g opacity={harvest} stroke="#c39d54" strokeWidth="1.5"><path d="m60 85 3-9m-8 5h12m119 160 3-9m-8 5h12" /></g>
    </svg>
  );
}

