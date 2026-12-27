
(function(){
  var env=document.getElementById('env');
  var letter=document.getElementById('letter');
  var overlay=document.getElementById('overlay');
  var seal=document.getElementById('seal');
  var opened=false;

  /* 飘落花瓣 */
  var layer=document.getElementById('petals');
  for(var i=0;i<14;i++){
    var p=document.createElement('i');
    p.className='petal';
    var w=10+Math.random()*10;
    p.style.width=w+'px';p.style.height=(w*1.4)+'px';
    p.style.left=(Math.random()*100)+'vw';
    p.style.setProperty('--dx',(Math.random()*16-8)+'vw');
    p.style.animationDuration=(9+Math.random()*9)+'s';
    p.style.animationDelay=(-Math.random()*18)+'s';
    p.style.opacity=(.35+Math.random()*.45);
    layer.appendChild(p);
  }

  /* 拆封时的爱心迸溅 */
  function burst(x,y){
    for(var i=0;i<12;i++){
      var s=document.createElement('i');
      s.className='burst';s.textContent='♥';
      s.style.left=x+'px';s.style.top=y+'px';
      var ang=Math.PI*2*i/12+Math.random()*.5;
      var dist=60+Math.random()*80;
      var dx=Math.cos(ang)*dist,dy=Math.sin(ang)*dist-40;
      s.animate([
        {transform:'translate(-50%,-50%) scale(.3)',opacity:1},
        {transform:'translate(-50%,-50%) translate('+dx+'px,'+dy+'px) scale(1.1)',opacity:0}
      ],{duration:800+Math.random()*600,easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish=function(){s.remove()};
      document.body.appendChild(s);
    }
  }

  env.addEventListener('click',function(){
    if(opened||overlay.classList.contains('show'))return;
    opened=true;
    env.classList.add('opening');
    var r=seal.getBoundingClientRect();
    burst(r.left+r.width/2,r.top+r.height/2);
    setTimeout(function(){env.classList.add('flap-back')},300);
    setTimeout(function(){env.classList.add('letter-up')},560);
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
    },480);
  });
})();
