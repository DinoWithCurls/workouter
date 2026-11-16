# Fonts

Both families are under the SIL Open Font License (`OFL-*.txt`), from
[google/fonts](https://github.com/google/fonts/tree/main/ofl): `ibmplexsans` (every word)
and `ibmplexmono` (every number).

React Native can't set a variable font's axes on Android, so each file here is a static
cut at one weight (400, 500, 600, 700), subset to Latin, Latin Extended, punctuation,
arrows and shapes with [fonttools](https://github.com/fonttools/fonttools):

```
pyftsubset IBMPlexSans-Medium.ttf --unicodes="U+0000-024F,U+2000-206F,U+20AC,U+2122,U+2190-21FF,U+2212,U+25A0-25FF,U+FEFF,U+FFFD" \
  --layout-features='*' --no-hinting --output-file=ibmplexsans_500.ttf
```

The weights are the ones `src/theme/looks.ts` asks for; `app.json` registers them, and
`src/theme/__tests__/looks.test.ts` checks the two agree.
