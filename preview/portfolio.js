const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const menu = $('#toggle');
function showMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  $('#menu').classList.toggle('open', open);
}
menu.onclick = () => showMenu(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) showMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    showMenu(false);
    menu.focus();
  }
});

function choices(selector, change) {
  const buttons = all(selector);
  buttons.forEach((button, index) => {
    button.onclick = () => {
      buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      change(index, button.textContent);
    };
  });
}
choices('.layout button', index => $('.cases').classList.toggle('list', index === 1));
choices('.filters button', (index, label) => {
  for (const note of all('.notes li')) note.hidden = index !== 0 && note.dataset.topic !== label;
});

// The two case study covers are illustrations, independent of the simulated data below.
let seed = 77;
function random() {
  seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function circle(x,y,r,color,opacity=1) {
  return '<circle cx="'+x.toFixed(2)+'" cy="'+y.toFixed(2)+'" r="'+r+'" fill="'+color+'" opacity="'+opacity+'"/>';
}
function line(x,y,u,v,stroke,opacity=1,width=1) {
  return '<path d="M'+x+' '+y+'L'+u+' '+v+'" stroke="'+stroke+'" opacity="'+opacity+'" stroke-width="'+width+'"/>';
}
function helix() {
  let art = '<g transform="rotate(-15 290 125)">';
  const curve = (x,phase) => 125 + Math.sin(x/54 + phase) * 59;
  for(let x=-40;x<630;x+=2) {
    const a=curve(x,0), b=curve(x,Math.PI);
    if(x%10===0) art += line(x,a,x,b,'#a7d5bd',.35,1.3);
    for(const [i,y] of [a,b].entries()) {
      const z=(1+Math.cos(x/54+Math.PI*i))/2;
      art+=circle(x,y,(1.5+z*2.2).toFixed(2),i?'#b3dac9':'#ffeac5',.55+z*.44);
      for(let k=0;k<4;k++) {
        const d=(random()-.5)*36;
        art+=circle(x+random()*9,y+d,(random()*1.8+.4).toFixed(2),i?'#b3dac9':'#ffeac5',.1+random()*.48);
      }
      if(x%30===0) art+=circle(x,y,3.8,random()>.7?'#ff855e':'#f4ebc9');
    }
  }
  return art + '</g>';
}
$('#terrain').innerHTML=helix();
function notebook() {
  let art = '';
  for(let i=0;i<16;i++) {
    art+='<path d="M-5 '+(165+i*6)+' Q87 '+(40-i*2)+' 205 '+(142+i*5)+' T460 '+(107+i*8)+' T600 60" fill="none" stroke="#9e7754" opacity=".25" stroke-width=".8"/>';
  }
  art+='<g transform="translate(211 27)"><rect x="0" y="0" width="152" height="190" rx="4" fill="#bd8965" stroke="#85503a" transform="rotate(13 76 95)"/><rect width="152" height="190" rx="4" fill="#f6ddba" stroke="#9f7354" transform="rotate(5 76 95)"/><g transform="rotate(-6 76 95)"><rect width="152" height="190" rx="4" fill="#fff7e5" stroke="#86674a"/>';
  art+=line(19,24,78,24,'#173c34',1,5);
  for(const [i,w] of [114,82,97].entries()) art+=line(19,42+i*9,19+w,42+i*9,'#835d47',.5,2);
  for(let i=0;i<10;i++) {
    const height=12+random()*42;
    art+=line(23+i*12,134-height,23+i*12,134,i===6?'#b7402d':'#2e665e',.9,6);
  }
  art+=line(17,139,134,139,'#37453d');
  art+=line(19,157,83,157,'#835d47',.5,2)+line(19,165,69,165,'#835d47',.5,2);
  return art+'</g><g transform="translate(145 148) rotate(8)"><circle r="34" fill="#ac3e29"/><circle r="29" fill="none" stroke="#fff3dd" stroke-width="1.3"/><path d="M-13 0l9 10L14-11" fill="none" stroke="#fff3dd" stroke-linejoin="round" stroke-linecap="round" stroke-width="5"/></g></g>';
}
$('#plan').innerHTML=notebook();
