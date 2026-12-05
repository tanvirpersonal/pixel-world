import { ROOM_H, ROOM_W, WALL_H, type Furniture } from './Layout';

type Ctx = CanvasRenderingContext2D;
const ink = '#211b19';
const px = (c: Ctx, color: string, x: number, y: number, w: number, h: number): void => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h));
};
const outline = (c: Ctx, color: string, x: number, y: number, w: number, h: number): void => {
  px(c, ink, x - 1, y - 1, w + 2, h + 2);
  px(c, color, x, y, w, h);
};
const shade = (c: Ctx, x: number, y: number, r: number, rgb: string, a: number): void => {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(x-r, y-r, r*2, r*2);
};

/** A warm, lived-in woodland cabin: crisp pixel clusters, strong silhouettes and restrained lighting. */
export function paintShell(c: Ctx, night: number, time = 0): void {
  // Forest clearing visible around the cabin footprint.
  px(c, '#17251d', -8, -8, ROOM_W + 16, ROOM_H + 16);
  px(c, '#38543a', -5, -5, ROOM_W + 10, ROOM_H + 10);
  for (let i=0;i<44;i++) {
    const x=(i*53+17)%ROOM_W, y=(i*31+9)%ROOM_H;
    px(c, i%4===0?'#78904e':i%3===0?'#263e2c':'#4a6840', x, y, i%5===0?3:2, 1);
  }

  // Heavy stone-and-log foundation.
  px(c, '#171d19', -3, -3, ROOM_W+6, ROOM_H+6);
  px(c, '#596052', -2, -2, ROOM_W+4, ROOM_H+4);
  px(c, '#333d32', -1, -1, ROOM_W+2, ROOM_H+2);

  // Floor: broad pine boards with staggered seams and occasional knots.
  const boards=['#9a7049','#8d6542','#a47a50','#805b3d'];
  for(let y=WALL_H;y<ROOM_H;y+=9){
    const row=Math.floor((y-WALL_H)/9);
    px(c, boards[row%4], 0,y,ROOM_W,9);
    px(c, '#60442f', 0,y+8,ROOM_W,1);
    const offset=(row%2)*17;
    for(let x=offset;x<ROOM_W;x+=34){
      px(c,'#684a33',x,y+1,1,6);
      px(c,'rgba(229,184,119,0.22)',x+1,y+2,1,4);
    }
    const knotX=(row*29+19)%(ROOM_W-12);
    px(c,'#704e34',knotX,y+4,4,1);
    px(c,'#b28a5b',knotX+1,y+3,2,1);
  }
  // Worn central walkway and tiny moss at the threshold.
  px(c,'rgba(55,39,27,0.16)',84,50,40,ROOM_H-50);
  px(c,'#637b43',95,153,5,2);
  px(c,'#8c9b55',101,154,3,1);

  // Back wall is built from chunky horizontal logs with dark joints.
  px(c,'#33251e',0,0,ROOM_W,WALL_H);
  for(let y=2,row=0;y<WALL_H;y+=9,row++){
    px(c,row%2?'#795338':'#875f3d',0,y,ROOM_W,8);
    px(c,'#ad8052',0,y,ROOM_W,1);
    px(c,'#4b3527',0,y+7,ROOM_W,1);
    for(let x=(row%2)*19;x<ROOM_W;x+=38){
      px(c,'#513a2a',x,y+2,2,4);
      px(c,'#b48656',x+2,y+2,1,3);
    }
  }
  // Corner posts and roof beam.
  px(c,'#2b211b',0,0,ROOM_W,5);
  px(c,'#b0804e',0,1,ROOM_W,1);
  for(const x of [0,45,126,ROOM_W-5]){
    px(c,'#3b2a20',x,0,5,WALL_H);
    px(c,'#a47548',x+1,5,2,WALL_H-9);
    px(c,'#5b3e2a',x+3,5,1,WALL_H-9);
  }
  px(c,'#3b4938',0,WALL_H-3,ROOM_W,3);
  px(c,'#b18a5a',0,WALL_H-3,ROOM_W,1);
  px(c,'rgba(21,20,17,0.35)',0,WALL_H,ROOM_W,4);
  px(c,'#4c3929',0,WALL_H,3,ROOM_H-WALL_H);
  px(c,'#4c3929',ROOM_W-3,WALL_H,3,ROOM_H-WALL_H);

  // Window pair: clear silhouettes, distant tree line and a visible sill.
  for(const x of [15,174]){
    outline(c,'#33241c',x-2,8,25,26);
    px(c,'#d4ad72',x,10,21,22);
    px(c,night>0.55?'#182b43':'#79b6ce',x+2,12,17,17);
    px(c,night>0.55?'#293c4b':'#a6cc91',x+2,22,17,7);
    px(c,night>0.55?'#203c3a':'#557b48',x+3,20,5,8);
    px(c,night>0.55?'#203c3a':'#426b43',x+11,18,6,10);
    px(c,'#2b4637',x+5,16,2,9);
    px(c,'#2b4637',x+14,15,2,10);
    if(night>0.55){
      px(c,'#f5e8b2',x+5,14,3,3);
      px(c,'#f5e8b2',x+14,17+(Math.floor(time*2)%2),1,1);
    }else{
      px(c,'#f3e4a3',x+13,13,3,2);
      px(c,'rgba(255,255,255,0.35)',x+3,13,2,7);
    }
    px(c,'#5b3e2a',x+9,11,2,19);
    px(c,'#5b3e2a',x+2,20,17,2);
    px(c,'#6c4b31',x-2,33,25,3);
    px(c,'#c18a50',x-1,33,23,1);
    // Small herb pot on each sill.
    px(c,'#8a4d36',x+14,29,5,4);
    px(c,'#5e8b4b',x+15,26,3,4);
  }

  // Wall-mounted trail map and tool pegs.
  outline(c,'#4b3021',53,9,27,18);
  px(c,'#e0d2a5',55,11,23,14);
  px(c,'#8b9a76',57,13,19,10);
  px(c,'#557c91',58,18,7,4);
  px(c,'#c28c50',66,14,8,2);
  px(c,'#6b4930',55,27,23,2);
  for(let i=0;i<3;i++){
    px(c,'#d1b17a',87+i*7,10,2,2);
    px(c,i===1?'#8b4f39':'#6d8c4e',87+i*7,13,3,9);
    px(c,'#4a3928',88+i*7,21,1,4);
  }
  // A hanging lantern hook, intentionally part of the architecture.
  px(c,'#33261d',145,7,2,8);
  px(c,'#b78a4d',144,14,4,2);
  outline(c,'#493323',142,17,8,10);
  px(c,'#dcae5d',144,19,4,6);
  px(c,'rgba(255,221,145,0.7)',145,20,2,4);

  // Wall base trim, with small stone blocks.
  for(let x=5;x<ROOM_W-5;x+=17){
    px(c,x%2?'#66705f':'#737568',x,WALL_H-2,12,2);
    px(c,'#454d43',x+4,WALL_H-2,2,2);
  }
  // Daylight shafts from the windows, kept subtle so the art remains crisp.
  c.save();
  c.globalAlpha=(1-night)*0.12+night*0.035;
  c.fillStyle=night>0.55?'#9ec7df':'#ffe6ad';
  c.beginPath();
  c.moveTo(15,WALL_H);c.lineTo(36,WALL_H);c.lineTo(48,91);c.lineTo(8,91);c.closePath();c.fill();
  c.beginPath();
  c.moveTo(174,WALL_H);c.lineTo(195,WALL_H);c.lineTo(205,86);c.lineTo(164,86);c.closePath();c.fill();
  c.restore();
}

