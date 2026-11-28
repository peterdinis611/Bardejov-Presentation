Pre-recorded chapter MP3s live here (`{lang}-{section}.mp3`).

Generate (macOS `say` + `ffmpeg`, or Edge neural):

```bash
npm run tts -- --engine say --batch --lang sk
npm run tts -- --engine say --batch --langs en,cs
npm run tts -- --engine edge --batch --lang pl
```

Sections: `top`, `gate`, `pathways`, `lessons`, `suburb`, `walk`, `eternity`, `iter2h`, `iterHalf`, `iterFull`.
