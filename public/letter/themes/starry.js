
(function(){
  var env=document.getElementById('env');
  var letter=document.getElementById('letter');
  var overlay=document.getElementById('overlay');
  var seal=document.getElementById('seal');
  var opened=false;

  /* 生成星星 */
  var layer=document.getElementById('stars');
  for(var i=0;i<70;i++){
    var s=document.createElement('i');
    s.className='star';
    var sz=Math.random()<.8?(1+Math.random()*1.6):(2.4+Math.random()*1.6);
    s.style.width=sz+'px';s.style.height=sz+'px';
    s.style.left=(Math.random()*100)+'vw';
    s.style.top=(Math.random()*100)+'vh';
    s.style.animationDuration=(2+Math.random()*4)+'s';
    s.style.animationDelay=(-Math.random()*6)+'s';
    layer.appendChild(s);
  }

  /* 拆封时的星光迸溅 */
  function burst(x,y){
    for(var i=0;i<12;i++){
      var b=document.createElement('i');
      b.className='burst';b.textContent=Math.random()<.5?'✦':'✧';
      b.style.left=x+'px';b.style.top=y+'px';
      var ang=Math.PI*2*i/12+Math.random()*.5;
      var dist=60+Math.random()*80;
      var dx=Math.cos(ang)*dist,dy=Math.sin(ang)*dist-40;
      b.animate([
        {transform:'translate(-50%,-50%) scale(.3)',opacity:1},
        {transform:'translate(-50%,-50%) translate('+dx+'px,'+dy+'px) scale(1.1)',opacity:0}
      ],{duration:800+Math.random()*700,easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish=function(){b.remove()};
      document.body.appendChild(b);
    }
  }

  env.addEventListener('click',function(){
    if(opened||overlay.classList.contains('show'))return;
    opened=true;
    env.classList.add('opening');
    var r=seal.getBoundingClientRect();
    burst(r.left+r.width/2,r.top+r.height/2);
    setTimeout(function(){env.classList.add('flap-back')},320);
    setTimeout(function(){env.classList.add('letter-up')},620);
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
    },520);
  });
})();
