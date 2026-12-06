# Finscope

Logic analyzer and oscilloscope for Flipper Zero, in the browser.

- `web` is the interface. It runs on a built-in demo signal until the Flipper app is connected.
- `flipper` is the app for Flipper Zero.
- `skill/finscope` teaches an AI agent to drive the interface.

```
cd web
npm install
npm run dev
```

`npm run check` runs lint, types, tests and the build.

## License

- Code: MIT, see `LICENSE`.
- Flipper screen fonts in `web/src/fonts` are not MIT; they keep their authors' licenses, see `web/src/fonts/NOTICE.md`: helvB08 (file from cdn.flipper.net, FontStruct Non-Commercial License inside) and HaxrCorp 4089 by sahwar (Creative Commons Attribution Share Alike).
- Interface icons: Lucide, ISC license.
