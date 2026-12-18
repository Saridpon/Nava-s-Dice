# Dice + Shared History (Owlbear Rodeo fork)

This fork adds a shared Dice History panel to the Owlbear Rodeo Dice extension.

## Features
- Records completed, visible rolls from the local Official Dice roller.
- Stores history in the current Owlbear Room metadata, shared with room participants.
- Player filter, text search, archived session selection, and New Session.
- Shared star highlight and editable note for each roll.
- JSON and CSV export.
- Hidden rolls are intentionally excluded.

## Development

The original project uses Yarn, Vite, React, TypeScript and `@owlbear-rodeo/sdk`.

```bash
yarn
yarn build
yarn dev
```

Deploy the generated `dist` directory to a static HTTPS host and use its `manifest.json` URL in Owlbear Rodeo's extension manager.

## Important storage limitation

Owlbear Rodeo documents a 16 KB total limit for Room metadata. This implementation uses Room metadata so everyone in the room sees the same history and it survives reopening the extension. Long-running campaigns can reach this limit. For effectively unlimited history, add a separately hosted database/API and authenticate writes by room/player; the current version does not include that backend.

## Source and license

Based on Owlbear Rodeo's Dice source. The upstream project is GPL-3.0; this derivative remains GPL-3.0. See `LICENSE`.
