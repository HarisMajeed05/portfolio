// the only colours on the site: cold to hot, the way a heat camera draws them
export const IRON = `vec3 iron(float x){ x = clamp(x, 0., 1.); vec3 a = vec3(.075,.03,.16), b = vec3(.36,.07,.5), c = vec3(.8,.14,.33), d = vec3(1.,.48,.16), e = vec3(1.,.9,.64); return x < .25 ? mix(a, b, x * 4.) : x < .5 ? mix(b, c, x * 4. - 1.) : x < .75 ? mix(c, d, x * 4. - 2.) : mix(d, e, x * 4. - 3.); }`;
