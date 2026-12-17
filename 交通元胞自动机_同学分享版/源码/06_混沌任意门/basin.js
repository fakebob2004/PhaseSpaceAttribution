(()=>{
  const field=document.getElementById('goldMap'),g=field.getContext('2d');
  const slider=document.getElementById('scan'),play=document.getElementById('sweep');
  const image=g.createImageData(192,192), pixels=new Uint32Array(image.data.buffer);
  let playing=false,last=0;
  function paint(k){
    slider.value=k;
    document.getElementById('value').textContent='a = '+(28+k*.04).toFixed(2);
    const mask=atob(basinFrames[k]);
    for(let i=0;i<pixels.length;i++)pixels[i]=mask.charCodeAt(i>>3)&(1<<(i%8))?0xffa1eaff:0xff130b06;
    g.putImageData(image,0,0);
  }
  function pause(){
    playing=false;play.textContent='▶ 扫描';
  }
  function animate(t){
    if(!playing)return;
    if(document.getElementById('basins').hidden)return pause();
    if(t-last>=80){
      last=t;paint(+slider.value+1);
      if(+slider.value===110)return pause();
    }
    requestAnimationFrame(animate);
  }
  slider.oninput=()=>{pause();paint(+slider.value)};
  play.onclick=()=>{
    if(playing)return pause();
    if(+slider.value===110)paint(0);
    playing=true;play.textContent='暂停';requestAnimationFrame(animate);
  };
  window.showBasin=()=>{paint(0);if(!playing)play.click()};
})();
