attribute vec3 position;
varying vec2 uv;
uniform vec2 px;


precision highp float;

void main(){
    vec3 pos = position; // Copy vertex position from buffer geometry
    uv = 0.5 + pos.xy * 0.5; // Convert -1~1 to 0~1 range
    vec2 n = sign(pos.xy); // Positive: 1, Negative: -1, Zero: 0
    pos.xy = abs(pos.xy) - px * 1.0; // Pull in by one cell
    pos.xy *= n; // Restore sign
    gl_Position = vec4(pos, 1.0);
}
