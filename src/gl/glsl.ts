// Shader pieces that several scenes share: noise, the satin gradient and the studio lights that the glass reflects.
export const NOISE = /* glsl */ `
vec3 m289(vec3 x){return x-floor(x/289.)*289.;} vec4 m289(vec4 x){return x-floor(x/289.)*289.;}
vec4 perm(vec4 x){return m289(((x*34.)+1.)*x);} vec4 tis(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.); const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy)), x0=v-i+dot(i,C.xxx), g=step(x0.yzx,x0.xyz), l=1.-g, i1=min(g.xyz,l.zxy), i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx, x2=x0-i2+C.yyy, x3=x0-D.yyy; i=m289(i);
  vec4 p=perm(perm(perm(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  vec3 ns=.142857142857*D.wyz-D.xzx; vec4 j=p-49.*floor(p*ns.z*ns.z), x_=floor(j*ns.z), y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy, y=y_*ns.x+ns.yyyy, h=1.-abs(x)-abs(y), b0=vec4(x.xy,y.xy), b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1., s1=floor(b1)*2.+1., sh=-step(h,vec4(0.)), a0=b0.xzyw+s0.xzyw*sh.xxyy, a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x),p1=vec3(a0.zw,h.y),p2=vec3(a1.xy,h.z),p3=vec3(a1.zw,h.w);
  vec4 n=tis(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3))); p0*=n.x;p1*=n.y;p2*=n.z;p3*=n.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.); m=m*m; return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

/** folded satin: slow warped folds, coloured from deep to bright, with a sheen along every fold */
export const SILK = /* glsl */ `
uniform vec3 uPal[4]; uniform float uT; uniform vec4 uSilk; // zoom, brightness, contrast, seed
float folds(vec2 p, float t){
  vec2 q = vec2(snoise(vec3(p * .55, t * .6 + uSilk.w)), snoise(vec3(p * .55 + 4.7, t * .5 + uSilk.w)));
  float a = snoise(vec3(p * vec2(.5, .85) + q * .75, t * .4 + 3.));
  return .5 + .5 * sin(a * 3.1 + q.x * 1.6 + p.x * .7 - p.y * .9);
}
vec3 silk(vec2 p){
  p *= uSilk.x; float t = uT * .1, e = .012, h = folds(p, t), hx = folds(p + vec2(e, 0.), t) - h, hy = folds(p + vec2(0., e), t) - h;
  vec3 n = normalize(vec3(-hx, -hy, e * 2.4)); float sheen = pow(max(dot(n, normalize(vec3(.45, .55, .72))), 0.), 9.), v = pow(h, uSilk.z);
  vec3 c = mix(uPal[0], uPal[1], smoothstep(-.05, .62, v)); c = mix(c, uPal[2], smoothstep(.2, 1., v)); c = mix(c, uPal[3], smoothstep(.72, 1.25, v) * .8);
  return (c * (.62 + .55 * n.z * h) + uPal[3] * sheen * v * .22) * uSilk.y;
}`;

/** two softboxes, a rim strip and a warm floor. The coated glass reflects this without a texture */
export const STUDIO = /* glsl */ `
uniform vec3 uKey, uRim; uniform vec2 uLook;
float box(vec2 p, vec2 b, float s){ vec2 d = abs(p) - b; return (1. - smoothstep(-s, s, max(d.x, d.y))); }
vec3 studio(vec3 r){
  r.xy += uLook * .35; vec3 c = vec3(0.);
  if (r.z > .02) { vec2 q = r.xy / r.z; c += uKey * 5. * box(q - vec2(-.72, .85), vec2(.34, .46), .05) * (.55 + .45 * smoothstep(.4, 1.3, q.y)); c += uRim * 3.4 * box(q - vec2(1.25, -.1), vec2(.09, .95), .04); c += uKey * .9 * box(q - vec2(.15, -1.35), vec2(.8, .1), .08); }
  return c + mix(uRim, uKey, smoothstep(-.6, .8, r.y)) * .035;
}`;
