# Genshin Party Builder

[Bahasa Indonesia](README.md)

Select the characters you own, mark your favorites with ★, and this site builds teams for Spiral Abyss, Stygian Onslaught, Imaginarium Theater, and Exploration. The teams come from the quick guides by [KQM](https://keqingmains.com/). Open any team to see its rotation and the recommended artifacts, weapons, and stats. If a character ends up in the wrong team, open "Other options" on that team to choose another version; the other teams are rebuilt. The site also suggests which characters are worth pulling.

**Open the site: https://rhmdnnd.github.io/genshin-party-builder/**

It looks like the Adventurer Handbook and is available in English and Indonesian. One browser can keep several accounts, each with its own characters and up to three ★. Everything is stored in that browser only.

Not affiliated with HoYoverse or KQM.

## Running it yourself

You need [Node.js](https://nodejs.org/) 24 or newer.

```
npm install
npm start
```

`npm start` gets the latest data from Git when it can, then opens the site at http://localhost:4173/.

## Data sources

Teams, rotations, and builds come from [KQM](https://keqingmains.com/) guides. Spiral Abyss usage comes from [YShelper](https://www.yshelper.com/). Character, weapon, and artifact images belong to HoYoverse and load directly from their servers; item images missing there, and the character namecards in rotation rows, load from [Enka.Network](https://enka.network/). Most weapons and artifacts released since version 4.0 have no image there, so the site shows ✦ and the name.

If you represent one of these sources and want your data changed or removed, please open an issue.

## Contributing

Issues and pull requests are welcome in English or Indonesian. The maintenance guide in [README.md](README.md) and [CONTRIBUTING.md](CONTRIBUTING.md) is in Indonesian.

## License

The code uses the [MIT license](LICENSE). The license does not cover data from KQM and YShelper, or Genshin Impact names and material owned by HoYoverse, including `src/assets/latar.webp` and `src/assets/elements/`. The Proza Libre font uses the SIL Open Font License.