/** Furniture is drawn as compact, high-contrast pixel clusters with readable silhouettes. */
export function paintFurniture(c: Ctx, f: Furniture, time: number): void {
  const {x,y,w,h}=f;
  if(f.kind==='door') return;
  px(c,'rgba(24,19,16,0.32)',x+2,y+h-1,w,4);

  if(f.kind==='bed'){
    // Carved wooden cot, thick blanket, pillow and folded edge.
    outline(c,'#3d2a20',x,y,w,h);
    px(c,'#795236',x+2,y+2,w-4,h-4);
    px(c,'#bd9561',x+3,y+3,w-6,2);
    px(c,'#e2d4ae',x+4,y+5,w-8,10);
    px(c,'#b5b49a',x+5,y+6,w-10,7);
    px(c,'#486b78',x+3,y+16,w-6,h-21);
    px(c,'#6f9aa0',x+3,y+16,w-6,3);
    px(c,'#314e59',x+3,y+h-8,w-6,3);
    for(let yy=y+23;yy<y+h-9;yy+=7){
      px(c,'#8da49a',x+5,yy,w-10,1);
      px(c,'#3d5b61',x+5,yy+2,w-10,1);
    }
    px(c,'#d7c7a1',x+7,y+6,w-14,6);
    px(c,'#f0e5c9',x+8,y+7,w-16,3);
    px(c,'#5c402b',x+1,y+h-4,w-2,3);
    for(const lx of [x+3,x+w-6]) px(c,'#39281e',lx,y+h-1,3,3);
  }else if(f.kind==='bookshelf'){
    outline(c,'#3c291f',x,y-12,w,h+12);
    px(c,'#795536',x+2,y-10,w-4,h+8);
    px(c,'#b08450',x+2,y-10,w-4,2);
    for(const sy of [y-8,y+2,y+12]){
      const colors=['#a6533e','#567a4d','#d0a45c','#526e8b','#8d6546'];
      for(let i=0;i<7;i++){
        const bx=x+4+i*3;
        px(c,colors[(i+Math.floor(sy))%colors.length],bx,sy+(i%3===0?0:1),2,7);
        px(c,'rgba(255,231,184,0.55)',bx,sy+2,1,2);
      }
      px(c,'#3b291e',x+1,sy+8,w-2,2);
      px(c,'#a57b4e',x+2,sy+8,w-4,1);
    }
    px(c,'#4e3828',x+5,y-14,w-10,2);
  }else if(f.kind==='fireplace'){
    // Chunky stone hearth with dark firebox, logs and three-frame flame flicker.
    outline(c,'#343c36',x,y-14,w,h+14);
    const stones=['#858779','#74796d','#969486','#626d62'];
    for(let yy=y-12,row=0;yy<y+h;yy+=6,row++){
      for(let xx=x+2+(row%2)*4;xx<x+w-3;xx+=10){
        px(c,stones[(row+Math.floor(xx/10))%4],xx,yy,8,4);
        px(c,'#4c594e',xx,yy+4,8,1);
      }
    }
    px(c,'#b69a6c',x-2,y-4,w+4,3);
    px(c,'#46372a',x-2,y-1,w+4,2);
    px(c,'#171b19',x+6,y+3,w-12,h-5);
    px(c,'#69462b',x+8,y+h-5,w-16,3);
    px(c,'#c07a38',x+10,y+h-9,w-20,2);
    const phase=Math.floor(time*7)%3;
    for(let i=0;i<w-18;i+=5){
      const fh=5+((i/5+phase)%3)*2;
      px(c,'#d65e2f',x+9+i,y+h-7-fh,3,fh);
      px(c,'#f3b64f',x+10+i,y+h-7-Math.max(2,fh-3),2,Math.max(2,fh-3));
      px(c,'#ffe6a0',x+10+i,y+h-8,1,2);
    }
    shade(c,x+w/2,y+h-2,52,'255,153,69',0.18+Math.sin(time*6)*0.025);
  }else if(f.kind==='workbench'){
    // Tool bench: plank top, sturdy trestle legs, saw and hammer.
    outline(c,'#3b291e',x,y,w,8);
    px(c,'#b88952',x+1,y+1,w-2,2);
    px(c,'#765033',x+2,y+4,w-4,2);
    for(const lx of [x+3,x+w-6]){
      px(c,'#4b3424',lx,y+8,4,h-8);
      px(c,'#9a7048',lx+1,y+9,2,h-10);
    }
    px(c,'#526d4c',x+5,y+2,9,4);
    px(c,'#d6c59a',x+6,y+3,7,1);
    px(c,'#c0c4b7',x+17,y-3,8,3);
    px(c,'#56616a',x+19,y-2,4,1);
    px(c,'#825b38',x+25,y-2,4,3);
    px(c,'#b8c2bd',x+29,y-6,5,4);
    px(c,'#745033',x+30,y-2,3,5);
    px(c,'#e1c37e',x+7,y+10,4,2);
  }else if(f.kind==='chest'){
    outline(c,'#3a281e',x,y,w,h);
    px(c,'#95683e',x+2,y+2,w-4,5);
    px(c,'#69462d',x+2,y+8,w-4,h-10);
    px(c,'#c09256',x+3,y+2,w-6,1);
    for(const bx of [x+3,x+w-5]){
      px(c,'#4a5353',bx,y+2,2,h-4);
      px(c,'#aeb3a6',bx,y+3,1,2);
    }
    px(c,'#d5b45e',x+w/2-2,y+6,4,5);
    px(c,'#fff0ad',x+w/2-1,y+7,2,2);
    px(c,'#4c3425',x+3,y+h-3,w-6,2);
  }else{
    // Dining table with a bowl of berries, bread and a tiny candle.
    for(const sx of [x-8,x+w+1]){
      outline(c,'#493122',sx,y+6,6,8);
      px(c,'#7e9a65',sx+1,y+7,4,2);
    }
    outline(c,'#3d2a20',x,y,w,h-6);
    px(c,'#b2844e',x+1,y+1,w-2,3);
    px(c,'#795234',x+3,y+5,w-6,2);
    for(const lx of [x+3,x+w-6]) px(c,'#4b3323',lx,y+h-5,3,5);
    px(c,'#6f3c32',x+5,y+4,10,5);
    px(c,'#c85e45',x+7,y+5,5,3);
    px(c,'#d9bd79',x+20,y+4,8,4);
    px(c,'#f0d99c',x+21,y+4,6,2);
    px(c,'#80603b',x+30,y+2,4,5);
    px(c,'#ffdf88',x+31,y+1-(Math.floor(time*4)%2),2,2);
  }
}

/** Restrained warm firelight and night ambience; keep the pixel artwork itself crisp. */
export function paintLight(c: Ctx, night: number, time = 0): void {
  if(night>0.02) px(c,`rgba(12,20,34,${(night*0.24).toFixed(2)})`,0,0,ROOM_W,ROOM_H);
  const pulse=0.07+night*0.1+Math.sin(time*3)*0.008;
  shade(c,ROOM_W/2,77,75,'255,183,104',pulse);
  for(let i=0;i<6;i++){
    const x=Math.round(25+((i*37+time*2.4)%(ROOM_W-50)));
    const y=Math.round(61+((i*19+Math.sin(time+i)*5)%75));
    px(c,i%2?'rgba(255,229,172,0.32)':'rgba(221,231,191,0.28)',x,y,1,1);
  }
}
