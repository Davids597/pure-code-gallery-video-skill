# Procedural Art-Style & Motion Recipes

Battle-tested Canvas 2D recipes proven in `pure-code-gallery-video` production:

## 1. Cached Heavy Textures + Live Foreground Motion
When a style requires thousands of procedural brushstrokes (e.g., Van Gogh impasto, Munch flow-fields, Fan Kuan Song Dynasty ax-cut mountain strokes):
- Paint the heavy static sky/mountain once into an offscreen `<canvas>` wider than the frame (`FRAME_W + 520` px) so far-background parallax (`farDx = -camOffset * 0.36`) never exposes seams.
- Layer lightweight live animations on top every frame (rotating celestial vortexes, 124 BPM pulsing stars/moons, swaying foreground cypress/pines, cascading waterfalls, startled bird flocks).

## 2. True Monotonic Motion (Zero Modulo Teleportation)
- **Bad**: `const x = (t * 80) % FRAME_W;` — causes walking people or stampeding animals to teleport backward mid-shot.
- **Good**: `const walk = clamp(t - plateStartT, 0, plateSpan) * 42;` — smooth, continuous travel across the entire plate visibility window.

## 3. Protagonist-Triggered Interactive State Machines
Pass `sc.heroLocalX` and `sc.uInPlate` (`0..1`) into every plate so the world reacts directly to the protagonist:
- **Proximity Trigger (`dist = Math.abs(heroLocalX - targetX)`)**:
  - *Munch The Scream*: 3-stage state machine (Calm → Startled turn → Full Scream with acoustic shockwaves).
  - *Bada Shanren Ink Bird*: Snoozing → Startled wing-flap hop → Giant comedic side-eye glare + ink sweat drops.
  - *8-bit Pixel Platformer*: Protagonist passing under `?` blocks bumps them upward, pops spinning coins & `+200`, and increments live HUD `SCORE`.
  - *Vaporwave Marble Bust*: Dons glowing neon sunglasses & fires twin laser glints when the protagonist crosses center stage.

## 4. `drawBg` / `drawFg` Split Layering
Always separate foreground occluders into `drawFg`:
- **Smartphone / Livestream Frames**: Render the scenic background in `drawBg`, the protagonist in the middle, and the smartphone bezel + live chat + like rail + gift banner in `drawFg` so the protagonist genuinely rides *inside* the phone screen.
- **Press Conference / Stage Finale**: Render curtain & chair in `drawBg`, protagonist (high-speed zoom → off-bike walk back → seated speaking) in the middle, and desk + microphones + cheering audience + overhead scrolling danmaku in `drawFg`.
