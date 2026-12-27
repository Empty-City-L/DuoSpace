
(function(){
  var env=document.getElementById('env');
  var letter=document.getElementById('letter');
  var overlay=document.getElementById('overlay');
  var seal=document.getElementById('seal');
  var opened=false;
  var glyphs=['🍓','♥','💗','✨'];
  var colors=['#f06a92','#ff9fb8','#ffb0c6','#ffc46b'];

  /* 漂浮的草莓与爱心 */
  var layer=document.getElementById('floats');
  for(var i=0;i<12;i++){
    var p=document.createElement('i');
    p.className='fh';
    p.textContent=glyphs[Math.floor(Math.random()*glyphs.length)];
    p.style.left=(Math.random()*100)+'vw';
    p.style.fontSize=(11+Math.random()*12)+'px';
    p.style.color=colors[Math.floor(Math.random()*colors.length)];
    p.style.setProperty('--dx',(Math.random()*14-7)+'vw');
    p.style.animationDuration=(10+Math.random()*10)+'s';
    p.style.animationDelay=(-Math.random()*20)+'s';
    p.style.opacity=(.4+Math.random()*.4);
    layer.appendChild(p);
  }

  /* 拆封时的草莓糖果迸溅 */
  function burst(x,y){
    for(var i=0;i<14;i++){
      var s=document.createElement('i');
      s.className='burst';
      s.textContent=glyphs[i%glyphs.length];
      s.style.color=colors[i%colors.length];
      s.style.left=x+'px';s.style.top=y+'px';
      var ang=Math.PI*2*i/14+Math.random()*.5;
      var dist=65+Math.random()*85;
      var dx=Math.cos(ang)*dist,dy=Math.sin(ang)*dist-45;
      s.animate([
        {transform:'translate(-50%,-50%) scale(.3)',opacity:1},
        {transform:'translate(-50%,-50%) translate('+dx+'px,'+dy+'px) scale(1.2)',opacity:0}
      ],{duration:750+Math.random()*600,easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish=function(){s.remove()};
      document.body.appendChild(s);
    }
  }

  env.addEventListener('click',function(){
    if(opened||overlay.classList.contains('show'))return;
    opened=true;
    env.classList.add('opening');
    var r=seal.getBoundingClientRect();
    burst(r.left+r.width/2,r.top+r.height/2);
    setTimeout(function(){env.classList.add('flap-back')},260);
    setTimeout(function(){env.classList.add('letter-up')},500);
  });

  letter.addEventListener('click',function(e){
    if(!env.classList.contains('letter-up'))return;
    e.stopPropagation();
    overlay.classList.add('show');
  });

  overlay.addEventListener('click',function(e){
    if(e.target===overlay)overlay.classList.remove('show');
  });
  document.getElementById('closeBtn').addEventListener('click',function(){
    overlay.classList.remove('show');
  });
  document.getElementById('replayBtn').addEventListener('click',function(){
    overlay.classList.remove('show');
    env.classList.remove('letter-up');
    setTimeout(function(){
      env.classList.remove('opening','flap-back');
      opened=false;
    },450);
  });
})();
