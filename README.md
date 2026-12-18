# Owlbear Rodeo Dice

Beautiful 3D dice extension for d20 based systems

![Example](/docs/header.jpg)

## Installing

The extension can be installed from the [store page](https://extensions.owlbear.rodeo/dice).

## How it Works

This project uses [React](https://reactjs.org/) for UI, [Three.js](https://threejs.org/) for rendering and [Rapier](https://rapier.rs/) for physics.

The physics simulation is used to both generate the animation for the roll as well as the final roll values.

> Wait is it really random if physics is used to determine the result? How do I know the dice rolls are fair?

Short answer yes, the dice are fair. Long answer [here's a statistical analysis](https://blog.owlbear.rodeo/are-owlbear-rodeos-dice-fair/) of the rolling methodology.

In order to sync rolls over the network efficiently we rely on the fact the Rapier is a deterministic physics engine. This means that across two different computers we'll get the same result given the same initial parameters.

So we only need to make sure that all the initial parameters are synced and then each client can run its own simulation and end up with the correct animation.

To try out the dice roller outside of Owlbear Rodeo you can head to <https://dice.owlbear.rodeo/>.

## Building

This project uses [Yarn](https://yarnpkg.com/) as a package manager.

To install all the dependencies run:

`yarn`

To run in a development mode run:

`yarn dev`

To make a production build run:

`yarn build`

## Project Structure

All source files can be found in the `src` folder.

If you'd like to create a new dice set with the existing dice styles edit the `diceSets.ts` file in the `sets` folder.

If you'd like to add a new dice style the 3D models for the dice are split across four folders: `materials`, `meshes`, `colliders` and `previews`.

The `materials` folder contains the PBR materials for each dice style.

The `meshes` folder contains the 3D geometry used for the dice.

The `colliders` folder contains the simplified collider geometry for the dice.

The `previews` folder contains 2D image previews for each dice.

All the code specific for the Owlbear Rodeo extension is in the `plugin` folder.

## License

GNU GPLv3

## Contributing

This project is provided as an example of how to use the Owlbear Rodeo SDK. As such it is unlikely that we will accept pull requests for new features.

Instead we encourage you to fork this repository and build the dice roller of your dreams.

Copyright (C) 2023 Owlbear Rodeo

## Character Presets & Quick Rolls (Fork)

This fork adds a character and reusable-roll workspace to the dice sidebar.

### Character presets

- Open the person icon in the dice sidebar.
- Create a character manually or import a Google Sheets character workbook downloaded as `.xlsx` (the importer reads the `v2.1.9` worksheet), CSV, or a preset `.json` exported by this extension.
- Edit ability scores/modifiers, saving throw bonuses and proficiency, skill bonuses and proficiency/expertise, and attacks.
- Export a preset as JSON to back it up or move it to another browser.
- Character presets and custom rolls are saved in browser local storage. They are local to the browser/profile and are not automatically shared with every player in an Owlbear room.

### Quick rolls

- Generate ability checks, saving throws, skills, and attack rolls from the selected character.
- Weapon damage dice are generated as separate quick rolls when the imported damage expression contains dice (for example `1d8+2`). Flat damage values are kept in the attack preset but are not presented as dice rolls.
- Add custom rolls with a name, emoji/icon, and a formula such as `1d20+6`, `2d6+3`, or `1d8-1`.
- Use the dice button to load the formula into the normal dice picker, or the play button to roll immediately.
- Favourite rolls are pinned above non-favourites.

### Floating workspace

The workspace can be dragged by its title, resized from its lower-right corner, and zoomed with the plus/minus controls.

### Supported dice notation

The quick-roll parser supports `d4`, `d6`, `d8`, `d10`, `d12`, `d20`, and `d100`, plus/minus integer modifiers. It intentionally rejects unsupported dice and negative dice counts.

### Build and publish

```bash
npm ci
npm run build
```

The existing GitHub Pages workflow builds the extension on Ubuntu and deploys `dist/` when changes are pushed to `main`. The manifest is published at `https://saridpon.github.io/Nava-s-Dice/manifest.json`. If the repository name changes, update `base` in `vite.config.ts` and the paths in both manifest files. After Pages finishes deploying, register/update the extension manifest URL in Owlbear Rodeo.

See [Character import notes](docs/CHARACTER_IMPORT.md) for the spreadsheet field mapping and limitations.
