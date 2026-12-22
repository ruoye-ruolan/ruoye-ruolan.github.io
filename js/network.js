// A reproducible weighted graph for exploring connectivity. No external data.
export function initNetwork(figure){
  const slider=figure.querySelector('input');
  const svg=figure.querySelector('svg');
  const output=figure.querySelector('output');
  const nodes=Array.from({length:30},(_,i)=>{
    const group=Math.floor(i/10);
    const angle=(i%10)*Math.PI*2/10+group*.5;
    const r=72+23*Math.cos(3*angle);
    return {x:[129,345,550][group]+r*Math.cos(angle),y:[140,252,127][group]+r*Math.sin(angle)};
  });
  const edges=[];
  nodes.forEach((_,i)=>{
    for(const hop of [1,2,4]){
      const j=i-i%10+(i+hop)%10;
      const weight=.35+((i*71+hop*19)%65)/100;
      edges.push({i,j,weight});
    }
  });
  edges.push({i:0,j:15,weight:.62},{i:1,j:16,weight:.31},{i:18,j:23,weight:.51},{i:19,j:22,weight:.25});
  function draw(){
    const threshold=Number(slider.value);
    const connected=edges.filter(e=>e.weight>=threshold);
    const adj=nodes.map(()=>[]);
    let html='';
    const bridges=new Set();
    for(const {i,j,weight} of connected){
      const a=nodes[i],b=nodes[j];
      adj[i].push(j);adj[j].push(i);
      if(Math.floor(i/10)!==Math.floor(j/10)){bridges.add(i);bridges.add(j);}
      html+='<path d="M'+a.x+' '+a.y+'L'+b.x+' '+b.y+'" opacity="'+(.62+weight*.3).toFixed(2)+'" stroke="currentColor" stroke-width="'+(.7+weight*1.3).toFixed(2)+'"/>';
    }
    const seen=new Set();
    function visit(i){
      if(seen.has(i))return;
      seen.add(i);adj[i].forEach(visit);
    }
    let count=0;
    nodes.forEach(({x,y},i)=>{
      if(!seen.has(i)){visit(i);count++;}
      html+='<circle cx="'+x+'" cy="'+y+'" r="'+(5+adj[i].length*.94)+'" fill="var(--'+(bridges.has(i)?'red':'indigo')+')" stroke="var(--paper)" stroke-width="2"/>';
    });
    svg.innerHTML=html;
    const isolated=adj.filter(a=>!a.length).length;
    output.textContent='At '+threshold.toFixed(2)+', '+connected.length+' of '+edges.length+' edges remain. '+count+
      ' connected component'+(count===1?'':'s')+', '+isolated+' isolated node'+(isolated===1?'':'s')+'.';
    svg.setAttribute('aria-label','Simulated network. '+output.textContent);
  }
  slider.oninput=draw;
  figure.querySelector('.reset').onclick=()=>{slider.value=slider.defaultValue;draw();};
  draw();
}
