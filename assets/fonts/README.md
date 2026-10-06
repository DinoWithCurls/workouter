# Fonts

All four families are under the SIL Open Font License (`OFL-*.txt`), from
[google/fonts](https://github.com/google/fonts/tree/main/ofl): `archivo`, `rethinksans`,
`ibmplexsans`, `ibmplexmono`.

React Native can't set a variable font's axes on Android, so each file here is a
static cut of the variable font at one width and weight, made with
[fonttools](https://github.com/fonttools/fonttools) and subset to Latin, Latin
Extended, punctuation, arrows and shapes:

```
fonttools varLib.instancer 'Archivo[wdth,wght].ttf' wdth=62 wght=800 -o tmp.ttf
pyftsubset tmp.ttf --unicodes="U+0000-024F,U+2000-206F,U+20AC,U+2122,U+2190-21FF,U+2212,U+25A0-25FF,U+FEFF,U+FFFD" \
  --layout-features='*' --no-hinting --output-file=archivo62_800.ttf
```

`archivoNN` is Archivo at NN% width (62, 65, 80; plain `archivo` is 100%). The widths
and weights are the ones `src/theme/looks.ts` asks for; `app.json` registers them, and
`src/theme/__tests__/looks.test.ts` checks the two agree.
