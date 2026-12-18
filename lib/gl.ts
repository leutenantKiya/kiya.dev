import type { RootState } from "@react-three/fiber";

/**
 * three.js reads every shader's compile log the first time it is used, which makes the browser finish
 * compiling right then and freezes the page for that long. The log only helps while developing.
 */
export function quietShaders({ gl }: RootState) {
  gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
}
