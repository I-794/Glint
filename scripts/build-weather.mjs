// Original fictional weather app for the Lumen demo. Generate with
// CHROMIUM_PATH=/usr/bin/chromium node scripts/build-weather.mjs
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage();
const data = await page.evaluate(() => {
  const canvas = document.createElement('canvas');
  canvas.width = 1800;
  canvas.height = 960;
  const ctx = canvas.getContext('2d');
  const w = 900, h = 480;
  ctx.scale(2, 2);
  let seed = 1411;
  const rand = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296;
  const wash = (g, stops) => {
    for (const [t, c] of stops) g.addColorStop(t, c);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  };
  wash(ctx.createLinearGradient(0, 0, 0, h), [
    [0, '#142d58'], [.2, '#5466a0'], [.38, '#dd8e94'], [.49, '#ffc779'], [1, '#48163b']
  ]);
  const circle = (x,y,r,color) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x,y,r,0,2*Math.PI); ctx.fill();
  };
  for (let i=0;i<410;i++) circle(rand()*w, rand()*138, rand()**3*.78+.1, '#fffc');
  // Broken wisps of cirrus, illuminated from below.
  for (let i=0;i<55;i++) {
    const x=rand()*w, y=rand()*130+76;
    for (let j=0;j<90;j++) {
      const dx=rand()*155;
      ctx.fillStyle = '#ffdbc606';
      ctx.beginPath(); ctx.ellipse(x+dx, y+rand()**2*8+dx*(y-200)*.0004, rand()*44, rand()*1.4, -.02, 0, 7); ctx.fill();
    }
  }
  const sun = 605;
  wash(ctx.createRadialGradient(sun,193,0,sun,193,300), [
    [0,'#fffed2'],[.1,'#ffdb8efd'],[.3,'#ffa6528a'],[1,'#f5765600']
  ]);
  circle(sun,193,23,'#ffffed');
  function pine(x,y,size) {
    ctx.beginPath();
    ctx.moveTo(x,y-size);
    for(const d of [-1,1]){
      for (let j=1;j<=50;j++) {
        const a = (d===1?51-j:j)/50;
        ctx.lineTo(x+d*size*a*(.05+rand()*.16),y-size*(1-a)+rand()*a*size*.09);
      }
    }
    ctx.fill();
  }
  // Midpoint displacement keeps the rock faces jagged at every scale.
  function ridge(color, knots, tree=0) {
    ctx.fillStyle=color;
    const points=[];
    function edge(x,y,u,v) {
      if (u-x<.6) { points.push([x,y]); return; }
      const X=(x+u)/2, Y=(y+v)/2+(rand()-.5)*Math.pow(u-x,.85)*.7;
      edge(x,y,X,Y); edge(X,Y,u,v);
    }
    for(let i=1;i<knots.length;i++) edge(...knots[i-1],...knots[i]);
    ctx.beginPath();ctx.moveTo(0,h);
    for(const [x,y] of points) ctx.lineTo(x,y);
    ctx.lineTo(w,h);ctx.closePath();ctx.fill();
    if(tree) for(const [x,y] of points) if(rand()<3/tree) pine(x,y+4,tree*rand()+5);
  }
  ridge('#995778',[[0,145],[240,185],[335,162],[432,223],[546,186],[590,217],[612,205],[648,212],[729,138],[820,183],[900,139]]);
  ridge('#5a4469',[[0,123],[148,166],[250,156],[300,194],[512,251],[630,227],[687,231],[763,181],[900,160]]);
  ridge('#42375b',[[0,150],[186,181],[322,244],[464,282],[560,264],[747,205],[900,90]],5);
  wash(ctx.createRadialGradient(sun,210,0,sun,210,330),[[0,'#ffb867ea'],[.23,'#ff894f94'],[1,'#f16b4900']]);
  ridge('#242a46',[[0,141],[97,194],[230,230],[305,288],[443,308],[526,300],[667,278],[900,145]],11);
  ridge('#141e36',[[0,230],[105,277],[304,321],[542,351],[703,300],[786,255],[900,235]],21);
  ridge('#0c1526',[[0,300],[93,343],[366,393],[710,349],[900,262]],55);
  wash(ctx.createLinearGradient(0,0,490,0),[[0,'#08122f8a'],[1,'#11123100']]);
  wash(ctx.createLinearGradient(0,270,0,h),[[0,'#08122f00'],[1,'#081325eb']]);
  const pixels=ctx.getImageData(0,0,w*2,h*2);
  for(let i=0;i<pixels.data.length;i+=4){
    const n=(rand()-.5)*9;
    for(let j=0;j<3;j++) pixels.data[i+j]+=n;
  }
  ctx.putImageData(pixels,0,0);
  function text(str,x,y,size,center=false,color='#fff') {
    ctx.fillStyle=color;
    ctx.font=size+'px Arial, sans-serif';
    ctx.textAlign=center?'center':'left';
    ctx.fillText(str,x,y);
  }
  text('Yosemite Valley',46,75,28);
  ctx.fill(new Path2D('M253 60l16 -6 -6 16 -2 -8Z'));
  text('18°',40,177,108);
  text('Clear skies',47,215,22);
  text('H: 23°    L: 10°',47,245,17,false,'#ffffffd9');
  ctx.fillStyle='#eceeff16';ctx.strokeStyle='#ffffff35';
  ctx.beginPath();ctx.roundRect(38,320,824,129,20);ctx.fill();ctx.stroke();
  ['Now','7 PM','8 PM','9 PM','10 PM','11 PM','12 AM'].forEach((s,i)=>{
    const x=98+i*117;
    text(s,x,351,15,true,'#f5f7ffdd');
    text([18,17,16,15,14,13,12][i]+'°',x,428,18,true);
    ctx.save();ctx.translate(x,385);
    if(i<2){
      circle(0,0,9,'#ffce67');ctx.strokeStyle='#ffce67';ctx.lineWidth=2.4;ctx.lineCap='round';
      for(let j=0;j<8;j++){ctx.rotate(Math.PI/4);ctx.beginPath();ctx.moveTo(0,13);ctx.lineTo(0,16);ctx.stroke();}
    }else{
      ctx.fillStyle='#fff';ctx.fill(new Path2D('M-2 -13A14 14 0 1 0 13 4A14 14 0 0 1 -2 -13'));
      circle(6,-8,1.3,'white');circle(12,-3,1,'white');
    }
    ctx.restore();
  });
  return canvas.toDataURL('image/webp',.94).split(',')[1];
});
await writeFile('public/shots/weather.webp',Buffer.from(data,'base64'));
await browser.close();
