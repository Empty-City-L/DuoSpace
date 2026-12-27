
(function(){
  var env=document.getElementById('env');
  var letter=document.getElementById('letter');
  var overlay=document.getElementById('overlay');
  var seal=document.getElementById('seal');
  var bunny=document.getElementById('bunny');
  var opened=false;
  var floatGlyphs=['♥','✦','·'];
  var burstGlyphs=['♥','♡','✦','✧'];
  var colors=['#f080a4','#ff9fb8','#ffb0c6','#ffc46b'];

  /* 漂浮的小兔与胡萝卜 */
  var layer=document.getElementById('floats');
  for(var i=0;i<12;i++){
    var p=document.createElement('i');
    p.className='fh';
    p.textContent=floatGlyphs[Math.floor(Math.random()*floatGlyphs.length)];
    p.style.left=(Math.random()*100)+'vw';
    p.style.fontSize=(11+Math.random()*12)+'px';
    p.style.color=colors[Math.floor(Math.random()*colors.length)];
    p.style.setProperty('--dx',(Math.random()*14-7)+'vw');
    p.style.animationDuration=(10+Math.random()*10)+'s';
    p.style.animationDelay=(-Math.random()*20)+'s';
    p.style.opacity=(.4+Math.random()*.4);
    layer.appendChild(p);
  }

  /* 拆封时的爱心迸溅（渲染在信封内部，层级低于小兔，不会盖住小兔） */
  function burst(x,y){
    for(var i=0;i<12;i++){
      var s=document.createElement('i');
      s.className='burst';
      s.textContent=burstGlyphs[i%burstGlyphs.length];
      s.style.color=colors[i%colors.length];
      s.style.left=x+'px';s.style.top=y+'px';
      var ang=Math.PI*2*i/12+Math.random()*.5;
      var dist=55+Math.random()*70;
      var dx=Math.cos(ang)*dist,dy=Math.sin(ang)*dist-40;
      s.animate([
        {transform:'translate(-50%,-50%) scale(.3)',opacity:1},
        {transform:'translate(-50%,-50%) translate('+dx+'px,'+dy+'px) scale(1.1)',opacity:0}
      ],{duration:650+Math.random()*500,easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish=function(){s.remove()};
      env.appendChild(s);
    }
  }

  env.addEventListener('click',function(){
    if(opened||overlay.classList.contains('show'))return;
    opened=true;
    env.classList.add('opening');
    /* 以信封为参照计算封口中心，粒子绝对定位于信封内部 */
    var er=env.getBoundingClientRect(),sr=seal.getBoundingClientRect();
    burst(sr.left-er.left+sr.width/2,sr.top-er.top+sr.height/2);
    setTimeout(function(){env.classList.add('flap-back')},260);
    setTimeout(function(){env.classList.add('letter-up')},500);
  });

  function openLetter(e){
    if(!env.classList.contains('letter-up'))return;
    e.stopPropagation();
    overlay.classList.add('show');
  }
  letter.addEventListener('click',openLetter);
  bunny.addEventListener('click',openLetter);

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
