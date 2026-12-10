// Preserve bookmarks to projects formerly hosted on Research.
if (document.body.dataset.page === 'research' && /^#(?:grant-record-\d+|preservation-funding|open-hardware-funding|open-source-community-funding|pending-proposal|grants)$/.test(location.hash)) {
  location.replace('/projects' + (location.hash === '#grants' ? '' : location.hash));
}
(() => {
  const menu = document.querySelector('.mobile-menu');
  if (menu) {
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menu.open) {
        menu.open = false;
        menu.querySelector('summary').focus();
      }
    });
    document.addEventListener('click', (event) => {
      if (menu.open && !menu.contains(event.target)) menu.open = false;
    });
    menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { menu.open = false; }));
  }
  const copy = document.querySelector('[data-copy-email]');
  if (copy && navigator.clipboard?.writeText) {
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      const status = document.querySelector('.copy-status');
      try { await navigator.clipboard.writeText(copy.dataset.copyEmail); status.textContent = 'Email address copied.'; }
      catch { status.textContent = 'Could not copy automatically. You can select the address above or use the email link.'; }
    });
  }
})();

// A small optical shift lets the membrane respond to exploration.
(() => {
  const art = document.querySelector('.living-art');
  const hero = document.querySelector('.living-hero');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!art || !hero) return;
  let frame;
  hero.addEventListener('pointermove', event => {
    if (motion.matches || document.body.classList.contains('effects-paused') || event.pointerType !== 'mouse') return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const box = hero.getBoundingClientRect();
      art.style.setProperty('--drift-x', `${((event.clientX-box.left)/box.width-.5)*14}px`);
      art.style.setProperty('--drift-y', `${((event.clientY-box.top)/box.height-.5)*10}px`);
    });
  });
  hero.addEventListener('pointerleave', () => {
    cancelAnimationFrame(frame);
    art.style.setProperty('--drift-x','0px'); art.style.setProperty('--drift-y','0px');
  });
  const observer = new IntersectionObserver(entries => {
    art.querySelector('img').style.animationPlayState = entries[0].isIntersecting && !motion.matches && !document.body.classList.contains('effects-paused') ? 'running' : 'paused';
  });
  observer.observe(hero);
})();

