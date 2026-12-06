---
name: video-reel-production
description: Metodología y ejecución de reels verticales 9:16, promos 1:1 y demos 16:9 usando Remotion, FFmpeg, subtítulos SRT y prompts B-roll opcionales.
---

# Video & Reel Production Skill

## Reglas de Producción
1. **Estructura de Retención:** Hook visual/verbal en los primeros 3 segundos, demostración clara en el cuerpo y cierre de marca limpio.
2. **Motor Híbrido:** Usar `packages/video-studio` (Remotion) cuando esté instalado, o el render determinista `resvg + ffmpeg` (`libx264` / `libopenh264`) con validación obligatoria vía `ffprobe`.
3. **Accesibilidad:** Todo video debe emitir archivo `captions.srt` sincronizado y no vacío.
4. **B-Roll Opcional:** Usar `bridges/ai-video/broll-prompts.json` para generar clips complementarios en Kling AI, invideo o Canva.
