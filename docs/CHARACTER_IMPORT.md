# Character sheet import

## Import workflow

For D&D Beyond, choose **Manage → Export to PDF** on the character sheet, then select that PDF using the character upload button. The importer reads D&D Beyond's character widgets, including initiative, spell attack bonuses, skills, saving throws, and weapon attacks. Review the imported values and select **Generate quick rolls** to create initiative, spell attack and other quick rolls. Multiple spellcasting classes with separate spell attack bonuses are supported. PDFs flattened to an image or with their character fields removed cannot be imported.

For Google Sheets:

1. In Google Sheets, choose **File → Download → Microsoft Excel (.xlsx)**.
2. In Owlbear Rodeo, open the extension and select the character/person icon.
3. Choose the upload icon and select the downloaded workbook.
4. The importer selects the `v2.1.9` worksheet when present (otherwise it reads the first worksheet).
5. Review the imported character and correct any fields that the workbook does not expose as cached values.
6. Use **Generate quick rolls** to add ability checks, saves, skills, attacks, and supported damage rolls to the Quick Rolls tab.

## Field mapping for the supplied v2.1.9 template

| Character field | Worksheet cells |
|---|---|
| Character name | `C6` |
| Class and subclass | `AR6`, `AS6` |
| Level | `AL6` |
| Proficiency bonus | `H14` |
| Ability scores | `C15`, `C20`, `C25`, `C30`, `C35`, `C40` |
| Ability modifiers | `C13`, `C18`, `C23`, `C28`, `C33`, `C38` |
| Saving throw proficiency and total | `H17:H22`, `I17:I22` |
| Skill names, proficiency, and total | `J25:J42`, `H25:H42`, `I25:I42` |
| Skill ability labels | `L25:N42` |
| Attack name and bonus | `R32:R36`, `Y32:Y36` |
| Attack damage and damage type | `AC32:AC36` |
| Spell attack bonus | `AI91` |

The XLSX reader reads the cached value stored in a cell. It does not evaluate Google Sheets or Excel formulas. If a formula has no cached result, the importer uses a safe default or leaves the value empty so the user can edit it.

The damage parser recognises standard dice expressions followed by a bracketed damage type, such as `1d8+2[piercing]`. Flat values such as `1[bludgeoning]` are retained as flat damage and do not create a dice roll. Attack rolls and damage rolls are separate quick-roll entries.

## Storage and privacy

Character presets, custom rolls, favourites, and zoom preference are stored in browser local storage for this extension origin. They are not written to Owlbear room metadata, so they do not consume the room's metadata quota and are not automatically synced to other players. Use JSON export/import to move a character between devices or browsers.

Initiative defaults to the Dexterity modifier when the imported format does not supply it. Initiative and spell attack bonuses are editable in the character panel. Regenerate quick rolls after editing a bonus.

## Import test fixture

`examples/Francois-Cindervale.character.json` is a sample preset mapped from the workbook supplied for development. It includes ability scores, saving throws, skills, expertise, and the four attacks in the sheet. It is included as an example only; import it through the same JSON file picker.