(() => {
  const top = document.querySelector('.back-top');
  let pending = false;
  const update = () => { if (top) top.hidden = scrollY < 700; pending = false; };
  addEventListener('scroll', () => { if (!pending) { pending = true; requestAnimationFrame(update); } }, {passive:true});
  update();
  const links = [...document.querySelectorAll('.reading-index a')];
  if (links.length) {
    let queued = false;
    const updateSection = () => {
      queued = false;
      let active = links[0];
      links.forEach(link => {
        const target = document.getElementById(link.hash.slice(1));
        if (target && target.getBoundingClientRect().top <= 160) active = link;
      });
      links.forEach(link => {
        if (link === active) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    };
    addEventListener('scroll', () => {
      if (!queued) { queued = true; requestAnimationFrame(updateSection); }
    }, {passive:true});
    updateSection();
  }
  let states = [];
  addEventListener('beforeprint', () => {
    states = [...document.querySelectorAll('main details')].map(node => [node,node.open]);
    states.forEach(([node]) => {node.open=true;});
  });
  addEventListener('afterprint', () => {states.forEach(([node,open]) => {node.open=open;});states=[];});
})();

(() => {
  const video = document.querySelector('.nagc-hero-video');
  if (!video) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = true, pausedByUser = false;
  const toggle = document.querySelector('.nagc-motion');
  if (toggle) {
    const sync = () => { toggle.hidden = motion.matches; };
    sync();
    motion.addEventListener('change', sync);
    toggle.addEventListener('click', () => {
      pausedByUser = !pausedByUser;
      toggle.textContent = pausedByUser ? 'Play video' : 'Pause video';
      toggle.setAttribute('aria-pressed', String(pausedByUser));
      update();
    });
  }
  const update = () => {
    if (pausedByUser || motion.matches || document.hidden || !visible) {
      video.pause();
      if (motion.matches) video.classList.remove('is-playing');
      return;
    }
    if (!video.getAttribute('src')) video.src = video.dataset.src;
    video.muted = true;
    video.play().catch(() => video.classList.remove('is-playing'));
  };
  video.addEventListener('playing', () => video.classList.add('is-playing'));
  video.addEventListener('error', () => video.classList.remove('is-playing'));
  motion.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(video.closest('.leadership-hero'));
  update();
})();

// A fixed-camera sphere: north stays up while longitude advances west to east.
(() => {
  const photo = document.querySelector('img.impact-earth');
  if (!photo) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.className = 'earth-sphere';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
  if (!gl) return;
  let ready = false, failed = false, loading = false, visible = false;
  let frame = 0, previous = 0, angle = 0, globe;
  const vertex = `attribute vec2 position; varying vec2 point;
    void main(){ point=position; gl_Position=vec4(position,0.,1.); }`;
  const fragment = `precision highp float;
    varying vec2 point; uniform sampler2D surface; uniform sampler2D clouds; uniform sampler2D ocean; uniform float angle;
    const float PI=3.14159265359;
    float cloudCover(vec2 uv){
      // One complete satellite-derived cloud field, with no repeated offset layer.
      return clamp(pow(texture2D(clouds,uv).r,0.72)*1.12,0.,1.);
    }
    void main(){
      vec2 p=point/0.965;
      float r2=dot(p,p);
      vec3 sun=normalize(vec3(-0.65,0.40,0.85));
      // A thin atmosphere extends beyond the solid limb.
      if(r2>=1.) {
        float halo=exp(-(sqrt(r2)-1.)*180.)*0.22;
        if(halo<0.005) discard;
        gl_FragColor=vec4(0.24,0.52,0.83,halo);
        return;
      }
      vec3 n=vec3(p,sqrt(1.-r2));
      float u=fract(0.5+atan(n.x,n.z)/(2.*PI)-angle/(2.*PI));
      float v=0.5+asin(n.y)/PI;
      vec2 uv=vec2(u,v);
      vec3 ground=texture2D(surface,uv).rgb;
      float cover=cloudCover(uv);
      float shadow=cloudCover(uv+vec2(0.0015,-0.001));
      ground*=1.-shadow*0.22;
      vec3 color=mix(ground,vec3(0.96,0.98,1.),cover*0.94);
      float incidence=dot(n,sun);
      float day=smoothstep(-0.12,0.55,incidence);
      float light=0.065+0.935*day*pow(max(incidence,0.08),0.30);
      color*=light;
      // Restrained sunlight reflection on water, masked by land and clouds.
      float water=texture2D(ocean,uv).r;
      float spec=pow(max(dot(n,normalize(sun+vec3(0.,0.,1.))),0.),65.);
      color+=vec3(0.85,0.91,1.)*spec*water*(1.-cover)*0.28;
      float rim=pow(1.-n.z,4.);
      color=mix(color,vec3(0.21,0.48,0.78),rim*0.42*smoothstep(-0.15,0.5,dot(n,sun)));
      float alpha=1.-smoothstep(0.997,1.,sqrt(r2));
      gl_FragColor=vec4(color,alpha);
    }`;
  function shader(type, source) {
    const s=gl.createShader(type); gl.shaderSource(s,source); gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error('Globe shader unavailable');
    return s;
  }
  let program, rotation;
  try {
    program=gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
    gl.useProgram(program);
    const buffer=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
    const position=gl.getAttribLocation(program,'position');
    gl.enableVertexAttribArray(position); gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
    rotation=gl.getUniformLocation(program,'angle');
  } catch (_) { return; }
  function draw() {
    const size=Math.min(900,Math.round(globe.clientWidth*Math.min(devicePixelRatio||1,1.5)));
    if(canvas.width!==size){canvas.width=size;canvas.height=size;}
    gl.viewport(0,0,size,size); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(rotation,angle); gl.drawArrays(gl.TRIANGLES,0,6);
  }
  function tick(now) {
    if(previous) angle=(angle+Math.min(now-previous,100)*Math.PI*2/120000)%(Math.PI*2);
    previous=now; draw(); frame=requestAnimationFrame(tick);
  }
  function update() {
    cancelAnimationFrame(frame); frame=0;previous=0;
    const run=visible&&!document.hidden&&!motion.matches&&!failed;
    if(globe) globe.classList.toggle('globe-active',run&&ready);
    if(!run) return;
    if(ready){frame=requestAnimationFrame(tick);return;}
    if(loading) return;
    loading=true;
    const maps=[['surface','earth-surface.jpg'],['clouds','earth-clouds-natural.jpg'],['ocean','earth-ocean.jpg']];
    Promise.all(maps.map(([,file])=>new Promise((resolve,reject)=>{
      const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;
      image.src='/leadership-media/'+file;
    }))).then(images=>{
      try {
        images.forEach((image,index)=>{
          gl.activeTexture(gl.TEXTURE0+index);
          const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
          // Filter fine cloud detail at the displayed scale, especially near the limb.
          if(maps[index][0]==='clouds'){
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
            // Preserve directional detail near the curved edge without restoring aliasing.
            const anisotropy=gl.getExtension('EXT_texture_filter_anisotropic');
            if(anisotropy) gl.texParameterf(gl.TEXTURE_2D,anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,
              Math.min(4,gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
          } else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
          gl.uniform1i(gl.getUniformLocation(program,maps[index][0]),index);
        });
        globe=document.createElement('div');globe.className='impact-earth';
        globe.setAttribute('role','img');
        globe.setAttribute('aria-label','Earth viewed from space, with clouds, oceans, and continents illuminated by sunlight.');
        photo.alt='';photo.setAttribute('aria-hidden','true');
        photo.replaceWith(globe);photo.className='earth-fallback';
        globe.append(photo,canvas);ready=true;update();
      } catch (_) {failed=true;}
    }).catch(()=>{failed=true;});
  }
  canvas.addEventListener('webglcontextlost',()=>{failed=true;update();});
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update();}).observe(photo.closest('.nagc-impact'));
  document.addEventListener('visibilitychange',update);
  motion.addEventListener('change',update);
})();

// Pointer light is decorative; cards remain ordinary, non-interactive content.
(() => {
 const fine=matchMedia('(hover: hover) and (pointer: fine)');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 document.querySelectorAll('.services-light-preview .nagc-service').forEach(card=>{
  let frame=0,x=0,y=0;
  const clear=()=>{cancelAnimationFrame(frame);frame=0;card.style.removeProperty('--light-x');card.style.removeProperty('--light-y');};
  card.addEventListener('pointermove',event=>{
   if(!fine.matches||reduced.matches)return;
   const rect=card.getBoundingClientRect();x=event.clientX-rect.left;y=event.clientY-rect.top;
   if(!frame)frame=requestAnimationFrame(()=>{card.style.setProperty('--light-x',x+'px');card.style.setProperty('--light-y',y+'px');frame=0;});
  });
  card.addEventListener('pointerleave',clear);
  reduced.addEventListener('change',clear);
 });
})();
